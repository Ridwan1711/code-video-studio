#!/usr/bin/env python3
"""
Audio analysis for Code Video Studio timelines.

1. Lip-sync envelope: per-frame loudness (0-100) for every voiced scene, stored
   as `envelope` in timeline.json. The kit's Stickman/Actor uses it to open
   the mouth exactly as loud as the voice.
2. Word re-timing: providers without native word timestamps (gemini, openai,
   custom) only get *estimated* word frames. This script detects the real
   speech segments (pauses) in the audio and re-distributes the words over
   them (dynamic programming that prefers breaking at punctuation, weights by
   syllables). Cues like cue("dua puluh juta") then land on the real word.

Usage:
  python .agents/skills/code-video-studio/scripts/analyze_audio.py \
      --timeline projects/<slug>/public/audio/timeline.json

  --retime auto|always|never   (auto = only estimated timings; default auto)
  --no-envelope                skip the envelope
  --dry-run                    print the report, do not write

The first run keeps a backup as timeline.raw.json next to timeline.json.
generate_tts.py runs this automatically at the end.
"""

import argparse
import json
import re
import shutil
import subprocess
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

try:
    import numpy as np
except ImportError:  # pragma: no cover
    np = None

SR = 16000
NATIVE_PROVIDERS = {"edge", "elevenlabs"}


# --------------------------------------------------------------------------- audio


