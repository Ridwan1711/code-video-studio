#!/usr/bin/env python3
"""Melody spec (JSON) -> backing track + guide melody + syllable timings. Deterministic, numpy only, no credits.

Spec:
{ "title": "...", "bpm": 96, "fps": 30, "chords": ["C","Am","F","G"],      # one chord per bar, cycled
  "lead_in_beats": 4,                                                       # silence/count-in before the first note
  "lines": [ { "notes": [["E4", 1, "Ta"], ["G4", 1, "ngan "], ["R", 1], ...] } ] }
Note = [pitch, beats, syllable]. pitch "C4".."B5" with # or b, or "R" (rest, no syllable).
A syllable ending in a space ends a word ("ngan "). Child range is C4..D5 (kids_check.py warns outside it).

Outputs in --out-dir:
  instrumental.mp3  (--stems) backing only (soft kick, shaker, bass, plucked chords)
  guide.mp3         (--stems) the melody alone (soft bell-like "la"), for pitch reference / TTS chant alignment
  song.mp3          instrumental + guide, ready as scene audio (karaoke: kids can follow the tune)
  timings.json      lines -> syllables with startFrame/endFrame (local to the song), for BouncingBallLyrics
With --timeline <project>/public/audio/timeline.json a one-scene timeline is written (audioFile = audio/song.mp3).
Vocals: fit TTS chant clips into the line windows with fit_vocal.py, then mix (see SKILL.md).
"""
import argparse, json, math, re, subprocess, sys, wave
from pathlib import Path
import numpy as np

SR = 44100
NOTE = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def midi(p):
    m = re.fullmatch(r"([A-G])([#b]?)(\d)", p)
    if not m:
        raise ValueError(f"bad pitch '{p}'")
    n = NOTE[m.group(1)] + (1 if m.group(2) == "#" else -1 if m.group(2) == "b" else 0)
    return 12 * (int(m.group(3)) + 1) + n


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def chord_notes(name):
    m = re.fullmatch(r"([A-G][#b]?)(m?)", name)
    if not m:
        raise ValueError(f"bad chord '{name}' (use C, Am, F, G, Dm...)")
    root = midi(m.group(1) + "3")
    third = 3 if m.group(2) == "m" else 4
    return root, [root, root + third, root + 7]


def env(n, a=0.01, r=0.12, sr=SR):
    e = np.ones(n)
    na = min(n, int(a * sr))
    nr = min(n, int(r * sr))
    if na:
        e[:na] = np.linspace(0, 1, na)
    if nr:
        e[-nr:] *= np.linspace(1, 0, nr)
    return e


def tone(f, dur, kind="bell"):
    n = int(dur * SR)
    t = np.arange(n) / SR
    if kind == "bell":
        y = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t * 6) + 0.12 * np.sin(2 * np.pi * 3 * f * t) * np.exp(-t * 9)
        return y * env(n, 0.008, min(0.2, dur * 0.5)) * 0.55
    if kind == "pluck":
        y = np.sin(2 * np.pi * f * t) + 0.4 * np.sin(2 * np.pi * 2 * f * t)
        return y * np.exp(-t * 5.5) * env(n, 0.004, 0.05) * 0.45
    if kind == "bass":
        y = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * 2 * f * t)
        return y * np.exp(-t * 2.2) * env(n, 0.006, 0.06) * 0.7
    raise ValueError(kind)


def add(buf, y, at):
    i = int(at * SR)
    if i >= len(buf):
        return
    j = min(len(buf), i + len(y))
    buf[i:j] += y[: j - i]


def noise_hit(n, decay, seed):
    rng = np.random.default_rng(seed)
    x = rng.standard_normal(n)
    x = np.diff(x, prepend=0)  # high-passed
    return x * np.exp(-np.arange(n) / SR * decay)


