#!/usr/bin/env python3
"""
Zero-dependency procedural SFX synthesizer for Code Video Studio.
Generates crisp 44.1kHz 16-bit mono WAV effects using Python stdlib only.
"""

import argparse
import json
import math
import random
import struct
import wave
from pathlib import Path
from typing import Callable, List

SAMPLE_RATE = 44100


def write_wav(path: Path, samples: List[float]) -> None:
    peak = max((abs(v) for v in samples), default=0.0)
    if peak > 0.89:  # keep every effect below -1 dBFS instead of clipping
        samples = [v * 0.89 / peak for v in samples]
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        frames = bytearray()
        for s in samples:
            clamped = max(-1.0, min(1.0, s))
            frames += struct.pack("<h", int(clamped * 32767))
        wf.writeframes(bytes(frames))


def synth_samples(duration_sec: float, fn: Callable[[float, float], float]) -> List[float]:
    n = int(SAMPLE_RATE * duration_sec)
    return [fn(i / SAMPLE_RATE, i / max(1, n - 1)) for i in range(n)]


def make_pop() -> List[float]:
    def fn(t: float, p: float) -> float:
        freq = 320 + 680 * (p ** 0.6)
        env = math.sin(math.pi * p) * math.exp(-5.0 * p)
        return 0.75 * env * math.sin(2 * math.pi * freq * t)

    return synth_samples(0.11, fn)


def make_whoosh() -> List[float]:
    rng = random.Random(42)
    raw = [rng.uniform(-1.0, 1.0) for _ in range(int(SAMPLE_RATE * 0.28))]
    out: List[float] = []
    prev = 0.0
    for i, x in enumerate(raw):
        p = i / max(1, len(raw) - 1)
        alpha = 0.05 + 0.35 * math.sin(math.pi * p)
        prev = prev + alpha * (x - prev)
        env = math.sin(math.pi * p) ** 1.4
        out.append(0.65 * env * prev)
    return out


def make_ding() -> List[float]:
    def fn(t: float, p: float) -> float:
        env = math.exp(-6.5 * p)
        s = (
            0.65 * math.sin(2 * math.pi * 1046.5 * t)
            + 0.25 * math.sin(2 * math.pi * 2093.0 * t)
            + 0.10 * math.sin(2 * math.pi * 3139.5 * t)
        )
        return 0.7 * env * s

    return synth_samples(0.45, fn)


def make_tick() -> List[float]:
    def fn(t: float, p: float) -> float:
        env = math.exp(-18.0 * p)
        return 0.7 * env * math.sin(2 * math.pi * 1600 * t)

    return synth_samples(0.05, fn)


def make_blip_8bit() -> List[float]:
    def fn(t: float, p: float) -> float:
        freq = 660 if p < 0.45 else 990
        sq = 1.0 if math.sin(2 * math.pi * freq * t) >= 0 else -1.0
        env = (1.0 - p) ** 0.5
        return 0.4 * env * sq

    return synth_samples(0.12, fn)


def make_alert_8bit() -> List[float]:
    def fn(t: float, p: float) -> float:
        step = int(p * 4)
        freq = 880 if step % 2 == 0 else 587.33
        sq = 1.0 if math.sin(2 * math.pi * freq * t) >= 0 else -1.0
        env = 1.0 - 0.3 * p
        return 0.38 * env * sq

    return synth_samples(0.26, fn)


def make_heal_chime() -> List[float]:
    notes = [523.25, 659.25, 783.99, 1046.5]  # C5 E5 G5 C6

    def fn(t: float, p: float) -> float:
        idx = min(len(notes) - 1, int(p * len(notes)))
        local_p = (p * len(notes)) - idx
        freq = notes[idx]
        sq = 1.0 if math.sin(2 * math.pi * freq * t) >= 0 else -1.0
        env = math.exp(-2.5 * local_p)
        return 0.38 * env * sq

    return synth_samples(0.42, fn)


def make_thud() -> List[float]:
    def fn(t: float, p: float) -> float:
        freq = 150 * math.exp(-4.0 * p) + 45
        env = math.exp(-7.0 * p)
        return 0.85 * env * math.sin(2 * math.pi * freq * t)

    return synth_samples(0.18, fn)


# ----------------------------------------------------------------------------- comedy pack


def _mix(length_sec: float, parts: List[tuple]) -> List[float]:
    """parts: (offset_sec, samples, gain)"""
    out = [0.0] * int(SAMPLE_RATE * length_sec)
    for off, smp, g in parts:
        o = int(off * SAMPLE_RATE)
        for i, v in enumerate(smp):
            if o + i < len(out):
                out[o + i] += v * g
    return out


def _noise(n: int, seed: int) -> List[float]:
    rng = random.Random(seed)
    return [rng.uniform(-1.0, 1.0) for _ in range(n)]


