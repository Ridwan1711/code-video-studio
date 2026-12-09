#!/usr/bin/env python3
"""
Model-agnostic TTS generator for Code Video Studio.

Reads a storyboard.json and generates per-scene audio files + a unified
Remotion-ready timeline.json with exact word-level frame timings.

Supported providers:
  - edge       (default, free, native word-boundary timestamps via edge-tts)
  - openai     (OPENAI_API_KEY, gpt-4o-mini-tts / tts-1-hd)
  - elevenlabs (ELEVENLABS_API_KEY, /with-timestamps native alignment)
  - gemini     (GEMINI_API_KEY, gemini-2.5-flash-preview-tts)
  - custom     (uses pre-existing scene_XX.mp3/.wav files in --out-dir)

Dialogue: a scene may use `lines` instead of `narration`:
  "voices": { "narrator": "id-ID-ArdiNeural", "budi": "id-ID-GadisNeural" },   (storyboard level)
  "lines": [ { "speaker": "narrator", "text": "..." }, { "speaker": "budi", "text": "..." } ]
Each line is synthesized with its speaker's voice and joined into one scene
file. Words get `speaker` + `line`, and the scene gets `lines` with frame spans,
so only the speaking character moves its mouth.

After synthesis, analyze_audio.py adds a lip-sync `envelope` per scene and
re-times estimated word timings to the real pauses (disable: --no-analyze).
"""

import argparse
import asyncio
import base64
import json
import math
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request
import wave
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple


def load_dotenv_files(storyboard_path: Path) -> None:
    """Load .env from storyboard dir, its parents, or CWD without overwriting existing env."""
    storyboard_path = storyboard_path.resolve()  # a relative path has no parents to climb
    candidates = [
        storyboard_path.parent / ".env",
        storyboard_path.parent.parent / ".env",
        storyboard_path.parent.parent.parent / ".env",
        Path.cwd() / ".env",
    ]
    seen = set()
    for env_path in candidates:
        resolved = env_path.resolve()
        if resolved in seen or not resolved.is_file():
            continue
        seen.add(resolved)
        for line in resolved.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            k = k.strip()
            v = v.strip().strip('"').strip("'")
            if k and k not in os.environ:
                os.environ[k] = v


def probe_duration_sec(audio_path: Path) -> float:
    """Measure exact audio duration in seconds using ffprobe."""
    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        str(audio_path),
    ]
    out = subprocess.check_output(cmd, text=True).strip()
    return float(out)


def proportional_word_timings(
    text: str, duration_sec: float, fps: int
) -> List[Dict[str, Any]]:
    """Fallback word timing estimator weighted by word length & punctuation pauses."""
    tokens = [w for w in re.split(r"\s+", text.strip()) if w]
    if not tokens or duration_sec <= 0:
        return []

    weights = []
    for tok in tokens:
        w = max(2, len(re.sub(r"[^\w]", "", tok)))
        if tok.endswith((".", "!", "?")):
            w += 4
        elif tok.endswith((",", ";", ":")):
            w += 2
        weights.append(w)

    total_w = sum(weights)
    cursor = 0.0
    words = []
    for tok, w in zip(tokens, weights):
        seg = (w / total_w) * duration_sec
        start_sec = round(cursor, 3)
        end_sec = round(min(duration_sec, cursor + seg), 3)
        words.append(
            {
                "text": tok,
                "startSec": start_sec,
                "endSec": end_sec,
                "startFrame": int(round(start_sec * fps)),
                "endFrame": max(int(round(start_sec * fps)) + 1, int(round(end_sec * fps))),
            }
        )
        cursor += seg
    return words


async def synth_edge_tts(
    text: str, voice: str, rate: str, out_path: Path, fps: int
) -> Tuple[float, List[Dict[str, Any]]]:
    import edge_tts

    last_err: Optional[Exception] = None
    words: List[Dict[str, Any]] = []
    for attempt in range(3):
        try:
            communicate = edge_tts.Communicate(
                text, voice=voice, rate=rate, boundary="WordBoundary"
            )
            words = []
            with open(out_path, "wb") as f:
                async for chunk in communicate.stream():
                    if chunk["type"] == "audio":
                        f.write(chunk["data"])
                    elif chunk["type"] == "WordBoundary":
                        start_sec = chunk["offset"] / 10_000_000.0
                        dur_sec = chunk["duration"] / 10_000_000.0
                        end_sec = start_sec + dur_sec
                        words.append(
                            {
                                "text": chunk["text"],
                                "startSec": round(start_sec, 3),
                                "endSec": round(end_sec, 3),
                                "startFrame": int(round(start_sec * fps)),
                                "endFrame": max(
                                    int(round(start_sec * fps)) + 1,
                                    int(round(end_sec * fps)),
                                ),
                            }
                        )
            last_err = None
            break
        except Exception as e:
            last_err = e
            await asyncio.sleep(1.0 * (attempt + 1))
    if last_err is not None:
        raise last_err
    duration_sec = probe_duration_sec(out_path)
    if not words:
        words = proportional_word_timings(text, duration_sec, fps)
    return duration_sec, words


