#!/usr/bin/env python3
"""Remove the background of an illustration and write an RGBA PNG.

Modes
  auto  (default) OpenCV only, nothing to download. Built for flat / pastel / card backgrounds
        (AI chibi art, stickers, logos): learns the background colours from the image border,
        floods them in from the edge (the character's line art stops the flood), refines the
        cut with GrabCut, keeps the main subject and drops small decorations (sparkles, paws).
  ai    Uses `rembg` (model `isnet-anime` by default) for busy backgrounds. Optional: it needs
        `pip install rembg` plus a one-time model download, so it only runs if already installed.
  none  Keep the image as is (adds an opaque alpha channel).

Examples
  python remove_bg.py in.png out.png
  python remove_bg.py sheet.png cat.png --crop 62,45,440,500
  python remove_bg.py busy.jpg out.png --mode ai
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import cv2
import numpy as np


def load_bgra(path: Path, crop: tuple[int, int, int, int] | None = None) -> np.ndarray:
    img = cv2.imread(str(path), cv2.IMREAD_UNCHANGED)
    if img is None:
        raise SystemExit(f"cannot read image: {path}")
    if img.ndim == 2:
        img = cv2.cvtColor(img, cv2.COLOR_GRAY2BGRA)
    elif img.shape[2] == 3:
        img = cv2.cvtColor(img, cv2.COLOR_BGR2BGRA)
    if crop:
        x, y, w, h = crop
        img = img[y : y + h, x : x + w].copy()
    return img


def _lab(bgr: np.ndarray) -> np.ndarray:
    """OpenCV 8-bit Lab rescaled to CIE-like units so distances read as delta-E."""
    lab = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB).astype(np.float32)
    return np.dstack([lab[..., 0] * 100.0 / 255.0, lab[..., 1] - 128.0, lab[..., 2] - 128.0])


def _border_palette(lab: np.ndarray, band: int, k: int) -> np.ndarray:
    h, w = lab.shape[:2]
    m = np.zeros((h, w), bool)
    m[:band, :] = m[-band:, :] = True
    m[:, :band] = m[:, -band:] = True
    px = lab[m].reshape(-1, 3).astype(np.float32)
    k = max(1, min(k, len(px)))
    crit = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 25, 0.5)
    _, lbl, cent = cv2.kmeans(px, k, None, crit, 3, cv2.KMEANS_PP_CENTERS)
    counts = np.bincount(lbl.flatten(), minlength=k)
    return cent[counts >= 0.03 * len(px)]


def remove_bg_auto(
    bgra: np.ndarray,
    tol: float = 16.0,
    k: int = 4,
    keep_ratio: float = 0.08,
    grabcut: bool = True,
    feather: float = 1.0,
) -> tuple[np.ndarray, dict]:
    bgr = bgra[..., :3]
    h, w = bgr.shape[:2]
    band = max(2, int(min(h, w) * 0.02))
    lab = _lab(bgr)
    pal = _border_palette(lab, band, k)
    dist = np.min(np.stack([np.linalg.norm(lab - c, axis=2) for c in pal]), axis=0)
    cand = (dist < tol).astype(np.uint8)

    # background = border-coloured pixels connected to the image edge (line art blocks the flood)
    _, lbl = cv2.connectedComponents(cand, connectivity=4)
    edge = np.unique(np.concatenate([lbl[0, :], lbl[-1, :], lbl[:, 0], lbl[:, -1]]))
    edge = edge[edge != 0]
    bg = np.isin(lbl, edge)

    fg = ~bg
    if grabcut and fg.any() and bg.any():
        mask = np.full((h, w), cv2.GC_PR_FGD, np.uint8)
        ring = cv2.dilate(bg.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
        mask[ring] = cv2.GC_PR_BGD
        mask[cv2.erode(bg.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0] = cv2.GC_BGD
        inner = cv2.distanceTransform(fg.astype(np.uint8), cv2.DIST_L2, 5)
        mask[inner > max(6, min(h, w) * 0.02)] = cv2.GC_FGD
        bgd = np.zeros((1, 65), np.float64)
        fgd = np.zeros((1, 65), np.float64)
        try:
            cv2.grabCut(bgr, mask, None, bgd, fgd, 4, cv2.GC_INIT_WITH_MASK)
            fg = (mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD)
        except cv2.error:
            pass  # keep the flood result

    # keep the main subject (+ big detached parts), drop sparkles / paws / frame lines
    n, cl, stats, _ = cv2.connectedComponentsWithStats(fg.astype(np.uint8), 8)
    kept = 0
    if n > 1:
        areas = stats[1:, cv2.CC_STAT_AREA]
        big = areas.max()
        keep_ids = [i + 1 for i, a in enumerate(areas) if a >= keep_ratio * big]
        fg = np.isin(cl, keep_ids)
        kept = len(keep_ids)

    # fill pinholes inside the subject (not real gaps such as the space between arm and body)
    inv = (~fg).astype(np.uint8)
    n2, hl, hs, _ = cv2.connectedComponentsWithStats(inv, 4)
    area_fg = max(1, int(fg.sum()))
    for i in range(1, n2):
        x, y, ww, hh, a = hs[i]
        touches = x == 0 or y == 0 or x + ww >= w or y + hh >= h
        if not touches and a < 0.0015 * area_fg:
            fg[hl == i] = True

    alpha = fg.astype(np.float32)
    if feather > 0:
        alpha = cv2.GaussianBlur(alpha, (0, 0), feather)
    out = bgra.copy()
    out[..., 3] = np.clip(alpha * 255.0, 0, 255).astype(np.uint8)
    info = {"mode": "auto", "bg_colors": len(pal), "parts_kept": kept, "subject_px": int(fg.sum()), "size": [w, h]}
    return out, info


def remove_bg_ai(bgra: np.ndarray, model: str = "isnet-anime") -> tuple[np.ndarray, dict]:
    try:
        from rembg import new_session, remove  # type: ignore
    except ImportError:
        raise SystemExit(
            "mode 'ai' needs rembg, which is not installed. It downloads a model (~170 MB) on first use,\n"
            "so install it only with the user's OK:  python -m pip install rembg   (then re-run)"
        )
    rgba = cv2.cvtColor(bgra, cv2.COLOR_BGRA2RGBA)
    res = remove(rgba, session=new_session(model))
    out = cv2.cvtColor(np.asarray(res), cv2.COLOR_RGBA2BGRA)
    return out, {"mode": "ai", "model": model, "size": [out.shape[1], out.shape[0]]}


def remove_bg(bgra: np.ndarray, mode: str = "auto", **kw) -> tuple[np.ndarray, dict]:
    if mode == "none":
        out = bgra.copy()
        out[..., 3] = 255
        return out, {"mode": "none", "size": [out.shape[1], out.shape[0]]}
    if mode == "ai":
        return remove_bg_ai(bgra, kw.get("model", "isnet-anime"))
    allowed = {k: v for k, v in kw.items() if k in ("tol", "k", "keep_ratio", "grabcut", "feather")}
    return remove_bg_auto(bgra, **allowed)


def checkerboard_preview(bgra: np.ndarray, cell: int = 12) -> np.ndarray:
    h, w = bgra.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]
    board = np.where(((xx // cell) + (yy // cell)) % 2 == 0, 235, 200).astype(np.uint8)
    board = np.dstack([board] * 3).astype(np.float32)
    a = bgra[..., 3:4].astype(np.float32) / 255.0
    return (bgra[..., :3].astype(np.float32) * a + board * (1 - a)).astype(np.uint8)


def parse_crop(s: str | None):
    if not s:
        return None
    parts = [int(v) for v in s.split(",")]
    if len(parts) != 4:
        raise SystemExit("--crop needs x,y,w,h")
    return tuple(parts)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("input")
    ap.add_argument("output", help="RGBA PNG")
    ap.add_argument("--mode", choices=["auto", "ai", "none"], default="auto")
    ap.add_argument("--crop", help="x,y,w,h in source pixels")
    ap.add_argument("--tol", type=float, default=16.0, help="background colour tolerance (delta-E), auto mode")
    ap.add_argument("--keep-ratio", type=float, default=0.08, help="keep parts >= this share of the biggest part")
    ap.add_argument("--no-grabcut", action="store_true")
    ap.add_argument("--model", default="isnet-anime", help="rembg model for --mode ai")
    ap.add_argument("--preview", help="also write a checkerboard preview PNG")
    a = ap.parse_args()
    img = load_bgra(Path(a.input), parse_crop(a.crop))
    out, info = remove_bg(img, a.mode, tol=a.tol, keep_ratio=a.keep_ratio, grabcut=not a.no_grabcut, model=a.model)
    cv2.imwrite(a.output, out)
    if a.preview:
        cv2.imwrite(a.preview, checkerboard_preview(out))
    print(json.dumps(info))


if __name__ == "__main__":
    sys.exit(main())
