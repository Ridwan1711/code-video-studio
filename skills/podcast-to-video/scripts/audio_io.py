"""Shared helpers: decode audio to mono float32 with ffmpeg, frame RMS envelope, MFCC + f0. numpy only."""
import subprocess
import numpy as np

SR = 16000


def load_mono(path, sr=SR):
    p = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(sr), "-f", "f32le", "-"], capture_output=True, check=True)
    return np.frombuffer(p.stdout, dtype="<f4").copy()


def rms_envelope(x, fps, sr=SR, floor_db=-45.0):
    """Per-video-frame loudness 0..100 (log scale, noise floor at floor_db relative to full scale)."""
    hop = sr / fps
    n = int(len(x) / hop)
    out = []
    for i in range(n):
        seg = x[int(i * hop): int((i + 1) * hop)]
        r = float(np.sqrt(np.mean(seg ** 2))) if len(seg) else 0.0
        db = 20 * np.log10(max(r, 1e-6))
        out.append(int(round(max(0.0, min(1.0, (db - floor_db) / (-floor_db - 12))) * 100)))
    return out


def _mel(f):
    return 2595 * np.log10(1 + f / 700)


def _imel(m):
    return 700 * (10 ** (m / 2595) - 1)


def mfcc(x, sr=SR, n_mfcc=13, n_mels=26, win=0.025, hop=0.010, nfft=512):
    """Returns (frames x n_mfcc) and the frame hop in seconds."""
    w, h = int(win * sr), int(hop * sr)
    if len(x) < w:
        x = np.pad(x, (0, w - len(x)))
    n = 1 + (len(x) - w) // h
    idx = np.arange(w)[None, :] + h * np.arange(n)[:, None]
    fr = x[idx] * np.hanning(w)[None, :]
    spec = np.abs(np.fft.rfft(fr, nfft)) ** 2
    mels = np.linspace(_mel(80), _mel(sr / 2), n_mels + 2)
    hz = _imel(mels)
    bins = np.floor((nfft + 1) * hz / sr).astype(int)
    fb = np.zeros((n_mels, nfft // 2 + 1))
    for m in range(1, n_mels + 1):
        l, c, r = bins[m - 1], bins[m], bins[m + 1]
        for k in range(l, c):
            fb[m - 1, k] = (k - l) / max(1, c - l)
        for k in range(c, r):
            fb[m - 1, k] = (r - k) / max(1, r - c)
    logm = np.log(spec @ fb.T + 1e-10)
    k = np.arange(n_mels)
    dct = np.cos(np.pi / n_mels * (k[None, :] + 0.5) * np.arange(n_mfcc)[:, None])
    return logm @ dct.T, hop


def f0_track(x, sr=SR, hop=0.010, win=0.040, fmin=70, fmax=400, thr=0.3):
    """Autocorrelation pitch per hop; 0 for unvoiced / silent frames."""
    w, h = int(win * sr), int(hop * sr)
    n = max(0, 1 + (len(x) - w) // h)
    lo, hi = int(sr / fmax), int(sr / fmin)
    out = np.zeros(n)
    for i in range(n):
        s = x[i * h: i * h + w]
        s = s - s.mean()
        e = float(np.dot(s, s))
        if e < 1e-5 * w:
            continue
        ac = np.correlate(s, s, "full")[w - 1:]
        seg = ac[lo:hi]
        if len(seg) == 0:
            continue
        k = int(np.argmax(seg))
        if seg[k] / ac[0] > thr:
            out[i] = sr / (lo + k)
    return out
