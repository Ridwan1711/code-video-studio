#!/usr/bin/env python3
"""
Host-side Blender CLI orchestrator for Farmer Wawan (blender-watercolor).

Auto-detects Blender 4.5+ on Windows/macOS/Linux and renders either:
  1. A single preview still:
       python render_blender.py --still out/wawan_preview.png --set farm --pose hold_greens
  2. All scenes from storyboard.json + public/audio/timeline.json:
       python render_blender.py --storyboard projects/<slug>/storyboard.json \
         --timeline projects/<slug>/public/audio/timeline.json \
         --out-dir projects/<slug>/public/blender
"""

import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Optional

SCRIPT_DIR = Path(__file__).resolve().parent
NPR_LIB = SCRIPT_DIR / "blender_npr_lib.py"


def find_blender(explicit: Optional[str] = None) -> str:
    if explicit and Path(explicit).is_file():
        return explicit
    env_bin = os.environ.get("BLENDER_BIN", "").strip()
    if env_bin and Path(env_bin).is_file():
        return env_bin
    in_path = shutil.which("blender")
    if in_path:
        return in_path
    # Windows standard install locations (newest first)
    win_root = Path(r"C:\Program Files\Blender Foundation")
    if win_root.is_dir():
        candidates = sorted(win_root.glob("Blender */blender.exe"), reverse=True)
        if candidates:
            return str(candidates[0])
    raise FileNotFoundError(
        "Blender executable not found. Install Blender 4.2+ or pass --blender <path-to-blender.exe>."
    )


def run_blender(blender_bin: str, extra_args: list[str]) -> None:
    cmd = [blender_bin, "--background", "--factory-startup", "--python", str(NPR_LIB), "--", *extra_args]
    print(f"[blender] {' '.join(cmd)}")
    proc = subprocess.run(cmd, check=False)
    if proc.returncode != 0:
        raise RuntimeError(f"Blender exited with code {proc.returncode}")


def main() -> None:
    ap = argparse.ArgumentParser(description="Render Farmer Wawan 3D NPR Watercolor scenes via Blender CLI")
    ap.add_argument("--blender", help="Explicit path to blender executable")
    ap.add_argument("--still", help="Render a single preview PNG instead of storyboard clips")
    ap.add_argument("--set", dest="set_name", default="farm", choices=["farm", "underground"], help="3D set for --still")
    ap.add_argument("--pose", default="hold_greens", help="Character pose for --still")
    ap.add_argument("--width", type=int, default=1080)
    ap.add_argument("--height", type=int, default=1920)
    ap.add_argument("--storyboard", help="Path to storyboard.json")
    ap.add_argument("--timeline", help="Path to public/audio/timeline.json")
    ap.add_argument("--out-dir", help="Output directory for per-scene MP4 clips (e.g. public/blender)")
    ap.add_argument("--scene", help="Optional: render only a single scene ID (e.g. scene_01)")
    args = ap.parse_args()

    blender_bin = find_blender(args.blender)

    if args.still:
        run_blender(
            blender_bin,
            [
                "--mode", "still",
                "--out", str(Path(args.still).resolve()),
                "--set", args.set_name,
                "--pose", args.pose,
                "--width", str(args.width),
                "--height", str(args.height),
            ],
        )
        print(f"[done] Preview saved to {args.still}")
        return

    if not args.storyboard or not args.timeline or not args.out_dir:
        ap.error("Provide either --still <png> OR all of --storyboard, --timeline, --out-dir")

    sb = json.loads(Path(args.storyboard).read_text(encoding="utf-8"))
    tl = json.loads(Path(args.timeline).read_text(encoding="utf-8"))
    out_dir = Path(args.out_dir).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    width = int(sb.get("width", args.width))
    height = int(sb.get("height", args.height))
    fps = int(tl.get("fps", sb.get("fps", 30)))

    sb_scenes = {s["id"]: s for s in sb.get("scenes", [])}
    with tempfile.TemporaryDirectory(prefix="wawan_env_") as tmpdir:
        for tl_scene in tl.get("scenes", []):
            sid = tl_scene["id"]
            if args.scene and sid != args.scene:
                continue
            sb_scene = sb_scenes.get(sid, {})
            set_name = sb_scene.get("blenderSet") or sb_scene.get("set") or "farm"
            if set_name not in ("farm", "underground"):
                set_name = "farm"
            pose = sb_scene.get("pose", "hold_greens")
            frames = int(tl_scene.get("durationFrames", 90))
            envelope = tl_scene.get("envelope") or []

            env_file = Path(tmpdir) / f"{sid}_env.json"
            env_file.write_text(json.dumps(envelope), encoding="utf-8")

            out_mp4 = out_dir / f"{sid}.mp4"
            print(f"[scene] Rendering {sid} ({frames}f, set={set_name}, pose={pose}) -> {out_mp4}")
            run_blender(
                blender_bin,
                [
                    "--mode", "clip",
                    "--out", str(out_mp4),
                    "--set", set_name,
                    "--pose", pose,
                    "--frames", str(frames),
                    "--width", str(width),
                    "--height", str(height),
                    "--fps", str(fps),
                    "--envelope", str(env_file),
                ],
            )

    print(f"[done] All Blender NPR clips rendered to {out_dir}")


if __name__ == "__main__":
    main()
