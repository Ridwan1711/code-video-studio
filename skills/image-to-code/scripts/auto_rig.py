#!/usr/bin/env python3
"""Auto-rig an A-pose / T-pose cut-out: find the joints, write a parts.json for split_parts.py.

  python auto_rig.py fox_a_front_nobg.png --guide guide_a_front.json --out fox_front_parts.json
  python auto_rig.py fox_a_front_nobg.png --guide guide_a_front.json --out parts.json --build public/rig_fox_front
  python auto_rig.py fox_t_back_nobg.png --pose t --heads 3 --out back_parts.json      # no guide file
  python auto_rig.py x_nobg.png --guide g.json --out p.json --joints fixed_joints.json  # hand-fixed joints

Why A/T-pose: with the arms held away from the body every limb has its own pixels, so the cut lines are
straight and can be computed. A random pose (arms crossed, hand on hip) needs hand-drawn polygons.

Joints: the guide mannequin's joints (pose_guide.py / repose.py) are mapped onto the cut-out (height from
head to soles, centre and width from the torso, so a tail or backpack does not shift them), then snapped to the silhouette: the neck goes to the narrowest row under the head, each hand to the
farthest pixel along its arm, the arm thickness comes from a distance transform. `--detect rtmlib` uses
an RTMPose body model instead where it finds the figure (optional, `pip install rtmlib`, downloads ~100 MB
of ONNX models on first use, so ask the user first). `--joints` takes a JSON {name: [x, y]} that overrides
any joint (same names as the guide, "_l" = left side of the picture).

Parts (back to front): body (torso + legs, breathes), head (tilts on the neck), and per arm an upper arm
(swings on the shoulder) and a forearm + hand (swings on the elbow). The arms of a back view are swapped
in meaning but not in the picture, so the same names work. Add a tail, ears or a backpack by hand
(copy a part from references/example-cat-parts.json) before running split_parts.py.

Writes the spec, <out>_joints.png (cut-out + joints + part outlines: check it before building) and, with
--build DIR, runs split_parts.py into DIR (part SVGs + rig.json for templates/VectorRig.tsx).
"""
from __future__ import annotations

import argparse
import json
import math
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from pose_guide import draw_mannequin  # noqa: E402
from remove_bg import checkerboard_preview  # noqa: E402

SIDES = ("l", "r")


def main_component(alpha: np.ndarray) -> np.ndarray:
    m = (alpha > 127).astype(np.uint8)
    n, lab, stats, _ = cv2.connectedComponentsWithStats(m, 8)
    if n <= 1:
        raise SystemExit("empty cut-out (alpha is all transparent)")
    big = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    keep = [i for i in range(1, n) if stats[i, cv2.CC_STAT_AREA] >= 0.08 * stats[big, cv2.CC_STAT_AREA]]
    return np.isin(lab, keep)


def bbox(mask: np.ndarray) -> list[int]:
    ys, xs = np.nonzero(mask)
    return [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1]


def _torso_run(mask: np.ndarray, y: int, cx: float) -> tuple[float, float] | None:
    """The run of figure pixels on row y that contains (or is nearest to) column cx: (left, right)."""
    row = mask[min(max(y, 0), mask.shape[0] - 1)].astype(np.int8)
    edges = np.flatnonzero(np.diff(np.r_[0, row, 0]))
    runs = list(zip(edges[::2], edges[1::2]))
    if not runs:
        return None
    a, b = min(runs, key=lambda r: 0 if r[0] <= cx < r[1] else min(abs(r[0] - cx), abs(r[1] - cx)))
    return float(a), float(b)


