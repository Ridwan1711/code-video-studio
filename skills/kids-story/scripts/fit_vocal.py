#!/usr/bin/env python3
"""Fit chanted TTS line clips into the melody's line windows and mix them over song.mp3.

For each lyric line you generate ONE short TTS clip (ElevenLabs, locked roster, spoken in a sing-song, rhythmic way:
punctuation or "..." between phrases). This script time-stretches each clip (ffmpeg atempo, pitch preserved) so it starts
at the line's start and ends at the line's end from timings.json, then mixes vocals + song.

  python fit_vocal.py --timings out/timings.json --clips clips/ --song out/song.mp3 --out out/song_vocal.mp3
Clips are matched by order: clips/line_01.mp3, line_02.mp3 ... (one per line). Stretch outside 0.75-1.4x is reported:
shorten/lengthen the lyric or re-generate with a different pace instead of forcing it.
"""
import argparse, json, subprocess, sys, tempfile
from pathlib import Path


def dur(p):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(p)], capture_output=True, text=True, check=True)
    return float(r.stdout.strip())


def atempo_chain(r):
    f = []
    while r > 2.0:
        f.append("atempo=2.0"); r /= 2.0
    while r < 0.5:
        f.append("atempo=0.5"); r /= 0.5
    f.append(f"atempo={r:.5f}")
    return ",".join(f)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--timings", required=True)
    ap.add_argument("--clips", required=True)
    ap.add_argument("--song", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--vocal-gain", type=float, default=1.0)
    a = ap.parse_args()
    tim = json.loads(Path(a.timings).read_text(encoding="utf-8"))
    fps = tim["fps"]
    clips = sorted(Path(a.clips).glob("line_*.*"))
    if len(clips) != len(tim["lines"]):
        sys.exit(f"FAIL: {len(tim['lines'])} lines but {len(clips)} clips (line_01.mp3 ...)")
    tmp = Path(tempfile.mkdtemp())
    inputs, filters, labels = ["-i", a.song], [], []
    bad = 0
    for i, (ln, clip) in enumerate(zip(tim["lines"], clips)):
        start = ln["startFrame"] / fps
        want = (ln["endFrame"] - ln["startFrame"]) / fps
        have = dur(clip)
        ratio = have / want  # >1 = clip too long, speed up
        flag = "" if 0.75 <= ratio <= 1.4 else "  <-- out of range, fix the lyric or the pace"
        bad += bool(flag)
        print(f"line {i+1}: clip {have:.2f}s into {want:.2f}s -> tempo x{ratio:.2f}{flag}")
        inputs += ["-i", str(clip)]
        ms = int(start * 1000)
        filters.append(f"[{i+1}:a]{atempo_chain(ratio)},adelay={ms}|{ms},volume={a.vocal_gain}[v{i}]")
        labels.append(f"[v{i}]")
    mix = f"[0:a]{''.join(labels)}amix=inputs={len(labels)+1}:normalize=0:dropout_transition=0[m]"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *inputs, "-filter_complex", ";".join(filters + [mix]), "-map", "[m]", "-codec:a", "libmp3lame", "-q:a", "3", a.out], check=True)
    print(f"-> {a.out}" + (f"  ({bad} line(s) need attention)" if bad else ""))


if __name__ == "__main__":
    main()
