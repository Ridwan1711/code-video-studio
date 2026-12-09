#!/usr/bin/env python3
"""Assemble a PARTS SHEET (every body part drawn apart on a plain background) into a rig for VectorRig.

  python assemble_parts.py parts_sheet.png --out-dir public/rig_neko
  python assemble_parts.py parts_sheet.png --out-dir public/rig_neko --labels public/rig_neko/labels.json \
      --eyes "1063,432,46,52;1253,432,46,52"

Why: cutting a finished picture into parts leaves holes where one part hid another (a sleeve over hair, the
shoulder under the hood). An image model can draw the parts apart instead, with the hidden areas filled in
and rounded, overlapping joint ends, like a cut-out puppet. Prompt: references/parts-sheet-prompt.md.

Steps
  1. Background out (remove_bg auto), connected components = parts (specks dropped, small pieces
     merged into the nearest part).
  2. Labels guessed from the layout of an "exploded T-pose" sheet: head top centre, twin-tails / hair
     beside it, torso in the middle, arms left and right of it (inner = upper arm, outer = forearm + hand),
     legs below, tail. Written to labels.json with each part's bbox; parts_numbered.png shows the ids. Wrong
     guess: fix labels.json and rerun with --labels.
  3. Joints from shape: rounded joint ends (cap centres), the torso's neck stub, collar, shoulder caps
     and thigh stubs. Each part is moved so its joint cap sits on the parent's joint (caps coincide, so a
     rotation about the pivot opens no gap). Arms drawn too long are shortened to --arm-span by tucking
     each piece under its parent; hair pieces are turned inward (--hair-angle) and tucked behind the hood.
     Layer order back to front: tail, hair, forearms, upper arms, torso, legs (over the thigh stubs,
     under the hem), head.
  4. Vector: one palette for all parts (from the sheet), every part traced into a canvas-size SVG
     (+ PNG), rig.json with pivots, parents and idle motions, assembled.png to check.

Labels: head, torso, hair_l, hair_r, arm_l_upper, arm_l_lower, arm_r_upper, arm_r_lower, leg_l, leg_r,
tail, ignore. "_l" = left side of the picture. Other labels are dropped (add such a piece by hand).
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from remove_bg import checkerboard_preview, load_bgra, remove_bg  # noqa: E402
from vectorize import build_palette, extract_lines, snap_to_palette, trace_layers, upscale_factor  # noqa: E402

ORDER = ["tail", "hair_l", "hair_r", "arm_l_lower", "arm_r_lower", "arm_l_upper", "arm_r_upper", "torso", "leg_l", "leg_r", "head"]


# ---------------------------------------------------------------- detection

def find_parts(alpha: np.ndarray, min_share: float = 0.003) -> list[np.ndarray]:
    m = (alpha > 127).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(m, 8)
    total = m.sum()
    big = [i for i in range(1, n) if st[i, cv2.CC_STAT_AREA] >= min_share * total]
    masks = [lab == i for i in big]
    # small pieces (a detached finger, a hair strand) join the nearest big part if they are close to it
    if masks:
        dts = [cv2.distanceTransform((~mk).astype(np.uint8), cv2.DIST_L2, 3) for mk in masks]
        for i in range(1, n):
            if i in big or st[i, cv2.CC_STAT_AREA] < 30:
                continue
            piece = lab == i
            d = [float(dt[piece].min()) for dt in dts]
            k = int(np.argmin(d))
            if d[k] < 0.02 * max(alpha.shape):
                masks[k] |= piece
    return masks


def bbox(m: np.ndarray) -> list[int]:
    ys, xs = np.nonzero(m)
    return [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1]


def guess_labels(masks: list[np.ndarray], w: int) -> list[str]:
    info = []
    for m in masks:
        x0, y0, x1, y1 = bbox(m)
        info.append({"cx": (x0 + x1) / 2, "cy": (y0 + y1) / 2, "y0": y0, "y1": y1, "x0": x0, "x1": x1, "area": int(m.sum())})
    labels = ["ignore"] * len(masks)
    central = [i for i, p in enumerate(info) if abs(p["cx"] - w / 2) < 0.15 * w]
    if not central:
        return labels
    head = min(central, key=lambda i: info[i]["y0"])
    labels[head] = "head"
    rest_c = [i for i in central if i != head and info[i]["cy"] > info[head]["cy"]]
    if not rest_c:
        return labels
    torso = max(rest_c, key=lambda i: info[i]["area"])
    labels[torso] = "torso"
    T = info[torso]
    cxT = T["cx"]
    th = T["y1"] - T["y0"]
    for i, p in enumerate(info):
        if labels[i] != "ignore":
            continue
        side = "l" if p["cx"] < cxT else "r"
        if p["cy"] < T["y0"] and abs(p["cx"] - cxT) > 0.12 * w:
            labels[i] = f"hair_{side}"
        elif T["y0"] - 0.1 * th <= p["cy"] <= T["y0"] + 0.55 * th and abs(p["cx"] - cxT) > 0.5 * (T["x1"] - T["x0"]):
            labels[i] = f"arm_{side}_?"
        elif p["cy"] > T["y0"] + 0.55 * th:
            tall = (p["y1"] - p["y0"]) > 1.6 * (p["x1"] - p["x0"])
            labels[i] = f"leg_{side}" if tall and abs(p["cx"] - cxT) > 0.12 * w else "tail"
    for side in "lr":  # inner arm piece = upper arm, outer = forearm + hand
        arms = [i for i, l in enumerate(labels) if l == f"arm_{side}_?"]
        arms.sort(key=lambda i: abs(info[i]["cx"] - cxT))
        for k, i in enumerate(arms):
            labels[i] = f"arm_{side}_upper" if k == 0 else (f"arm_{side}_lower" if k == 1 else "ignore")
    return labels


# ---------------------------------------------------------------- joint geometry (sheet coordinates)

def cap_end(m: np.ndarray, side: str) -> tuple[np.ndarray, float]:
    """Centre of the rounded end of a horizontal (side l/r) or vertical (t/b) piece, and its radius."""
    x0, y0, x1, y1 = bbox(m)
    if side in "lr":
        cols = m.sum(axis=0)
        thick = float(np.median(cols[cols > 0]))
        r = thick / 2
        x = (x0 + r) if side == "l" else (x1 - 1 - r)
        xs = slice(int(x0), int(x0 + 2 * r)) if side == "l" else slice(int(x1 - 2 * r), int(x1))
        ys = np.nonzero(m[:, xs].any(axis=1))[0]
        return np.array([x, (ys.min() + ys.max()) / 2], np.float32), r
    rows = m.sum(axis=1)
    thick = float(np.median(rows[rows > 0]))
    r = thick / 2
    y = (y0 + r) if side == "t" else (y1 - 1 - r)
    yr = slice(int(y0), int(y0 + 2 * r)) if side == "t" else slice(int(y1 - 2 * r), int(y1))
    xs = np.nonzero(m[yr, :].any(axis=0))[0]
    return np.array([(xs.min() + xs.max()) / 2, y], np.float32), r


def torso_joints(m: np.ndarray, r_arm: dict) -> dict:
    x0, y0, x1, y1 = bbox(m)
    h = y1 - y0
    widths = m.sum(axis=1)
    top = widths[y0 : y0 + max(3, int(0.04 * h))]
    stub = float(np.median(top[top > 0])) if (top > 0).any() else 0.1 * (x1 - x0)
    collar = y0
    for y in range(y0, y0 + int(0.4 * h)):
        if widths[y] > 2.2 * stub:
            collar = y
            break
    ys_top = np.nonzero(m[y0 : y0 + 3].any(axis=0))[0]
    neck_x = float(ys_top.mean()) if len(ys_top) else (x0 + x1) / 2
    j = {"neck_top": [neck_x, float(y0)], "collar": [neck_x, float(collar)]}
    band = slice(collar, collar + max(4, int(0.3 * h)))
    sub = m[band]
    cols = np.nonzero(sub.any(axis=0))[0]
    for side, xe in (("l", cols.min()), ("r", cols.max())):
        ys = np.nonzero(sub[:, xe])[0] + collar
        r = r_arm.get(side, 0.06 * h)
        j[f"shoulder_{side}"] = [float(xe + r) if side == "l" else float(xe - r), float(np.median(ys))]
    # thigh stubs: the separate runs on the bottom rows
    yb = y1 - max(2, int(0.02 * h))
    row = m[yb].astype(np.int8)
    edges = np.flatnonzero(np.diff(np.r_[0, row, 0]))
    runs = sorted(zip(edges[::2], edges[1::2]), key=lambda r: r[1] - r[0], reverse=True)[:2]
    runs.sort()
    if len(runs) == 2:
        for side, (a, b) in zip("lr", runs):
            wd = b - a
            j[f"hip_{side}"] = [float((a + b) / 2), float(y1 - wd / 2)]
            # hem: walk up the stub's centre column until the row gets much wider than the stub
            y = yb
            while y > y0 and m[y, max(0, a - 2) : b + 2].all() and (np.diff(np.r_[0, m[y].astype(np.int8), 0]) != 0).sum() >= 4:
                y -= 1
            j[f"hem_{side}"] = float(y)
    else:
        j["hip_l"] = [x0 + 0.3 * (x1 - x0), float(y1 - 0.05 * h)]
        j["hip_r"] = [x0 + 0.7 * (x1 - x0), float(y1 - 0.05 * h)]
    j["hip_c"] = [(j["hip_l"][0] + j["hip_r"][0]) / 2, (j["hip_l"][1] + j["hip_r"][1]) / 2]
    return j


def tail_base(m: np.ndarray) -> np.ndarray:
    """The tail's two ends are the farthest pair of outline points; the base is the thinner end (a tip
    usually ends in a tuft)."""
    cnts, _ = cv2.findContours(m.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    c = max(cnts, key=cv2.contourArea).reshape(-1, 2).astype(np.float32)
    hull = cv2.convexHull(c).reshape(-1, 2)
    d = ((hull[:, None, :] - hull[None, :, :]) ** 2).sum(-1)
    i, k = np.unravel_index(int(np.argmax(d)), d.shape)
    ends = [hull[i], hull[k]]
    dt = cv2.distanceTransform(m.astype(np.uint8), cv2.DIST_L2, 5)
    span = float(np.sqrt(d[i, k]))

    def thick(p):
        x, y = int(p[0]), int(p[1])
        r = int(0.12 * span)
        return float(dt[max(0, y - r) : y + r, max(0, x - r) : x + r].max())

    base = min(ends, key=thick)
    # pull the pivot a little inside the tail along the line between the ends
    other = ends[1] if base is ends[0] else ends[0]
    v = other - base
    v /= np.linalg.norm(v) or 1
    return base + v * thick(base)


# ---------------------------------------------------------------- main

def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("sheet")
    ap.add_argument("--out-dir", required=True)
    ap.add_argument("--labels", help="labels.json from a previous run, fixed by hand")
    ap.add_argument("--bg", choices=["auto", "ai"], default="auto")
    ap.add_argument("--tol", type=float, default=12.0)
    ap.add_argument("--eyes", help="blink eyes in SHEET pixels: cx,cy,rx,ry;cx,cy,rx,ry (read them off the sheet)")
    ap.add_argument("--arm-span", type=float, default=2.6, help="fingertip-to-fingertip span in torso widths (chibi ~2.4-2.8, 0 = keep the drawn length)")
    ap.add_argument("--hair-angle", type=float, default=26.0, help="turn hair pieces inward by this many degrees")
    ap.add_argument("--hair-tuck", type=float, default=0.2, help="how far the hair's inner edge goes behind the head (share of head width)")
    ap.add_argument("--hair-y", type=float, default=0.7, help="height of the hair's attachment on the head (share of head height)")
    ap.add_argument("--colors", type=int, default=48)
    ap.add_argument("--no-svg", action="store_true", help="PNG layers only (fast preview)")
    a = ap.parse_args()

    out = Path(a.out_dir)
    out.mkdir(parents=True, exist_ok=True)
    src = load_bgra(Path(a.sheet))
    cut, _ = remove_bg(src, a.bg, tol=a.tol, keep_ratio=0.0)
    H, W = cut.shape[:2]
    masks = find_parts(cut[..., 3])
    if a.labels:
        lab = json.loads(Path(a.labels).read_text(encoding="utf-8"))
        boxes = [bbox(m) for m in masks]
        labels = []
        for bx in boxes:  # match by bbox centre (ids may shift between runs)
            c = np.array([(bx[0] + bx[2]) / 2, (bx[1] + bx[3]) / 2])
            best = min(lab["parts"], key=lambda p: np.linalg.norm(c - np.array([(p["bbox"][0] + p["bbox"][2]) / 2, (p["bbox"][1] + p["bbox"][3]) / 2])))
            labels.append(best["label"])
    else:
        labels = guess_labels(masks, W)
    (out / "labels.json").write_text(json.dumps({"sheet": str(a.sheet), "parts": [
        {"id": i, "label": l, "bbox": bbox(m)} for i, (l, m) in enumerate(zip(labels, masks))]}, indent=1), encoding="utf-8")
    num = checkerboard_preview(cut)
    for i, (l, m) in enumerate(zip(labels, masks)):
        x0, y0, x1, y1 = bbox(m)
        cv2.rectangle(num, (x0, y0), (x1, y1), (60, 60, 220), 2)
        cv2.putText(num, f"{i}:{l}", (x0 + 4, y0 + 22), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (40, 40, 200), 2, cv2.LINE_AA)
    cv2.imwrite(str(out / "parts_numbered.png"), num)

    known = set(ORDER)
    P = {l: m for l, m in zip(labels, masks) if l in known}
    IMG = {k: cut for k in P}  # per-part source image (a part may be rotated or trimmed below)
    need = {"head", "torso"}
    if not need <= P.keys():
        raise SystemExit(f"need at least a head and a torso; labels: {labels}. Fix {out / 'labels.json'} and rerun with --labels")

    # --- joints in sheet coordinates, then offsets (dx, dy) per part so joints meet
    r_arm = {}
    for s in "lr":
        if f"arm_{s}_upper" in P:
            r_arm[s] = cap_end(P[f"arm_{s}_upper"], "r" if s == "l" else "l")[1]
    T = torso_joints(P["torso"], r_arm)
    off = {"torso": np.zeros(2, np.float32)}
    piv: dict[str, list[float]] = {}
    # head: its lowest point sits on the collar, centred on the neck
    hm = P["head"]
    hb = bbox(hm)
    ys_b = np.nonzero(hm[hb[3] - 3 : hb[3]].any(axis=0))[0]
    head_bottom = np.array([ys_b.mean() if len(ys_b) else (hb[0] + hb[2]) / 2, hb[3] - 1], np.float32)
    off["head"] = np.array(T["collar"], np.float32) + [0, 0.02 * (hb[3] - hb[1])] - head_bottom
    piv["head"] = (np.array(T["collar"], np.float32)).tolist()
    # hair: the flat inner edge tucks well behind the hood, low on its side, and the piece is turned
    # inward (rest angle) so it hangs down beside the body instead of flaring out
    for s in "lr":
        k = f"hair_{s}"
        if k not in P:
            continue
        m = P[k]
        x0, y0, x1, y1 = bbox(m)
        edge_x = x1 - 1 if s == "l" else x0
        ys = np.nonzero(m[:, edge_x])[0]
        anchor = np.array([edge_x, ys.min() + 0.35 * (ys.max() - ys.min()) if len(ys) else (y0 + y1) / 2], np.float32)
        ang = -a.hair_angle if s == "l" else a.hair_angle  # CSS sense (+ = clockwise): left piece turns its tip inward = counter-clockwise
        if ang:
            R = cv2.getRotationMatrix2D((float(anchor[0]), float(anchor[1])), -ang, 1.0)
            IMG[k] = cv2.warpAffine(np.where(m[..., None], cut, 0).astype(np.uint8), R, (W, H), flags=cv2.INTER_LINEAR)
            P[k] = IMG[k][..., 3] > 127
        hx0, hy0, hx1, hy1 = (np.array(hb, np.float32) + np.r_[off["head"], off["head"]]).tolist()
        tuck = a.hair_tuck * (hx1 - hx0)
        target = np.array([hx0 + tuck if s == "l" else hx1 - tuck, hy0 + a.hair_y * (hy1 - hy0)], np.float32)
        off[k] = target - anchor
        piv[k] = target.tolist()
    # arms: upper arm's inner cap on the torso's shoulder, forearm's inner cap on the upper arm's outer cap.
    # Image models often draw the arm pieces too long; --arm-span sets the fingertip span in torso widths.
    # The pieces then slide under their parent (upper arm under the torso, forearm under the upper arm) and
    # everything past the joint circle is trimmed, so nothing pokes out when the joint turns.
    torso_w = float(bbox(P["torso"])[2] - bbox(P["torso"])[0])

    def trim(k: str, c: np.ndarray, r: float, axis: np.ndarray) -> None:
        """Keep the part beyond the joint plus a disc of radius r around it (c in sheet coords)."""
        ys, xs = np.nonzero(P[k])
        proj = (xs - c[0]) * axis[0] + (ys - c[1]) * axis[1]
        disc = (xs - c[0]) ** 2 + (ys - c[1]) ** 2 <= r * r
        drop = (proj < 0) & ~disc
        m = P[k].copy()
        m[ys[drop], xs[drop]] = False
        P[k] = m

    geo = {}
    for s in "lr":
        up, lo = f"arm_{s}_upper", f"arm_{s}_lower"
        inner, outer = ("r", "l") if s == "l" else ("l", "r")
        if up in P and lo in P:
            ci, ru = cap_end(P[up], inner)
            co, _ = cap_end(P[up], outer)
            li, rl = cap_end(P[lo], inner)
            tip = float(bbox(P[lo])[0] if s == "l" else bbox(P[lo])[2])
            geo[s] = (ci, co, ru, li, rl, abs(tip - li[0]))
    f = 1.0
    if a.arm_span and len(geo) == 2:
        cur = sum(abs(g[1][0] - g[0][0]) + g[5] for g in geo.values()) + torso_w
        f = min(1.0, max(0.4, (a.arm_span * torso_w - torso_w) / max(1.0, cur - torso_w)))
    for s, (ci, co, ru, li, rl, Ll) in geo.items():
        up, lo = f"arm_{s}_upper", f"arm_{s}_lower"
        axis = (co - ci) / (np.linalg.norm(co - ci) or 1.0)
        Lu = float(np.linalg.norm(co - ci))
        a_up = ci + axis * (1 - f) * Lu  # this point of the upper arm goes on the shoulder
        trim(up, a_up, ru, axis)
        sh = np.array(T[f"shoulder_{s}"], np.float32)
        off[up] = sh - a_up
        piv[up] = sh.tolist()
        elbow = co + off[up]
        a_lo = li + axis * (1 - f) * 0.55 * Ll  # shorten the forearm sleeve, keep the hand
        trim(lo, a_lo, rl, axis)
        off[lo] = elbow - a_lo
        piv[lo] = elbow.tolist()
    # legs: top cap on the thigh stub. Legs are drawn over the torso, starting just under the shorts' hem,
    # so the torso's own thigh stubs (and their outline) are covered and the hem stays on top
    for s in "lr":
        k = f"leg_{s}"
        if k in P:
            c_top, r_top = cap_end(P[k], "t")
            hip = np.array(T[f"hip_{s}"], np.float32)
            off[k] = hip - c_top
            piv[k] = hip.tolist()
            hem = T.get(f"hem_{s}")
            if hem is not None:
                cut_y = int(hem - off[k][1]) + 2  # in sheet coords of the leg
                m = P[k].copy()
                m[: max(0, cut_y)] = False
                P[k] = m
    if "tail" in P:
        base = tail_base(P["tail"])
        target = np.array(T["hip_c"], np.float32) + [0.0, -0.04 * (bbox(P["torso"])[3] - bbox(P["torso"])[1])]
        off["tail"] = target - base
        piv["tail"] = target.tolist()
    piv["torso"] = T["hip_c"]

    # --- canvas: union of moved parts + margin
    boxes = {k: np.array(bbox(m), np.float32) + np.r_[off[k], off[k]] for k, m in P.items()}
    allb = np.array(list(boxes.values()))
    mx0, my0 = allb[:, 0].min(), allb[:, 1].min()
    mx1, my1 = allb[:, 2].max(), allb[:, 3].max()
    pad = int(0.03 * max(mx1 - mx0, my1 - my0))
    shift = np.array([pad - mx0, pad - my0], np.float32)
    cw, ch = int(mx1 - mx0 + 2 * pad), int(my1 - my0 + 2 * pad)
    for k in off:
        off[k] = off[k] + shift
    for k in piv:
        piv[k] = [round(float(piv[k][0] + shift[0]), 1), round(float(piv[k][1] + shift[1]), 1)]

    def place(img: np.ndarray, m: np.ndarray, k: str) -> tuple[np.ndarray, np.ndarray]:
        x0, y0, x1, y1 = bbox(m)
        dx, dy = (int(round(v)) for v in off[k])
        layer = np.zeros((ch, cw, img.shape[2]), img.dtype)
        mask = np.zeros((ch, cw), bool)
        crop = img[y0:y1, x0:x1]
        cm = m[y0:y1, x0:x1]
        X0, Y0 = x0 + dx, y0 + dy
        layer[Y0 : Y0 + crop.shape[0], X0 : X0 + crop.shape[1]][cm] = crop[cm]
        mask[Y0 : Y0 + crop.shape[0], X0 : X0 + crop.shape[1]] = cm
        return layer, mask

    names = [k for k in ORDER if k in P]
    comp = np.zeros((ch, cw, 4), np.uint8)
    layers = {}
    for k in names:
        lay, mk = place(IMG[k], P[k], k)
        layers[k] = (lay, mk)
        comp[mk] = lay[mk]
        cv2.imwrite(str(out / f"{k}.png"), lay)
    cv2.imwrite(str(out / "assembled.png"), comp)
    prev = checkerboard_preview(comp)
    for k, p in piv.items():
        cv2.circle(prev, (int(p[0]), int(p[1])), 7, (0, 0, 230), -1, cv2.LINE_AA)
        cv2.putText(prev, k, (int(p[0]) + 9, int(p[1]) - 6), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 0, 200), 2, cv2.LINE_AA)
    cv2.imwrite(str(out / "assembled_pivots.png"), prev)

    parent = {"head": "torso", "hair_l": "head", "hair_r": "head", "arm_l_upper": "torso", "arm_r_upper": "torso",
              "arm_l_lower": "arm_l_upper", "arm_r_lower": "arm_r_upper", "tail": "torso", "torso": None, "leg_l": None, "leg_r": None}
    motion = {
        "torso": {"type": "breathe", "amp": 0.01, "period": 64},
        "head": {"type": "tilt", "amp": 2.5, "period": 54},
        "hair_l": {"type": "swing", "amp": 3, "period": 54, "phase": 10},
        "hair_r": {"type": "swing", "amp": -3, "period": 54, "phase": 10},
        "arm_l_upper": {"type": "swing", "amp": 3, "period": 72},
        "arm_l_lower": {"type": "swing", "amp": 4, "period": 72, "phase": 6},
        "arm_r_upper": {"type": "swing", "amp": -3, "period": 72},
        "arm_r_lower": {"type": "swing", "amp": -4, "period": 72, "phase": 6},
        "tail": {"type": "swing", "amp": 7, "period": 48},
    }
    ext = "png" if a.no_svg else "svg"
    rig_parts = []
    if not a.no_svg:
        s = upscale_factor(cw, ch)
        # one palette for all parts (from the sheet's cut-out: every part fully visible), so no colour seams
        sw, sh_ = cut.shape[1], cut.shape[0]
        ps = max(1, min(s, int(2400 / max(sw, sh_))))
        sheet_up = cv2.resize(cut, (sw * ps, sh_ * ps), interpolation=cv2.INTER_LANCZOS4)
        _, cent, cfeat = build_palette(np.ascontiguousarray(sheet_up[..., :3]), sheet_up[..., 3] > 127, a.colors)
        for k in names:
            lay = cv2.resize(layers[k][0], (cw * s, ch * s), interpolation=cv2.INTER_LANCZOS4)
            mk = cv2.resize(layers[k][1].astype(np.uint8), (cw * s, ch * s), interpolation=cv2.INTER_NEAREST) > 0
            bgr = np.ascontiguousarray(lay[..., :3])
            sm = cv2.bilateralFilter(bgr, 11, 45, 11)
            flat = bgr.copy()
            flat[mk] = snap_to_palette(sm[mk], cent, cfeat)
            ink, ink_hex = extract_lines(bgr, mk, s, 14.0, 150.0, 60)
            svg, info = trace_layers(flat, mk, ink, ink_hex, s, cw, ch)
            (out / f"{k}.svg").write_text(svg, encoding="utf-8")
            print(f"{k:12s} paths={info['color_paths']}+{info['line_paths']} {info['svg_kb']} KB")
    for k in names:
        rig_parts.append({"name": k, "svg": f"{k}.{ext}", "parent": parent[k], "pivot": piv[k], "motion": motion.get(k)})
    rig = {"size": [cw, ch], "ink": "#000000", "parts": rig_parts}
    if a.eyes:
        eyes = []
        for e in a.eyes.split(";"):
            cx, cy, rx, ry = (float(v) for v in e.split(","))
            eyes.append({"cx": round(cx + off["head"][0], 1), "cy": round(cy + off["head"][1], 1), "rx": rx, "ry": ry})
        # lid colour: skin between the eyes, a little lower
        sx = int(np.mean([e["cx"] for e in eyes]))
        sy = int(np.mean([e["cy"] for e in eyes]) + 0.6 * np.mean([e["ry"] for e in eyes]))
        skin = comp[min(sy, ch - 1), min(sx, cw - 1), :3]
        ink_px = comp[..., :3][comp[..., 3] > 0].reshape(-1, 3)
        dark = ink_px[ink_px.sum(axis=1) < np.percentile(ink_px.sum(axis=1), 3)]
        ink = np.median(dark, axis=0) if len(dark) else np.array([50, 50, 80])
        rig["ink"] = "#%02x%02x%02x" % (int(ink[2]), int(ink[1]), int(ink[0]))
        rig["blink"] = {"part": "head", "eyes": eyes, "period": 96, "skin": "#%02x%02x%02x" % (int(skin[2]), int(skin[1]), int(skin[0])), "ink": rig["ink"]}
    (out / "rig.json").write_text(json.dumps(rig, indent=2), encoding="utf-8")
    print(json.dumps({"canvas": [cw, ch], "parts": {k: l for k, l in zip(range(len(labels)), labels)}, "rig": str(out / "rig.json"),
                      "check": [str(out / "parts_numbered.png"), str(out / "assembled_pivots.png")]}))


if __name__ == "__main__":
    sys.exit(main())
