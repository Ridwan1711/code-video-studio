#!/usr/bin/env python3
"""
Reusable Deterministic NES 2A03 Chiptune Composer & 22-SFX Scientific Synthesizer
for the `8bit-education` skill.

- BGM: 128.0 BPM, 16 bars (4/4) = EXACTLY 30.000 seconds (900 frames @ 30fps,
  1,323,000 stereo samples @ 44.1 kHz) with zero-drift seamless tail wrap.
- Themes:
    * `botany-major` : D minor -> F major Baroque-Arcade Photosynthesis theme
    * `bog-hunt`     : E minor -> G major Carnivorous Mystery & Snap-Trap theme
    * `storm-minor`  : C minor -> Eb major High-Voltage Physics theme
- SFX: 22 crisp 8-bit micro-simulation effects (UI, fluids, gases, electricity,
  insect buzz, mechanoreceptors, snap-buckling, acid/enzymes, crystal synthesis).
"""

import argparse
import math
import wave
from pathlib import Path
from typing import Callable, Dict, List, Tuple

import numpy as np

SR = 44100
BPM = 128.0
BEAT_SEC = 60.0 / BPM
BAR_SEC = 4.0 * BEAT_SEC
TOTAL_BARS = 16
TOTAL_SEC = TOTAL_BARS * BAR_SEC
TOTAL_SAMPLES = int(round(TOTAL_SEC * SR))  # 1,323,000 exact


def mtof(midi: float) -> float:
    return 440.0 * (2.0 ** ((midi - 69.0) / 12.0))


def write_wav_mono(path: Path, samples: np.ndarray, peak_limit: float = 0.88) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    peak = float(np.max(np.abs(samples))) if len(samples) else 0.0
    if peak > peak_limit:
        samples = samples * (peak_limit / peak)
    pcm = (np.clip(samples, -1.0, 1.0) * 32767.0).astype("<i2")
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())


def write_wav_stereo(path: Path, stereo: np.ndarray, peak_limit: float = 0.89) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    peak = float(np.max(np.abs(stereo))) if len(stereo) else 0.0
    if peak > peak_limit:
        stereo = stereo * (peak_limit / peak)
    pcm = (np.clip(stereo, -1.0, 1.0) * 32767.0).astype("<i2")
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())


def fft_bandpass(x: np.ndarray, lo: float = 0.0, hi: float = SR / 2.0) -> np.ndarray:
    n = len(x)
    if n == 0:
        return x
    spec = np.fft.rfft(x)
    freqs = np.fft.rfftfreq(n, 1.0 / SR)
    gain = np.ones_like(freqs)
    if hi < SR / 2.0:
        gain *= 1.0 / (1.0 + (freqs / hi) ** 6)
    if lo > 0.0:
        gain *= 1.0 / (1.0 + (lo / np.maximum(freqs, 1e-3)) ** 4)
    return np.fft.irfft(spec * gain, n)


def nes_pulse(freq: float, dur: float, vel: float = 0.35, duty: float = 0.25, vib_depth: float = 0.0) -> np.ndarray:
    tail = 0.035
    n = int(SR * (dur + tail))
    if n <= 0:
        return np.zeros(0)
    t2 = np.arange(n * 2) / (SR * 2.0)
    vib_ramp = np.minimum(1.0, t2 / 0.12) if vib_depth > 0.0 else 0.0
    inst_f = freq * (1.0 + vib_depth * vib_ramp * np.sin(2.0 * np.pi * 6.2 * t2))
    phase = np.cumsum(inst_f / (SR * 2.0)) % 1.0
    raw2 = np.where(phase < duty, 1.0, -1.0)
    raw = 0.5 * (raw2[0::2] + raw2[1::2])

    t = np.arange(n) / SR
    att = np.minimum(1.0, t / 0.0025)
    decay = np.where(t < dur, 0.72 + 0.28 * np.exp(-t * 9.0), 0.72 * np.exp(-(t - dur) / 0.012))
    return raw * att * decay * vel


def nes_triangle(freq: float, dur: float, vel: float = 0.52) -> np.ndarray:
    tail = 0.02
    n = int(SR * (dur + tail))
    if n <= 0:
        return np.zeros(0)
    t = np.arange(n) / SR
    ph = (freq * t) % 1.0
    tri = 2.0 * np.abs(2.0 * ph - 1.0) - 1.0
    tri = np.round(tri * 7.5) / 7.5
    att = np.minimum(1.0, t / 0.002)
    rel = np.where(t < dur, 1.0, np.exp(-(t - dur) / 0.008))
    return tri * att * rel * vel


