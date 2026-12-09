#!/usr/bin/env python3
"""Turn an existing TTS dialogue project into a podcast-style test input: ONE mixed audio file + a transcript.json of its words.

For sandboxes with no Whisper model / no recording: the words come from the project's own timeline (real timings from the
TTS provider), the audio is its scene mp3s joined (each padded to its scene length so absolute times stay valid).
Use it to try diarize.py (--truth timeline.json) and to build a worked example. Speaker tags are NOT written to the transcript.

  python demo_mix_from_timeline.py projects/fakta-mitos-ep11-wortel-mata-minus --out-dir /tmp/pod
"""
import argparse, json, subprocess
from pathlib import Path


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("project")
    ap.add_argument("--out-dir", required=True)
    a = ap.parse_args()
    root = Path(a.project)
    t = json.loads((root / "public/audio/timeline.json").read_text(encoding="utf-8"))
    fps = t["fps"]
    out = Path(a.out_dir)
    out.mkdir(parents=True, exist_ok=True)
    parts, words = [], []
    for i, s in enumerate(t["scenes"]):
        if not s.get("audioFile"):
            continue
        dur = s["durationFrames"] / fps
        p = out / f"part_{i:02d}.wav"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(root / "public" / s["audioFile"]), "-ac", "1", "-ar", "24000", "-af", f"apad=whole_dur={dur:.3f}", "-t", f"{dur:.3f}", str(p)], check=True)
        parts.append(p)
        base = s["startFrame"] / fps
        for w in s["words"]:
            words.append({"text": w["text"], "start": round(base + w["startSec"], 3), "end": round(base + w["endSec"], 3)})
    lst = out / "list.txt"
    lst.write_text("".join(f"file '{p.resolve()}'\n" for p in parts))
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(lst), "-codec:a", "libmp3lame", "-q:a", "4", str(out / "mix.mp3")], check=True)
    for p in parts:
        p.unlink()
    lst.unlink()
    (out / "transcript.json").write_text(json.dumps({"language": "id", "source": "stand-in: words from the TTS timeline", "words": words}, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(words)} words, {len(parts)} parts -> {out}/mix.mp3 + transcript.json")


if __name__ == "__main__":
    main()
