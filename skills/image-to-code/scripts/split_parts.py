#!/usr/bin/env python3
"""Split a cut-out character into animatable vector parts (one SVG per part) + a rig.json for Remotion.

  python split_parts.py <spec.json> --out-dir <dir>

The spec (coordinates in source pixels of the RGBA cut-out from remove_bg.py):

{
  "image": "cat_nobg.png",                 # relative to the spec file
  "colors": 48,
  "parts": [                               # listed back to front
    {"name": "tail", "poly": [[x,y],...], "parent": "body", "pivot": [x,y], "motion": {"type": "swing", "amp": 7, "period": 40}},
    {"name": "body", "poly": [...], "subtract": ["tail", "arm_r"], "fill_under": ["arm_r"],
     "pivot": [x,y], "motion": {"type": "breathe", "amp": 0.01, "period": 64}},
    ...
  ],
  "blink": {"part": "head", "eyes": [{"cx":193,"cy":232,"rx":29,"ry":27}], "skin_at": [250,245], "period": 100}
}

Per part: mask = poly AND the cut-out alpha, minus the "cut" outline (default: poly) of each part in
"subtract" (an entry may be {"name": "tail", "inset": 6} to keep a 6 px band of own pixels along the seam).
"fill_under": the area of those (higher) parts that lies inside this part's poly is added to this part
(an entry may be {"name": "arm_l_upper", "within": [[x,y],...]} to repaint only inside that outline, e.g.
around a shoulder, so no ghost limb is painted into the body) and repainted (OpenCV inpainting, snapped to the shared palette), so nothing shows through when the
upper part moves. All parts share one palette and one ink colour (no colour seams). Every part SVG has
the full source canvas size, so in Remotion they stack 1:1 and rotate about their pivot.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from vectorize import build_palette, extract_lines, snap_to_palette, trace_layers, upscale_factor  # noqa: E402


def poly_mask(shape, poly, s: int) -> np.ndarray:
    m = np.zeros(shape, np.uint8)
    pts = (np.array(poly, np.float32) * s).round().astype(np.int32)
    cv2.fillPoly(m, [pts], 255)
    return m > 0


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("spec")
    ap.add_argument("--out-dir", required=True)
    ap.add_argument("--scale", type=int)
    a = ap.parse_args()
    spec_path = Path(a.spec)
    spec = json.loads(spec_path.read_text(encoding="utf-8"))
    img_path = (spec_path.parent / spec["image"]).resolve()
    src = cv2.imread(str(img_path), cv2.IMREAD_UNCHANGED)
    if src is None or src.ndim != 3 or src.shape[2] != 4:
        raise SystemExit(f"need an RGBA cut-out (run remove_bg.py first): {img_path}")
    out = Path(a.out_dir)
    out.mkdir(parents=True, exist_ok=True)

    h, w = src.shape[:2]
    s = upscale_factor(w, h, a.scale)
    up = cv2.resize(src, (w * s, h * s), interpolation=cv2.INTER_LANCZOS4)
    bgr = np.ascontiguousarray(up[..., :3])
    sil = up[..., 3] > 127
    shape = sil.shape

    flat, cent, cfeat = build_palette(bgr, sil, int(spec.get("colors", 48)))
    ink, ink_hex = extract_lines(bgr, sil, s, float(spec.get("line_strength", 14.0)), 150.0, 60)

    polys = {p["name"]: poly_mask(shape, p["poly"], s) for p in spec["parts"]}
    # "cut": the outline other parts remove (default = poly). Lets a part's layer reach further than its cut,
    # e.g. an ear whose base continues under the hood, so twitching never opens a hole.
    cuts = {p["name"]: poly_mask(shape, p.get("cut", p["poly"]), s) for p in spec["parts"]}
    rig_parts = []
    for p in spec["parts"]:
        name = p["name"]
        own = polys[name] & sil
        for o in p.get("subtract", []):
            oname, inset = (o, 0) if isinstance(o, str) else (o["name"], int(o.get("inset", 0)))
            cut = cuts[oname]
            if inset > 0:  # keep a band of our own pixels along the seam (covers small rotations)
                cut = cv2.erode(cut.astype(np.uint8), np.ones((2 * inset * s + 1, 2 * inset * s + 1), np.uint8)) > 0
            own &= ~cut
        fill = np.zeros(shape, bool)
        for o in p.get("fill_under", []):
            if isinstance(o, str):
                fill |= polys[o] & polys[name] & sil
            else:  # {"name": "arm_l_upper", "within": [[x,y],...]}: repaint only near the joint
                fill |= polys[o["name"]] & polys[name] & sil & poly_mask(shape, o["within"], s)
        fill &= ~own
        part_flat = flat.copy()
        if fill.any():
            # repaint what is hidden behind the upper part from the surroundings, then snap to the palette
            known = own.astype(np.uint8)
            region = cv2.dilate(fill.astype(np.uint8), np.ones((3, 3), np.uint8))
            painted = cv2.inpaint(bgr, (region & ~known.astype(bool)).astype(np.uint8) * 255, 3 * s, cv2.INPAINT_TELEA)
            part_flat[fill] = snap_to_palette(painted[fill], cent, cfeat)
        mask = own | fill
        part_ink = (ink > 0) & own
        svg, info = trace_layers(part_flat, mask, part_ink.astype(np.uint8) * 255, ink_hex, s, w, h)
        (out / f"{name}.svg").write_text(svg, encoding="utf-8")
        rig_parts.append({"name": name, "svg": f"{name}.svg", "parent": p.get("parent"), "pivot": p.get("pivot", [w / 2, h]), "motion": p.get("motion"), **info})
        print(f"{name:8s} px={int(mask.sum() / s / s):6d} repainted={int(fill.sum() / s / s):5d}  paths={info['color_paths']}+{info['line_paths']}  {info['svg_kb']} KB")

    rig = {"size": [w, h], "ink": ink_hex, "parts": rig_parts}
    if "blink" in spec:
        b = dict(spec["blink"])
        x, y = b.get("skin_at", [w // 2, h // 2])
        skin = src[int(y), int(x), :3]
        b["skin"] = "#%02x%02x%02x" % (int(skin[2]), int(skin[1]), int(skin[0]))
        b["ink"] = ink_hex
        rig["blink"] = b
    (out / "rig.json").write_text(json.dumps(rig, indent=2), encoding="utf-8")
    print(f"rig.json: {len(rig_parts)} parts, ink {ink_hex}")


if __name__ == "__main__":
    sys.exit(main())
