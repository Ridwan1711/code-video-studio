#!/usr/bin/env python3
"""
Procedural background music for Code Video Studio (copyright-free, loopable).

  python .agents/skills/code-video-studio/scripts/generate_bgm.py \
      --out-dir projects/<slug>/public/bgm --styles upbeat,lofi,tense,chiptune --seed 7

Styles
  upbeat    bright marimba + pluck bass + claps/shaker, major key (hook, hustle, success, cta)
  lofi      warm electric piano, swung boom-bap, vinyl crackle (calm, wholesome, sad)
  tense     minor pizzicato ostinato, pulsing low bass, ticking hats (tense, twist, night)
  chiptune  pulse-wave arps, triangle bass, noise drums (pixel-sim)

Each track is 16 bars (two 8-bar sections A/B) rendered as a seamless loop:
the reverb/delay tail is wrapped back onto the start. Writes <style>.wav
(44.1 kHz 16-bit stereo) and bgm.json (bpm, key, loop length, moods).
Same seed = same music. Requires numpy + ffmpeg (only for the loudness check).
"""

import argparse
import json
import math
import random
import subprocess
import wave
from pathlib import Path

import numpy as np

SR = 44100

MAJOR = [0, 2, 4, 5, 7, 9, 11]
MINOR = [0, 2, 3, 5, 7, 8, 10]
HARM_MINOR = [0, 2, 3, 5, 7, 8, 11]

STYLE_MOODS = {
    "upbeat": ["hook", "hustle", "success", "cta"],
    "lofi": ["calm", "wholesome", "sad"],
    "tense": ["tense", "twist", "night", "struggle"],
    "chiptune": ["pixel"],
}


def mtof(m: float) -> float:
    return 440.0 * 2 ** ((m - 69) / 12)


# ----------------------------------------------------------------------------- dsp


def fft_filter(x: np.ndarray, lo: float = 0.0, hi: float = SR / 2, slope: float = 1.0) -> np.ndarray:
    """Smooth band-pass on a whole buffer via FFT (no scipy needed)."""
    n = len(x)
    if n == 0:
        return x
    spec = np.fft.rfft(x)
    f = np.fft.rfftfreq(n, 1 / SR)
    gain = np.ones_like(f)
    if hi < SR / 2:
        gain *= 1.0 / (1.0 + (f / hi) ** (4 * slope))
    if lo > 0:
        gain *= 1.0 / (1.0 + (lo / np.maximum(f, 1e-3)) ** (4 * slope))
    return np.fft.irfft(spec * gain, n)


def adsr(n: int, a: float, d: float, s: float, r: float, hold: float) -> np.ndarray:
    """Envelope in seconds; `hold` = time the key is held (before release)."""
    t = np.arange(n) / SR
    env = np.empty(n)
    a = max(a, 1e-4)
    env = np.where(t < a, t / a, 1.0)
    dec = (t >= a) & (t < a + d)
    env = np.where(dec, 1 - (1 - s) * (t - a) / max(d, 1e-4), env)
    env = np.where(t >= a + d, s, env)
    rel = t >= hold
    env = np.where(rel, env * np.exp(-(t - hold) / max(r, 1e-3)), env)
    return env


def make_reverb_ir(seconds: float = 1.6, decay: float = 3.2, seed: int = 0) -> np.ndarray:
    rng = np.random.default_rng(seed)
    n = int(SR * seconds)
    t = np.arange(n) / SR
    ir = rng.standard_normal((n, 2)) * np.exp(-decay * t)[:, None]
    ir[: int(SR * 0.012)] = 0  # pre-delay
    ir[:, 0] = fft_filter(ir[:, 0], 200, 7000)
    ir[:, 1] = fft_filter(ir[:, 1], 200, 7000)
    return ir / np.sqrt(np.sum(ir**2) / 2)


def convolve_stereo(x: np.ndarray, ir: np.ndarray) -> np.ndarray:
    n = len(x) + len(ir) - 1
    size = 1 << (n - 1).bit_length()
    out = np.zeros((n, 2))
    mono = x.mean(axis=1) if x.ndim == 2 else x
    X = np.fft.rfft(mono, size)
    for c in range(2):
        out[:, c] = np.fft.irfft(X * np.fft.rfft(ir[:, c], size), size)[:n]
    return out