def synth_openai_tts(
    text: str, voice: str, model: str, out_path: Path, fps: int
) -> Tuple[float, List[Dict[str, Any]]]:
    api_key = os.environ.get("OPENAI_API_KEY")
    if not api_key:
        raise RuntimeError("OPENAI_API_KEY environment variable is required for --provider openai")

    payload = json.dumps(
        {
            "model": model or "gpt-4o-mini-tts",
            "voice": voice or "onyx",
            "input": text,
            "response_format": "mp3",
        }
    ).encode("utf-8")
    req = urllib.request.Request(
        "https://api.openai.com/v1/audio/speech",
        data=payload,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    with urllib.request.urlopen(req) as resp:
        out_path.write_bytes(resp.read())

    duration_sec = probe_duration_sec(out_path)
    words = proportional_word_timings(text, duration_sec, fps)
    return duration_sec, words


# ElevenLabs key pool. A storyboard can set "ttsKeyGroup": "S1"; then the keys
# ELEVENLAB_API_KEY_S1_1, _S1_2, ... are tried in order, and the plain
# ELEVENLAB_API_KEY / ELEVENLABS_API_KEY comes last. When a key is out of quota
# (or invalid, or its account lacks the voice) the next one takes over and stays
# in use for the rest of the run. Logs show the slot name, never the key.
ELEVEN_KEY_GROUP: Optional[str] = None
ELEVEN_KEY_ENV: Optional[str] = None
_ELEVEN_KEYS: Optional[List[Tuple[str, str]]] = None
# Deliberately NOT here: "detected_unusual_activity" (an abuse flag). That stops the run instead.
_ELEVEN_FAILOVER = ("quota_exceeded", "invalid_api_key", "voice_not_found", "payment_required",
                    "missing_permissions")


def eleven_key_pool() -> List[Tuple[str, str]]:
    global _ELEVEN_KEYS
    if _ELEVEN_KEYS is None:
        pool: List[Tuple[str, str]] = []
        # A storyboard can pin one key by env name: "ttsKeyEnv": "ELEVENLAB_API_KEY_3".
        # Only that key is used (no failover to other accounts' keys).
        if ELEVEN_KEY_ENV:
            v = os.environ.get(ELEVEN_KEY_ENV, "").strip()
            if not v:
                raise RuntimeError(f"{ELEVEN_KEY_ENV} (ttsKeyEnv) tidak ada di environment / .env")
            _ELEVEN_KEYS = [(ELEVEN_KEY_ENV, v)]
            return _ELEVEN_KEYS
        if ELEVEN_KEY_GROUP:
            g = ELEVEN_KEY_GROUP.upper()
            found = []
            for name, value in os.environ.items():
                m = re.fullmatch(
                    rf"ELEVENT?LABS?_API_KEY_{re.escape(g)}_(\d+)",
                    name,
                    flags=re.IGNORECASE,
                )
                if m and value.strip():
                    found.append((int(m.group(1)), name, value.strip()))
            pool += [(name, value) for _, name, value in sorted(found) if all(value != k for _, k in pool)]
        # Also pick up numbered keys ELEVENLAB_API_KEY_2.._5 (highest number first)
        numbered = []
        for name, value in os.environ.items():
            m = re.fullmatch(r"ELEVENT?LABS?_API_KEY_(\d+)", name, flags=re.IGNORECASE)
            if m and value.strip():
                numbered.append((int(m.group(1)), name, value.strip()))
        for _, name, value in sorted(numbered, reverse=True):
            if all(value != k for _, k in pool):
                pool.append((name, value))
        for name in ("ELEVENLABS_API_KEY", "ELEVENLAB_API_KEY"):
            v = os.environ.get(name, "").strip()
            if v and all(v != k for _, k in pool):
                pool.append((name, v))
        _ELEVEN_KEYS = pool
    return _ELEVEN_KEYS


def synth_elevenlabs_tts(
    text: str,
    voice: str,
    model: str,
    out_path: Path,
    fps: int,
    voice_settings: Optional[Dict[str, Any]] = None,
) -> Tuple[float, List[Dict[str, Any]]]:
    pool = eleven_key_pool()
    if not pool:
        group = f" or ELEVENLAB_API_KEY_{ELEVEN_KEY_GROUP}_1" if ELEVEN_KEY_GROUP else ""
        raise RuntimeError(f"ELEVENLAB_API_KEY{group} environment variable is required for --provider elevenlabs")

    voice_id = voice or "21m00Tcm4TlvDq8ikWAM"
    url = f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}/with-timestamps"
    body_obj: Dict[str, Any] = {
        "text": text,
        "model_id": model or "eleven_multilingual_v2",
    }
    if voice_settings:
        body_obj["voice_settings"] = voice_settings
    payload = json.dumps(body_obj).encode("utf-8")
    data = None
    while pool:
        slot, api_key = pool[0]
        req = urllib.request.Request(
            url,
            data=payload,
            headers={
                "xi-api-key": api_key,
                "Content-Type": "application/json",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            break
        except urllib.error.HTTPError as e:
            body = e.read().decode("utf-8", "replace")
            reason = next((r for r in _ELEVEN_FAILOVER if r in body), None)
            if reason and len(pool) > 1:
                print(f"[elevenlabs] {slot}: {reason}, pindah ke {pool[1][0]}")
                pool.pop(0)
                continue
            raise RuntimeError(f"ElevenLabs {slot}: HTTP {e.code} {reason or body[:300]}") from e
    if data is None:
        raise RuntimeError("ElevenLabs: semua key gagal")

    audio_bytes = base64.b64decode(data["audio_base64"])
    out_path.write_bytes(audio_bytes)
    duration_sec = probe_duration_sec(out_path)

    alignment = data.get("alignment") or {}
    chars = alignment.get("characters") or []
    starts = alignment.get("character_start_times_seconds") or []
    ends = alignment.get("character_end_times_seconds") or []

    words: List[Dict[str, Any]] = []
    if chars and len(chars) == len(starts) == len(ends):
        cur_chars: List[str] = []
        cur_start: Optional[float] = None
        cur_end: float = 0.0
        for ch, st, en in zip(chars, starts, ends):
            if ch.isspace():
                if cur_chars and cur_start is not None:
                    words.append(
                        {
                            "text": "".join(cur_chars),
                            "startSec": round(cur_start, 3),
                            "endSec": round(cur_end, 3),
                            "startFrame": int(round(cur_start * fps)),
                            "endFrame": max(
                                int(round(cur_start * fps)) + 1, int(round(cur_end * fps))
                            ),
                        }
                    )
                    cur_chars = []
                    cur_start = None
            else:
                if cur_start is None:
                    cur_start = float(st)
                cur_chars.append(ch)
                cur_end = float(en)
        if cur_chars and cur_start is not None:
            words.append(
                {
                    "text": "".join(cur_chars),
                    "startSec": round(cur_start, 3),
                    "endSec": round(cur_end, 3),
                    "startFrame": int(round(cur_start * fps)),
                    "endFrame": max(
                        int(round(cur_start * fps)) + 1, int(round(cur_end * fps))
                    ),
                }
            )
    if not words:
        words = proportional_word_timings(text, duration_sec, fps)
    return duration_sec, words


def synth_gemini_tts(
    text: str,
    voice: str,
    model: str,
    out_path: Path,
    fps: int,
    style_prompt: str = "",
) -> Tuple[float, List[Dict[str, Any]]]:
    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key:
        raise RuntimeError(
            "GEMINI_API_KEY tidak ditemukan. Taruh GEMINI_API_KEY=... di file .env atau environment variable."
        )

    model_name = model or "gemini-2.5-flash-preview-tts"
    voice_name = voice or "Puck"
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={api_key}"

    prompt_text = f"{style_prompt.strip()}\n\n{text}" if style_prompt.strip() else text
    payload = json.dumps(
        {
            "contents": [{"parts": [{"text": prompt_text}]}],
            "generationConfig": {
                "responseModalities": ["AUDIO"],
                "speechConfig": {
                    "voiceConfig": {
                        "prebuiltVoiceConfig": {"voiceName": voice_name}
                    }
                },
            },
        }
    ).encode("utf-8")

    data: Optional[Dict[str, Any]] = None
    last_err: Optional[Exception] = None
    for attempt in range(4):
        req = urllib.request.Request(
            url,
            data=payload,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=90) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            last_err = None
            break
        except urllib.error.HTTPError as e:
            last_err = e
            body = e.read().decode("utf-8", errors="ignore")
            if e.code == 429 and attempt < 3:
                wait_s = 15 * (attempt + 1)
                print(f"[gemini] Rate limited (429), retrying in {wait_s}s...")
                time.sleep(wait_s)
                continue
            raise RuntimeError(f"Gemini TTS HTTP {e.code}: {body[:400]}") from e
        except Exception as e:
            last_err = e
            if attempt < 3:
                time.sleep(3 * (attempt + 1))
                continue
            raise

    if data is None:
        raise RuntimeError(f"Gemini TTS failed: {last_err}")

    part = data["candidates"][0]["content"]["parts"][0]["inlineData"]
    pcm_bytes = base64.b64decode(part["data"])
    wav_path = out_path.with_suffix(".wav")
    with wave.open(str(wav_path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(24000)
        wf.writeframes(pcm_bytes)

    if out_path.suffix.lower() == ".mp3":
        subprocess.check_call(
            ["ffmpeg", "-y", "-v", "error", "-i", str(wav_path), str(out_path)]
        )
        wav_path.unlink(missing_ok=True)
        final_path = out_path
    else:
        final_path = wav_path

    duration_sec = probe_duration_sec(final_path)
    words = proportional_word_timings(text, duration_sec, fps)
    return duration_sec, words


def find_silence_midpoints_sec(
    wav_path: Path, min_silence_sec: float = 0.25
) -> List[Tuple[float, float]]:
    """Detect silence (midpoint_sec, duration_sec) pairs in a 16-bit mono WAV."""
    import struct

    with wave.open(str(wav_path), "rb") as wf:
        sr = wf.getframerate()
        n_frames = wf.getnframes()
        raw = wf.readframes(n_frames)
    samples = struct.unpack(f"<{n_frames}h", raw)

    win = int(sr * 0.02)  # 20ms window
    rms_vals: List[float] = []
    for i in range(0, len(samples), win):
        chunk = samples[i : i + win]
        if not chunk:
            continue
        rms = math.sqrt(sum(s * s for s in chunk) / len(chunk))
        rms_vals.append(rms)

    if not rms_vals:
        return []
    peak = max(rms_vals)
    thresh = max(180.0, peak * 0.035)

    mids: List[Tuple[float, float]] = []
    in_sil = False
    sil_start = 0
    for idx, r in enumerate(rms_vals):
        if r < thresh:
            if not in_sil:
                in_sil = True
                sil_start = idx
        else:
            if in_sil:
                dur = (idx - sil_start) * 0.02
                if dur >= min_silence_sec:
                    mid = ((sil_start + idx) / 2.0) * 0.02
                    mids.append((mid, dur))
                in_sil = False
    return mids


def synth_gemini_single_pass(
    scenes: List[Dict[str, Any]],
    voice: str,
    model: str,
    style_prompt: str,
    out_dir: Path,
    fps: int,
    padding_frames: int,
) -> List[Dict[str, Any]]:
    """
    Generate ALL voiced scenes in ONE single Gemini TTS call for 100% consistent
    timbre/energy, then slice cleanly at silence boundaries nearest to each scene.
    """
    voiced_indices = [
        i for i, s in enumerate(scenes) if (s.get("narration") or "").strip()
    ]
    full_text = "\n\n".join(
        (scenes[i].get("narration") or "").strip() for i in voiced_indices
    )
    master_wav = out_dir / "_master_gemini.wav"
    print(f"[gemini-single-pass] Generating unified audio for {len(voiced_indices)} scenes in 1 API call...")
    total_dur, _ = synth_gemini_tts(
        full_text, voice, model, master_wav, fps, style_prompt=style_prompt
    )
    print(f"[gemini-single-pass] Master audio ready: {total_dur:.2f}s")

    # Compute target cumulative cut times based on character weights
    weights = [
        max(10, len((scenes[i].get("narration") or "").strip()))
        for i in voiced_indices
    ]
    total_w = sum(weights)
    mids = find_silence_midpoints_sec(master_wav, min_silence_sec=0.22)

    cuts: List[float] = [0.0]
    cum = 0
    for k in range(len(voiced_indices) - 1):
        cum += weights[k]
        target = (cum / total_w) * total_dur
        # Prefer longer paragraph pauses (>= 0.55s) near the target cut time
        valid_mids = [
            (m, d) for (m, d) in mids if m > cuts[-1] + 1.0 and m < total_dur - 1.0
        ]
        if valid_mids:
            near_para = [
                (m, d) for (m, d) in valid_mids if d >= 0.55 and abs(m - target) <= 4.0
            ]
            pool = near_para if near_para else valid_mids
            best_m, _ = min(pool, key=lambda item: abs(item[0] - target) - item[1] * 2.0)
            cut_t = best_m if abs(best_m - target) <= 4.0 else target
        else:
            cut_t = target
        cuts.append(cut_t)
    cuts.append(total_dur)

    scenes_out: List[Dict[str, Any]] = []
    frame_cursor = 0
    v_ptr = 0

    for idx, scene in enumerate(scenes, start=1):
        scene_id = scene.get("id") or f"scene_{idx:02d}"
        narration = (scene.get("narration") or "").strip()
        if not narration:
            duration_sec = float(scene.get("durationSec", 4.0))
            duration_frames = max(1, int(math.ceil(duration_sec * fps)))
            scenes_out.append(
                {
                    "id": scene_id,
                    "audioFile": None,
                    "narration": "",
                    "durationSec": round(duration_sec, 3),
                    "paddingFrames": 0,
                    "startFrame": frame_cursor,
                    "durationFrames": duration_frames,
                    "words": [],
                }
            )
            frame_cursor += duration_frames
            continue

        t_start = cuts[v_ptr]
        t_end = cuts[v_ptr + 1]
        v_ptr += 1

        out_mp3 = out_dir / f"{scene_id}.mp3"
        subprocess.check_call(
            [
                "ffmpeg",
                "-y",
                "-v",
                "error",
                "-i",
                str(master_wav),
                "-ss",
                f"{t_start:.3f}",
                "-to",
                f"{t_end:.3f}",
                "-c:a",
                "libmp3lame",
                "-q:a",
                "2",
                str(out_mp3),
            ]
        )
        duration_sec = probe_duration_sec(out_mp3)
        words = proportional_word_timings(narration, duration_sec, fps)
        duration_frames = int(math.ceil(duration_sec * fps)) + padding_frames
        scenes_out.append(
            {
                "id": scene_id,
                "audioFile": f"audio/{scene_id}.mp3",
                "narration": narration,
                "durationSec": round(duration_sec, 3),
                "paddingFrames": padding_frames,
                "startFrame": frame_cursor,
                "durationFrames": duration_frames,
                "words": words,
            }
        )
        frame_cursor += duration_frames
        print(
            f"[gemini-single-pass] {scene_id}: {duration_sec:.2f}s ({duration_frames} frames, {len(words)} words)"
        )

    master_wav.unlink(missing_ok=True)
    return scenes_out


def load_custom_audio(
    scene_id: str, text: str, out_dir: Path, fps: int
) -> Tuple[str, float, List[Dict[str, Any]]]:
    for ext in (".mp3", ".wav", ".m4a", ".ogg"):
        candidate = out_dir / f"{scene_id}{ext}"
        if candidate.exists():
            duration_sec = probe_duration_sec(candidate)
            words = proportional_word_timings(text, duration_sec, fps)
            return f"audio/{candidate.name}", duration_sec, words
    raise FileNotFoundError(
        f"Custom audio file not found for {scene_id} in {out_dir} (expected .mp3/.wav/.m4a/.ogg)"
    )


NATIVE_TIMING = {"edge", "elevenlabs"}
LINE_SR = 24000
VOICE_LUFS: Optional[float] = -18.0  # set from --voice-lufs; None disables leveling


def measure_lufs(path: Path) -> Optional[float]:
    r = subprocess.run(
        ["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-af", "ebur128", "-f", "null", "-"],
        capture_output=True,
        text=True,
    )
    lines = [l for l in r.stderr.splitlines() if l.strip().startswith("I:")]
    try:
        return float(lines[-1].split()[1]) if lines else None
    except ValueError:
        return None


def level_audio(path: Path) -> None:
    """Bring a voice file to VOICE_LUFS so scenes and speakers sound equally loud."""
    if VOICE_LUFS is None or not path.is_file():
        return
    lufs = measure_lufs(path)
    if lufs is None or lufs < -60:
        return
    gain = VOICE_LUFS - lufs
    if abs(gain) < 0.5:
        return
    tmp = path.with_name(path.stem + ".lvl" + path.suffix)
    subprocess.check_call(
        ["ffmpeg", "-y", "-v", "error", "-i", str(path), "-af", f"volume={gain:.2f}dB,alimiter=limit=0.89", str(tmp)]
    )
    tmp.replace(path)


async def synth_any(
    provider: str,
    text: str,
    voice: str,
    rate: str,
    model: str,
    out_path: Path,
    fps: int,
    style_prompt: str = "",
    voice_settings: Optional[Dict[str, Any]] = None,
) -> Tuple[float, List[Dict[str, Any]]]:
    """One utterance with any provider (custom provider is not supported here)."""
    if provider == "edge":
        return await synth_edge_tts(text, voice, rate, out_path, fps)
    if provider == "openai":
        return synth_openai_tts(text, voice, model, out_path, fps)
    if provider == "elevenlabs":
        return synth_elevenlabs_tts(text, voice, model, out_path, fps, voice_settings=voice_settings)
    if provider == "gemini":
        return synth_gemini_tts(text, voice, model, out_path, fps, style_prompt=style_prompt)
    raise ValueError(f"Provider {provider} cannot synthesize dialogue lines")


def decode_pcm16(path: Path) -> bytes:
    return subprocess.check_output(
        ["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(LINE_SR), "-f", "s16le", "-"]
    )


async def synth_dialogue_scene(
    scene: Dict[str, Any],
    scene_id: str,
    provider: str,
    voices: Dict[str, str],
    default_voice: str,
    rate: str,
    model: str,
    fps: int,
    out_audio: Path,
    style_prompt: str,
    speaker_styles: Dict[str, str],
    gap_frames: int,
    delay_sec: float,
    default_voice_settings: Optional[Dict[str, Any]] = None,
    speaker_voice_settings: Optional[Dict[str, Dict[str, Any]]] = None,
) -> Tuple[float, List[Dict[str, Any]], List[Dict[str, Any]]]:
    """Synthesize each line with its speaker's voice, join them, return (duration, words, lines)."""
    pcm = bytearray()
    words_out: List[Dict[str, Any]] = []
    lines_out: List[Dict[str, Any]] = []
    lines = scene.get("lines") or []
    for li, line in enumerate(lines):
        text = (line.get("text") or "").strip()
        speaker = line.get("speaker") or "narrator"
        if not text:
            continue
        voice = line.get("voice") or voices.get(speaker) or default_voice
        prompt = line.get("stylePrompt") or speaker_styles.get(speaker) or style_prompt
        vs: Dict[str, Any] = {}
        if default_voice_settings:
            vs.update(default_voice_settings)
        if speaker_voice_settings and speaker in speaker_voice_settings:
            vs.update(speaker_voice_settings[speaker])
        if isinstance(line.get("voiceSettings"), dict):
            vs.update(line["voiceSettings"])
        tmp = out_audio.with_name(f"{scene_id}__line{li:02d}.mp3")
        _, words = await synth_any(provider, text, voice, rate, model, tmp, fps, prompt, voice_settings=vs or None)
        level_audio(tmp)  # equal loudness per speaker before joining
        line_pcm = decode_pcm16(tmp)
        tmp.unlink(missing_ok=True)
        # Optional comedic pause before this line: pauseBefore (sec) or gapFrames (frames)
        if line.get("pauseBefore") is not None:
            pre_sec = max(0.0, float(line["pauseBefore"]))
            pcm.extend(b"\x00\x00" * int(round(LINE_SR * pre_sec)))
        elif pcm:
            gf = int(line["gapFrames"]) if line.get("gapFrames") is not None else gap_frames
            pcm.extend(b"\x00\x00" * int(round(LINE_SR * max(0, gf) / fps)))
        offset_sec = len(pcm) / 2 / LINE_SR
        pcm.extend(line_pcm)
        end_sec = len(pcm) / 2 / LINE_SR
        for w in words:
            st = round(w["startSec"] + offset_sec, 3)
            en = round(w["endSec"] + offset_sec, 3)
            words_out.append(
                {
                    "text": w["text"],
                    "startSec": st,
                    "endSec": en,
                    "startFrame": int(round(st * fps)),
                    "endFrame": max(int(round(st * fps)) + 1, int(round(en * fps))),
                    "speaker": speaker,
                    "line": li,
                }
            )
        lines_out.append(
            {
                "speaker": speaker,
                "text": text,
                "startFrame": int(round(offset_sec * fps)),
                "endFrame": int(round(end_sec * fps)),
            }
        )
        print(f"  [{provider}] {scene_id} line {li} ({speaker}, {voice}): {end_sec - offset_sec:.2f}s")
        if delay_sec > 0 and li < len(lines) - 1:
            time.sleep(delay_sec)
    # Add a clean 150ms silence tail so MP3 framing never clips the final syllable
    pcm.extend(b"\x00\x00" * int(round(LINE_SR * 0.15)))
    wav_path = out_audio.with_suffix(".joined.wav")
    with wave.open(str(wav_path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(LINE_SR)
        wf.writeframes(bytes(pcm))
    subprocess.check_call(["ffmpeg", "-y", "-v", "error", "-i", str(wav_path), str(out_audio)])
    wav_path.unlink(missing_ok=True)
    return probe_duration_sec(out_audio), words_out, lines_out


def run_analysis(timeline_path: Path, enabled: bool) -> None:
    if not enabled:
        return
    try:
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        from analyze_audio import analyze_timeline

        for r in analyze_timeline(timeline_path, "auto", True):
            tag = f"re-timed (mean shift {r.get('meanShift')}f)" if r.get("retimed") else "envelope only"
            print(f"[analyze] {r.get('id')}: {r.get('segments', 0)} speech segments, {tag}")
    except Exception as e:  # analysis must never break TTS output
        print(f"[analyze] skipped: {e}")


async def run(args: argparse.Namespace) -> None:
    global VOICE_LUFS
    VOICE_LUFS = None if args.no_level else float(args.voice_lufs)
    storyboard_path = Path(args.storyboard)
    load_dotenv_files(storyboard_path)
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    storyboard = json.loads(storyboard_path.read_text(encoding="utf-8"))
    fps = int(args.fps or storyboard.get("fps", 30))
    provider = (args.provider or storyboard.get("ttsProvider") or "edge").lower()
    voice = args.voice or storyboard.get("voice") or (
        "Puck" if provider == "gemini" else "id-ID-ArdiNeural"
    )
    rate = args.rate or storyboard.get("rate") or "+0%"
    model = args.model or storyboard.get("ttsModel") or ""
    global ELEVEN_KEY_GROUP, ELEVEN_KEY_ENV
    ELEVEN_KEY_GROUP = (storyboard.get("ttsKeyGroup") or os.environ.get("TTS_KEY_GROUP") or "").strip() or None
    ELEVEN_KEY_ENV = (storyboard.get("ttsKeyEnv") or os.environ.get("TTS_KEY_ENV") or "").strip() or None
    global_style_prompt = storyboard.get("ttsStylePrompt") or ""
    padding_frames = int(storyboard.get("paddingFrames", args.padding_frames))
    delay_sec = float(
        args.delay if args.delay is not None else (4.0 if provider == "gemini" else 0.0)
    )

    scenes_list = storyboard.get("scenes", [])
    if provider == "gemini" and args.single_pass:
        scenes_out = synth_gemini_single_pass(
            scenes_list,
            voice=voice,
            model=model,
            style_prompt=global_style_prompt,
            out_dir=out_dir,
            fps=fps,
            padding_frames=padding_frames,
        )
        frame_cursor = sum(s["durationFrames"] for s in scenes_out)
        timeline = {
            "fps": fps,
            "provider": provider,
            "voice": voice,
            "totalDurationSec": round(frame_cursor / fps, 3),
            "totalFrames": frame_cursor,
            "scenes": scenes_out,
        }
        timeline_path = out_dir / "timeline.json"
        timeline_path.write_text(json.dumps(timeline, indent=2, ensure_ascii=False), encoding="utf-8")
        print(f"Saved timeline -> {timeline_path} ({frame_cursor} frames / {timeline['totalDurationSec']}s)")
        run_analysis(timeline_path, not args.no_analyze)
        return

    scenes_out: List[Dict[str, Any]] = []
    frame_cursor = 0
    total_scenes = len(scenes_list)
    # --reuse: keep the audio of scenes whose narration, voice and provider did not change
    prev_scenes: Dict[str, Dict[str, Any]] = {}
    prev_tl_path = out_dir / "timeline.json"
    if getattr(args, "reuse", False) and prev_tl_path.exists():
        try:
            prev_tl = json.loads(prev_tl_path.read_text(encoding="utf-8"))
            if prev_tl.get("provider") == provider and prev_tl.get("voice") == voice:
                prev_scenes = {s.get("id"): s for s in prev_tl.get("scenes", [])}
        except Exception as e:  # noqa: BLE001
            print(f"[reuse] could not read previous timeline: {e}")
    voices: Dict[str, str] = storyboard.get("voices") or {}
    speaker_styles: Dict[str, str] = storyboard.get("speakerStyles") or {}
    default_vs: Optional[Dict[str, Any]] = storyboard.get("ttsVoiceSettings") or None
    speaker_vs: Dict[str, Dict[str, Any]] = storyboard.get("speakerVoiceSettings") or {}
    default_gap_frames = int(storyboard.get("lineGapFrames", args.line_gap_frames))

    for idx, scene in enumerate(scenes_list, start=1):
        scene_id = scene.get("id") or f"scene_{idx:02d}"
        dialogue = [ln for ln in (scene.get("lines") or []) if (ln.get("text") or "").strip()]
        narration = (scene.get("narration") or "").strip()
        if dialogue and not narration:
            narration = " ".join(ln["text"].strip() for ln in dialogue)
        style_prompt = scene.get("stylePrompt") or global_style_prompt

        if not narration:
            duration_sec = float(scene.get("durationSec", 4.0))
            duration_frames = max(1, int(math.ceil(duration_sec * fps)))
            scenes_out.append(
                {
                    "id": scene_id,
                    "audioFile": None,
                    "narration": "",
                    "durationSec": round(duration_sec, 3),
                    "paddingFrames": 0,
                    "startFrame": frame_cursor,
                    "durationFrames": duration_frames,
                    "words": [],
                }
            )
            frame_cursor += duration_frames
            print(f"[silent] {scene_id}: {duration_sec:.2f}s ({duration_frames} frames)")
            continue

        out_audio = out_dir / f"{scene_id}.mp3"
        audio_rel = f"audio/{scene_id}.mp3"

        prev = prev_scenes.get(scene_id)
        if (
            prev
            and not dialogue
            and (prev.get("narration") or "").strip() == narration
            and prev.get("audioFile") == audio_rel
            and out_audio.exists()
        ):
            reused = dict(prev)
            reused["startFrame"] = frame_cursor
            reused["paddingFrames"] = padding_frames
            reused["durationFrames"] = int(math.ceil(float(prev["durationSec"]) * fps)) + padding_frames
            scenes_out.append(reused)
            frame_cursor += reused["durationFrames"]
            print(f"[reuse] {scene_id}: narration unchanged, kept {audio_rel} ({reused['durationFrames']} frames)")
            continue

        lines_meta: List[Dict[str, Any]] = []
        if dialogue and provider != "custom":
            duration_sec, words, lines_meta = await synth_dialogue_scene(
                scene, scene_id, provider, voices, voice, rate, model, fps, out_audio,
                style_prompt, speaker_styles, default_gap_frames,
                delay_sec if provider == "gemini" else 0.0,
                default_voice_settings=default_vs,
                speaker_voice_settings=speaker_vs,
            )
        elif provider == "edge":
            duration_sec, words = await synth_edge_tts(
                narration, voice, rate, out_audio, fps
            )
        elif provider == "openai":
            duration_sec, words = synth_openai_tts(
                narration, voice, model, out_audio, fps
            )
        elif provider == "elevenlabs":
            scene_vs = dict(default_vs or {})
            if isinstance(scene.get("voiceSettings"), dict):
                scene_vs.update(scene["voiceSettings"])
            duration_sec, words = synth_elevenlabs_tts(
                narration, voice, model, out_audio, fps, voice_settings=scene_vs or None
            )
        elif provider == "gemini":
            duration_sec, words = synth_gemini_tts(
                narration, voice, model, out_audio, fps, style_prompt=style_prompt
            )
        elif provider == "custom":
            audio_rel, duration_sec, words = load_custom_audio(
                scene_id, narration, out_dir, fps
            )
        else:
            raise ValueError(f"Unsupported TTS provider: {provider}")

        if not lines_meta and provider != "custom":
            level_audio(out_audio)
        duration_frames = int(math.ceil(duration_sec * fps)) + padding_frames
        scene_out: Dict[str, Any] = {
            "id": scene_id,
            "audioFile": audio_rel,
            "narration": narration,
            "durationSec": round(duration_sec, 3),
            "paddingFrames": padding_frames,
            "startFrame": frame_cursor,
            "durationFrames": duration_frames,
            "wordTiming": "native" if provider in NATIVE_TIMING else "estimated",
            "words": words,
        }
        if lines_meta:
            scene_out["lines"] = lines_meta
        scenes_out.append(scene_out)
        frame_cursor += duration_frames
        print(
            f"[{provider}] {scene_id}: {duration_sec:.2f}s ({duration_frames} frames, {len(words)} words)"
        )
        if delay_sec > 0 and idx < total_scenes:
            time.sleep(delay_sec)

    timeline = {
        "fps": fps,
        "provider": provider,
        "voice": voice,
        "totalDurationSec": round(frame_cursor / fps, 3),
        "totalFrames": frame_cursor,
        "scenes": scenes_out,
    }
    timeline_path = out_dir / "timeline.json"
    timeline_path.write_text(json.dumps(timeline, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Saved timeline -> {timeline_path} ({frame_cursor} frames / {timeline['totalDurationSec']}s)")
    run_analysis(timeline_path, not args.no_analyze)


def main() -> None:
    parser = argparse.ArgumentParser(description="Model-agnostic TTS & timeline generator")
    parser.add_argument("--storyboard", required=True, help="Path to storyboard.json")
    parser.add_argument("--out-dir", required=True, help="Output directory for audio & timeline.json")
    parser.add_argument(
        "--provider",
        choices=["edge", "openai", "elevenlabs", "gemini", "custom"],
        default=None,
        help="TTS engine to use (default: edge)",
    )
    parser.add_argument("--voice", default=None, help="Voice name or ID")
    parser.add_argument("--rate", default=None, help="Speech rate for edge-tts, e.g. '+5%'")
    parser.add_argument("--model", default=None, help="Optional model override")
    parser.add_argument("--fps", type=int, default=30, help="Video FPS (default: 30)")
    parser.add_argument(
        "--padding-frames",
        type=int,
        default=6,
        help="Breathing pause frames appended after each voiced scene (default: 6)",
    )
    parser.add_argument(
        "--delay",
        type=float,
        default=None,
        help="Delay in seconds between requests (defaults to 4.0s for gemini free-tier safety)",
    )
    parser.add_argument(
        "--single-pass",
        action="store_true",
        help="For Gemini TTS: generate all scenes in 1 single API call and slice at silences for 100%% voice consistency",
    )
    parser.add_argument(
        "--line-gap-frames",
        type=int,
        default=6,
        help="Silence between dialogue lines inside one scene (default: 6)",
    )
    parser.add_argument(
        "--voice-lufs",
        type=float,
        default=-18.0,
        help="Level every scene / dialogue line to this loudness (default -18 LUFS)",
    )
    parser.add_argument("--no-level", action="store_true", help="Keep provider loudness as-is")
    parser.add_argument(
        "--reuse",
        action="store_true",
        help="Keep existing audio for scenes whose narration, voice and provider are unchanged (saves TTS credits)",
    )
    parser.add_argument(
        "--no-analyze",
        action="store_true",
        help="Skip analyze_audio.py (lip-sync envelope + word re-timing)",
    )
    args = parser.parse_args()
    asyncio.run(run(args))


if __name__ == "__main__":
    main()