def map_guide(meta: dict, mask: np.ndarray) -> dict:
    """Map guide joints onto the cut-out. Vertically by the figure's height (head top to soles), horizontally
    by the torso (centre and width measured on mid-torso rows), not by the bbox: a tail, a backpack, a cape
    or a long sleeve widens the bbox and would pull every joint off the body."""
    gx0, gy0, gx1, gy1 = meta["bbox"]
    x0, y0, x1, y1 = bbox(mask)
    sy = (y1 - y0) / max(1, gy1 - gy0)
    gj = meta["joints"]
    gmask = cv2.cvtColor(draw_mannequin(meta["pose"], meta["heads"], tuple(meta["size"]), meta.get("view", "front"))[0], cv2.COLOR_BGR2GRAY) < 200
    g_cx = (gj["shoulder_l"][0] + gj["shoulder_r"][0]) / 2
    rows_g, rows_m = [], []
    for k in (0.35, 0.5, 0.65):  # mid-torso rows, below the armpits, above the hips
        gy = gj["neck"][1] + k * (gj["hip_l"][1] - gj["neck"][1])
        my = y0 + (gy - gy0) * sy
        rg = _torso_run(gmask, int(gy), g_cx)
        rm = _torso_run(mask, int(my), (x0 + x1) / 2)
        if rg and rm:
            rows_g.append(rg)
            rows_m.append(rm)
    if rows_m:
        gw = float(np.median([b - a for a, b in rows_g]))
        mw = float(np.median([b - a for a, b in rows_m]))
        m_cx = float(np.median([(a + b) / 2 for a, b in rows_m]))
        sx = mw / max(1.0, gw)
        sx = min(max(sx, 0.6 * sy), 1.6 * sy)  # a backpack seen from behind may widen the torso a bit, not 2x
    else:  # fall back to the bbox
        sx, m_cx = (x1 - x0) / max(1, gx1 - gx0), (x0 + x1) / 2
    return {k: [m_cx + (v[0] - g_cx) * sx, y0 + (v[1] - gy0) * sy] for k, v in gj.items()}


def detect_rtmlib(bgr: np.ndarray) -> dict | None:
    try:
        from rtmlib import Body  # type: ignore
    except ImportError:
        print("rtmlib is not installed (pip install rtmlib); using the silhouette", file=sys.stderr)
        return None
    kps, scores = Body(mode="balanced", backend="onnxruntime", device="cpu")(bgr)
    if len(kps) == 0:
        return None
    i = int(np.argmax(scores.mean(axis=1)))
    k, s = kps[i], scores[i]
    if s[[5, 6, 7, 8, 9, 10]].min() < 0.3:
        print("rtmlib: arm keypoints unsure; using the silhouette", file=sys.stderr)
        return None
    out = {}
    # COCO-17: 5/6 shoulders, 7/8 elbows, 9/10 wrists, 11/12 hips; assign by picture side, not body side
    for a, b, name in ((5, 6, "shoulder"), (7, 8, "elbow"), (9, 10, "wrist"), (11, 12, "hip")):
        pa, pb = k[a].tolist(), k[b].tolist()
        left, right = (pa, pb) if pa[0] < pb[0] else (pb, pa)
        out[f"{name}_l"], out[f"{name}_r"] = left, right
    return out