def stereo_delay(x: np.ndarray, delay_s: float, feedback: float = 0.35, taps: int = 4, spread: bool = True) -> np.ndarray:
    d = int(delay_s * SR)
    out = np.zeros((len(x) + d * taps, 2))
    out[: len(x)] += x
    g = 1.0
    for k in range(1, taps + 1):
        g *= feedback
        seg = x * g
        if spread:
            seg = seg[:, ::-1] if k % 2 else seg  # ping-pong
        out[d * k : d * k + len(x)] += seg
    return out


# ------------------------------------------------------------------------ voices


def osc_sine(f, t):
    return np.sin(2 * np.pi * f * t)


def voice_marimba(f, dur, vel):
    n = int(SR * (dur + 0.6))
    t = np.arange(n) / SR
    s = osc_sine(f, t) * np.exp(-t * 7) + 0.35 * osc_sine(f * 3.93, t) * np.exp(-t * 28) + 0.12 * osc_sine(f * 9.2, t) * np.exp(-t * 60)
    s *= np.minimum(1, t / 0.002)
    return s * vel


def voice_epiano(f, dur, vel):
    n = int(SR * (dur + 0.9))
    t = np.arange(n) / SR
    env = adsr(n, 0.004, 0.6, 0.35, 0.35, dur)
    trem = 1 + 0.12 * np.sin(2 * np.pi * 4.6 * t)
    s = osc_sine(f, t) + 0.45 * osc_sine(2 * f, t) * np.exp(-t * 3) + 0.18 * osc_sine(3 * f, t) * np.exp(-t * 9)
    s += 0.25 * osc_sine(f * 7.0, t) * np.exp(-t * 40)  # tine "bark"
    return s * env * trem * vel


def voice_pluck(f, dur, vel, bright=0.5, decay=0.996, seed=0):
    """Karplus-Strong, vectorized per period."""
    n = int(SR * (dur + 0.35))
    p = max(2, int(round(SR / f)))
    rng = np.random.default_rng(seed)
    buf = rng.uniform(-1, 1, p)
    buf = fft_filter(np.tile(buf, 4), 0, 1500 + 7000 * bright)[:p]
    out = np.zeros(n)
    out[:p] = buf
    i = p
    while i < n:
        prev = out[i - p : i]
        nxt = decay * 0.5 * (prev + np.roll(prev, 1))
        m = min(p, n - i)
        out[i : i + m] = nxt[:m]
        i += p
    env = adsr(n, 0.001, 0.05, 1.0, 0.08, dur)
    return out * env * vel


def voice_bass(f, dur, vel):
    n = int(SR * (dur + 0.12))
    t = np.arange(n) / SR
    env = adsr(n, 0.005, 0.15, 0.7, 0.06, dur)
    s = osc_sine(f, t) + 0.3 * np.tanh(3 * osc_sine(f, t)) + 0.15 * osc_sine(2 * f, t)
    return s * env * vel


def voice_pad(f, dur, vel):
    n = int(SR * (dur + 0.8))
    t = np.arange(n) / SR
    env = adsr(n, 0.35, 0.4, 0.8, 0.6, dur)
    s = np.zeros(n)
    for det in (-0.08, 0.0, 0.07):
        ph = (f * (1 + det / 12) * t) % 1.0
        s += 2 * ph - 1
    s = fft_filter(s / 3, 0, 1800)
    return s * env * vel


def voice_glock(f, dur, vel):
    n = int(SR * (dur + 0.8))
    t = np.arange(n) / SR
    vib = 1 + 0.004 * np.sin(2 * np.pi * 5.5 * t) * np.minimum(1, t / 0.3)
    s = osc_sine(f * vib, t) * np.exp(-t * 3.5) + 0.25 * osc_sine(f * 2.76, t) * np.exp(-t * 14)
    return s * np.minimum(1, t / 0.003) * vel


def voice_pulse(f, dur, vel, duty=0.25):
    n = int(SR * (dur + 0.05))
    t = np.arange(n) / SR
    s = np.where((f * t) % 1.0 < duty, 1.0, -1.0)
    env = adsr(n, 0.002, 0.08, 0.6, 0.03, dur)
    return s * env * vel


