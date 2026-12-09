#!/usr/bin/env python3
"""Diarized transcript + audio -> a Studio-Kit project: scene audio slices, timeline.json (speaker-tagged words, turns,
voice envelope) and a storyboard.json whose scenes use the kit's PodcastAuto (`"podcast"` meta).

  python to_timeline.py --audio mix.mp3 --transcript transcript_spk.json --project projects/podcast-ep1-x \
        --names raka=Raka:Host,doni=Doni:Tamu --title "Wortel dan Mata Minus"

Scenes are cut inside the longest pauses, 12-40 s each (--min / --max), so cuts never land mid-word. Each slice is its own
mp3; word times are local to the slice. Per-speaker mouth activity needs nothing extra: the kit mouths follow the words tagged
with that speaker, at the loudness of the scene's `envelope`.
"""
import argparse, json, subprocess
from pathlib import Path
from audio_io import load_mono, rms_envelope

FPS = 30
# default looks by speaker order (override in storyboard.json): different silhouettes so viewers tell voices apart at a glance
LOOKS = [
    {"hairStyle": "short", "glasses": True, "shirt": "#2E86AB"},
    {"hairStyle": "cap", "cover": "#E4572E", "shirt": "#F4A300"},
    {"hairStyle": "long", "hair": "#4A2C1A", "shirt": "#8E5BB5", "skin": "#E0A878"},
    {"hairStyle": "hijab", "cover": "#3F8A74", "shirt": "#2F6B5B", "skin": "#F2C9A5"},
]


def pick_cuts(words, lo, hi, min_gap=0.35):
    gaps = [(i, words[i + 1]["start"] - words[i]["end"]) for i in range(len(words) - 1)]
    cuts, start = [], words[0]["start"]
    end_all = words[-1]["end"]
    while end_all - start > hi:
        cand = [(g, i) for i, g in gaps if start + lo <= words[i]["end"] <= start + hi and g >= min_gap]
        if not cand:
            cand = [(g, i) for i, g in gaps if start + lo <= words[i]["end"] <= start + hi]
        if not cand:
            break
        g, i = max(cand)
        cuts.append(i)
        start = words[i + 1]["start"]
    return cuts


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--audio", required=True)
    ap.add_argument("--transcript", required=True)
    ap.add_argument("--project", required=True)
    ap.add_argument("--names", default="", help="id=Name:Role,id=Name:Role (id = speaker label in the transcript)")
    ap.add_argument("--title", default="Podcast")
    ap.add_argument("--min", type=float, default=12.0)
    ap.add_argument("--max", type=float, default=40.0)
    ap.add_argument("--mood", default="warm")
    a = ap.parse_args()
    tr = json.loads(Path(a.transcript).read_text(encoding="utf-8"))
    words = tr["words"]
    proj = Path(a.project)
    adir = proj / "public" / "audio"
    adir.mkdir(parents=True, exist_ok=True)
    cuts = pick_cuts(words, a.min, a.max)
    groups, s = [], 0
    for c in cuts + [len(words) - 1]:
        groups.append(words[s:c + 1])
        s = c + 1
    if len(groups) > 1 and groups[-1][-1]["end"] - groups[-1][0]["start"] < a.min / 2:
        groups[-2] += groups.pop()
    ids = []
    for w in words:
        if w.get("speaker") and w["speaker"] not in ids:
            ids.append(w["speaker"])
    meta = {}
    for item in [x for x in a.names.split(",") if x]:
        k, v = item.split("=")
        nm, _, role = v.partition(":")
        meta[k] = (nm, role)
    ids = [k for k in meta if k in ids] + [i for i in ids if i not in meta]  # --names order = left-to-right order (host first)
    scenes, sb_scenes, t0 = [], [], 0
    x_all = load_mono(a.audio)
    total_sec = len(x_all) / 16000
    for gi, g in enumerate(groups):
        a_start = 0.0 if gi == 0 else (groups[gi - 1][-1]["end"] + g[0]["start"]) / 2
        a_end = total_sec if gi == len(groups) - 1 else (g[-1]["end"] + groups[gi + 1][0]["start"]) / 2
        sid = f"scene_{gi+1:02d}"
        mp3 = adir / f"{sid}.mp3"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{a_start:.3f}", "-to", f"{a_end:.3f}", "-i", a.audio, "-codec:a", "libmp3lame", "-q:a", "3", str(mp3)], check=True)
        dur = a_end - a_start
        frames = int(round(dur * FPS))
        env = rms_envelope(x_all[int(a_start * 16000): int(a_end * 16000)], FPS)
        ws = []
        for w in g:
            sf = int(round((w["start"] - a_start) * FPS))
            ef = max(sf + 1, int(round((w["end"] - a_start) * FPS)))
            ws.append({"text": w["text"], "startSec": round(w["start"] - a_start, 3), "endSec": round(w["end"] - a_start, 3), "startFrame": sf, "endFrame": ef, **({"speaker": w["speaker"]} if w.get("speaker") else {})})
        lines = []
        for w in ws:
            sp = w.get("speaker", "")
            if lines and lines[-1]["speaker"] == sp and w["startFrame"] - lines[-1]["endFrame"] <= 18:
                lines[-1]["text"] += " " + w["text"]
                lines[-1]["endFrame"] = w["endFrame"]
            else:
                lines.append({"speaker": sp, "text": w["text"], "startFrame": w["startFrame"], "endFrame": w["endFrame"]})
        scenes.append({"id": sid, "audioFile": f"audio/{sid}.mp3", "narration": " ".join(w["text"] for w in ws), "durationSec": round(dur, 2),
                       "paddingFrames": 0, "startFrame": t0, "durationFrames": frames, "wordTiming": "transcribed", "words": ws, "lines": lines, "envelope": env})
        t0 += frames
        sb_scenes.append({"id": sid, "narration": scenes[-1]["narration"], "mood": "calm"})
    tl = {"fps": FPS, "provider": "transcribed", "voice": "recording", "totalDurationSec": round(t0 / FPS, 2), "totalFrames": t0, "scenes": scenes}
    (adir / "timeline.json").write_text(json.dumps(tl, ensure_ascii=False), encoding="utf-8")
    speakers = [{"id": i, "name": meta.get(i, (i, ""))[0], **({"role": meta[i][1]} if meta.get(i, ("", ""))[1] else {}), "look": LOOKS[k % len(LOOKS)]} for k, i in enumerate(ids)]
    podcast = {"mood": a.mood, "show": a.title, "speakers": speakers, "waveform": True, "lowerThirds": True}
    sbp = proj / "storyboard.json"
    sb = json.loads(sbp.read_text(encoding="utf-8")) if sbp.exists() else {"fps": FPS, "width": 1080, "height": 1920}
    sb.update({"title": a.title, "style": "podcast-to-video", "fps": FPS, "scenes": [{**s, "podcast": podcast} for s in sb_scenes]})
    sbp.write_text(json.dumps(sb, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"{len(groups)} scenes, {t0/FPS:.1f}s, speakers {[s['id'] for s in speakers]} -> {adir}/timeline.json, storyboard.json")


if __name__ == "__main__":
    main()