def nes_drum(kind: str, vel: float, rng: np.random.Generator) -> np.ndarray:
    if kind == "kick":
        n = int(SR * 0.14)
        t = np.arange(n) / SR
        f = 52.0 + 160.0 * np.exp(-t * 48.0)
        ph = 2.0 * np.pi * np.cumsum(f) / SR
        tri = np.round(np.sin(ph) * 6.0) / 6.0
        click = np.sign(rng.uniform(-1, 1, n // 6 + 1)).repeat(6)[:n] * np.exp(-t * 220.0) * 0.35
        return (tri * np.exp(-t * 18.0) + click) * vel
    if kind == "snare":
        n = int(SR * 0.16)
        t = np.arange(n) / SR
        lfsr = np.sign(rng.uniform(-1, 1, n // 5 + 1)).repeat(5)[:n]
        body = np.sin(2.0 * np.pi * (195.0 * np.exp(-t * 18.0)) * t) * np.exp(-t * 36.0) * 0.45
        return (lfsr * np.exp(-t * 22.0) * 0.75 + body) * vel
    if kind == "hat":
        n = int(SR * 0.045)
        t = np.arange(n) / SR
        lfsr = np.sign(rng.uniform(-1, 1, n // 2 + 1)).repeat(2)[:n]
        return lfsr * np.exp(-t * 85.0) * vel
    if kind == "openhat":
        n = int(SR * 0.16)
        t = np.arange(n) / SR
        lfsr = np.sign(rng.uniform(-1, 1, n // 3 + 1)).repeat(3)[:n]
        return lfsr * np.exp(-t * 18.0) * vel
    raise ValueError(kind)


def add_stereo(buf: np.ndarray, sig: np.ndarray, beat_pos: float, pan: float = 0.0) -> None:
    start = int(round(beat_pos * BEAT_SEC * SR))
    if start < 0 or start >= len(buf) or len(sig) == 0:
        return
    end = min(len(buf), start + len(sig))
    seg = sig[: end - start]
    lg = math.cos((pan + 1.0) * math.pi / 4.0)
    rg = math.sin((pan + 1.0) * math.pi / 4.0)
    buf[start:end, 0] += seg * lg
    buf[start:end, 1] += seg * rg


def get_theme_score(theme: str) -> Tuple[List[Tuple[int, List[int]]], List[Tuple[int, float, float, int]]]:
    if theme == "mimosa-reflex":
        # A minor -> C major: Playful tactile curiosity -> rapid domino reflex cascade -> warm sunlit recovery!
        chords = [
            # Section A (Bars 1..8: Finger touch, Domino leaflet zipper, Pulvinus K+ efflux)
            (45, [57, 60, 64, 69]),  # Bar 1: Am
            (41, [53, 57, 60, 65]),  # Bar 2: F
            (38, [50, 53, 57, 62]),  # Bar 3: Dm
            (40, [52, 56, 59, 64]),  # Bar 4: E7
            (45, [57, 60, 64, 69]),  # Bar 5: Am (Domino cascade!)
            (41, [53, 57, 60, 65]),  # Bar 6: F
            (43, [55, 59, 62, 67]),  # Bar 7: G
            (40, [52, 56, 59, 64]),  # Bar 8: E7 buildup
            # Section B (Bars 9..16: 15.0s Osmotic H2O dump & Bend -> Scare grasshopper -> ATP Unfurl!)
            (48, [60, 64, 67, 72]),  # Bar 9: C Major
            (43, [55, 59, 62, 67]),  # Bar 10: G Major
            (45, [57, 60, 64, 69]),  # Bar 11: Am
            (41, [53, 57, 60, 65]),  # Bar 12: F
            (48, [60, 64, 67, 72]),  # Bar 13: C Major (ATP Recharge & Reopen!)
            (41, [53, 57, 60, 65]),  # Bar 14: F Major
            (38, [53, 57, 62, 67]),  # Bar 15: Dm7 / G
            (40, [52, 56, 59, 64]),  # Bar 16: E7 -> resolves seamlessly to Am (A5=81)!
        ]
        melody = [
            # Bar 1 (Am): Crisp baroque-chiptune playful hook
            (0, 0.0, 0.45, 81), (0, 0.5, 0.45, 84), (0, 1.0, 0.45, 88), (0, 1.5, 0.45, 84),
            (0, 2.0, 0.45, 83), (0, 2.5, 0.45, 84), (0, 3.0, 0.45, 86), (0, 3.5, 0.45, 84),
            # Bar 2 (F)
            (1, 0.0, 0.45, 89), (1, 0.5, 0.45, 88), (1, 1.0, 0.45, 84), (1, 1.5, 0.45, 81),
            (1, 2.0, 0.90, 84), (1, 3.0, 0.45, 86), (1, 3.5, 0.45, 88),
            # Bar 3 (Dm)
            (2, 0.0, 0.45, 86), (2, 0.5, 0.45, 89), (2, 1.0, 0.45, 93), (2, 1.5, 0.45, 91),
            (2, 2.0, 0.45, 89), (2, 2.5, 0.45, 88), (2, 3.0, 0.45, 86), (2, 3.5, 0.45, 84),
            # Bar 4 (E7 harmonic minor G#5=80 / G#6=92!)
            (3, 0.0, 0.45, 83), (3, 0.5, 0.45, 80), (3, 1.0, 0.45, 83), (3, 1.5, 0.45, 88),
            (3, 2.0, 0.90, 92), (3, 3.0, 0.45, 88), (3, 3.5, 0.45, 83),
            # Bar 5 (Am — Rapid 16th-note domino cascade!)
            (4, 0.0, 0.22, 93), (4, 0.25, 0.22, 91), (4, 0.5, 0.22, 89), (4, 0.75, 0.22, 88),
            (4, 1.0, 0.45, 84), (4, 1.5, 0.45, 88),
            (4, 2.0, 0.45, 81), (4, 2.5, 0.45, 84), (4, 3.0, 0.45, 88), (4, 3.5, 0.45, 93),
            # Bar 6 (F)
            (5, 0.0, 0.45, 91), (5, 0.5, 0.45, 89), (5, 1.0, 0.45, 88), (5, 1.5, 0.45, 84),
            (5, 2.0, 0.90, 89), (5, 3.0, 0.45, 88), (5, 3.5, 0.45, 86),
            # Bar 7 (G)
            (6, 0.0, 0.45, 86), (6, 0.5, 0.45, 83), (6, 1.0, 0.45, 86), (6, 1.5, 0.45, 89),
            (6, 2.0, 0.45, 91), (6, 2.5, 0.45, 89), (6, 3.0, 0.45, 86), (6, 3.5, 0.45, 84),
            # Bar 8 (E7 buildup into 15.0s drop!)
            (7, 0.0, 0.45, 83), (7, 0.5, 0.45, 88), (7, 1.0, 0.45, 92), (7, 1.5, 0.45, 88),
            (7, 2.0, 0.22, 83), (7, 2.25, 0.22, 86), (7, 2.5, 0.22, 88), (7, 2.75, 0.22, 91),
            (7, 3.0, 0.45, 92), (7, 3.5, 0.45, 88),
            # Bar 9 (C Major — Osmotic Hydraulic Collapse Drop!)
            (8, 0.0, 0.70, 96), (8, 0.75, 0.22, 95), (8, 1.0, 0.45, 93), (8, 1.5, 0.45, 91),
            (8, 2.0, 0.45, 88), (8, 2.5, 0.45, 91), (8, 3.0, 0.90, 96),
            # Bar 10 (G Major)
            (9, 0.0, 0.45, 95), (9, 0.5, 0.45, 93), (9, 1.0, 0.45, 91), (9, 1.5, 0.45, 86),
            (9, 2.0, 0.45, 91), (9, 2.5, 0.45, 93), (9, 3.0, 0.90, 95),
            # Bar 11 (Am — Herbivore defense!)
            (10, 0.0, 0.22, 93), (10, 0.25, 0.22, 88), (10, 0.5, 0.22, 93), (10, 0.75, 0.22, 95),
            (10, 1.0, 0.22, 96), (10, 1.25, 0.22, 88), (10, 1.5, 0.22, 95), (10, 1.75, 0.22, 93),
            (10, 2.0, 0.45, 93), (10, 2.5, 0.45, 91), (10, 3.0, 0.45, 88), (10, 3.5, 0.45, 84),
            # Bar 12 (F Major)
            (11, 0.0, 0.45, 89), (11, 0.5, 0.45, 93), (11, 1.0, 0.45, 91), (11, 1.5, 0.45, 89),
            (11, 2.0, 0.45, 91), (11, 2.5, 0.45, 93), (11, 3.0, 0.45, 95), (11, 3.5, 0.45, 96),
            # Bar 13 (C Major — Graceful Unfurling & Recovery!)
            (12, 0.0, 0.90, 96), (12, 1.0, 0.45, 91), (12, 1.5, 0.45, 96),
            (12, 2.0, 0.45, 93), (12, 2.5, 0.45, 91), (12, 3.0, 0.90, 88),
            # Bar 14 (F Major)
            (13, 0.0, 0.45, 89), (13, 0.5, 0.45, 93), (13, 1.0, 0.45, 89), (13, 1.5, 0.45, 84),
            (13, 2.0, 0.45, 88), (13, 2.5, 0.45, 91), (13, 3.0, 0.90, 89),
            # Bar 15 (Dm7 / G)
            (14, 0.0, 0.45, 86), (14, 0.5, 0.45, 89), (14, 1.0, 0.45, 88), (14, 1.5, 0.45, 86),
            (14, 2.0, 0.45, 88), (14, 2.5, 0.45, 83), (14, 3.0, 0.45, 86), (14, 3.5, 0.45, 88),
            # Bar 16 (E7 turnaround -> resolves seamlessly to Bar 1 A5=81!)
            (15, 0.0, 0.45, 92), (15, 0.5, 0.45, 88), (15, 1.0, 0.45, 86), (15, 1.5, 0.45, 83),
            (15, 2.0, 0.45, 86), (15, 2.5, 0.45, 88), (15, 3.0, 0.45, 92), (15, 3.5, 0.45, 80),
        ]
        return chords, melody

    if theme == "bog-hunt":
        # E minor -> G major: Mysterious carnivorous bog stalker -> thrilling snap-trap -> triumphant growth!
        chords = [
            # Section A (Bars 1..8: Nectar lure, Trigger Hair count-to-two, 0.1s Snap!)
            (40, [64, 67, 71, 76]),  # Bar 1: Em
            (48, [60, 64, 67, 72]),  # Bar 2: C
            (45, [57, 60, 64, 69]),  # Bar 3: Am
            (47, [59, 63, 66, 71]),  # Bar 4: B7 (harmonic minor tension!)
            (40, [64, 67, 71, 76]),  # Bar 5: Em (2nd touch -> Action Potential!)
            (48, [60, 64, 67, 72]),  # Bar 6: C  (Turgor shift!)
            (42, [57, 60, 66, 72]),  # Bar 7: F#dim7 / B (0.1s SNAP!)
            (47, [59, 63, 66, 71]),  # Bar 8: B7 buildup
            # Section B (Bars 9..16: Acid/Enzyme stomach -> Nitrogen crystals -> Reopen & New Growth!)
            (43, [67, 71, 74, 79]),  # Bar 9: G Major
            (38, [62, 66, 69, 74]),  # Bar 10: D Major
            (40, [64, 67, 71, 76]),  # Bar 11: Em
            (48, [60, 64, 67, 72]),  # Bar 12: C
            (43, [67, 71, 74, 79]),  # Bar 13: G Major (Nitrogen absorbed!)
            (48, [60, 64, 67, 72]),  # Bar 14: C Major (New trap unfurls!)
            (45, [60, 64, 69, 74]),  # Bar 15: Am7
            (47, [59, 63, 66, 71]),  # Bar 16: B7 -> resolves cleanly to Em (E5=76)!
        ]
        melody = [
            # Bar 1 (Em): Sneaky baroque-arcade stalking motif
            (0, 0.0, 0.45, 76), (0, 0.5, 0.45, 79), (0, 1.0, 0.45, 83), (0, 1.5, 0.45, 79),
            (0, 2.0, 0.45, 78), (0, 2.5, 0.45, 79), (0, 3.0, 0.45, 81), (0, 3.5, 0.45, 79),
            # Bar 2 (C)
            (1, 0.0, 0.45, 84), (1, 0.5, 0.45, 83), (1, 1.0, 0.45, 79), (1, 1.5, 0.45, 76),
            (1, 2.0, 0.90, 79), (1, 3.0, 0.45, 81), (1, 3.5, 0.45, 83),
            # Bar 3 (Am)
            (2, 0.0, 0.45, 81), (2, 0.5, 0.45, 84), (2, 1.0, 0.45, 88), (2, 1.5, 0.45, 86),
            (2, 2.0, 0.45, 84), (2, 2.5, 0.45, 83), (2, 3.0, 0.45, 81), (2, 3.5, 0.45, 79),
            # Bar 4 (B7 harmonic minor hook: D#6=87!)
            (3, 0.0, 0.45, 78), (3, 0.5, 0.45, 83), (3, 1.0, 0.45, 87), (3, 1.5, 0.45, 88),
            (3, 2.0, 0.90, 87), (3, 3.0, 0.45, 83), (3, 3.5, 0.45, 78),
            # Bar 5 (Em - 2nd Trigger Touch! Fast 16th-note electric flurry)
            (4, 0.0, 0.22, 88), (4, 0.25, 0.22, 86), (4, 0.5, 0.22, 84), (4, 0.75, 0.22, 83),
            (4, 1.0, 0.45, 88), (4, 1.5, 0.45, 83),
            (4, 2.0, 0.45, 79), (4, 2.5, 0.45, 83), (4, 3.0, 0.45, 86), (4, 3.5, 0.45, 88),
            # Bar 6 (C - Turgor rushing!)
            (5, 0.0, 0.45, 88), (5, 0.5, 0.45, 84), (5, 1.0, 0.45, 86), (5, 1.5, 0.45, 88),
            (5, 2.0, 0.90, 91), (5, 3.0, 0.45, 88), (5, 3.5, 0.45, 84),
            # Bar 7 (F#dim7 - 0.1s SNAP SHUT!)
            (6, 0.0, 0.45, 90), (6, 0.5, 0.45, 87), (6, 1.0, 0.45, 84), (6, 1.5, 0.45, 81),
            (6, 2.0, 0.45, 84), (6, 2.5, 0.45, 87), (6, 3.0, 0.45, 90), (6, 3.5, 0.45, 88),
            # Bar 8 (B7 dramatic climb)
            (7, 0.0, 0.45, 87), (7, 0.5, 0.45, 83), (7, 1.0, 0.45, 87), (7, 1.5, 0.45, 90),
            (7, 2.0, 0.22, 83), (7, 2.25, 0.22, 86), (7, 2.5, 0.22, 87), (7, 2.75, 0.22, 88),
            (7, 3.0, 0.45, 90), (7, 3.5, 0.45, 87),
            # Bar 9 (G Major — 15.0s Enzymatic Digestion Drop!)
            (8, 0.0, 0.70, 91), (8, 0.75, 0.22, 90), (8, 1.0, 0.45, 88), (8, 1.5, 0.45, 86),
            (8, 2.0, 0.45, 83), (8, 2.5, 0.45, 86), (8, 3.0, 0.90, 91),
            # Bar 10 (D Major)
            (9, 0.0, 0.45, 90), (9, 0.5, 0.45, 88), (9, 1.0, 0.45, 86), (9, 1.5, 0.45, 81),
            (9, 2.0, 0.45, 86), (9, 2.5, 0.45, 88), (9, 3.0, 0.90, 90),
            # Bar 11 (Em — Baroque pedal point as Nitrogen crystals form!)
            (10, 0.0, 0.22, 88), (10, 0.25, 0.22, 83), (10, 0.5, 0.22, 88), (10, 0.75, 0.22, 90),
            (10, 1.0, 0.22, 91), (10, 1.25, 0.22, 83), (10, 1.5, 0.22, 90), (10, 1.75, 0.22, 88),
            (10, 2.0, 0.45, 88), (10, 2.5, 0.45, 86), (10, 3.0, 0.45, 83), (10, 3.5, 0.45, 79),
            # Bar 12 (C Major)
            (11, 0.0, 0.45, 84), (11, 0.5, 0.45, 88), (11, 1.0, 0.45, 86), (11, 1.5, 0.45, 84),
            (11, 2.0, 0.45, 86), (11, 2.5, 0.45, 88), (11, 3.0, 0.45, 90), (11, 3.5, 0.45, 93),
            # Bar 13 (G Major — Nitrogen absorbed -> Growth Surge!)
            (12, 0.0, 0.90, 91), (12, 1.0, 0.45, 86), (12, 1.5, 0.45, 91),
            (12, 2.0, 0.45, 95), (12, 2.5, 0.45, 93), (12, 3.0, 0.90, 91),
            # Bar 14 (C Major — Trap Reopens & New Shoot Grows!)
            (13, 0.0, 0.45, 91), (13, 0.5, 0.45, 88), (13, 1.0, 0.45, 84), (13, 1.5, 0.45, 88),
            (13, 2.0, 0.45, 91), (13, 2.5, 0.45, 93), (13, 3.0, 0.90, 88),
            # Bar 15 (Am7)
            (14, 0.0, 0.45, 84), (14, 0.5, 0.45, 88), (14, 1.0, 0.45, 86), (14, 1.5, 0.45, 84),
            (14, 2.0, 0.45, 83), (14, 2.5, 0.45, 81), (14, 3.0, 0.45, 83), (14, 3.5, 0.45, 84),
            # Bar 16 (B7 turnaround -> resolves seamlessly to Bar 1 E5=76!)
            (15, 0.0, 0.45, 87), (15, 0.5, 0.45, 83), (15, 1.0, 0.45, 81), (15, 1.5, 0.45, 78),
            (15, 2.0, 0.45, 81), (15, 2.5, 0.45, 83), (15, 3.0, 0.45, 87), (15, 3.5, 0.45, 75),
        ]
        return chords, melody

    # Default `botany-major` (or `storm-minor` shifted -2 semitones)
    shift = -2 if theme == "storm-minor" else 0
    base_chords = [
        (38, [62, 65, 69, 74]), (46, [58, 62, 65, 70]), (43, [55, 58, 62, 67]), (45, [57, 61, 64, 67]),
        (38, [62, 65, 69, 74]), (46, [58, 62, 65, 70]), (48, [60, 64, 67, 72]), (45, [57, 61, 64, 69]),
        (41, [65, 69, 72, 77]), (48, [60, 64, 67, 72]), (38, [62, 65, 69, 74]), (46, [58, 62, 65, 70]),
        (41, [65, 69, 72, 77]), (46, [58, 62, 65, 70]), (43, [58, 62, 67, 72]), (45, [57, 61, 64, 67]),
    ]
    base_melody = [
        (0, 0.0, 0.45, 74), (0, 0.5, 0.45, 81), (0, 1.0, 0.45, 77), (0, 1.5, 0.45, 74),
        (0, 2.0, 0.45, 76), (0, 2.5, 0.45, 77), (0, 3.0, 0.45, 79), (0, 3.5, 0.45, 81),
        (1, 0.0, 0.45, 82), (1, 0.5, 0.45, 81), (1, 1.0, 0.45, 79), (1, 1.5, 0.45, 77),
        (1, 2.0, 0.90, 74), (1, 3.0, 0.45, 77), (1, 3.5, 0.45, 81),
        (2, 0.0, 0.45, 79), (2, 0.5, 0.45, 82), (2, 1.0, 0.45, 86), (2, 1.5, 0.45, 84),
        (2, 2.0, 0.45, 82), (2, 2.5, 0.45, 81), (2, 3.0, 0.45, 79), (2, 3.5, 0.45, 77),
        (3, 0.0, 0.45, 76), (3, 0.5, 0.45, 79), (3, 1.0, 0.45, 81), (3, 1.5, 0.45, 85),
        (3, 2.0, 0.90, 88), (3, 3.0, 0.45, 85), (3, 3.5, 0.45, 81),
        (4, 0.0, 0.45, 86), (4, 0.5, 0.22, 84), (4, 0.75, 0.22, 82), (4, 1.0, 0.45, 81), (4, 1.5, 0.45, 77),
        (4, 2.0, 0.45, 74), (4, 2.5, 0.45, 77), (4, 3.0, 0.45, 81), (4, 3.5, 0.45, 86),
        (5, 0.0, 0.45, 84), (5, 0.5, 0.45, 82), (5, 1.0, 0.45, 81), (5, 1.5, 0.45, 79),
        (5, 2.0, 0.90, 77), (5, 3.0, 0.45, 79), (5, 3.5, 0.45, 82),
        (6, 0.0, 0.45, 84), (6, 0.5, 0.45, 79), (6, 1.0, 0.45, 84), (6, 1.5, 0.45, 86),
        (6, 2.0, 0.45, 88), (6, 2.5, 0.45, 86), (6, 3.0, 0.45, 84), (6, 3.5, 0.45, 82),
        (7, 0.0, 0.45, 81), (7, 0.5, 0.45, 85), (7, 1.0, 0.45, 88), (7, 1.5, 0.45, 85),
        (7, 2.0, 0.22, 81), (7, 2.25, 0.22, 83), (7, 2.5, 0.22, 85), (7, 2.75, 0.22, 86),
        (7, 3.0, 0.45, 88), (7, 3.5, 0.45, 85),
        (8, 0.0, 0.70, 89), (8, 0.75, 0.22, 88), (8, 1.0, 0.45, 86), (8, 1.5, 0.45, 84),
        (8, 2.0, 0.45, 81), (8, 2.5, 0.45, 84), (8, 3.0, 0.90, 89),
        (9, 0.0, 0.45, 88), (9, 0.5, 0.45, 86), (9, 1.0, 0.45, 84), (9, 1.5, 0.45, 79),
        (9, 2.0, 0.45, 84), (9, 2.5, 0.45, 86), (9, 3.0, 0.90, 88),
        (10, 0.0, 0.22, 86), (10, 0.25, 0.22, 81), (10, 0.5, 0.22, 86), (10, 0.75, 0.22, 88),
        (10, 1.0, 0.22, 89), (10, 1.25, 0.22, 81), (10, 1.5, 0.22, 88), (10, 1.75, 0.22, 86),
        (10, 2.0, 0.45, 86), (10, 2.5, 0.45, 84), (10, 3.0, 0.45, 81), (10, 3.5, 0.45, 77),
        (11, 0.0, 0.45, 82), (11, 0.5, 0.45, 86), (11, 1.0, 0.45, 84), (11, 1.5, 0.45, 82),
        (11, 2.0, 0.45, 84), (11, 2.5, 0.45, 86), (11, 3.0, 0.45, 88), (11, 3.5, 0.45, 91),
        (12, 0.0, 0.90, 89), (12, 1.0, 0.45, 84), (12, 1.5, 0.45, 89),
        (12, 2.0, 0.45, 93), (12, 2.5, 0.45, 91), (12, 3.0, 0.90, 89),
        (13, 0.0, 0.45, 90), (13, 0.5, 0.45, 89), (13, 1.0, 0.45, 86), (13, 1.5, 0.45, 82),
        (13, 2.0, 0.45, 86), (13, 2.5, 0.45, 89), (13, 3.0, 0.90, 86),
        (14, 0.0, 0.45, 82), (14, 0.5, 0.45, 86), (14, 1.0, 0.45, 84), (14, 1.5, 0.45, 82),
        (14, 2.0, 0.45, 84), (14, 2.5, 0.45, 79), (14, 3.0, 0.45, 82), (14, 3.5, 0.45, 84),
        (15, 0.0, 0.45, 85), (15, 0.5, 0.45, 81), (15, 1.0, 0.45, 79), (15, 1.5, 0.45, 76),
        (15, 2.0, 0.45, 79), (15, 2.5, 0.45, 81), (15, 3.0, 0.45, 85), (15, 3.5, 0.45, 73),
    ]
    chords = [(b + shift, [n + shift for n in arp]) for b, arp in base_chords]
    melody = [(bar, bi, du, m + shift) for bar, bi, du, m in base_melody]
    return chords, melody


def compose_bgm(theme: str = "bog-hunt") -> np.ndarray:
    rng = np.random.default_rng(2027 if theme == "bog-hunt" else 2026)
    buf = np.zeros((TOTAL_SAMPLES + SR * 2, 2), dtype=np.float64)
    chords, melody = get_theme_score(theme)

    for bar, b_in, dur_b, midi in melody:
        sec_b = bar >= 8
        b_abs = bar * 4.0 + b_in
        dur_s = dur_b * BEAT_SEC
        duty = 0.5 if sec_b else 0.25
        vib = 0.0045 if dur_b >= 0.7 else 0.0
        sig = nes_pulse(mtof(midi), dur_s, vel=0.22, duty=duty, vib_depth=vib)
        add_stereo(buf, sig, b_abs, pan=-0.12)
        if sec_b and b_in in (0.0, 2.0):
            harm = nes_pulse(mtof(midi - 12), dur_s * 0.9, vel=0.09, duty=0.25)
            add_stereo(buf, harm, b_abs, pan=0.18)

    arp_order = [0, 1, 2, 3, 2, 1, 2, 3]
    for bar, (bass_m, arp_m) in enumerate(chords):
        b0 = bar * 4.0
        for step in range(16):
            note = arp_m[arp_order[step % len(arp_order)]]
            arp_sig = nes_pulse(mtof(note), 0.21 * BEAT_SEC, vel=0.095, duty=0.125)
            add_stereo(buf, arp_sig, b0 + step * 0.25, pan=0.24 if step % 2 == 0 else -0.20)

        fifth = bass_m + 7
        bass_pat = [bass_m, bass_m + 12, bass_m, bass_m + 12, bass_m, bass_m + 12, fifth, bass_m + 12]
        for k, bm in enumerate(bass_pat):
            bsig = nes_triangle(mtof(bm), 0.44 * BEAT_SEC, vel=0.40)
            add_stereo(buf, bsig, b0 + k * 0.5, pan=0.0)

        for beat in range(4):
            if beat in (0, 2):
                add_stereo(buf, nes_drum("kick", 0.42, rng), b0 + beat, pan=0.0)
            else:
                add_stereo(buf, nes_drum("snare", 0.30, rng), b0 + beat, pan=0.04)
        if bar >= 8:
            add_stereo(buf, nes_drum("kick", 0.30, rng), b0 + 2.5, pan=0.0)
        for k in range(8):
            if k == 7 and bar % 4 == 3:
                add_stereo(buf, nes_drum("openhat", 0.18, rng), b0 + k * 0.5, pan=-0.2)
                add_stereo(buf, nes_drum("snare", 0.24, rng), b0 + 3.75, pan=0.12)
            else:
                add_stereo(buf, nes_drum("hat", 0.11 if k % 2 == 0 else 0.15, rng), b0 + k * 0.5, pan=0.18)

    delay_samples = int(round(0.375 * BEAT_SEC * SR))
    echo = np.zeros_like(buf)
    echo[delay_samples:, 0] = buf[:-delay_samples, 1] * 0.16
    echo[delay_samples:, 1] = buf[:-delay_samples, 0] * 0.16
    buf += echo

    loop = buf[:TOTAL_SAMPLES].copy()
    tail = buf[TOTAL_SAMPLES:]
    idx = 0
    while idx < len(tail):
        seg = tail[idx : idx + TOTAL_SAMPLES]
        loop[: len(seg)] += seg
        idx += TOTAL_SAMPLES

    loop[:, 0] = fft_bandpass(loop[:, 0], 32.0, 11500.0)
    loop[:, 1] = fft_bandpass(loop[:, 1], 32.0, 11500.0)

    rms = float(np.sqrt(np.mean(loop ** 2)))
    loop *= 0.165 / max(rms, 1e-6)
    loop = np.tanh(loop * 1.15) / math.tanh(1.15)
    return loop


# =============================================================================
# 22 SCIENTIFIC 8-BIT MICRO-SIMULATION SFX
# =============================================================================

def pulse_sweep(
    dur: float,
    freq_fn: Callable[[float, float], float],
    amp_fn: Callable[[float, float], float],
    duty: float = 0.25,
) -> np.ndarray:
    n = int(SR * dur)
    out = np.zeros(n)
    ph = 0.0
    for i in range(n):
        t = i / SR
        p = i / max(1, n - 1)
        ph = (ph + freq_fn(t, p) / SR) % 1.0
        out[i] = amp_fn(t, p) * (1.0 if ph < duty else -1.0)
    return out


def chip_noise(dur: float, hold: int, env_fn: Callable[[float, float], float], seed: int = 7) -> np.ndarray:
    n = int(SR * dur)
    rng = np.random.default_rng(seed)
    raw = np.sign(rng.uniform(-1.0, 1.0, n // max(1, hold) + 2)).repeat(max(1, hold))[:n]
    t = np.arange(n) / SR
    p = np.linspace(0.0, 1.0, n)
    env = np.array([env_fn(float(tt), float(pp)) for tt, pp in zip(t, p)])
    return raw * env


def mix_parts(dur: float, parts: List[Tuple[float, np.ndarray, float]]) -> np.ndarray:
    out = np.zeros(int(SR * dur))
    for off, sig, gain in parts:
        i0 = int(round(off * SR))
        i1 = min(len(out), i0 + len(sig))
        if i1 > i0:
            out[i0:i1] += sig[: i1 - i0] * gain
    return out


def sfx_mode_switch() -> np.ndarray:
    n1 = pulse_sweep(0.045, lambda t, p: 987.77, lambda t, p: 0.55 * (1 - 0.3 * p), duty=0.25)
    n2 = pulse_sweep(0.075, lambda t, p: 1318.51, lambda t, p: 0.55 * math.exp(-3.5 * p), duty=0.25)
    return mix_parts(0.13, [(0.0, n1, 1.0), (0.045, n2, 1.0)])


def sfx_reticle_tick() -> np.ndarray:
    return pulse_sweep(0.042, lambda t, p: 1480.0 if p < 0.5 else 1975.5, lambda t, p: 0.5 * (1 - p) ** 0.4, duty=0.125)


def sfx_reticle_lock() -> np.ndarray:
    a = pulse_sweep(0.05, lambda t, p: 1174.66, lambda t, p: 0.55, duty=0.25)
    b = pulse_sweep(0.05, lambda t, p: 1760.0, lambda t, p: 0.55, duty=0.25)
    c = pulse_sweep(0.11, lambda t, p: 2349.32, lambda t, p: 0.6 * math.exp(-3.2 * p), duty=0.25)
    return mix_parts(0.23, [(0.0, a, 1.0), (0.055, b, 1.0), (0.11, c, 1.0)])


def sfx_dither_dive() -> np.ndarray:
    steps = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093.0]
    arp = pulse_sweep(0.28, lambda t, p: steps[min(len(steps) - 1, int(p * len(steps)))], lambda t, p: 0.45 * math.sin(math.pi * p) ** 0.6, duty=0.25)
    nz = chip_noise(0.28, 4, lambda t, p: 0.35 * math.sin(math.pi * p) ** 1.2, seed=19)
    return mix_parts(0.30, [(0.0, arp, 1.0), (0.0, nz, 0.8)])


def sfx_dither_out() -> np.ndarray:
    steps = [2093.0, 1567.98, 1318.5, 1046.5, 783.99, 659.25, 523.25]
    arp = pulse_sweep(0.28, lambda t, p: steps[min(len(steps) - 1, int(p * len(steps)))], lambda t, p: 0.42 * math.sin(math.pi * p) ** 0.6, duty=0.25)
    nz = chip_noise(0.28, 5, lambda t, p: 0.30 * math.sin(math.pi * p) ** 1.2, seed=23)
    return mix_parts(0.30, [(0.0, arp, 1.0), (0.0, nz, 0.75)])


def sfx_callout_pop() -> np.ndarray:
    return pulse_sweep(0.075, lambda t, p: 880.0 if p < 0.38 else 1318.5, lambda t, p: 0.48 * math.exp(-3.0 * p), duty=0.25)


def sfx_water_blip() -> np.ndarray:
    return pulse_sweep(0.11, lambda t, p: 360.0 + 680.0 * (p ** 1.35), lambda t, p: 0.55 * math.sin(math.pi * p) ** 0.7, duty=0.5)


def sfx_mineral_clink() -> np.ndarray:
    a = pulse_sweep(0.04, lambda t, p: 1567.98, lambda t, p: 0.5, duty=0.125)
    b = pulse_sweep(0.11, lambda t, p: 2349.32, lambda t, p: 0.55 * math.exp(-4.0 * p), duty=0.125)
    return mix_parts(0.16, [(0.0, a, 1.0), (0.038, b, 1.0)])


def sfx_xylem_pump() -> np.ndarray:
    notes = [293.66, 369.99, 440.0, 587.33]
    return pulse_sweep(0.16, lambda t, p: notes[min(3, int(p * 4))], lambda t, p: 0.46 * (1.0 - 0.35 * p), duty=0.5)


def sfx_stomata_open() -> np.ndarray:
    slide = pulse_sweep(0.22, lambda t, p: 220.0 + 340.0 * p, lambda t, p: 0.42 * math.sin(math.pi * p), duty=0.5)
    air = chip_noise(0.20, 3, lambda t, p: 0.28 * math.sin(math.pi * p) ** 1.4, seed=31)
    return mix_parts(0.24, [(0.0, slide, 1.0), (0.03, air, 1.0)])


def sfx_co2_zip() -> np.ndarray:
    return pulse_sweep(0.10, lambda t, p: 820.0 - 340.0 * (p ** 0.8), lambda t, p: 0.44 * math.exp(-2.8 * p), duty=0.25)


def sfx_photon_hit() -> np.ndarray:
    notes = [1760.0, 2349.32, 2793.83, 3520.0]
    return pulse_sweep(0.13, lambda t, p: notes[min(3, int(p * 4))], lambda t, p: 0.48 * math.exp(-2.4 * p), duty=0.125)


def sfx_photolysis_zap() -> np.ndarray:
    zap = pulse_sweep(0.20, lambda t, p: 1600.0 - 1150.0 * p + 380.0 * math.sin(2.0 * math.pi * 28.0 * t), lambda t, p: 0.58 * math.exp(-3.2 * p), duty=0.125)
    crackle = chip_noise(0.18, 2, lambda t, p: 0.45 * math.exp(-6.0 * p), seed=55)
    return mix_parts(0.22, [(0.0, zap, 1.0), (0.0, crackle, 0.85)])


def sfx_o2_bubble() -> np.ndarray:
    b1 = pulse_sweep(0.055, lambda t, p: 580.0 + 380.0 * p, lambda t, p: 0.48 * math.sin(math.pi * p), duty=0.5)
    b2 = pulse_sweep(0.055, lambda t, p: 780.0 + 420.0 * p, lambda t, p: 0.50 * math.sin(math.pi * p), duty=0.5)
    b3 = pulse_sweep(0.065, lambda t, p: 1040.0 + 520.0 * p, lambda t, p: 0.52 * math.sin(math.pi * p), duty=0.5)
    return mix_parts(0.20, [(0.0, b1, 1.0), (0.058, b2, 1.0), (0.116, b3, 1.0)])


def sfx_glucose_craft() -> np.ndarray:
    notes = [587.33, 739.99, 880.0, 1174.66, 1479.98]
    parts = [(i * 0.048, pulse_sweep(0.26, lambda t, p, ff=f: ff, lambda t, p: 0.42 * math.exp(-3.2 * p), duty=0.25), 1.0) for i, f in enumerate(notes)]
    parts.append((0.0, chip_noise(0.28, 3, lambda t, p: 0.25 * math.exp(-4.5 * p), seed=88), 0.7))
    return mix_parts(0.55, parts)


def sfx_bloom_fanfare() -> np.ndarray:
    notes = [698.46, 880.0, 1046.50, 1396.91, 1760.0]
    parts = []
    for i, f in enumerate(notes):
        dur = 0.36 if i == len(notes) - 1 else 0.14
        parts.append((i * 0.065, pulse_sweep(dur, lambda t, p, ff=f: ff, lambda t, p: 0.48 * math.exp(-2.6 * p), duty=0.5), 1.0))
        parts.append((i * 0.065, pulse_sweep(dur, lambda t, p, ff=f * 0.5: ff, lambda t, p: 0.24 * math.exp(-2.6 * p), duty=0.25), 1.0))
    return mix_parts(0.75, parts)


# --- NEW PHYSIOLOGY & CARNIVOROUS PLANT SFX ---

def sfx_fly_buzz() -> np.ndarray:
    # Crisp 8-bit insect wing buzz swoop
    return pulse_sweep(
        0.32,
        lambda t, p: 175.0 + 38.0 * math.sin(2.0 * math.pi * 17.0 * t) + 45.0 * (1.0 - p),
        lambda t, p: 0.42 * math.sin(math.pi * p) ** 0.65,
        duty=0.125,
    )


def sfx_hair_bend() -> np.ndarray:
    # Tactile elastic mechanoreceptor hair bend ("boink-blip!")
    spring = pulse_sweep(
        0.16,
        lambda t, p: 310.0 + 520.0 * p + 120.0 * math.sin(2.0 * math.pi * 24.0 * t) * (1.0 - p),
        lambda t, p: 0.55 * math.exp(-2.6 * p),
        duty=0.25,
    )
    ping = pulse_sweep(0.08, lambda t, p: 1318.5, lambda t, p: 0.38 * math.exp(-4.0 * p), duty=0.125)
    return mix_parts(0.18, [(0.0, spring, 1.0), (0.07, ping, 1.0)])


def sfx_action_zap() -> np.ndarray:
    # High-voltage plant action-potential discharge!
    steps = [880.0, 1318.5, 1760.0, 2637.0, 1975.5, 2960.0]
    bolt = pulse_sweep(
        0.24,
        lambda t, p: steps[min(len(steps) - 1, int(p * len(steps) * 2) % len(steps))],
        lambda t, p: 0.56 * math.exp(-2.4 * p),
        duty=0.125,
    )
    spark = chip_noise(0.20, 2, lambda t, p: 0.42 * math.exp(-5.0 * p), seed=63)
    return mix_parts(0.25, [(0.0, bolt, 1.0), (0.0, spark, 0.8)])


def sfx_snap_shut() -> np.ndarray:
    # Massive 0.1-second Venus Flytrap jaw slam: fast whip + deep 8-bit mechanical thud + lock click!
    whip = chip_noise(0.11, 3, lambda t, p: 0.58 * (p ** 0.5) * (1.0 - p * 0.4), seed=71)
    slam = pulse_sweep(0.22, lambda t, p: 240.0 * math.exp(-7.5 * p) + 46.0, lambda t, p: 0.75 * math.exp(-5.0 * p), duty=0.5)
    lock = pulse_sweep(0.05, lambda t, p: 1174.66 if p < 0.5 else 783.99, lambda t, p: 0.52 * (1.0 - p), duty=0.25)
    return mix_parts(0.32, [(0.0, whip, 0.9), (0.06, slam, 1.0), (0.07, lock, 0.9)])


def sfx_acid_fizz() -> np.ndarray:
    # Sizzling 8-bit digestive acid bubbles
    fizz = chip_noise(0.26, 4, lambda t, p: 0.36 * math.sin(math.pi * p) * (0.7 + 0.3 * math.sin(48.0 * t)), seed=91)
    bub = pulse_sweep(0.22, lambda t, p: 440.0 + 380.0 * ((p * 3.0) % 1.0), lambda t, p: 0.34 * math.sin(math.pi * p), duty=0.5)
    return mix_parts(0.28, [(0.0, fizz, 1.0), (0.02, bub, 0.85)])


def sfx_enzyme_drop() -> np.ndarray:
    return pulse_sweep(
        0.12,
        lambda t, p: 640.0 - 290.0 * p + 420.0 * (p ** 3),
        lambda t, p: 0.50 * math.sin(math.pi * p) ** 0.8,
        duty=0.5,
    )


def sfx_poke_boop() -> np.ndarray:
    # Tactile 8-bit finger touch poke ("boop-ting!")
    boop = pulse_sweep(0.09, lambda t, p: 280.0 + 520.0 * (p ** 0.7), lambda t, p: 0.56 * math.sin(math.pi * p), duty=0.5)
    ting = pulse_sweep(0.07, lambda t, p: 1567.98, lambda t, p: 0.36 * math.exp(-3.5 * p), duty=0.125)
    return mix_parts(0.14, [(0.0, boop, 1.0), (0.06, ting, 1.0)])


def sfx_fold_zip() -> np.ndarray:
    # Crisp single leaflet pair snap-fold (chain with rising pitch for domino zipper!)
    snap = pulse_sweep(0.065, lambda t, p: 520.0 + 460.0 * p, lambda t, p: 0.48 * (1.0 - p) ** 0.45, duty=0.25)
    rustle = chip_noise(0.05, 3, lambda t, p: 0.24 * math.sin(math.pi * p), seed=44)
    return mix_parts(0.075, [(0.0, snap, 1.0), (0.0, rustle, 0.85)])


def sfx_pest_boing() -> np.ndarray:
    # Startled 8-bit cartoon insect bounce-away!
    return pulse_sweep(
        0.34,
        lambda t, p: (260.0 + 520.0 * p) * (1.0 + 0.16 * math.sin(2.0 * math.pi * 19.0 * t) * (1.0 - p)),
        lambda t, p: 0.52 * math.exp(-2.4 * p),
        duty=0.25,
    )


SFX_BANK: Dict[str, Callable[[], np.ndarray]] = {
    "mode_switch": sfx_mode_switch,
    "reticle_tick": sfx_reticle_tick,
    "reticle_lock": sfx_reticle_lock,
    "dither_dive": sfx_dither_dive,
    "dither_out": sfx_dither_out,
    "callout_pop": sfx_callout_pop,
    "water_blip": sfx_water_blip,
    "mineral_clink": sfx_mineral_clink,
    "xylem_pump": sfx_xylem_pump,
    "stomata_open": sfx_stomata_open,
    "co2_zip": sfx_co2_zip,
    "photon_hit": sfx_photon_hit,
    "photolysis_zap": sfx_photolysis_zap,
    "o2_bubble": sfx_o2_bubble,
    "glucose_craft": sfx_glucose_craft,
    "bloom_fanfare": sfx_bloom_fanfare,
    "fly_buzz": sfx_fly_buzz,
    "hair_bend": sfx_hair_bend,
    "action_zap": sfx_action_zap,
    "snap_shut": sfx_snap_shut,
    "acid_fizz": sfx_acid_fizz,
    "enzyme_drop": sfx_enzyme_drop,
    "poke_boop": sfx_poke_boop,
    "fold_zip": sfx_fold_zip,
    "pest_boing": sfx_pest_boing,
}


def main() -> None:
    ap = argparse.ArgumentParser(description="8BIT EDUCATION Chiptune + 25 SFX Synthesizer")
    ap.add_argument("--theme", choices=["botany-major", "bog-hunt", "mimosa-reflex", "storm-minor"], default="bog-hunt")
    ap.add_argument("--project", default=None, help="Project directory (defaults to parent of scripts/)")
    args = ap.parse_args()

    proj = Path(args.project).resolve() if args.project else Path(__file__).resolve().parents[1]
    audio_dir = proj / "public" / "audio"
    sfx_dir = proj / "public" / "sfx"

    bgm = compose_bgm(args.theme)
    bgm_path = audio_dir / "bgm_8bit.wav"
    write_wav_stereo(bgm_path, bgm)
    seam = float(np.max(np.abs(bgm[0] - bgm[-1])))
    print(f"[8bit-edu] BGM ({args.theme}) -> {bgm_path.name} ({len(bgm)/SR:.3f}s, {BPM} BPM, seam={seam:.4f})")

    for name, fn in SFX_BANK.items():
        write_wav_mono(sfx_dir / f"{name}.wav", fn())
    print(f"[8bit-edu] Generated {len(SFX_BANK)} 8-bit SFX in {sfx_dir}")


if __name__ == "__main__":
    main()