def decode_mono(path: Path):
    """Decode any audio file to mono float samples at SR using ffmpeg."""
    raw = subprocess.check_output(
        ["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(SR), "-f", "s16le", "-"]
    )
    if np is not None:
        return np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    import array

    a = array.array("h")
    a.frombytes(raw)
    return [v / 32768.0 for v in a]


def frame_rms(samples, fps: int, n_frames: int) -> List[float]:
    win = SR / fps
    out = []
    n = len(samples)
    for i in range(n_frames):
        a = int(i * win)
        b = min(n, int((i + 1) * win))
        if b <= a:
            out.append(0.0)
            continue
        if np is not None:
            seg = samples[a:b]
            out.append(float(np.sqrt(np.mean(seg * seg))))
        else:
            seg = samples[a:b]
            out.append((sum(v * v for v in seg) / len(seg)) ** 0.5)
    return out


def percentile(values: List[float], p: float) -> float:
    if not values:
        return 0.0
    s = sorted(values)
    k = min(len(s) - 1, max(0, int(round((p / 100.0) * (len(s) - 1)))))
    return s[k]


def make_envelope(rms: List[float]) -> List[int]:
    """0-100 loudness per frame: fast attack, short release (mouths close quickly)."""
    voiced = [v for v in rms if v > 1e-4]
    ref = percentile(voiced, 95) or 1.0
    env: List[int] = []
    prev = 0.0
    for v in rms:
        x = min(1.0, v / ref)
        x = x ** 0.8  # lift quiet syllables a bit
        prev = x if x > prev else prev * 0.45 + x * 0.55
        env.append(int(round(prev * 100)))
    return env


def speech_segments(rms: List[float], fps: int, min_sil: Optional[int] = None, min_seg: int = 3) -> List[Tuple[int, int]]:
    """[start, end) frame spans of speech, separated by real pauses."""
    if not rms:
        return []
    voiced_vals = [v for v in rms if v > 1e-4]
    ref = percentile(voiced_vals, 95)
    floor = percentile(rms, 10)
    th = max(ref * 0.10, floor * 3, 1e-3)
    min_sil = min_sil if min_sil is not None else max(4, int(round(fps * 0.16)))
    voiced = [v > th for v in rms]
    segs: List[List[int]] = []
    i = 0
    n = len(voiced)
    while i < n:
        if voiced[i]:
            j = i
            while j < n and voiced[j]:
                j += 1
            segs.append([i, j])
            i = j
        else:
            i += 1
    merged: List[List[int]] = []
    for s in segs:
        if merged and s[0] - merged[-1][1] < min_sil:
            merged[-1][1] = s[1]
        else:
            merged.append(s)
    # drop blips (breaths / clicks) shorter than min_seg
    merged = [s for s in merged if s[1] - s[0] >= min_seg]
    # Pre-roll: quiet consonant onsets start before the energy rises.
    # Measured against edge-tts native timestamps: ~0.1s cuts mean error 3.5f -> 2.3f.
    pre = max(1, int(round(fps * 0.1)))
    out: List[Tuple[int, int]] = []
    for a, b in merged:
        lo = out[-1][1] if out else 0
        out.append((max(lo, a - pre), b))
    return out


# --------------------------------------------------------------------------- text


def syllables(word: str) -> float:
    w = word.lower()
    digits = re.sub(r"\D", "", w)
    if digits:
        return 2.0 * len(digits) + 1.0
    core = re.sub(r"[^a-zà-ÿ]", "", w)
    groups = re.findall(r"[aiueoyàáâäèéêëìíîïòóôöùúûü]+", core)
    return float(max(1, len(groups)))


def break_strength(word: str) -> float:
    """0 = clause end (free to break), 0.25 = comma, 1 = mid-clause."""
    t = word.rstrip("\"')”’")
    if re.search(r"[.!?…]$", t):
        return 0.0
    if re.search(r"[,;:—–-]$", t):
        return 0.25
    return 1.0


def align_words(words: List[Dict[str, Any]], segs: List[Tuple[int, int]]) -> Optional[List[Tuple[int, int]]]:
    """Assign contiguous word blocks to speech segments; return (startFrame, endFrame) per word."""
    n = len(words)
    m = len(segs)
    if n == 0 or m == 0:
        return None
    w = [syllables(x["text"]) for x in words]
    prefix = [0.0]
    for v in w:
        prefix.append(prefix[-1] + v)
    durs = [b - a for a, b in segs]
    rate = sum(durs) / prefix[-1]
    INF = float("inf")
    EMPTY = 2.5  # cost of a segment that gets no words (breath / noise)

    # dp[j][i]: first j segments consumed, first i words assigned
    dp = [[INF] * (n + 1) for _ in range(m + 1)]
    back: List[List[Optional[Tuple[int, int]]]] = [[None] * (n + 1) for _ in range(m + 1)]
    dp[0][0] = 0.0
    for j in range(1, m + 1):
        d = durs[j - 1]
        for i in range(0, n + 1):
            # empty segment
            if dp[j - 1][i] + EMPTY * min(1.0, d / 15.0) < dp[j][i]:
                dp[j][i] = dp[j - 1][i] + EMPTY * min(1.0, d / 15.0)
                back[j][i] = (i, 0)
            for k in range(0, i):
                if dp[j - 1][k] == INF:
                    continue
                expect = rate * (prefix[i] - prefix[k])
                fit = ((d - expect) / max(1.0, d + expect)) ** 2 * 6.0
                brk = 0.0 if i == n else break_strength(words[i - 1]["text"]) * 1.2
                c = dp[j - 1][k] + fit + brk
                if c < dp[j][i]:
                    dp[j][i] = c
                    back[j][i] = (k, 1)
    if dp[m][n] == INF:
        return None
    # backtrack
    blocks: List[Tuple[int, int, int]] = []  # (segment index, word from, word to)
    j, i = m, n
    while j > 0:
        k, used = back[j][i]  # type: ignore[misc]
        if used:
            blocks.append((j - 1, k, i))
        i = k
        j -= 1
    blocks.reverse()
    out: List[Tuple[int, int]] = [(0, 1)] * n
    for seg_idx, a, b in blocks:
        s0, s1 = segs[seg_idx]
        total = prefix[b] - prefix[a]
        cursor = float(s0)
        span = s1 - s0
        for t in range(a, b):
            share = span * (w[t] / total)
            st = int(round(cursor))
            en = max(st + 1, int(round(cursor + share)) - 1)
            out[t] = (st, en)
            cursor += share
    return out


def snap_to_valleys(times: List[Tuple[int, int]], rms: List[float], radius: int = 4) -> List[Tuple[int, int]]:
    """Move each word start (inside a continuous stretch of speech) to the quietest frame nearby."""
    out = list(times)
    for t in range(1, len(out)):
        prev_st, prev_en = out[t - 1]
        st, en = out[t]
        if st - prev_en > 1:  # already separated by a pause
            continue
        lo = max(prev_st + 2, st - radius)
        hi = min(en - 1, st + radius)
        if hi <= lo or hi >= len(rms):
            continue
        best = min(range(lo, hi + 1), key=lambda f: rms[f])
        out[t - 1] = (prev_st, max(prev_st + 1, best - 1))
        out[t] = (best, max(best + 1, en))
    return out


# --------------------------------------------------------------------------- timeline


def analyze_scene(
    scene: Dict[str, Any], public_dir: Path, fps: int, retime: bool, envelope: bool, valleys: bool = False
) -> Dict[str, Any]:
    info: Dict[str, Any] = {"id": scene.get("id"), "retimed": False}
    audio = scene.get("audioFile")
    if not audio:
        return info
    path = public_dir / audio
    if not path.is_file():
        info["error"] = f"missing audio {path}"
        return info
    samples = decode_mono(path)
    n_frames = int(scene.get("durationFrames") or 0)
    rms = frame_rms(samples, fps, n_frames)
    if envelope:
        scene["envelope"] = make_envelope(rms)
    segs = speech_segments(rms, fps)
    info["segments"] = len(segs)
    words = scene.get("words") or []
    if retime and words and segs:
        lines = scene.get("lines") or []
        new_times: List[Optional[Tuple[int, int]]] = [None] * len(words)
        groups: List[Tuple[List[int], Tuple[int, int]]] = []
        if lines and all("startFrame" in ln and "endFrame" in ln for ln in lines):
            for li, ln in enumerate(lines):
                idx = [k for k, wd in enumerate(words) if wd.get("line") == li]
                groups.append((idx, (int(ln["startFrame"]), int(ln["endFrame"]) + 1)))
        else:
            groups.append((list(range(len(words))), (0, n_frames)))
        for idx, (lo, hi) in groups:
            if not idx:
                continue
            gsegs = [(max(a, lo), min(b, hi)) for a, b in segs if b > lo and a < hi]
            gsegs = [s for s in gsegs if s[1] - s[0] >= 2]
            res = align_words([words[k] for k in idx], gsegs)
            if res and valleys:
                res = snap_to_valleys(res, rms)
            if res:
                for k, t in zip(idx, res):
                    new_times[k] = t
        if all(t is not None for t in new_times):
            shift = []
            for wd, t in zip(words, new_times):
                st, en = t  # type: ignore[misc]
                shift.append(abs(st - int(wd.get("startFrame", st))))
                wd["startFrame"] = st
                wd["endFrame"] = en
                wd["startSec"] = round(st / fps, 3)
                wd["endSec"] = round((en + 1) / fps, 3)
            scene["wordTiming"] = "aligned"
            info["retimed"] = True
            info["meanShift"] = round(sum(shift) / len(shift), 1)
            info["maxShift"] = max(shift)
    return info


def analyze_timeline(timeline_path: Path, retime: str = "auto", envelope: bool = True, dry_run: bool = False) -> List[Dict[str, Any]]:
    timeline_path = Path(timeline_path)
    tl = json.loads(timeline_path.read_text(encoding="utf-8"))
    fps = int(tl.get("fps", 30))
    public_dir = timeline_path.parent.parent
    provider = (tl.get("provider") or "").lower()
    report = []
    for scene in tl.get("scenes", []):
        timing = scene.get("wordTiming")
        if retime == "always":
            do_retime = True
        elif retime == "never":
            do_retime = False
        else:
            do_retime = timing != "native" and (timing == "estimated" or provider not in NATIVE_PROVIDERS)
        report.append(analyze_scene(scene, public_dir, fps, do_retime, envelope))
    if not dry_run:
        raw = timeline_path.with_name("timeline.raw.json")
        if not raw.exists():
            shutil.copyfile(timeline_path, raw)
        tl["analyzed"] = {"envelope": envelope, "retime": retime}
        timeline_path.write_text(json.dumps(tl, indent=2, ensure_ascii=False), encoding="utf-8")
    return report


def main() -> None:
    ap = argparse.ArgumentParser(description="Lip-sync envelope + word re-timing for timeline.json")
    ap.add_argument("--timeline", required=True)
    ap.add_argument("--retime", choices=["auto", "always", "never"], default="auto")
    ap.add_argument("--no-envelope", action="store_true")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    rep = analyze_timeline(Path(a.timeline), a.retime, not a.no_envelope, a.dry_run)
    for r in rep:
        if r.get("error"):
            print(f"[analyze] {r['id']}: {r['error']}")
        elif r.get("retimed"):
            print(f"[analyze] {r['id']}: {r['segments']} speech segments, words re-timed (mean shift {r['meanShift']}f, max {r['maxShift']}f)")
        else:
            print(f"[analyze] {r['id']}: {r.get('segments', 0)} speech segments, timings kept")
    print("[analyze] dry run, nothing written" if a.dry_run else f"[analyze] updated {a.timeline}")


if __name__ == "__main__":
    main()
