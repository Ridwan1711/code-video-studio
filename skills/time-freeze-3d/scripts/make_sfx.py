#!/usr/bin/env python3
"""
Time-control SFX pack (procedural, copyright-free, deterministic).

  python make_sfx.py --out-dir public/sfx

Writes: boom.wav (cartoon explosion), tape_stop.wav (time freezes), tape_start.wav (time resumes),
rewind.wav (warbly reverse run), freeze_hit.wav (bright impact + ring), whoosh_big.wav (fly-by).
"""
import argparse
import wave
from pathlib import Path

import numpy as np

SR = 44100
rng = np.random.default_rng(7)


def write(path: Path, x: np.ndarray) -> None:
    x = x / max(1e-9, np.max(np.abs(x))) * 0.89
    data = (np.clip(x, -1, 1) * 32767).astype(np.int16)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())


def t(sec: float) -> np.ndarray:
    return np.arange(int(SR * sec)) / SR


def lowpass(x: np.ndarray, k: int) -> np.ndarray:
    return np.convolve(x, np.ones(k) / k, mode="same")


def sweep(f0: float, f1: float, sec: float, shape: float = 1.0) -> np.ndarray:
    tt = t(sec)
    p = (tt / sec) ** shape
    f = f0 + (f1 - f0) * p
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def boom() -> np.ndarray:
    tt = t(1.4)
    n = rng.standard_normal(tt.size)
    body = lowpass(n, 60) * np.exp(-tt * 3.2) * 3
    thump = np.sin(2 * np.pi * (55 + 60 * np.exp(-tt * 14)) * tt) * np.exp(-tt * 5)
    crack = rng.standard_normal(tt.size) * np.exp(-tt * 40) * 0.6
    return body + thump * 1.2 + crack


def tape_stop() -> np.ndarray:
    tt = t(0.7)
    # a chord whose pitch dives to zero
    f = 1 - (tt / 0.7) ** 0.6
    ph = np.cumsum(f) / SR
    x = sum(np.sin(2 * np.pi * h * 220 * ph) / (i + 1) for i, h in enumerate([1, 1.5, 2, 3]))
    click = np.zeros_like(tt)
    click[:300] = np.hanning(600)[300:] * 1.5
    return x * (1 - tt / 0.7) ** 0.5 + click


def tape_start() -> np.ndarray:
    x = tape_stop()[::-1].copy()
    return x


def rewind() -> np.ndarray:
    tt = t(1.3)
    warble = 1 + 0.35 * np.sin(2 * np.pi * 11 * tt)
    ph = np.cumsum(900 * warble * (1 - 0.3 * tt)) / SR
    x = np.sin(2 * np.pi * ph) * 0.4 + lowpass(rng.standard_normal(tt.size), 6) * 0.25
    return x * np.minimum(1, tt * 20) * np.minimum(1, (1.3 - tt) * 8)


def freeze_hit() -> np.ndarray:
    tt = t(1.2)
    ring = sum(np.sin(2 * np.pi * f * tt) * np.exp(-tt * d) for f, d in [(1320, 3), (1980, 4), (2640, 6), (880, 2.5)])
    hit = lowpass(rng.standard_normal(tt.size), 3) * np.exp(-tt * 35)
    return ring * 0.5 + hit


def whoosh_big() -> np.ndarray:
    tt = t(0.9)
    n = rng.standard_normal(tt.size)
    env = np.exp(-((tt - 0.45) ** 2) / 0.02)
    lo = lowpass(n, 18)
    hi = n - lowpass(n, 4)
    pan = np.clip(tt / 0.9, 0, 1)
    return (lo * (1 - pan) + hi * 0.5 * pan) * env * 2


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out-dir", required=True)
    a = ap.parse_args()
    out = Path(a.out_dir)
    out.mkdir(parents=True, exist_ok=True)
    for name, fn in [("boom", boom), ("tape_stop", tape_stop), ("tape_start", tape_start), ("rewind", rewind), ("freeze_hit", freeze_hit), ("whoosh_big", whoosh_big)]:
        write(out / f"{name}.wav", fn())
        print(f"Generated {out / (name + '.wav')}")


if __name__ == "__main__":
    main()