def trace_limb(mask: np.ndarray, start: np.ndarray, d: np.ndarray, L: float) -> tuple[list, list]:
    """Follow a limb from `start` along `d` (unit), up to 1.8 L. Returns cross-section centres and half widths."""
    h, w = mask.shape
    step = max(2.0, 0.025 * L)
    c = np.array(start, np.float32) + 0.4 * L * d  # start mid upper arm: at the shoulder the arm merges with the torso
    dcur = np.array(d, np.float32)
    cen, half = [], []
    travelled = 0.4 * L
    while travelled < 1.8 * L:
        p = c + step * dcur
        nrm = np.array([-dcur[1], dcur[0]], np.float32)
        reach = 0.25 * L if not half else max(3 * step, 1.6 * half[-1] + step)
        offs = np.arange(-reach, reach + 1, 1.0, dtype=np.float32)
        q = (p[None, :] + offs[:, None] * nrm[None, :]).round().astype(int)
        ok = (q[:, 0] >= 0) & (q[:, 0] < w) & (q[:, 1] >= 0) & (q[:, 1] < h)
        inside = np.zeros(len(offs), bool)
        inside[ok] = mask[q[ok, 1], q[ok, 0]]
        if not inside.any():
            break
        edges = np.flatnonzero(np.diff(np.r_[0, inside.astype(np.int8), 0]))
        runs = list(zip(edges[::2], edges[1::2]))
        mid0 = len(offs) // 2
        r0, r1 = min(runs, key=lambda r: 0 if r[0] <= mid0 < r[1] else min(abs(r[0] - mid0), abs(r[1] - mid0)))
        if not (r0 <= mid0 < r1) and min(abs(r0 - mid0), abs(r1 - mid0)) > max(2.0, 0.5 * (half[-1] if half else step)):
            break  # the limb ended here; the nearest pixels belong to something else
        hw = (r1 - r0) / 2
        if len(half) >= 4 and hw > 2.4 * float(np.median(half)):
            break  # ran into something wider (a tail or a prop touching the hand)
        nc = p + nrm * (offs[r0] + offs[r1 - 1]) / 2
        if cen:
            nd = nc - cen[-1]
            nd /= np.linalg.norm(nd) or 1.0
            dcur = 0.75 * dcur + 0.25 * nd
            dcur /= np.linalg.norm(dcur) or 1.0
        cen.append(nc)
        half.append(hw)
        c = nc
        travelled += step
    return cen, half


def refine(j: dict, mask: np.ndarray, pose: str, unit: float) -> tuple[dict, dict]:
    """Snap mapped joints to the silhouette. Returns joints and limb radii (px)."""
    h, w = mask.shape
    dt = cv2.distanceTransform(mask.astype(np.uint8), cv2.DIST_L2, 5)
    j = {k: list(v) for k, v in j.items()}
    # neck = narrowest row between the head centre and the shoulders (within the torso's column band)
    sh_y = (j["shoulder_l"][1] + j["shoulder_r"][1]) / 2
    cx = (j["shoulder_l"][0] + j["shoulder_r"][0]) / 2
    half = abs(j["shoulder_r"][0] - j["shoulder_l"][0]) * 0.75
    lo, hi = int(j["head"][1] + 0.25 * (sh_y - j["head"][1])), int(sh_y + 0.04 * unit)
    xs0, xs1 = int(max(0, cx - half)), int(min(w, cx + half))
    if hi > lo + 2:
        widths = mask[lo:hi, xs0:xs1].sum(axis=1).astype(float)
        widths = np.convolve(widths, np.ones(3) / 3, mode="same")
        ny = lo + int(np.argmin(widths[1:-1])) + 1 if len(widths) > 2 else lo
        j["neck"] = [cx, float(ny)]
    radii = {}
    for s in SIDES:
        sh = np.array(j[f"shoulder_{s}"], np.float32)
        tip0 = np.array(j[f"hand_{s}"], np.float32)
        d = tip0 - sh
        L = float(np.linalg.norm(d)) or 1.0
        d /= L
        # walk down the arm from the shoulder: cross-sections perpendicular to the arm, each one taking the run
        # of pixels nearest the previous centre. Following the limb (not "the farthest pixel") keeps a tail, a
        # bag strap or a sword next to the hand from being taken for the hand.
        cen_l, half_l = trace_limb(mask, sh, d, L)
        if len(cen_l) >= 4:
            last = cen_l[-1]
            dir_end = cen_l[-1] - cen_l[max(0, len(cen_l) - 4)]
            dir_end = dir_end / (np.linalg.norm(dir_end) or 1.0)
            tip = last + dir_end * half_l[-1] * 0.8  # round finger end beyond the last section
        else:
            tip = tip0
        v = tip - sh
        Lr = float(np.linalg.norm(v)) or 1.0
        v /= Lr
        cen = list(cen_l)
        half = list(half_l)
        ks = [float((c - sh) @ v) / Lr for c in cen_l]
        if len(cen) >= 4:
            cen, half, ks = np.array(cen), np.array(half), np.array(ks)
            arm_sel = ks < 0.75
            med = float(np.median(half[arm_sel])) if arm_sel.any() else float(np.median(half))
            good = half < 1.8 * med  # skip sections that ran into the torso
            c = cen[good].mean(axis=0)
            _, _, vt = np.linalg.svd(cen[good] - c)
            d2 = vt[0] if vt[0] @ v > 0 else -vt[0]
            sh = c + ((sh - c) @ d2) * d2
            tip = c + ((tip - c) @ d2) * d2
            j[f"shoulder_{s}"] = sh.tolist()
            r_arm = float(np.percentile(half[arm_sel & good], 85)) if (arm_sel & good).any() else med
            r_hand = max(float(half[~arm_sel].max()) if (~arm_sel).any() else r_arm, r_arm)
        else:
            r_arm = r_hand = float(dt[int(min(max(tip[1], 0), h - 1)), int(min(max(tip[0], 0), w - 1))]) or 0.12 * unit
        v = tip - sh
        Lr = float(np.linalg.norm(v)) or 1.0
        v /= Lr
        j[f"hand_{s}"] = tip.tolist()
        j[f"elbow_{s}"] = (sh + 0.45 * Lr * v).tolist()
        j[f"wrist_{s}"] = (sh + 0.80 * Lr * v).tolist()
        radii[s] = {"arm": r_arm, "hand": r_hand}
    j = {k: [float(v[0]), float(v[1])] for k, v in j.items()}
    return j, radii


