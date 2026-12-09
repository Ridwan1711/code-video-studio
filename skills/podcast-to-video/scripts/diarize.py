#!/usr/bin/env python3
"""Who said each word? Adds a `speaker` to every word of a transcript.

  python diarize.py --audio mix.mp3 --transcript transcript.json --speakers 2 --out transcript_spk.json [--truth timeline.json]

backend "light" (default): numpy only, offline, no model download, no token. Per word: mean MFCC (timbre) + median pitch,
k-means with k = --speakers (deterministic farthest-point init), then removes one-word flips inside a turn. Works for
distinct voices on a clean recording (two mics, TTS dialogue, a host and a guest of different timbre). It can confuse two
similar voices or overlapping speech: check with --truth when you have ground truth, or listen to the lower thirds.
backend "pyannote": better on hard audio. Needs `pip install pyannote.audio`, a Hugging Face token and accepting the model
terms (gated). Not run in the sandbox. Labels come from pyannote turns mapped onto words by overlap.

--turn-gap (default 0.5 s): inside a run of words with no pause that long, everyone gets the majority speaker. On the
TTS dialogue test (fakta-mitos ep11, two male voices) accuracy is 83% per word, 86% with one-word flip removal and 98% with
--turn-gap 0.5 (the real turn changes had pauses of 0.57-1.2 s). Natural conversation has shorter gaps and overlaps: use a lower gap
and expect less; review the result.

Names: speakers are labelled S1, S2... in order of first appearance. Rename with --names raka,doni (same order).
"""
import argparse, itertools, json, sys
from pathlib import Path
import numpy as np
from audio_io import SR, f0_track, load_mono, mfcc


def word_features(x, words):
    cep, hop = mfcc(x)
    f0 = f0_track(x)
    feats, ok = [], []
    for w in words:
        a, b = int(w["start"] / hop), max(int(w["start"] / hop) + 2, int(w["end"] / hop))
        c = cep[a:b, 1:13]
        if len(c) == 0:
            feats.append(None); ok.append(False); continue
        p = f0[a:b]
        p = p[p > 0]
        lf0 = float(np.log(np.median(p))) if len(p) >= 3 else np.nan
        feats.append(np.concatenate([c.mean(0), [lf0]]))
        ok.append(True)
    return feats, ok


def kmeans(X, k, iters=30):
    # farthest-point init, deterministic
    cent = [X[int(np.argmax(X[:, -1]))]]
    while len(cent) < k:
        d = np.min([np.sum((X - c) ** 2, 1) for c in cent], 0)
        cent.append(X[int(np.argmax(d))])
    cent = np.array(cent)
    for _ in range(iters):
        lab = np.argmin(((X[:, None, :] - cent[None]) ** 2).sum(2), 1)
        new = np.array([X[lab == j].mean(0) if np.any(lab == j) else cent[j] for j in range(k)])
        if np.allclose(new, cent):
            break
        cent = new
    return lab


def light(audio, words, k):
    x = load_mono(audio)
    feats, ok = word_features(x, words)
    good = [i for i, o in enumerate(ok) if o]
    F = np.array([feats[i] for i in good], dtype=float)
    # words without a pitch estimate take the column mean so they do not decide the split
    colmean = np.nanmean(F, 0)
    F = np.where(np.isnan(F), colmean, F)
    mu, sd = F.mean(0), F.std(0) + 1e-6
    Z = (F - mu) / sd
    Z[:, -1] *= 3.0  # pitch is the strongest single cue between two voices
    lab = kmeans(Z, k)
    out = [0] * len(words)
    for j, i in enumerate(good):
        out[i] = int(lab[j])
    return out


def smooth(lab, words, gap=0.45):
    lab = list(lab)
    for i in range(1, len(lab) - 1):
        if lab[i - 1] == lab[i + 1] != lab[i] and words[i]["start"] - words[i - 1]["end"] < gap and words[i + 1]["start"] - words[i]["end"] < gap:
            lab[i] = lab[i - 1]
    return lab


