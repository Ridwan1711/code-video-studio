#!/usr/bin/env python3
"""Draw a target pose guide (A-pose or T-pose mannequin) with a character's proportions.

The guide is image 2 for the pose-transfer model in repose.py ("make the character in image 1 do the pose
of the mannequin in image 2"), and its joints are the starting point for auto_rig.py.

  python pose_guide.py --pose t --heads 3 --out guide_t.png
  python pose_guide.py --pose a --heads 6.5 --view back --size 1024x1024 --out guide_a_back.png --openpose skel.png

--heads = body height in head heights: chibi 2-3, cute/SD 3-4, anime/teen 5-6, adult 7-8.
Writes the mannequin PNG (gray on white, face marks on the front view) and <out>.json with the joints:
image-left/right ("_l" = left side of the picture, not the character's left), pixel coordinates.
--openpose also writes an OpenPose-style skeleton (black background) for ControlNet OpenPose workflows.
"""
from __future__ import annotations

import argparse
import json
import math
import sys
from pathlib import Path

import cv2
import numpy as np

SKIN = (166, 160, 154)  # BGR mannequin gray
EDGE = (96, 92, 88)


def proportions(heads: float) -> dict:
    """Body measures in head units (1 u = head height) for a figure `heads` heads tall."""
    hh = max(1.8, min(8.5, heads))
    k = (hh - 2.5) / (7.0 - 2.5)  # 0 = chibi, 1 = adult
    k = max(0.0, min(1.0, k))
    body = hh - 1.0
    return {
        "heads": hh,
        "head_w": 1.0 - 0.22 * k,
        "neck": 0.04 + 0.16 * k,
        "torso": 0.40 * body,  # neck to hips
        "leg": 0.56 * body,  # hips to soles (plus the remainder)
        "shoulder_half": 0.40 + 0.40 * k,
        "hip_half": 0.30 + 0.22 * k,
        "arm": 0.46 * body + 0.05,  # shoulder to fingertip
        "arm_r": 0.13 + 0.07 * k,  # limb radius
        "leg_r": 0.17 + 0.09 * k,
    }


def joints_for(pose: str, heads: float, size: tuple[int, int], margin: float = 0.06) -> tuple[dict, float, dict]:
    """Joint positions (pixels) for an A/T pose that fits the canvas, plus the unit (px per head) and measures."""
    w, h = size
    m = proportions(heads)
    angle = 0.0 if pose == "t" else math.radians(45.0)  # arm angle below horizontal
    ca, sa = math.cos(angle), math.sin(angle)
    span_u = 2 * (m["shoulder_half"] + m["arm"] * ca + m["arm_r"])
    height_u = m["heads"]
    unit = min(h * (1 - 2 * margin) / height_u, w * (1 - 2 * margin) / span_u)
    cx = w / 2
    top = (h - height_u * unit) / 2
    u = unit
    j: dict[str, list[float]] = {}
    j["head_top"] = [cx, top]
    j["head"] = [cx, top + 0.5 * u]
    j["neck"] = [cx, top + (1.0 + m["neck"] * 0.5) * u]
    sh_y = top + (1.0 + m["neck"]) * u + 0.10 * u
    hip_y = top + (1.0 + m["neck"] + m["torso"]) * u
    sole_y = top + height_u * u
    for side, sgn in (("l", -1), ("r", 1)):
        sx = cx + sgn * m["shoulder_half"] * u
        j[f"shoulder_{side}"] = [sx, sh_y]
        upper, fore, hand = 0.45 * m["arm"] * u, 0.36 * m["arm"] * u, 0.19 * m["arm"] * u
        ex, ey = sx + sgn * upper * ca, sh_y + upper * sa
        j[f"elbow_{side}"] = [ex, ey]
        wx, wy = ex + sgn * fore * ca, ey + fore * sa
        j[f"wrist_{side}"] = [wx, wy]
        j[f"hand_{side}"] = [wx + sgn * hand * ca, wy + hand * sa]
        hx = cx + sgn * m["hip_half"] * u
        j[f"hip_{side}"] = [hx, hip_y]
        spread = 0.10 * u if pose == "a" else 0.0
        ax = hx + sgn * spread
        ay = sole_y - 0.08 * u
        j[f"knee_{side}"] = [(hx + ax) / 2, (hip_y + ay) / 2]
        j[f"ankle_{side}"] = [ax, ay]
    return {k: [round(v[0], 1), round(v[1], 1)] for k, v in j.items()}, unit, m


def _capsule(img, a, b, r, color):
    a = tuple(int(round(v)) for v in a)
    b = tuple(int(round(v)) for v in b)
    cv2.line(img, a, b, color, int(round(2 * r)), cv2.LINE_AA)
    cv2.circle(img, a, int(round(r)), color, -1, cv2.LINE_AA)
    cv2.circle(img, b, int(round(r)), color, -1, cv2.LINE_AA)


