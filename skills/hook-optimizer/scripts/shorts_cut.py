#!/usr/bin/env python3
"""
shorts_cut.py - cut 3-5 self-contained 20-60 s Shorts (9:16) out of a long rendered episode.

  python3 .agents/skills/hook-optimizer/scripts/shorts_cut.py \
      --video projects/<slug>/out/<slug>.mp4 --project projects/<slug> --out /tmp/shorts \
      [--count 4] [--min 20] [--max 60] [--mode blur|crop] [--hook-text "..."] [--dry-run]

Steps
 1. Word timings (public/audio/timeline.json) -> sentences -> candidate windows that start on a
    sentence start and end on a sentence end (so nobody is cut mid-word or mid-thought).
 2. Score windows: strong first sentence (number / question / conflict), no dependent opener
    ("Jadi", "Nah", "Itu"...), scene-aligned edges, 30-45 s sweet spot, closing on a payoff.
    Greedy pick of non-overlapping top N -> <out>/segments.json (edit hookText / times, re-run
    with --segments to skip detection).
 3. ffmpeg: 16:9 source -> 1080x1920 with a blurred copy as background (mode blur, default) or a
    centre crop (mode crop, --crop-x 0..1 to pan); 9:16 source -> scaled/padded. Burned hook text
    (ffmpeg drawtext) from t=0 to 2.2 s, audio fades, then loudness pass to -14 LUFS with
    code-video-studio/scripts/master_audio.py.  Outputs stay in --out (keep it out of git).

Stdlib + ffmpeg/ffprobe only. Deterministic. No network.
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
import textwrap
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import hook_score as hs  # noqa: E402

MASTER = HERE.parent.parent / "code-video-studio" / "scripts" / "master_audio.py"
FONT_CANDIDATES = [
    "/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf",
    "/usr/share/fonts/opentype/inter/Inter-Bold.otf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "C:/Windows/Fonts/arialbd.ttf",
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
]
DEPENDENT_OPENERS = r"^(jadi|nah|terus|lalu|dan|tapi|karena|makanya|itu|ini|oke|ya|berarti|selain itu|sementara itu|kemudian|akhirnya)\b"


def run(cmd, check=True):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if check and r.returncode != 0:
        raise RuntimeError(f"{' '.join(map(str, cmd[:3]))} ... failed:\n{r.stderr[-900:]}")
    return r


def probe(video: Path) -> dict:
    r = run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
             "stream=width,height", "-show_entries", "format=duration", "-of", "json", str(video)])
    j = json.loads(r.stdout)
    st = j["streams"][0]
    return {"w": int(st["width"]), "h": int(st["height"]), "dur": float(j["format"]["duration"])}


# ------------------------------------------------------------ candidate detection

def build_sentences(tl: dict):
    words = hs.words_from_timeline(tl)
    sents = hs.split_sentences(words.items)
    out = []
    scene_bounds = {}
    fps = words.fps
    for si, sc in enumerate(tl.get("scenes", [])):
        a = (sc.get("startFrame") or 0) / fps
        b = a + (sc.get("durationFrames") or 0) / fps
        scene_bounds[si] = (a, b)
    for k, s in enumerate(sents):
        out.append({
            "i": k, "text": hs.sentence_text(s), "start": s[0][1], "end": s[-1][2],
            "scene": s[0][3], "first_scene_word": False,
        })
    return out, scene_bounds, words


def score_window(sents, i, j, scene_bounds, dur, args) -> tuple[float, dict]:
    first, last = sents[i], sents[j]
    sc = 0.0
    parts = {}
    st = hs.sentence_strength(first["text"])
    parts["open"] = st
    sc += 2.0 * st
    if re.match(DEPENDENT_OPENERS, hs.norm(first["text"])):
        sc -= 4
        parts["dependent_open"] = -4
    # sweet spot 28-48 s
    sweet = 1.0 - min(1.0, abs(dur - 38) / 22)
    sc += 3.0 * sweet
    parts["length"] = round(3 * sweet, 2)
    # scene alignment: starting at a scene start or ending at a scene end reads as a unit
    sa, _ = scene_bounds.get(first["scene"], (None, None))
    _, eb = scene_bounds.get(last["scene"], (None, None))
    if sa is not None and abs(first["start"] - sa) < 0.6:
        sc += 1.5
        parts["scene_start"] = 1.5
    if eb is not None and abs(eb - last["end"]) < 1.2:
        sc += 1.5
        parts["scene_end"] = 1.5
    # a payoff at the end: ends on a statement, not a question / colon / ellipsis tease
    lt = last["text"].rstrip()
    if lt.endswith("?") or lt.endswith(":") or lt.endswith("..."):
        sc -= 2.5
        parts["open_end"] = -2.5
    else:
        sc += 1.0
    # mid-window strength (number / conflict somewhere inside = something happens)
    body = " ".join(s["text"] for s in sents[i:j + 1])
    cats = hs.category_hits(body)
    sc += 0.6 * len(cats)
    parts["body_cats"] = sorted(cats)
    # avoid ending/starting on cliffhanger referring to next ("di episode berikutnya")
    if re.search(r"(episode|eps|video) (berikutnya|selanjutnya|depan)|subscribe|follow|like", hs.norm(body[-120:])):
        sc -= 1.5
        parts["cta_tail"] = -1.5
    return sc, parts


def find_segments(tl: dict, total: float, args) -> list[dict]:
    sents, scene_bounds, words = build_sentences(tl)
    cands = []
    n = len(sents)
    for i in range(n):
        for j in range(i, n):
            start = sents[i]["start"]
            end = sents[j]["end"]
            dur = end - start
            if dur > args.max:
                break
            if dur < args.min:
                continue
            if end + 0.2 > total:
                continue
            sc, parts = score_window(sents, i, j, scene_bounds, dur, args)
            cands.append((sc, i, j, start, end, parts))
    cands.sort(key=lambda c: -c[0])
    picked = []
    for sc, i, j, start, end, parts in cands:
        if any(not (end <= p["start"] - 0.5 or start >= p["end"] + 0.5) for p in picked):
            continue
        picked.append({
            "score": round(sc, 2), "i": i, "j": j, "start": round(start, 2), "end": round(end, 2),
            "firstSentence": sents[i]["text"], "lastSentence": sents[j]["text"],
            "why": parts,
        })
        if len(picked) >= args.count:
            break
    picked.sort(key=lambda p: p["start"])
    return picked


# ------------------------------------------------------------ hook text

def auto_hook_text(seg: dict) -> str:
    """Short on-screen line for the first 2 s: first sentence, trimmed at a comma/space to <= 7 words."""
    t = seg["firstSentence"].strip()
    parts = re.split(r"(?<=[,;:])\s+", t)
    out = parts[0]
    if len(out.split()) < 3 and len(parts) > 1:
        out = out + " " + parts[1]
    words = out.split()
    if len(words) > 8:
        words = words[:8]
    txt = " ".join(words).rstrip(",;:.")
    return txt


def wrap_hook(text: str, width_px: int, font_px: int) -> str:
    per_line = max(8, int(width_px / (font_px * 0.60)))
    lines = textwrap.wrap(text.upper(), per_line, break_long_words=False)
    return "\n".join(lines[:4])


def pick_font(user: str | None) -> str | None:
    for f in ([user] if user else []) + FONT_CANDIDATES:
        if f and Path(f).is_file():
            return f
    return None


# ------------------------------------------------------------ ffmpeg

def esc_path(p: str) -> str:
    return p.replace("\\", "/").replace(":", r"\:").replace("'", r"\'")


def build_filter(info: dict, args, hook_file: Path | None, font: str | None, tail: float) -> str:
    W, H = args.out_w, args.out_h
    src_ar = info["w"] / info["h"]
    target_ar = W / H
    chains = []
    if abs(src_ar - target_ar) < 0.03:
        chains.append(f"[0:v]scale={W}:{H},setsar=1[base]")
    elif args.mode == "crop":
        # crop a 9:16 window out of the frame; --crop-x 0..1 chooses the horizontal position
        chains.append(
            f"[0:v]crop=ih*{W}/{H}:ih:(iw-ih*{W}/{H})*{args.crop_x}:0,scale={W}:{H},setsar=1[base]")
    else:
        # blur: foreground fitted to full width, blurred stretched copy behind it
        chains.append(
            f"[0:v]split[a][b];"
            f"[a]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},"
            f"boxblur=luma_radius=40:luma_power=2,eq=brightness=-0.10:saturation=1.1[bg];"
            f"[b]scale={W}:-2:force_original_aspect_ratio=decrease[fg];"
            f"[bg][fg]overlay=(W-w)/2:(H-h)/2,setsar=1[base]")
    last = "base"
    if hook_file is not None and font:
        fs = args.hook_size
        native = abs(info["w"] / info["h"] - W / H) < 0.03
        y = int(H * (args.hook_y if args.hook_y is not None else (0.40 if native else 0.12)))
        dt = (f"drawtext=fontfile='{esc_path(font)}':textfile='{esc_path(str(hook_file))}':"
              f"fontsize={fs}:fontcolor=white:line_spacing=12:x=(w-text_w)/2:y={y}:"
              f"box=1:boxcolor=0x000000B0:boxborderw=28:borderw=0:"
              f"alpha='if(lt(t,0.12),t/0.12,if(gt(t,{args.hook_secs - 0.25}),max(0,({args.hook_secs}-t)/0.25),1))':"
              f"enable='lt(t,{args.hook_secs})'")
        chains.append(f"[{last}]{dt}[out]")
        last = "out"
    return ";".join(chains), last


def cut_one(video: Path, info: dict, seg: dict, idx: int, outdir: Path, args, font) -> dict:
    start = max(0.0, seg["start"] - args.lead)
    end = min(info["dur"], seg["end"] + args.tail)
    dur = end - start
    hook_text = seg.get("hookText") or auto_hook_text(seg)
    hook_file = None
    native = abs(info["w"] / info["h"] - args.out_w / args.out_h) < 0.03
    if native and not args.no_hook and args.hook_y is None and not args.hook_text and hook_text:
        # A native 9:16 episode already carries its own headline (kit TitleCard/banner) and the characters
        # sit where burned text would land. Burn only when asked (--hook-y / --hook-text).
        print("[shorts] sumber sudah 9:16: hook text tidak dibakar (pakai --hook-y atau --hook-text untuk memaksa)")
        hook_text = ""
    if hook_text and font and not args.no_hook:
        hook_file = outdir / f".hook_{idx}.txt"
        hook_file.write_text(wrap_hook(hook_text, int(args.out_w * 0.84), args.hook_size), encoding="utf-8")
    flt, last = build_filter(info, args, hook_file, font, dur)
    raw = outdir / f"short_{idx:02d}_raw.mp4"
    final = outdir / f"short_{idx:02d}.mp4"
    af = f"afade=t=in:st=0:d=0.08,afade=t=out:st={max(0, dur - 0.25):.2f}:d=0.25"
    cmd = ["ffmpeg", "-y", "-hide_banner", "-v", "error", "-ss", f"{start:.3f}", "-t", f"{dur:.3f}", "-i", str(video),
           "-filter_complex", flt, "-map", f"[{last}]", "-map", "0:a?", "-af", af,
           "-c:v", "libx264", "-preset", "veryfast", "-crf", str(args.crf), "-pix_fmt", "yuv420p", "-r", "30",
           "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-movflags", "+faststart", str(raw)]
    run(cmd)
    if args.no_master:
        raw.replace(final)
    else:
        run([sys.executable, str(MASTER), "--in", str(raw), "--out", str(final), "--lufs", str(args.lufs)])
        raw.unlink(missing_ok=True)
    if hook_file:
        hook_file.unlink(missing_ok=True)
    # still of the hook frame (cover candidate)
    cover = outdir / f"short_{idx:02d}_cover.jpg"
    run(["ffmpeg", "-y", "-hide_banner", "-v", "error", "-ss", "0.8", "-i", str(final), "-frames:v", "1", "-q:v", "3", str(cover)],
        check=False)
    meta = {
        "file": final.name, "cover": cover.name, "sourceStart": round(start, 2), "sourceEnd": round(end, 2),
        "duration": round(dur, 2), "hookText": hook_text, "score": seg.get("score"),
        "firstSentence": seg["firstSentence"], "lastSentence": seg["lastSentence"],
    }
    return meta


def main() -> int:
    ap = argparse.ArgumentParser(description="Cut 9:16 Shorts from a long rendered episode.")
    ap.add_argument("--video", required=True)
    ap.add_argument("--project", default=None, help="project dir (timeline.json + storyboard.json)")
    ap.add_argument("--timeline", default=None)
    ap.add_argument("--out", required=True, help="output dir (keep out of git)")
    ap.add_argument("--count", type=int, default=4, help="3-5 segments")
    ap.add_argument("--min", type=float, default=20.0)
    ap.add_argument("--max", type=float, default=60.0)
    ap.add_argument("--mode", choices=["blur", "crop"], default="blur", help="16:9 -> 9:16 strategy")
    ap.add_argument("--crop-x", type=float, default=0.5, help="crop mode: 0 left .. 1 right")
    ap.add_argument("--out-w", type=int, default=1080)
    ap.add_argument("--out-h", type=int, default=1920)
    ap.add_argument("--hook-text", default=None, help="override hook text for every cut")
    ap.add_argument("--hook-size", type=int, default=84)
    ap.add_argument("--hook-y", type=float, default=None, help="hook text top, fraction of height (16:9 sources: 0.12 over the blur band. Native 9:16 sources are not burned unless this or --hook-text is given)")
    ap.add_argument("--hook-secs", type=float, default=2.2)
    ap.add_argument("--font", default=None)
    ap.add_argument("--no-hook", action="store_true")
    ap.add_argument("--lead", type=float, default=0.10, help="seconds kept before the first word")
    ap.add_argument("--tail", type=float, default=0.35, help="seconds kept after the last word")
    ap.add_argument("--crf", type=int, default=20)
    ap.add_argument("--lufs", type=float, default=-14.0)
    ap.add_argument("--no-master", action="store_true")
    ap.add_argument("--segments", default=None, help="reuse/edit a segments.json instead of detecting")
    ap.add_argument("--dry-run", action="store_true", help="only write segments.json")
    a = ap.parse_args()

    video = Path(a.video)
    outdir = Path(a.out)
    outdir.mkdir(parents=True, exist_ok=True)
    info = probe(video)
    tlp = Path(a.timeline) if a.timeline else (Path(a.project) / "public" / "audio" / "timeline.json" if a.project else None)
    if a.segments:
        segs = json.loads(Path(a.segments).read_text(encoding="utf-8"))["segments"]
    else:
        if not tlp or not tlp.is_file():
            print("[shorts] timeline.json diperlukan (--project atau --timeline)", file=sys.stderr)
            return 2
        tl = json.loads(tlp.read_text(encoding="utf-8"))
        tdur = float(tl.get("totalDurationSec") or 0)
        if tdur and abs(tdur - info["dur"]) > 2.0:
            print(f"[shorts] peringatan: video {info['dur']:.1f} dtk vs timeline {tdur:.1f} dtk; "
                  f"transisi overlap menggeser waktu, cek hasil potongan", file=sys.stderr)
        segs = find_segments(tl, info["dur"], a)
        if a.hook_text:
            for s in segs:
                s["hookText"] = a.hook_text
        for s in segs:
            s.setdefault("hookText", auto_hook_text(s))
    (outdir / "segments.json").write_text(
        json.dumps({"video": str(video), "source": info, "segments": segs}, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[shorts] {len(segs)} segmen -> {outdir / 'segments.json'}")
    for k, s in enumerate(segs, 1):
        print(f"  #{k} {s['start']:.1f}-{s['end']:.1f}s ({s['end'] - s['start']:.0f} dtk) skor {s.get('score')}: {s['firstSentence'][:70]}")
    if a.dry_run:
        return 0
    font = pick_font(a.font)
    if not font and not a.no_hook:
        print("[shorts] tidak ada font; hook text dilewati (pakai --font)", file=sys.stderr)
    metas = []
    for k, s in enumerate(segs, 1):
        m = cut_one(video, info, s, k, outdir, a, font)
        # title/caption drafts from the hook scorer (rule based)
        m["titleDraft"] = hs.front_title(s["firstSentence"].rstrip(".!"), "", "")[:68]
        m["captionDraft"] = s["firstSentence"][:88]
        metas.append(m)
        print(f"[shorts] -> {outdir / m['file']} ({m['duration']} dtk)")
    (outdir / "shorts.json").write_text(json.dumps(metas, ensure_ascii=False, indent=2), encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