def build(spec):
    bpm = float(spec["bpm"])
    beat = 60.0 / bpm
    fps = int(spec.get("fps", 30))
    lead = float(spec.get("lead_in_beats", 4))
    chords = spec.get("chords") or ["C"]
    t = lead * beat
    notes, lines_out = [], []
    syl_id = 0
    for li, line in enumerate(spec["lines"]):
        syl = []
        for item in line["notes"]:
            p, b = item[0], float(item[1])
            text = item[2] if len(item) > 2 else None
            if p != "R":
                notes.append((t, b * beat, midi(p), text))
                if text is not None:
                    syl.append({
                        "text": text.rstrip(), "space": text.endswith(" "), "pitch": p,
                        "startSec": round(t, 4), "endSec": round(t + b * beat * 0.96, 4),
                        "startFrame": int(round(t * fps)), "endFrame": max(int(round(t * fps)) + 1, int(round((t + b * beat * 0.96) * fps))),
                    })
                    syl_id += 1
            t += b * beat
        if syl:
            syl[-1]["space"] = False
            lines_out.append({"startFrame": syl[0]["startFrame"], "endFrame": syl[-1]["endFrame"], "syllables": syl})
    total_beats_end = t / beat
    bars = int(math.ceil(total_beats_end / 4))
    total = t + 2.0  # short tail after the last note
    n = int(total * SR)
    inst = np.zeros(n)
    guide = np.zeros(n)
    meter = 4
    for bar in range(bars):
        ch = chords[bar % len(chords)]
        root, tri = chord_notes(ch)
        t0 = bar * meter * beat
        # bass on 1 and 3, kick the same
        for bt in (0, 2):
            add(inst, tone(hz(root - 12), beat * 1.6, "bass"), t0 + bt * beat)
            k = np.sin(2 * np.pi * (110 * np.exp(-np.arange(int(0.16 * SR)) / SR * 22)) * np.arange(int(0.16 * SR)) / SR) * np.exp(-np.arange(int(0.16 * SR)) / SR * 18)
            add(inst, k * 0.5, t0 + bt * beat)
        # plucked chord, broken on eighths (up, mid, top, mid)
        order = [0, 1, 2, 1, 0, 1, 2, 1]
        for e in range(8):
            add(inst, tone(hz(tri[order[e]] + 12), beat * 0.9, "pluck"), t0 + e * beat / 2)
        # soft shaker on offbeats
        for e in range(8):
            if e % 2:
                add(inst, noise_hit(int(0.05 * SR), 70, bar * 8 + e) * 0.05, t0 + e * beat / 2)
    for (ts, d, m, _tx) in notes:
        add(guide, tone(hz(m), d * 0.96, "bell"), ts)
    return inst, guide, lines_out, total, fps, bpm


def norm(x, peak=0.7):
    m = np.max(np.abs(x)) or 1
    return x / m * peak


def write_wav(path, x):
    y = np.clip(x, -1, 1)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((y * 32767).astype("<i2").tobytes())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("spec")
    ap.add_argument("--out-dir", required=True)
    ap.add_argument("--timeline", help="write a one-scene timeline.json here (audioFile = audio/song.mp3)")
    ap.add_argument("--stems", action="store_true", help="also write instrumental.mp3 and guide.mp3")
    ap.add_argument("--guide-gain", type=float, default=0.8, help="melody level in song.mp3 (0 = backing only)")
    a = ap.parse_args()
    spec = json.loads(Path(a.spec).read_text(encoding="utf-8"))
    inst, guide, lines, total, fps, bpm = build(spec)
    out = Path(a.out_dir)
    out.mkdir(parents=True, exist_ok=True)
    inst_n = inst / (np.max(np.abs(inst)) or 1)
    guide_n = guide / (np.max(np.abs(guide)) or 1)
    def mp3(name, x):
        write_wav(out / f"{name}.wav", x)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(out / f"{name}.wav"), "-codec:a", "libmp3lame", "-q:a", "4", str(out / f"{name}.mp3")], check=True)
        (out / f"{name}.wav").unlink()

    if a.stems:
        mp3("instrumental", inst_n * 0.7)
        mp3("guide", guide_n * 0.7)
    mix = norm(inst_n * 0.62 + guide_n * 0.62 * a.guide_gain, 0.8)
    mp3("song", mix)
    frames = int(math.ceil(total * fps))
    tim = {"title": spec.get("title"), "bpm": bpm, "fps": fps, "totalSec": round(total, 3), "totalFrames": frames, "lines": lines}
    (out / "timings.json").write_text(json.dumps(tim, ensure_ascii=False, indent=1), encoding="utf-8")
    if a.timeline:
        words = []
        for ln in lines:
            cur = None
            for s in ln["syllables"]:
                if cur is None:
                    cur = {"text": s["text"], "startFrame": s["startFrame"], "endFrame": s["endFrame"]}
                else:
                    cur["text"] += s["text"]
                    cur["endFrame"] = s["endFrame"]
                if s["space"] or s is ln["syllables"][-1]:
                    cur["startSec"], cur["endSec"] = round(cur["startFrame"] / fps, 3), round(cur["endFrame"] / fps, 3)
                    words.append(cur)
                    cur = None
        scene = {"id": "scene_song", "audioFile": "audio/song.mp3", "narration": " ".join(w["text"] for w in words),
                 "durationSec": round(total, 2), "paddingFrames": 0, "startFrame": 0, "durationFrames": frames,
                 "wordTiming": "melody", "words": words}
        tl = {"fps": fps, "provider": "melody_to_wav", "voice": "none", "totalDurationSec": round(total, 2), "totalFrames": frames, "scenes": [scene]}
        Path(a.timeline).parent.mkdir(parents=True, exist_ok=True)
        Path(a.timeline).write_text(json.dumps(tl, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(lines)} lines, {sum(len(l['syllables']) for l in lines)} syllables, {total:.1f} s @ {bpm:g} bpm -> {out}")


if __name__ == "__main__":
    main()