def by_run(lab, words, gap):
    """A speaker change needs a pause of at least `gap` seconds: inside a continuous run, everyone takes the majority label."""
    out = list(lab)
    i = 0
    while i < len(lab):
        j = i
        while j + 1 < len(lab) and words[j + 1]["start"] - words[j]["end"] < gap:
            j += 1
        seg = lab[i: j + 1]
        counts = {}
        for v in seg:
            counts[v] = counts.get(v, 0) + 1
        maj = max(counts, key=lambda k: (counts[k], -k))
        for q in range(i, j + 1):
            out[q] = maj
        i = j + 1
    return out


def pyannote(audio, words, k):
    from pyannote.audio import Pipeline  # type: ignore
    pipe = Pipeline.from_pretrained("pyannote/speaker-diarization-3.1")
    dia = pipe(str(audio), num_speakers=k)
    turns = [(t.start, t.end, s) for t, _, s in dia.itertracks(yield_label=True)]
    names = {}
    out = []
    for w in words:
        best, bo = None, 0.0
        for a, b, s in turns:
            o = min(b, w["end"]) - max(a, w["start"])
            if o > bo:
                best, bo = s, o
        out.append(names.setdefault(best, len(names)) if best is not None else 0)
    return out


def truth_words(tl):
    t = json.loads(Path(tl).read_text(encoding="utf-8"))
    fps = t["fps"]
    out = []
    for s in t["scenes"]:
        for w in s["words"]:
            out.append((s["startFrame"] + w["startFrame"], w.get("speaker")))
    return out, fps


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--audio", required=True)
    ap.add_argument("--transcript", required=True)
    ap.add_argument("--speakers", type=int, default=2)
    ap.add_argument("--backend", choices=["light", "pyannote"], default="light")
    ap.add_argument("--turn-gap", type=float, default=0.5, help="min pause (s) between two speakers; lower it (0.2-0.3) for fast, overlapping talk; 0 = off")
    ap.add_argument("--names", default="")
    ap.add_argument("--out", required=True)
    ap.add_argument("--truth", help="timeline.json with speaker tags: print accuracy")
    a = ap.parse_args()
    tr = json.loads(Path(a.transcript).read_text(encoding="utf-8"))
    words = tr["words"]
    lab = (light if a.backend == "light" else pyannote)(a.audio, words, a.speakers)
    lab = smooth(lab, words)
    if a.turn_gap > 0:
        lab = by_run(lab, words, a.turn_gap)
    # order by first appearance
    order = {}
    for l in lab:
        order.setdefault(l, len(order))
    names = [n for n in a.names.split(",") if n]
    for w, l in zip(words, lab):
        i = order[l]
        w["speaker"] = names[i] if i < len(names) else f"S{i+1}"
    tr["diarization"] = {"backend": a.backend, "speakers": a.speakers}
    Path(a.out).write_text(json.dumps(tr, ensure_ascii=False, indent=1), encoding="utf-8")
    cnt = {}
    for w in words:
        cnt[w["speaker"]] = cnt.get(w["speaker"], 0) + 1
    print(f"{len(words)} words -> {cnt}  ({a.backend})")
    if a.truth:
        tw, fps = truth_words(a.truth)
        ts = {}
        for f, s in tw:
            ts[round(f / fps, 2)] = s
        pairs = []
        for w in words:
            key = min(ts, key=lambda k: abs(k - w["start"]))
            if abs(key - w["start"]) < 0.25 and ts[key]:
                pairs.append((w["speaker"], ts[key]))
        mine = sorted({p[0] for p in pairs}); real = sorted({p[1] for p in pairs})
        best = 0.0
        for perm in itertools.permutations(real, len(mine)) if len(real) >= len(mine) else []:
            m = dict(zip(mine, perm))
            acc = sum(1 for a_, b_ in pairs if m[a_] == b_) / max(1, len(pairs))
            best = max(best, acc)
        print(f"accuracy vs truth: {best*100:.1f}% on {len(pairs)} tagged words (speakers in truth: {real})")


if __name__ == "__main__":
    main()
