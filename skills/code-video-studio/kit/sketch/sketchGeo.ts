/**
 * whiteboard-doodle geometry: hand-wobbled polylines that can be drawn on
 * progressively (no DOM measuring, so the pen tip position is known every frame).
 */
import { random } from "remotion";

export type SPt = [number, number];

export const SKETCH = {
  board: "#FBFBF8",
  notebook: "#FFFDF4",
  chalk: "#24342E",
  kraft: "#D8C3A0",
  ink: "#1F2430",
  blue: "#2F6FD6",
  red: "#E0433A",
  green: "#2E9E5B",
  orange: "#F08A24",
  purple: "#7A4FD0",
  chalkInk: "#F4F1E8",
  highlight: "#FFE45C",
  highlightPink: "#FF9EC4",
  highlightGreen: "#9FF0B5",
} as const;

export type SketchColor = keyof typeof SKETCH;
export const sketchColor = (c: string): string => (c in SKETCH ? SKETCH[c as SketchColor] : c);

/**
 * Wobble a polyline the way a hand does: low-frequency drift (not noise),
 * resampled every `step` px. Deterministic per seed.
 */
export const roughen = (pts: SPt[], seed: string | number, wobble = 2.2, step = 8): SPt[] => {
  if (pts.length < 2) return pts;
  const out: SPt[] = [];
  const p1 = random(`${seed}-p1`) * 6.28, p2 = random(`${seed}-p2`) * 6.28;
  let dist = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    const n = Math.max(1, Math.round(len / step));
    const nx = len ? -(by - ay) / len : 0, ny = len ? (bx - ax) / len : 0;
    for (let j = 0; j < n; j++) {
      const t = j / n;
      const d = dist + len * t;
      const off = (Math.sin(d / 37 + p1) * 0.65 + Math.sin(d / 13 + p2) * 0.35) * wobble;
      out.push([ax + (bx - ax) * t + nx * off, ay + (by - ay) * t + ny * off]);
    }
    dist += len;
  }
  out.push(pts[pts.length - 1]);
  return out;
};

export const polyLength = (pts: SPt[]): number => {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return L;
};

/** The first `p` (0..1) of a polyline + the tip point and heading (radians). */
export const partial = (pts: SPt[], p: number): { pts: SPt[]; tip: SPt; angle: number } => {
  if (pts.length === 0) return { pts: [], tip: [0, 0], angle: 0 };
  const target = polyLength(pts) * Math.max(0, Math.min(1, p));
  const out: SPt[] = [pts[0]];
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    const seg = Math.hypot(bx - ax, by - ay);
    const angle = Math.atan2(by - ay, bx - ax);
    if (acc + seg >= target) {
      const t = seg ? (target - acc) / seg : 0;
      const tip: SPt = [ax + (bx - ax) * t, ay + (by - ay) * t];
      out.push(tip);
      return { pts: out, tip, angle };
    }
    acc += seg;
    out.push(pts[i]);
  }
  const a = pts.length > 1 ? Math.atan2(pts[pts.length - 1][1] - pts[pts.length - 2][1], pts[pts.length - 1][0] - pts[pts.length - 2][0]) : 0;
  return { pts: out, tip: pts[pts.length - 1], angle: a };
};

export const toPath = (pts: SPt[]): string =>
  pts.length ? `M${pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" L")}` : "";

/* ---------- shape generators (raw, before roughen) ---------- */

/** Hand-drawn ellipse: starts at a random angle and overshoots the closing point. */
export const ellipseStroke = (cx: number, cy: number, rx: number, ry: number, seed: string | number, overshoot = 0.12): SPt[] => {
  const a0 = -Math.PI / 2 - 0.6 + random(`${seed}-a0`) * 0.5;
  const n = 64;
  const turns = 1 + overshoot;
  return Array.from({ length: Math.round(n * turns) + 1 }, (_, i) => {
    const a = a0 + (i / n) * Math.PI * 2;
    const drift = 1 + (i / n) * 0.05; // spirals out a hair, like a real hand
    return [cx + Math.cos(a) * rx * drift, cy + Math.sin(a) * ry * drift] as SPt;
  });
};

/** Four separate sides that overshoot the corners (as strokes, drawn in order). */
export const rectStrokes = (x: number, y: number, w: number, h: number, over = 8): SPt[][] => [
  [[x - over, y], [x + w + over * 0.5, y + 1]],
  [[x + w, y - over * 0.6], [x + w - 1, y + h + over]],
  [[x + w + over * 0.4, y + h], [x - over * 0.7, y + h - 1]],
  [[x, y + h + over * 0.5], [x + 1, y - over * 0.3]],
];

/** Gently curved arrow shaft from a to b (bend = sideways bulge in px) + head strokes. */
export const arrowStrokes = (a: SPt, b: SPt, bend = 40, head = 26): SPt[][] => {
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len;
  const c: SPt = [mx + nx * bend, my + ny * bend];
  const shaft: SPt[] = Array.from({ length: 25 }, (_, i) => {
    const t = i / 24;
    return [(1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]];
  });
  const ang = Math.atan2(b[1] - c[1], b[0] - c[0]);
  const wing = (s: number): SPt[] => [[b[0] - Math.cos(ang + s * 0.5) * head, b[1] - Math.sin(ang + s * 0.5) * head], b];
  return [shaft, wing(1), wing(-1)];
};
