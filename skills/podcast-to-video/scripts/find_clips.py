#!/usr/bin/env python3
"""Find the 3-5 best Shorts-length clips in a long conversation. Stdlib only, no network, no credits.

  python find_clips.py projects/<slug> [--n 4] [--min 20] [--max 55] [--json clips.json]
Reads public/audio/timeline.json (word timings, speaker tags, optional envelope). A clip starts at a sentence start and ends at
a sentence end, is self-contained, and scores on: the first sentence as a hook (question, number, contrast, "kamu"; filler
openers lose points), a back-and-forth between speakers, voice energy and a 30-45 s sweet spot. Output has the time range,
speakers, the hook sentence, why it scored, and a ready ffmpeg command. Pick with your ears: the score ranks, it does not decide.
Cut to 9:16 with the hook-optimizer's shorts_cut.py, and score the hook with hook_score.py.
"""
import argparse, json, re
from pathlib import Path

FILLER = re.compile(r"^(jadi|nah|oke|ok|ya|eh|hmm|terus|dan|yaudah|hmmm|iya|mmm|gini|begini|oh)\b", re.I)
CONTRAST = re.compile(r"\b(padahal|tapi|ternyata|bukan|mitos|fakta|salah|bohong|rahasia|sebenarnya|justru|jangan)\b", re.I)
YOU = re.compile(r"\b(kamu|lo|lu|kalian|anda|kita)\b", re.I)
NUM = re.compile(r"\d")


def load(project):
    t = json.loads((Path(project) / "public/audio/timeline.json").read_text(encoding="utf-8"))
    fps = t["fps"]
    words = []
    for s in t["scenes"]:
        base = s["startFrame"] / fps
        env = s.get("envelope") or []
        for w in s["words"]:
            a, b = base + w["startFrame"] / fps, base + w["endFrame"] / fps
            e = env[w["startFrame"]: w["endFrame"]]
            words.append({"text": w["text"], "start": a, "end": b, "speaker": w.get("speaker"), "energy": (sum(e) / len(e) / 100) if e else None, "audio": s.get("audioFile")})
    return words, t


def sentences(words, gap=0.7):
    out, cur = [], []
    for i, w in enumerate(words):
        cur.append(w)
        end = re.search(r"[.!?…]$", w["text"]) is not None
        nxt = words[i + 1] if i + 1 < len(words) else None
        if end or nxt is None or nxt["start"] - w["end"] > gap or (nxt and nxt.get("speaker") != w.get("speaker")):
            out.append(cur)
            cur = []
    return out


def score(sents):
    first = " ".join(w["text"] for w in sents[0])
    last = sents[-1][-1]["text"]
    start, end = sents[0][0]["start"], sents[-1][-1]["end"]
    dur = end - start
    why, sc = [], 0.0
    if "?" in first:
        sc += 20; why.append("hook is a question")
    if NUM.search(first):
        sc += 15; why.append("hook has a number")
    if CONTRAST.search(first):
        sc += 10; why.append("hook has contrast/claim words")
    if YOU.search(first):
        sc += 8; why.append("speaks to the viewer")
    if len(first.split()) <= 14:
        sc += 8; why.append("short hook sentence")
    else:
        sc -= 6; why.append("long first sentence")
    if FILLER.match(first):
        sc -= 15; why.append("starts with a filler")
    if re.search(r"[.!?…]$", last):
        sc += 10; why.append("ends on a finished sentence")
    spk = [w.get("speaker") for s in sents for w in s]
    who = sorted({s for s in spk if s})
    turns = sum(1 for i in range(1, len(spk)) if spk[i] != spk[i - 1])
    if len(who) >= 2:
        sc += 10 + min(10, turns * 2); why.append(f"{len(who)} speakers, {turns} turns")
    en = [w["energy"] for s in sents for w in s if w["energy"] is not None]
    if en:
        m = sum(en) / len(en)
        sc += 15 * m; why.append(f"voice energy {m:.2f}")
    if 30 <= dur <= 45:
        sc += 10; why.append("30-45 s sweet spot")
    elif dur < 25:
        sc -= 5
    return sc, why, first, who, turns


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("project")
    ap.add_argument("--n", type=int, default=4)
    ap.add_argument("--min", type=float, default=20)
    ap.add_argument("--max", type=float, default=55)
    ap.add_argument("--json")
    a = ap.parse_args()
    words, t = load(a.project)
    ss = sentences(words)
    cands = []
    for i in range(len(ss)):
        for j in range(i, len(ss)):
            dur = ss[j][-1]["end"] - ss[i][0]["start"]
            if dur > a.max:
                break
            if dur >= a.min:
                sc, why, first, who, turns = score(ss[i: j + 1])
                cands.append({"start": round(ss[i][0]["start"] - 0.15, 2), "end": round(ss[j][-1]["end"] + 0.25, 2), "score": round(sc, 1), "hook": first, "speakers": who, "turns": turns, "why": why})
    cands.sort(key=lambda c: -c["score"])
    picked = []
    for c in cands:
        if all(c["end"] <= p["start"] or c["start"] >= p["end"] for p in picked):
            picked.append(c)
        if len(picked) >= a.n:
            break
    picked.sort(key=lambda c: c["start"])
    for k, c in enumerate(picked, 1):
        c["id"] = f"clip_{k:02d}"
        c["ffmpeg"] = f"ffmpeg -ss {c['start']} -to {c['end']} -i <final_video.mp4> -c:v libx264 -crf 18 -c:a aac out/{c['id']}.mp4"
        print(f"{c['id']}  {c['start']:.1f}-{c['end']:.1f}s ({c['end']-c['start']:.0f}s)  score {c['score']}  {'+'.join(c['speakers']) or '-'}\n   hook: {c['hook']}\n   why: {', '.join(c['why'])}")
    if a.json:
        Path(a.json).write_text(json.dumps({"clips": picked}, ensure_ascii=False, indent=1), encoding="utf-8")
        print(f"-> {a.json}")


if __name__ == "__main__":
    main()