def voice_triangle(f, dur, vel):
    n = int(SR * (dur + 0.03))
    t = np.arange(n) / SR
    s = 2 * np.abs(2 * ((f * t) % 1.0) - 1) - 1
    s = np.round(s * 8) / 8  # 4-bit-ish steps, NES flavor
    env = adsr(n, 0.002, 0.02, 0.9, 0.02, dur)
    return s * env * vel


def drum(kind, vel, rng):
    if kind == "kick":
        n = int(SR * 0.45)
        t = np.arange(n) / SR
        f = 48 + 110 * np.exp(-t * 32)
        ph = 2 * np.pi * np.cumsum(f) / SR
        s = np.sin(ph) * np.exp(-t * 7) + 0.3 * np.exp(-t * 300) * rng.uniform(-1, 1, n)
        return np.tanh(1.5 * s) * vel
    if kind in ("snare", "clap"):
        n = int(SR * 0.35)
        t = np.arange(n) / SR
        noise = fft_filter(rng.uniform(-1, 1, n), 900, 9000)
        if kind == "snare":
            s = noise * np.exp(-t * 16) * 0.9 + 0.5 * osc_sine(190, t) * np.exp(-t * 30)
        else:
            env = np.zeros(n)
            for k, off in enumerate((0.0, 0.011, 0.022)):
                m = t >= off
                env[m] += np.exp(-(t[m] - off) * (120 if k < 2 else 14))
            s = noise * env * 0.8
        return s * vel
    if kind in ("hat", "shaker", "openhat"):
        dur = 0.06 if kind == "hat" else 0.12 if kind == "shaker" else 0.3
        n = int(SR * dur)
        t = np.arange(n) / SR
        s = fft_filter(rng.uniform(-1, 1, n), 6500 if kind != "shaker" else 4500, 15000)
        att = np.minimum(1, t / (0.012 if kind == "shaker" else 0.0005))
        return s * att * np.exp(-t * (70 if kind == "hat" else 25 if kind == "shaker" else 10)) * vel
    if kind == "noisehit":  # chiptune drum
        n = int(SR * 0.12)
        t = np.arange(n) / SR
        s = np.sign(rng.uniform(-1, 1, n // 8 + 1)).repeat(8)[:n]
        return s * np.exp(-t * 30) * vel
    if kind == "timpani":
        n = int(SR * 1.4)
        t = np.arange(n) / SR
        s = osc_sine(65, t) * np.exp(-t * 2.5) + 0.4 * osc_sine(98, t) * np.exp(-t * 4) + 0.2 * fft_filter(rng.uniform(-1, 1, n), 0, 600) * np.exp(-t * 9)
        return s * vel
    raise ValueError(kind)


# ---------------------------------------------------------------------- composer


class Track:
    def __init__(self, bars: int, bpm: float):
        self.bpm = bpm
        self.beat = 60.0 / bpm
        self.bars = bars
        self.length = int(SR * bars * 4 * self.beat)
        self.buses = {}

    def bus(self, name):
        if name not in self.buses:
            self.buses[name] = np.zeros((self.length + SR * 3, 2))
        return self.buses[name]

    def add(self, bus, sig, beat_pos, pan=0.0, gain=1.0):
        start = int(beat_pos * self.beat * SR)
        if start >= self.length:
            return
        if start < 0:  # humanize pushed the very first note before 0
            sig = sig[-start:]
            start = 0
        b = self.bus(bus)
        end = min(len(b), start + len(sig))
        seg = sig[: end - start] * gain
        lg = math.cos((pan + 1) * math.pi / 4)
        rg = math.sin((pan + 1) * math.pi / 4)
        b[start:end, 0] += seg * lg
        b[start:end, 1] += seg * rg


def chord_tones(scale, root_midi, degree, seventh=False):
    """Stack thirds on a scale degree (0-based). Returns MIDI notes."""
    idx = [degree, degree + 2, degree + 4] + ([degree + 6] if seventh else [])
    notes = []
    for i in idx:
        octave, step = divmod(i, 7)
        notes.append(root_midi + scale[step] + 12 * octave)
    return notes


def scale_note(scale, root_midi, i):
    octave, step = divmod(i, 7)
    return root_midi + scale[step] + 12 * octave


def make_melody(rng, scale, root, prog, bars_per_chord=1, density=0.5, low=7, high=15):
    """Motif-based melody: a 2-bar idea, varied, call & response. Returns [(beat, dur, midi)]."""
    rhythms = [
        [(0, 1), (1, 0.5), (1.5, 0.5), (2, 1.5)],
        [(0, 0.5), (0.5, 0.5), (1, 1), (2.5, 0.5), (3, 1)],
        [(0, 1.5), (1.5, 0.5), (2, 0.5), (2.5, 0.5), (3, 1)],
        [(0.5, 0.5), (1, 0.5), (1.5, 1), (3, 1)],
        [(0, 0.75), (0.75, 0.75), (1.5, 0.5), (2, 2)],
    ]
    motif_r = [rhythms[rng.integers(len(rhythms))], rhythms[rng.integers(len(rhythms))]]
    out = []
    pos_idx = int(rng.integers(low + 2, high - 2))
    bars = len(prog) * bars_per_chord
    for bar in range(bars):
        deg = prog[(bar // bars_per_chord) % len(prog)]
        tones = {(deg + k) % 7 for k in (0, 2, 4)}
        r = motif_r[bar % 2]
        phrase_end = bar % 4 == 3
        for j, (b, d) in enumerate(r):
            if rng.random() > density + 0.35 and not (j == 0):
                continue
            strong = b in (0, 2)
            step = int(rng.choice([-2, -1, -1, 1, 1, 2, 0]))
            cand = pos_idx + step
            if strong:
                # snap to nearest chord tone on strong beats
                for off in (0, -1, 1, -2, 2):
                    if (cand + off) % 7 in tones:
                        cand += off
                        break
            cand = max(low, min(high, cand))
            pos_idx = cand
            dur = d * (1.6 if phrase_end and j == len(r) - 1 else 0.9)
            out.append((bar * 4 + b, dur, scale_note(scale, root, cand)))
    return out


def compose(style: str, seed: int):
    rng = np.random.default_rng(seed)
    rnd = random.Random(seed)
    bars = 16
    if style == "upbeat":
        bpm, scale, root = 116, MAJOR, 60 + int(rng.choice([0, 2, 5, 7]))  # C/D/F/G
        A, B = [0, 4, 5, 3], [5, 3, 0, 4]  # I V vi IV | vi IV I V
    elif style == "lofi":
        bpm, scale, root = 82, MAJOR, 60 + int(rng.choice([2, 3, 5, 8]))
        A, B = [1, 4, 0, 5], [3, 2, 1, 4]  # ii V I vi | IV iii ii V
    elif style == "tense":
        bpm, scale, root = 98, HARM_MINOR, 57 + int(rng.choice([0, 2, 4]))  # A/B/C# minor
        A, B = [0, 0, 5, 4], [3, 0, 5, 4]  # i i VI V | iv i VI V
    elif style == "chiptune":
        bpm, scale, root = 140, MAJOR, 60 + int(rng.choice([0, 2, 7]))
        A, B = [0, 5, 3, 4], [3, 4, 2, 5]  # I vi IV V | IV V iii vi
    else:
        raise ValueError(style)

    tr = Track(bars, bpm)
    prog = (A * 2) + (B * 2)  # 16 bars, one chord per bar
    swing = 0.58 if style == "lofi" else 0.5

    def sw(beat_pos):  # swing 8ths
        frac = beat_pos % 1.0
        if abs(frac - 0.5) < 1e-6:
            return beat_pos - 0.5 + swing
        return beat_pos

    def hum():
        return rnd.uniform(-0.012, 0.012)

    for bar, deg in enumerate(prog):
        b0 = bar * 4
        section_b = bar >= 8
        tones = chord_tones(scale, root, deg, seventh=(style == "lofi"))
        bass_root = tones[0] - 24 if tones[0] - 24 >= 33 else tones[0] - 12

        if style == "upbeat":
            # marimba arpeggio, syncopated
            patt = [0, 1, 2, 3, 2, 1, 2, 1] if bar % 2 == 0 else [0, 2, 1, 3, 2, 3, 1, 2]
            notes = tones + [tones[0] + 12]
            for k, pi in enumerate(patt):
                if k in (3, 6) and rnd.random() < 0.3:
                    continue
                tr.add("keys", voice_marimba(mtof(notes[pi] + 12), 0.2, 0.32 + rnd.uniform(-0.05, 0.05)), b0 + k * 0.5 + hum(), pan=0.25 * (1 if k % 2 else -1))
            # pluck bass
            for bpos, off, d in ((0, 0, 0.9), (1.5, 12, 0.4), (2, 7, 0.9), (3.5, 0, 0.4)):
                tr.add("bass", voice_pluck(mtof(bass_root + off), d, 0.55, bright=0.25, decay=0.993, seed=bar * 7 + int(bpos * 2)), b0 + bpos)
            # soft pad
            for m in tones:
                tr.add("pad", voice_pad(mtof(m), 4 * tr.beat * 0.95, 0.06), b0, pan=rnd.uniform(-0.4, 0.4))
            # drums
            for k in range(4):
                if k in (0, 2):
                    tr.add("drums", drum("kick", 0.9, rng), b0 + k)
                if k in (1, 3):
                    tr.add("drums", drum("clap", 0.55, rng), b0 + k + 0.01, pan=0.05)
            for k in range(8):
                tr.add("drums", drum("shaker", 0.22 + (0.1 if k % 2 else 0), rng), b0 + k * 0.5, pan=0.3)
            if bar % 4 == 3:
                tr.add("drums", drum("openhat", 0.25, rng), b0 + 3.5, pan=-0.2)

        elif style == "lofi":
            # e-piano chord stabs, strummed
            for bpos in (0, 2.5) if bar % 2 == 0 else (0, 1.5, 3):
                for i, m in enumerate(tones):
                    tr.add("keys", voice_epiano(mtof(m), 1.4 if bpos == 0 else 0.7, 0.16), sw(b0 + bpos) + i * 0.02 + hum(), pan=-0.15 + 0.1 * i)
            # bass: root + passing note
            tr.add("bass", voice_bass(mtof(bass_root), 1.8, 0.5), b0)
            nxt = chord_tones(scale, root, prog[(bar + 1) % len(prog)])[0] - 24
            tr.add("bass", voice_bass(mtof(bass_root + 7 if rnd.random() < 0.5 else nxt + 1), 0.8, 0.4), sw(b0 + 2.5))
            # boom-bap
            tr.add("drums", drum("kick", 0.8, rng), b0)
            tr.add("drums", drum("kick", 0.55, rng), sw(b0 + 2.5))
            tr.add("drums", drum("snare", 0.45, rng), b0 + 1 + hum())
            tr.add("drums", drum("snare", 0.45, rng), b0 + 3 + hum())
            for k in range(8):
                tr.add("drums", drum("hat", 0.18 if k % 2 else 0.26, rng), sw(b0 + k * 0.5) + hum(), pan=0.25)

        elif style == "tense":
            # pizzicato ostinato on 8ths
            pat = [0, 2, 1, 2, 0, 2, 1, 2]
            for k, pi in enumerate(pat):
                tr.add("keys", voice_pluck(mtof(tones[pi] + 12), 0.18, 0.32, bright=0.6, decay=0.985, seed=bar * 11 + k), b0 + k * 0.5, pan=-0.3 if k % 2 else 0.3)
            # pulsing low bass 8ths
            for k in range(8):
                tr.add("bass", voice_bass(mtof(bass_root), 0.22, 0.42 if k % 2 == 0 else 0.3), b0 + k * 0.5)
            # sustained dark pad, louder in B
            for m in tones[:2]:
                tr.add("pad", voice_pad(mtof(m - 12), 4 * tr.beat, 0.07 if section_b else 0.045), b0)
            for k in range(8):
                tr.add("drums", drum("hat", 0.2, rng), b0 + k * 0.5 + 0.25, pan=0.35)
            tr.add("drums", drum("kick", 0.7, rng), b0)
            if section_b:
                tr.add("drums", drum("kick", 0.5, rng), b0 + 2.5)
            if bar % 2 == 1:
                tr.add("drums", drum("timpani", 0.5, rng), b0 + 3.5)

        elif style == "chiptune":
            # fast 16th arpeggio
            arp = tones + [tones[0] + 12]
            for k in range(16):
                m = arp[[0, 1, 2, 3, 2, 1, 2, 1][k % 8]] + 12
                tr.add("keys", voice_pulse(mtof(m), 0.11, 0.12, duty=0.125), b0 + k * 0.25, pan=0.2)
            # triangle bass octave jumps
            for k in range(8):
                tr.add("bass", voice_triangle(mtof(bass_root + (12 if k % 2 else 0)), 0.22, 0.45), b0 + k * 0.5)
            for k in range(4):
                tr.add("drums", drum("noisehit", 0.5 if k in (1, 3) else 0.3, rng), b0 + k, pan=0.0)
            for k in range(8):
                if k % 2:
                    tr.add("drums", drum("hat", 0.15, rng), b0 + k * 0.5)

    # melody: quiet in A, featured in B (BGM must not fight the narration)
    if style != "tense":
        mel = make_melody(rng, scale, root, prog[8:], density=0.55)
        vel_b = {"upbeat": 0.22, "lofi": 0.14, "chiptune": 0.1}[style]
        for beat_pos, dur, m in mel:
            p = 8 * 4 + beat_pos
            if style == "upbeat":
                sig = voice_glock(mtof(m + 12), dur * tr.beat, vel_b)
            elif style == "lofi":
                sig = fft_filter(voice_glock(mtof(m), dur * tr.beat, vel_b), 0, 3000)
            else:
                sig = voice_pulse(mtof(m + 12), dur * tr.beat * 0.9, vel_b, duty=0.5)
            tr.add("lead", sig, sw(p) if style == "lofi" else p, pan=0.1)
        # a sparse, quiet answer phrase in the 2nd half of A (built on A's own chords)
        mel_a = make_melody(rng, scale, root, prog[4:8], density=0.3)
        for beat_pos, dur, m in mel_a:
            sig = voice_glock(mtof(m + 12), dur * tr.beat, vel_b * 0.45) if style != "chiptune" else voice_pulse(mtof(m + 12), dur * tr.beat * 0.9, vel_b * 0.45)
            tr.add("lead", sig, 16 + beat_pos, pan=-0.2)

    return tr, {"bpm": bpm, "root": root, "scale": "minor" if scale is not MAJOR else "major"}


def mixdown(tr: Track, style: str) -> np.ndarray:
    gains = {
        "upbeat": {"keys": 0.9, "bass": 0.8, "pad": 1.0, "drums": 0.7, "lead": 0.8},
        "lofi": {"keys": 1.0, "bass": 0.9, "pad": 1.0, "drums": 0.65, "lead": 0.8},
        "tense": {"keys": 0.9, "bass": 0.85, "pad": 1.0, "drums": 0.7, "lead": 0.8},
        "chiptune": {"keys": 0.8, "bass": 0.8, "pad": 1.0, "drums": 0.6, "lead": 0.8},
    }[style]
    total = None
    for name, b in tr.buses.items():
        sig = b * gains.get(name, 1.0)
        total = sig if total is None else total + sig
    assert total is not None
    # sidechain pump on non-drum buses for upbeat (kick on 1 and 3)
    if style == "upbeat":
        t = np.arange(len(total)) / SR
        phase = (t / (tr.beat * 2)) % 1.0
        pump = 1 - 0.25 * np.exp(-phase * 9)
        for name in ("keys", "pad", "bass"):
            if name in tr.buses:
                total -= tr.buses[name] * gains[name] * (1 - pump)[:, None]
    # send: delay on lead, reverb on everything (less on bass/drums)
    send = np.zeros_like(total)
    for name, b in tr.buses.items():
        amt = {"keys": 0.35, "pad": 0.5, "lead": 0.55, "drums": 0.12, "bass": 0.05}.get(name, 0.2)
        if style == "chiptune":
            amt *= 0.4
        send += b * gains.get(name, 1.0) * amt
    if "lead" in tr.buses:
        dl = stereo_delay(tr.buses["lead"] * 0.35, tr.beat * 0.75, 0.4, 4)
        total = np.pad(total, ((0, max(0, len(dl) - len(total))), (0, 0)))
        total[: len(dl)] += dl
    ir = make_reverb_ir(1.8 if style == "lofi" else 1.4, 3.0)
    wet = convolve_stereo(send, ir) * (0.25 if style != "chiptune" else 0.12)
    total = np.pad(total, ((0, max(0, len(wet) - len(total))), (0, 0)))
    total[: len(wet)] += wet

    # seamless loop: wrap everything after the loop end back onto the start
    L = tr.length
    loop = total[:L].copy()
    tail = total[L:]
    k = 0
    while k < len(tail):
        seg = tail[k : k + L]
        loop[: len(seg)] += seg
        k += L

    if style == "lofi":
        rng = np.random.default_rng(99)
        crackle = np.zeros(L)
        idx = rng.integers(0, L, size=int(L / SR * 9))
        crackle[idx] = rng.uniform(-1, 1, len(idx)) * 0.35
        hiss = fft_filter(rng.standard_normal(L) * 0.006, 1500, 6000)
        loop += (fft_filter(crackle, 800, 8000) + hiss)[:, None]
        loop[:, 0] = fft_filter(loop[:, 0], 0, 9000)
        loop[:, 1] = fft_filter(loop[:, 1], 0, 9000)
    if style == "chiptune":
        loop[:, 0] = fft_filter(loop[:, 0], 30, 11000)
        loop[:, 1] = fft_filter(loop[:, 1], 30, 11000)
    else:
        loop[:, 0] = fft_filter(loop[:, 0], 30, 16000)
        loop[:, 1] = fft_filter(loop[:, 1], 30, 16000)

    # level: RMS target then soft limit
    rms = np.sqrt(np.mean(loop**2))
    loop *= 0.12 / max(rms, 1e-6)
    loop = np.tanh(loop * 1.1) / np.tanh(1.1)
    peak = np.max(np.abs(loop))
    if peak > 0.89:
        loop *= 0.89 / peak
    return loop


def write_wav(path: Path, x: np.ndarray) -> None:
    pcm = (np.clip(x, -1, 1) * 32767).astype("<i2")
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())


def measure_lufs(path: Path):
    try:
        out = subprocess.run(
            ["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-af", "ebur128=peak=true", "-f", "null", "-"],
            capture_output=True,
            text=True,
        ).stderr
        integ = [l for l in out.splitlines() if l.strip().startswith("I:")]
        peak = [l for l in out.splitlines() if l.strip().startswith("Peak:")]
        return (integ[-1].split()[1] if integ else "?"), (peak[-1].split()[1] if peak else "?")
    except Exception:
        return "?", "?"


NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]


def main() -> None:
    ap = argparse.ArgumentParser(description="Procedural, loopable, copyright-free BGM")
    ap.add_argument("--out-dir", required=True)
    ap.add_argument("--styles", default="upbeat,lofi,tense,chiptune")
    ap.add_argument("--seed", type=int, default=7)
    a = ap.parse_args()
    out = Path(a.out_dir)
    out.mkdir(parents=True, exist_ok=True)
    manifest_path = out / "bgm.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.exists() else {}
    for style in [s.strip() for s in a.styles.split(",") if s.strip()]:
        tr, info = compose(style, a.seed)
        loop = mixdown(tr, style)
        path = out / f"{style}.wav"
        write_wav(path, loop)
        lufs, peak = measure_lufs(path)
        seam = float(np.max(np.abs(loop[0] - loop[-1])))
        key = f"{NOTE_NAMES[info['root'] % 12]} {info['scale']}"
        manifest[style] = {
            "file": f"bgm/{style}.wav",
            "bpm": info["bpm"],
            "key": key,
            "loopSec": round(len(loop) / SR, 3),
            "moods": STYLE_MOODS[style],
            "seed": a.seed,
        }
        print(f"[bgm] {style:9s} {info['bpm']} bpm, {key:9s} {len(loop) / SR:5.1f}s loop, {lufs} LUFS, peak {peak} dBFS, seam jump {seam:.3f} -> {path}")
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"[bgm] manifest -> {manifest_path}")


if __name__ == "__main__":
    main()
