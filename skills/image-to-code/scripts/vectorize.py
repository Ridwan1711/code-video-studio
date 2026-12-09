#!/usr/bin/env python3
"""Vectorize an illustration (RGBA or RGB) into a two-layer SVG: colour fills + crisp line art.

Why two layers: tracing a painted anime image directly gives lumpy, thick outlines and loses thin
details (fangs, lashes). Here the dark ink is pulled out first and traced on its own as clean line
art, the colours are flattened to a palette (cel look) and traced underneath, like vectorizer.ai-
style output. Built on VTracer (MIT/Apache-2.0, `python -m pip install vtracer`).

Output SVG keeps the source pixel size (width/height/viewBox), with groups:
  <g id="color"> palette fills (stacked, spline)   <g id="lines"> line art in the ink colour
Transparent pixels stay transparent, so feed it the RGBA from remove_bg.py.

Examples
  python vectorize.py cat_nobg.png cat.svg
  python vectorize.py cat_nobg.png cat.svg --colors 64 --no-lines
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
import tempfile
from pathlib import Path

import cv2
import numpy as np

try:
    import vtracer  # type: ignore
except ImportError:  # pragma: no cover
    raise SystemExit("vtracer is not installed: python -m pip install vtracer")


def _read(path: Path) -> np.ndarray:
    img = cv2.imread(str(path), cv2.IMREAD_UNCHANGED)
    if img is None:
        raise SystemExit(f"cannot read image: {path}")
    if img.ndim == 2:
        img = cv2.cvtColor(img, cv2.COLOR_GRAY2BGRA)
    elif img.shape[2] == 3:
        img = cv2.cvtColor(img, cv2.COLOR_BGR2BGRA)
    return img


def _svg_body(svg: str) -> str:
    body = re.sub(r"^.*?<svg[^>]*>", "", svg, count=1, flags=re.S)
    return body.rsplit("</svg>", 1)[0]


def _config(**kw):
    cfg = vtracer.Config()
    for k, v in kw.items():
        setattr(cfg, k, v)
    return cfg


def extract_lines(bgr: np.ndarray, opaque: np.ndarray, s: int, strength: float, max_l: float, min_area: int):
    """Ink = pixels clearly darker than their neighbourhood (anime line art)."""
    work = bgr.copy()
    work[~opaque] = 255  # transparent area reads as white paper, so the silhouette outline is found
    lab = cv2.cvtColor(work, cv2.COLOR_BGR2LAB)
    L = lab[..., 0].astype(np.float32)
    local = cv2.GaussianBlur(L, (0, 0), 2.25 * s)
    ink = ((local - L) > strength) & (L < max_l)
    ink = cv2.morphologyEx(ink.astype(np.uint8) * 255, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    n, lbl, stats, _ = cv2.connectedComponentsWithStats(ink, 8)
    keep = np.zeros_like(ink)
    thr = max(8, int(min_area * (s / 4) ** 2))
    for i in range(1, n):
        if stats[i, cv2.CC_STAT_AREA] >= thr:
            keep[lbl == i] = 255
    if keep.any():
        c = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB)[keep > 0].astype(np.float32)
        med = np.median(c, axis=0)
        ink_bgr = cv2.cvtColor(np.uint8([[med]]), cv2.COLOR_LAB2BGR)[0, 0].astype(np.float32) * 0.85
    else:
        ink_bgr = np.array([40, 50, 70], np.float32)
    ink_hex = "#%02x%02x%02x" % (int(ink_bgr[2]), int(ink_bgr[1]), int(ink_bgr[0]))
    return keep, ink_hex


def build_palette(bgr: np.ndarray, opaque: np.ndarray, colors: int, chroma_weight: float = 1.8):
    """Palette-reduce in Lab with the a/b (hue) axes weighted up, so a pink blush does not merge into a
    beige skin shadow of similar lightness. Returns (flat BGR image, palette in Lab, palette features)."""
    sm = cv2.bilateralFilter(bgr, 11, 45, 11)
    lab = cv2.cvtColor(sm, cv2.COLOR_BGR2LAB)
    px = lab[opaque].reshape(-1, 3).astype(np.float32)
    feat = px.copy()
    feat[:, 1:] = (feat[:, 1:] - 128.0) * chroma_weight
    k = max(2, min(colors, len(px)))
    crit = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 30, 0.5)
    _, lb, cfeat = cv2.kmeans(feat, k, None, crit, 3, cv2.KMEANS_PP_CENTERS)
    lb = lb.flatten()
    sums = np.zeros((k, 3), np.float64)
    np.add.at(sums, lb, px)
    counts = np.bincount(lb, minlength=k).reshape(-1, 1)
    cent = (sums / np.maximum(counts, 1)).astype(np.uint8)
    q = lab.copy()
    q[opaque] = cent[lb]
    return cv2.cvtColor(q, cv2.COLOR_LAB2BGR), cent, cfeat


def snap_to_palette(bgr_px: np.ndarray, cent: np.ndarray, cfeat: np.ndarray, chroma_weight: float = 1.8) -> np.ndarray:
    """Nearest palette colour for an (N,3) BGR array (chunked so big regions stay light on memory)."""
    lab = cv2.cvtColor(bgr_px.reshape(-1, 1, 3), cv2.COLOR_BGR2LAB).reshape(-1, 3).astype(np.float32)
    feat = lab.copy()
    feat[:, 1:] = (feat[:, 1:] - 128.0) * chroma_weight
    out = np.empty((len(feat),), np.int64)
    for i in range(0, len(feat), 200_000):
        d = ((feat[i : i + 200_000, None, :] - cfeat[None, :, :]) ** 2).sum(-1)
        out[i : i + 200_000] = d.argmin(1)
    snapped = cent[out].reshape(-1, 1, 3)
    return cv2.cvtColor(snapped, cv2.COLOR_LAB2BGR).reshape(-1, 3)


def upscale_factor(w: int, h: int, scale: int | None = None) -> int:
    return scale or int(max(1, min(4, round(1800 / max(h, w)))))


def trace_layers(flat: np.ndarray, opaque: np.ndarray, ink: np.ndarray | None, ink_hex: str | None, s: int, w: int, h: int):
    """Trace a palette image (+ optional ink mask) at upscale s into one SVG of size w x h."""
    with tempfile.TemporaryDirectory() as td:
        rgba = cv2.cvtColor(flat, cv2.COLOR_BGR2BGRA)
        rgba[..., 3] = np.where(opaque, 255, 0).astype(np.uint8)
        cpath = os.path.join(td, "color.png")
        cv2.imwrite(cpath, rgba)
        csvg = os.path.join(td, "color.svg")
        vtracer.convert_file(
            cpath,
            csvg,
            _config(filter_speckle=int(2.5 * s), color_precision=8, layer_difference=6, corner_threshold=60, splice_threshold=45, length_threshold=4.0, path_precision=1),
        )
        body_c = _svg_body(Path(csvg).read_text(encoding="utf-8"))
        body_l, line_paths = "", 0
        if ink is not None and ink.any():
            lpath = os.path.join(td, "lines.png")
            cv2.imwrite(lpath, 255 - ink)
            lsvg = os.path.join(td, "lines.svg")
            bw = _config(clustering="bw", filter_speckle=max(2, int(1.5 * s)), corner_threshold=50, length_threshold=3.0, path_precision=1)
            vtracer.convert_file(lpath, lsvg, bw)
            body_l = _svg_body(Path(lsvg).read_text(encoding="utf-8"))
            # keep the ink shapes only (drop white paper), recolour to the sampled ink colour
            body_l = "".join(
                re.sub(r'fill="#[0-9A-Fa-f]{6}"', f'fill="{ink_hex}"', p)
                for p in re.findall(r"<path[^>]*/>", body_l)
                if not re.search(r'fill="#(?:[fF]{6})"', p)
            )
            line_paths = body_l.count("<path")
    inv = 1.0 / s
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">'
        f'<g transform="scale({inv:.6f})"><g id="color">{body_c}</g><g id="lines">{body_l}</g></g></svg>'
    )
    return svg, {"color_paths": body_c.count("<path"), "line_paths": line_paths, "svg_kb": round(len(svg.encode("utf-8")) / 1024, 1)}


def vectorize(
    bgra: np.ndarray,
    colors: int = 48,
    scale: int | None = None,
    lines: bool = True,
    line_strength: float = 14.0,
    line_max_l: float = 150.0,
    line_min_area: int = 60,
) -> tuple[str, dict]:
    h, w = bgra.shape[:2]
    s = upscale_factor(w, h, scale)
    up = cv2.resize(bgra, (w * s, h * s), interpolation=cv2.INTER_LANCZOS4)
    opaque = up[..., 3] > 127
    bgr = np.ascontiguousarray(up[..., :3])
    flat, _, _ = build_palette(bgr, opaque, colors)
    ink, ink_hex = (extract_lines(bgr, opaque, s, line_strength, line_max_l, line_min_area) if lines else (None, None))
    svg, tinfo = trace_layers(flat, opaque, ink, ink_hex, s, w, h)
    info = {"size": [w, h], "upscale": s, "colors": colors, "ink": ink_hex, **tinfo}
    return svg, info


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("input", help="PNG (RGBA keeps transparency)")
    ap.add_argument("output", help="SVG path")
    ap.add_argument("--colors", type=int, default=48, help="palette size for the colour layer (24-64)")
    ap.add_argument("--scale", type=int, help="upscale factor before tracing (default: aim ~1800 px)")
    ap.add_argument("--no-lines", action="store_true", help="skip the separate line-art layer")
    ap.add_argument("--line-strength", type=float, default=14.0, help="how much darker than its surroundings counts as ink")
    a = ap.parse_args()
    svg, info = vectorize(_read(Path(a.input)), colors=a.colors, scale=a.scale, lines=not a.no_lines, line_strength=a.line_strength)
    Path(a.output).write_text(svg, encoding="utf-8")
    print(json.dumps(info))


if __name__ == "__main__":
    sys.exit(main())
