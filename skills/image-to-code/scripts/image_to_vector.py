#!/usr/bin/env python3
"""One step: attached image -> background removed -> two-layer SVG (+ previews + report).

  python image_to_vector.py <image> --out-dir <dir> [--name cat] [--crop x,y,w,h]
                            [--bg auto|ai|none] [--colors 48] [--no-lines]

Writes into --out-dir:
  <name>_nobg.png      RGBA cut-out (transparent background)
  <name>_preview.png   cut-out on a checkerboard, to eyeball the mask
  <name>.svg           vector: <g id="color"> fills + <g id="lines"> line art, source pixel size
  <name>.json          what happened (mode, sizes, path counts, ink colour)

Character sheets: run once per character with --crop (x,y,w,h of its cell) and --name.
"""
from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

import cv2

sys.path.insert(0, str(Path(__file__).resolve().parent))
from remove_bg import checkerboard_preview, load_bgra, parse_crop, remove_bg  # noqa: E402
from vectorize import vectorize  # noqa: E402


def run(image: Path, out_dir: Path, name: str, crop=None, bg: str = "auto", colors: int = 48, lines: bool = True, tol: float = 16.0) -> dict:
    out_dir.mkdir(parents=True, exist_ok=True)
    t0 = time.time()
    src = load_bgra(image, crop)
    cut, bg_info = remove_bg(src, bg, tol=tol)
    cv2.imwrite(str(out_dir / f"{name}_nobg.png"), cut)
    cv2.imwrite(str(out_dir / f"{name}_preview.png"), checkerboard_preview(cut))
    svg, vec_info = vectorize(cut, colors=colors, lines=lines)
    (out_dir / f"{name}.svg").write_text(svg, encoding="utf-8")
    report = {"source": str(image), "crop": crop, "background": bg_info, "vector": vec_info, "seconds": round(time.time() - t0, 1)}
    (out_dir / f"{name}.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("image")
    ap.add_argument("--out-dir", required=True)
    ap.add_argument("--name", help="output base name (default: image file name)")
    ap.add_argument("--crop", help="x,y,w,h in source pixels (one cell of a character sheet)")
    ap.add_argument("--bg", choices=["auto", "ai", "none"], default="auto", help="auto = OpenCV, no download; ai = rembg if installed")
    ap.add_argument("--tol", type=float, default=16.0, help="background colour tolerance for --bg auto")
    ap.add_argument("--colors", type=int, default=48)
    ap.add_argument("--no-lines", action="store_true")
    a = ap.parse_args()
    image = Path(a.image)
    report = run(image, Path(a.out_dir), a.name or image.stem, parse_crop(a.crop), a.bg, a.colors, not a.no_lines, a.tol)
    print(json.dumps(report))


if __name__ == "__main__":
    sys.exit(main())