def _highpass(x: List[float], alpha: float) -> List[float]:
    out, lp = [], 0.0
    for v in x:
        lp += alpha * (v - lp)
        out.append(v - lp)
    return out


def _sweep(duration: float, freq_fn, amp_fn, timbre=lambda ph: math.sin(ph)) -> List[float]:
    n = int(SAMPLE_RATE * duration)
    out, ph = [], 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        p = i / max(1, n - 1)
        ph += 2 * math.pi * freq_fn(t, p) / SAMPLE_RATE
        out.append(amp_fn(t, p) * timbre(ph))
    return out


def make_kaching() -> List[float]:
    """Cash register: metallic 'ch' + two bright bell hits."""
    n = int(SAMPLE_RATE * 0.06)
    ch = [v * math.exp(-i / (SAMPLE_RATE * 0.012)) for i, v in enumerate(_highpass(_noise(n, 3), 0.25))]

    def bell(freqs, dur):
        return synth_samples(
            dur,
            lambda t, p: math.exp(-5.5 * t) * sum(a * math.sin(2 * math.pi * f * t) for f, a in freqs) * min(1.0, t / 0.002),
        )

    b1 = bell([(2637.0, 0.6), (3951.0, 0.25), (5274.0, 0.15)], 0.5)
    b2 = bell([(3136.0, 0.6), (4699.0, 0.25), (6272.0, 0.12)], 0.7)
    return _mix(0.9, [(0.0, ch, 0.6), (0.02, b1, 0.55), (0.13, b2, 0.6)])


def make_boing() -> List[float]:
    """Cartoon spring."""
    return _sweep(
        0.7,
        lambda t, p: 190 * (1 + 0.55 * math.exp(-3.2 * t) * math.sin(2 * math.pi * 9 * t)) + 60 * t,
        lambda t, p: 0.7 * math.exp(-3.8 * t) * min(1.0, t / 0.004),
        lambda ph: math.sin(ph) + 0.25 * math.sin(2 * ph),
    )


def make_scratch() -> List[float]:
    """Record scratch: pitched noise rubbing back and forth (plot twist)."""
    n = int(SAMPLE_RATE * 0.5)
    noise = _noise(n, 11)
    out, lp, bp = [], 0.0, 0.0
    for i, v in enumerate(noise):
        t = i / SAMPLE_RATE
        center = 350 + 2600 * abs(math.sin(2 * math.pi * 3.2 * t)) ** 1.5
        a = min(0.9, 2 * math.pi * center / SAMPLE_RATE)
        lp += a * (v - lp)
        bp += a * (lp - bp)
        env = min(1.0, t / 0.01) * (1.0 if t < 0.38 else max(0.0, 1 - (t - 0.38) / 0.12))
        out.append(2.6 * (lp - bp) * env)
    return out


def make_rimshot() -> List[float]:
    """Ba-dum-tss."""

    def tom(f0, f1):
        return _sweep(0.25, lambda t, p: f1 + (f0 - f1) * math.exp(-18 * t), lambda t, p: 0.8 * math.exp(-11 * t))

    n = int(SAMPLE_RATE * 1.1)
    cym = [v * math.exp(-i / (SAMPLE_RATE * 0.32)) for i, v in enumerate(_highpass(_noise(n, 5), 0.6))]
    return _mix(1.5, [(0.0, tom(240, 160), 0.8), (0.17, tom(180, 115), 0.85), (0.34, cym, 0.5)])


def make_sad_trombone() -> List[float]:
    """Wah wah wah waaah."""
    notes = [(293.66, 0.42), (277.18, 0.42), (261.63, 0.42), (246.94, 1.25)]
    parts, off = [], 0.0
    for k, (f, d) in enumerate(notes):
        last = k == len(notes) - 1

        def freq(t, p, f=f, last=last):
            vib = 0.018 * min(1.0, t / 0.35) * math.sin(2 * math.pi * 5.5 * t) if last else 0.0
            return f * (1 + vib) * (0.985 + 0.015 * min(1.0, t / 0.05))

        def amp(t, p, d=d):
            return 0.55 * min(1.0, t / 0.03) * (1.0 if t < d - 0.08 else max(0.0, (d - t) / 0.08))

        def brass(ph, k=k):
            return sum((1.0 / h**0.85) * math.sin(h * ph) for h in range(1, 7)) * 0.45

        parts.append((off, _sweep(d, freq, amp, brass), 1.0))
        off += d + 0.03
    return _mix(off + 0.1, parts)


