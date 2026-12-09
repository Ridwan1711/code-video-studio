#!/usr/bin/env python3
"""Make a PLACEHOLDER public/audio/timeline.json (no audio) from storyboard narrations.

Use it to build and review a data video before the voice exists (and in sandboxes with no TTS key).
Word timings are estimated (wordTiming: "estimated"), scenes have no audioFile, so nothing plays.
For the real thing run generate_tts.py (ElevenLabs) with the same storyboard: it overwrites this file.

Usage: python estimate_timeline.py projects/<slug> [--cps 14.5] [--pad 0.5]
"""
import argparse, json, re
from pathlib import Path


def words_for(text, dur, fps):
    toks = [t for t in re.split(r"\s+", text.strip()) if t]
    ws = []
    for t in toks:
        w = max(2, len(re.sub(r"[^\w]", "", t)))
        if t.endswith((".", "!", "?")):
            w += 4
        elif t.endswith((",", ";", ":")):
            w += 2
        ws.append(w)
    tot, cur, out = sum(ws), 0.0, []
    for t, w in zip(toks, ws):
        seg = w / tot * dur
        s, e = round(cur, 3), round(min(dur, cur + seg), 3)
        sf = int(round(s * fps))
        out.append({"text": t, "startSec": s, "endSec": e, "startFrame": sf, "endFrame": max(sf + 1, int(round(e * fps)))})
        cur += seg
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("project")
    ap.add_argument("--cps", type=float, default=14.5, help="narration characters per second (ElevenLabs Indonesian ~14-15)")
    ap.add_argument("--pad", type=float, default=0.5, help="seconds of air after each scene")
    a = ap.parse_args()
    root = Path(a.project)
    sb = json.loads((root / "storyboard.json").read_text(encoding="utf-8"))
    fps = int(sb.get("fps", 30))
    scenes, start = [], 0
    for sc in sb["scenes"]:
        text = sc["narration"]
        dur = max(1.5, len(text) / a.cps)
        frames = int(round((dur + a.pad) * fps))
        scenes.append({
            "id": sc["id"], "audioFile": None, "narration": text, "durationSec": round(dur, 2),
            "paddingFrames": int(round(a.pad * fps)), "startFrame": start, "durationFrames": frames,
            "wordTiming": "estimated", "words": words_for(text, dur, fps),
        })
        start += frames
    out = {"fps": fps, "provider": "estimated", "voice": "none", "totalDurationSec": round(start / fps, 2), "totalFrames": start, "scenes": scenes}
    p = root / "public" / "audio" / "timeline.json"
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(scenes)} scenes, {out['totalDurationSec']} s (estimated) -> {p}")


if __name__ == "__main__":
    main()