def hull_poly(circles: list[tuple[list[float], float]], extra: list[list[float]] | None = None) -> list[list[int]]:
    pts = []
    for (x, y), r in circles:
        for a in np.linspace(0, 2 * math.pi, 28, endpoint=False):
            pts.append([x + r * math.cos(a), y + r * math.sin(a)])
    pts += extra or []
    hull = cv2.convexHull(np.array(pts, np.float32)).reshape(-1, 2)
    return [[int(round(x)), int(round(y))] for x, y in hull]


def build_spec(image_rel: str, j: dict, radii: dict, size: tuple[int, int], view: str, eyes: list[dict] | None, colors: int) -> dict:
    w, h = size
    neck = j["neck"]
    head_h = max(10.0, neck[1] - j.get("head_top", [0, 0])[1])
    band = 0.14 * head_h  # body layer reaches under the chin so a head tilt opens no hole
    parts: list[dict] = []
    body_poly = [[-2, int(neck[1] - band)], [w + 2, int(neck[1] - band)], [w + 2, h + 2], [-2, h + 2]]
    head_poly = [[-2, -2], [w + 2, -2], [w + 2, int(neck[1])], [-2, int(neck[1])]]
    arm_names, lowers, arm_parts = [], [], []
    joint_zone: dict[str, list] = {}
    for i, s in enumerate(SIDES):
        sh, el, wr, tip = j[f"shoulder_{s}"], j[f"elbow_{s}"], j[f"wrist_{s}"], j[f"hand_{s}"]
        ra, rh = radii[s]["arm"] * 1.35 + 2, radii[s]["hand"] * 1.35 + 2
        v = np.array(el) - np.array(sh)
        v = (v / (np.linalg.norm(v) or 1)).tolist()
        el_ext = [el[0] + v[0] * 0.6 * ra, el[1] + v[1] * 0.6 * ra]
        tip_ext = [tip[0] + v[0] * 0.25 * rh, tip[1] + v[1] * 0.25 * rh]
        up, lo = f"arm_{s}_upper", f"arm_{s}_lower"
        period = 72
        arm_parts.append({
            "name": up, "poly": hull_poly([(sh, ra), (el_ext, ra)]), "cut": hull_poly([(sh, ra), (el, ra)]),
            "subtract": [lo], "fill_under": [lo], "parent": "body", "pivot": [round(sh[0]), round(sh[1])],
            "motion": {"type": "swing", "amp": 3, "period": period, "phase": i * period // 2},
        })
        arm_parts.append({
            "name": lo, "poly": hull_poly([(el, ra), (wr, ra), (tip_ext, rh * 0.75), ([(wr[0] + tip[0]) / 2, (wr[1] + tip[1]) / 2], rh)]),
            "parent": up, "pivot": [round(el[0]), round(el[1])],
            "motion": {"type": "swing", "amp": 4, "period": period, "phase": i * period // 2 + 6},
        })
        arm_names += [up]
        lowers.append(lo)
        # repaint behind the shoulder only on the body side of it: a full circle would paint a ghost arm
        zr = ra * 1.9
        zone = [[sh[0] + zr * math.cos(t), sh[1] + zr * math.sin(t)] for t in np.linspace(0, 2 * math.pi, 48, endpoint=False)]
        zone = [p for p in zone if (p[0] - sh[0]) * v[0] + (p[1] - sh[1]) * v[1] <= 0.8 * ra] + [sh]
        joint_zone[up] = hull_poly([], zone)
    parts.append({
        "name": "body", "poly": body_poly, "subtract": ["head"] + arm_names + lowers,
        "fill_under": ["head"] + [{"name": n, "within": joint_zone[n]} for n in arm_names],
        "pivot": [round(neck[0]), int(h * 0.98)], "motion": {"type": "breathe", "amp": 0.01, "period": 64},
    })
    parts.append({
        "name": "head", "poly": head_poly, "subtract": arm_names + lowers, "fill_under": [{"name": n, "within": joint_zone[n]} for n in arm_names], "parent": "body",
        "pivot": [round(neck[0]), round(neck[1])], "motion": {"type": "tilt", "amp": 2.4, "period": 54},
    })
    parts += arm_parts
    spec = {"image": image_rel, "colors": colors, "view": view, "joints": {k: [round(v[0], 1), round(v[1], 1)] for k, v in j.items()}, "parts": parts}
    if eyes and view == "front":
        spec["blink"] = {"part": "head", "eyes": eyes, "skin_at": [round(neck[0]), int(neck[1] - 0.22 * head_h)], "period": 96}
    return spec


def joints_preview(bgra: np.ndarray, spec: dict) -> np.ndarray:
    img = checkerboard_preview(bgra)
    colors = [(60, 60, 230), (60, 180, 60), (230, 120, 40), (200, 60, 200), (40, 200, 220), (160, 100, 40)]
    for i, p in enumerate(spec["parts"]):
        c = colors[i % len(colors)]
        pts = np.array(p.get("cut", p["poly"]), np.int32)
        cv2.polylines(img, [pts], True, c, 2, cv2.LINE_AA)
        cv2.circle(img, tuple(int(v) for v in p["pivot"]), 6, c, -1, cv2.LINE_AA)
        cv2.putText(img, p["name"], (int(p["pivot"][0]) + 8, int(p["pivot"][1]) - 8), cv2.FONT_HERSHEY_SIMPLEX, 0.5, c, 1, cv2.LINE_AA)
    for k, v in spec["joints"].items():
        cv2.drawMarker(img, (int(v[0]), int(v[1])), (20, 20, 20), cv2.MARKER_CROSS, 10, 2)
    for e in spec.get("blink", {}).get("eyes", []):
        cv2.ellipse(img, (int(e["cx"]), int(e["cy"])), (int(e["rx"]), int(e["ry"])), 0, 0, 360, (0, 0, 255), 1)
    return img


def parse_eyes(s: str | None) -> list[dict] | None:
    if not s:
        return None
    out = []
    for e in s.split(";"):
        cx, cy, rx, ry = (float(v) for v in e.split(","))
        out.append({"cx": cx, "cy": cy, "rx": rx, "ry": ry})
    return out


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cutout", help="RGBA cut-out in A-pose or T-pose (repose.py *_nobg.png)")
    ap.add_argument("--out", required=True, help="parts.json to write (the image path in it is relative to this file)")
    ap.add_argument("--guide", help="guide JSON from repose.py / pose_guide.py (pose, heads, joints)")
    ap.add_argument("--pose", choices=["a", "t"], help="needed without --guide")
    ap.add_argument("--heads", type=float, default=3.0, help="without --guide: height in head heights")
    ap.add_argument("--view", choices=["front", "back"], help="default: the guide's view, else front")
    ap.add_argument("--detect", choices=["silhouette", "rtmlib"], default="silhouette")
    ap.add_argument("--joints", help="JSON {name: [x, y]} overriding joints (after detection)")
    ap.add_argument("--eyes", help="blink eyes on the front view: cx,cy,rx,ry;cx,cy,rx,ry (cut-out pixels)")
    ap.add_argument("--colors", type=int, default=48)
    ap.add_argument("--build", help="run split_parts.py into this folder (part SVGs + rig.json)")
    a = ap.parse_args()

    cut_path = Path(a.cutout).resolve()
    bgra = cv2.imread(str(cut_path), cv2.IMREAD_UNCHANGED)
    if bgra is None or bgra.ndim != 3 or bgra.shape[2] != 4:
        raise SystemExit(f"need an RGBA cut-out: {cut_path}")
    h, w = bgra.shape[:2]
    mask = main_component(bgra[..., 3])
    if a.guide:
        meta = json.loads(Path(a.guide).read_text(encoding="utf-8"))
    else:
        if not a.pose:
            raise SystemExit("give --guide or --pose")
        _, meta = draw_mannequin(a.pose, a.heads, (w - w % 16 or w, h - h % 16 or h), a.view or "front")
    pose, view = meta["pose"], a.view or meta.get("view", "front")
    box = bbox(mask)
    j = map_guide(meta, mask)
    unit = meta["unit"] * (box[3] - box[1]) / max(1, meta["bbox"][3] - meta["bbox"][1])
    if a.detect == "rtmlib":
        det = detect_rtmlib(np.ascontiguousarray(bgra[..., :3]))
        if det:
            j.update(det)
            for s in SIDES:  # the model has no fingertip: extend wrist past the hand along the forearm
                el, wr = np.array(j[f"elbow_{s}"]), np.array(j[f"wrist_{s}"])
                j[f"hand_{s}"] = (wr + 0.5 * (wr - el)).tolist()
    j, radii = refine(j, mask, pose, unit)
    if a.joints:
        j.update(json.loads(Path(a.joints).read_text(encoding="utf-8")))
    out = Path(a.out).resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    try:
        rel = cut_path.relative_to(out.parent)
    except ValueError:
        rel = Path(cut_path)
    spec = build_spec(rel.as_posix(), j, radii, (w, h), view, parse_eyes(a.eyes), a.colors)
    out.write_text(json.dumps(spec, indent=1), encoding="utf-8")
    prev = out.with_name(out.stem + "_joints.png")
    cv2.imwrite(str(prev), joints_preview(bgra, spec))
    print(json.dumps({"spec": str(out), "preview": str(prev), "pose": pose, "view": view, "parts": [p["name"] for p in spec["parts"]],
                      "arm_radius_px": {s: round(radii[s]["arm"], 1) for s in SIDES}}))
    if a.build:
        cmd = [sys.executable, "-I", str(Path(__file__).resolve().parent / "split_parts.py"), str(out), "--out-dir", a.build]
        sys.exit(subprocess.call(cmd))


if __name__ == "__main__":
    sys.exit(main())