def draw_mannequin(pose: str, heads: float, size: tuple[int, int], view: str = "front") -> tuple[np.ndarray, dict]:
    w, h = size
    j, u, m = joints_for(pose, heads, size)
    img = np.full((h, w, 3), 255, np.uint8)
    layer = np.zeros((h, w), np.uint8)  # draw the silhouette as a mask, then shade + outline it

    def cap(a, b, r):
        _capsule(layer, j[a], j[b], r * u, 255)

    ar, lr = m["arm_r"], m["leg_r"]
    for s in ("l", "r"):
        cap(f"hip_{s}", f"knee_{s}", lr)
        cap(f"knee_{s}", f"ankle_{s}", lr * 0.85)
        # foot: a short capsule pointing at the viewer (front) reads as a small oval
        ax, ay = j[f"ankle_{s}"]
        sgn = -1 if s == "l" else 1
        _capsule(layer, (ax, ay), (ax + sgn * 0.12 * u, ay + 0.04 * u), lr * 0.8 * u, 255)
    torso = np.array([
        [j["shoulder_l"][0] - ar * u * 0.6, j["shoulder_l"][1] - ar * u],
        [j["shoulder_r"][0] + ar * u * 0.6, j["shoulder_r"][1] - ar * u],
        [j["hip_r"][0] + lr * u * 0.7, j["hip_r"][1] + lr * u * 0.5],
        [j["hip_l"][0] - lr * u * 0.7, j["hip_l"][1] + lr * u * 0.5],
    ], np.int32)
    cv2.fillPoly(layer, [torso], 255, cv2.LINE_AA)
    cap("neck", "head", 0.18)
    for s in ("l", "r"):
        cap(f"shoulder_{s}", f"elbow_{s}", ar)
        cap(f"elbow_{s}", f"wrist_{s}", ar * 0.85)
        cap(f"wrist_{s}", f"hand_{s}", ar * 0.95)  # mitten hand
    hx, hy = j["head"]
    cv2.ellipse(layer, (int(hx), int(hy)), (int(m["head_w"] * u / 2), int(u / 2)), 0, 0, 360, 255, -1, cv2.LINE_AA)
    img[layer > 127] = SKIN
    cnts, _ = cv2.findContours((layer > 127).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    cv2.drawContours(img, cnts, -1, EDGE, max(2, int(u * 0.025)), cv2.LINE_AA)
    # joint seams make the limbs read as limbs (helps the edit model see elbows and knees)
    for s in ("l", "r"):
        for k in (f"elbow_{s}", f"knee_{s}", f"shoulder_{s}", f"hip_{s}"):
            cv2.circle(img, tuple(int(v) for v in j[k]), max(2, int(u * 0.02)), EDGE, -1, cv2.LINE_AA)
    if view == "front":  # face marks: the model must see which side faces the camera
        ex = m["head_w"] * u * 0.2
        for sgn in (-1, 1):
            cv2.circle(img, (int(hx + sgn * ex), int(hy + 0.05 * u)), max(3, int(0.06 * u)), EDGE, -1, cv2.LINE_AA)
        cv2.ellipse(img, (int(hx), int(hy + 0.25 * u)), (int(0.1 * u), int(0.04 * u)), 0, 0, 180, EDGE, max(2, int(u * 0.02)), cv2.LINE_AA)
    else:  # back of the head: a hairline arc, no face
        cv2.ellipse(img, (int(hx), int(hy + 0.1 * u)), (int(m["head_w"] * u * 0.36), int(0.3 * u)), 0, 200, 340, EDGE, max(2, int(u * 0.02)), cv2.LINE_AA)
    ys, xs = np.nonzero(layer > 127)
    bbox = [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1]  # x0, y0, x1, y1 of the figure
    meta = {"pose": pose, "view": view, "heads": m["heads"], "unit": round(u, 2), "size": [w, h], "bbox": bbox,
            "limb_r": {"arm": round(ar * u, 1), "leg": round(lr * u, 1)}, "joints": j}
    return img, meta


OPENPOSE_LIMBS = [  # (a, b, BGR) roughly following the OpenPose colour wheel
    ("neck", "shoulder_r", (0, 0, 255)), ("neck", "shoulder_l", (0, 85, 255)),
    ("shoulder_r", "elbow_r", (0, 170, 255)), ("elbow_r", "wrist_r", (0, 255, 255)),
    ("shoulder_l", "elbow_l", (0, 255, 170)), ("elbow_l", "wrist_l", (0, 255, 85)),
    ("neck", "hip_r", (0, 255, 0)), ("hip_r", "knee_r", (85, 255, 0)), ("knee_r", "ankle_r", (170, 255, 0)),
    ("neck", "hip_l", (255, 255, 0)), ("hip_l", "knee_l", (255, 170, 0)), ("knee_l", "ankle_l", (255, 85, 0)),
    ("neck", "head", (255, 0, 0)),
]


def draw_openpose(meta: dict) -> np.ndarray:
    w, h = meta["size"]
    j = meta["joints"]
    img = np.zeros((h, w, 3), np.uint8)
    t = max(4, int(meta["unit"] * 0.05))
    for a, b, c in OPENPOSE_LIMBS:
        cv2.line(img, tuple(int(v) for v in j[a]), tuple(int(v) for v in j[b]), c, t, cv2.LINE_AA)
    for k, v in j.items():
        if k not in ("head_top",) and not k.startswith("hand_"):
            cv2.circle(img, tuple(int(x) for x in v), t, (255, 255, 255), -1, cv2.LINE_AA)
    return img


def parse_size(s: str) -> tuple[int, int]:
    w, h = (int(v) for v in s.lower().split("x"))
    return w - w % 16, h - h % 16  # edit models want multiples of 16


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--pose", choices=["a", "t"], default="a")
    ap.add_argument("--heads", type=float, default=3.0, help="figure height in head heights (chibi 2-3, adult 7-8)")
    ap.add_argument("--view", choices=["front", "back"], default="front")
    ap.add_argument("--size", default="1024x1024", help="WxH (rounded down to multiples of 16)")
    ap.add_argument("--out", required=True, help="mannequin PNG; joints go to the same name .json")
    ap.add_argument("--openpose", help="also write an OpenPose skeleton PNG here")
    a = ap.parse_args()
    img, meta = draw_mannequin(a.pose, a.heads, parse_size(a.size), a.view)
    out = Path(a.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(out), img)
    out.with_suffix(".json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
    if a.openpose:
        cv2.imwrite(a.openpose, draw_openpose(meta))
    print(json.dumps({k: v for k, v in meta.items() if k != "joints"}))


if __name__ == "__main__":
    sys.exit(main())