def make_slide_up() -> List[float]:
    """Slide whistle going up."""
    return _sweep(
        0.55,
        lambda t, p: (500 + 1200 * p**1.3) * (1 + 0.012 * math.sin(2 * math.pi * 6 * t)),
        lambda t, p: 0.5 * min(1.0, t / 0.03) * (1.0 if p < 0.85 else (1 - p) / 0.15),
    )


def make_stamp() -> List[float]:
    """Rubber stamp: low thump + paper slap."""
    thump = _sweep(0.25, lambda t, p: 70 + 90 * math.exp(-25 * t), lambda t, p: 0.9 * math.exp(-14 * t))
    n = int(SAMPLE_RATE * 0.05)
    slap = [v * math.exp(-i / (SAMPLE_RATE * 0.008)) for i, v in enumerate(_highpass(_noise(n, 8), 0.3))]
    return _mix(0.3, [(0.0, thump, 1.0), (0.0, slap, 0.7)])


def make_swish() -> List[float]:
    """Short whoosh for quick pops and slides."""
    rng = random.Random(17)
    n = int(SAMPLE_RATE * 0.16)
    out, prev = [], 0.0
    for i in range(n):
        p = i / max(1, n - 1)
        prev += (0.08 + 0.5 * p) * (rng.uniform(-1, 1) - prev)
        out.append(0.6 * math.sin(math.pi * p) ** 1.2 * prev)
    return out


def make_drumroll() -> List[float]:
    """Snare roll crescendo + crash (big reveal)."""
    hit_n = int(SAMPLE_RATE * 0.08)
    parts = []
    t, k = 0.0, 0
    while t < 1.3:
        hit = [v * math.exp(-i / (SAMPLE_RATE * 0.018)) for i, v in enumerate(_highpass(_noise(hit_n, 100 + k), 0.35))]
        parts.append((t, hit, 0.15 + 0.45 * (t / 1.3)))
        t += 1 / 26
        k += 1
    crash = [v * math.exp(-i / (SAMPLE_RATE * 0.5)) for i, v in enumerate(_highpass(_noise(int(SAMPLE_RATE * 1.4), 77), 0.5))]
    boom = _sweep(0.5, lambda tt, p: 55 + 40 * math.exp(-10 * tt), lambda tt, p: 0.9 * math.exp(-6 * tt))
    parts += [(1.32, crash, 0.55), (1.32, boom, 0.8)]
    return _mix(2.8, parts)


GENERATORS = {
    "pop": make_pop,
    "whoosh": make_whoosh,
    "ding": make_ding,
    "tick": make_tick,
    "blip_8bit": make_blip_8bit,
    "alert_8bit": make_alert_8bit,
    "heal_chime": make_heal_chime,
    "thud": make_thud,
    "kaching": make_kaching,
    "boing": make_boing,
    "scratch": make_scratch,
    "rimshot": make_rimshot,
    "sad_trombone": make_sad_trombone,
    "slide_up": make_slide_up,
    "stamp": make_stamp,
    "swish": make_swish,
    "drumroll": make_drumroll,
}

COMEDY = ["kaching", "boing", "scratch", "rimshot", "sad_trombone", "slide_up", "stamp", "swish", "drumroll"]

PRESETS = {
    "pixel-sim": ["blip_8bit", "alert_8bit", "heal_chime", "pop", "tick", "boing", "swish", "kaching"],
    "lowpoly-diorama": ["pop", "whoosh", "ding", "thud"],
    "stickman-story": ["pop", "whoosh", "ding", "tick", "thud"] + COMEDY,
    "comedy": COMEDY,
    "mechanism": ["pop", "whoosh", "swish", "tick", "ding", "thud", "slide_up", "blip_8bit", "boing", "stamp"],
    "all": list(GENERATORS.keys()),
}


def main() -> None:
    parser = argparse.ArgumentParser(description="Procedural SFX generator")
    parser.add_argument("--out-dir", required=True, help="Output folder for WAV files")
    parser.add_argument(
        "--preset",
        choices=list(PRESETS.keys()),
        default="all",
        help="Style preset of SFX to generate",
    )
    args = parser.parse_args()

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    for name in PRESETS[args.preset]:
        out_path = out_dir / f"{name}.wav"
        write_wav(out_path, GENERATORS[name]())
        print(f"Generated {out_path}")

    # sfx.json lists the generated files. Git does not keep the WAVs; restore_audio.py rebuilds
    # them byte-for-byte from this list (the generators are deterministic).
    manifest_path = out_dir / "sfx.json"
    names = set(PRESETS[args.preset])
    if manifest_path.is_file():
        try:
            names |= {Path(f).stem for f in json.loads(manifest_path.read_text(encoding="utf-8")).get("files", [])}
        except (ValueError, AttributeError):
            pass
    manifest = {"generator": "generate_sfx.py", "files": sorted(f"{n}.wav" for n in names if n in GENERATORS)}
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
