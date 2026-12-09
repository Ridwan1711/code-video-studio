/**
 * paper-cutout helpers: palette, stop-motion timing ("on twos") and torn-edge paths.
 * Everything is a pure function of (frame, seed), so renders are reproducible.
 */
import { random } from "remotion";

/** Craft-paper palette. Warm, slightly desaturated, like real construction paper. */
export const PAPER = {
  kraft: "#C9A36B",
  kraftDark: "#A9824E",
  cardboard: "#B8925E",
  cream: "#F3E6C8",
  white: "#FBF6EA",
  ink: "#2B2320",
  terracotta: "#C8553D",
  brick: "#9C3D2E",
  mustard: "#E0A526",
  leaf: "#5E8C4A",
  leafDark: "#3F6B35",
  teal: "#2F8C8C",
  sea: "#3C7DA6",
  sky: "#9CC9D9",
  rose: "#D9787A",
  plum: "#6B4569",
  night: "#2E3557",
} as const;

export type PaperColor = keyof typeof PAPER;

/** Resolve a palette key or pass a raw CSS color through. */
export const paperColor = (c: string): string => (c in PAPER ? PAPER[c as PaperColor] : c);

/**
 * Stop-motion hold: animate "on twos" (12 fps feel at 30 fps) or threes.
 * Use the returned frame for motion, keep the real frame for audio/captions.
 */
export const onTwos = (frame: number, step = 2): number => Math.floor(frame / step) * step;

/**
 * Boil: a tiny jitter that changes every `hold` frames, like a hand-placed cutout
 * that never sits in exactly the same spot twice. Returns { x, y, r } in px / degrees.
 */
export const boil = (
  frame: number,
  seed: string | number,
  amp = 1.6,
  hold = 4
): { x: number; y: number; r: number } => {
  const k = Math.floor(frame / hold);
  return {
    x: (random(`${seed}-bx-${k}`) - 0.5) * 2 * amp,
    y: (random(`${seed}-by-${k}`) - 0.5) * 2 * amp,
    r: (random(`${seed}-br-${k}`) - 0.5) * amp * 0.9,
  };
};

export type Pt = [number, number];

/**
 * Turn a closed polygon into a torn / hand-cut outline.
 * `roughness` is the max offset in px, `step` the spacing of extra points along each edge.
 */
export const tornPath = (points: Pt[], seed: string | number, roughness = 3, step = 14): string => {
  if (points.length < 2) return "";
  const out: Pt[] = [];
  for (let i = 0; i < points.length; i++) {
    const [ax, ay] = points[i];
    const [bx, by] = points[(i + 1) % points.length];
    const len = Math.hypot(bx - ax, by - ay);
    const n = Math.max(1, Math.round(len / step));
    const nx = len ? -(by - ay) / len : 0;
    const ny = len ? (bx - ax) / len : 0;
    for (let j = 0; j < n; j++) {
      const t = j / n;
      const off = j === 0 ? 0 : (random(`${seed}-t-${i}-${j}`) - 0.5) * 2 * roughness;
      out.push([ax + (bx - ax) * t + nx * off, ay + (by - ay) * t + ny * off]);
    }
  }
  return `M${out.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" L")} Z`;
};

/** Points of an ellipse (for torn circles, suns, heads). */
export const ellipsePoints = (cx: number, cy: number, rx: number, ry: number, n = 28): Pt[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry] as Pt;
  });

/** Points of a rectangle (x, y = top-left). */
export const rectPoints = (x: number, y: number, w: number, h: number): Pt[] => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];

/** Wobbly blob (clouds, bushes, islands). `lumps` = how many bumps. */
export const blobPoints = (
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  seed: string | number,
  lumps = 7,
  depth = 0.18,
  n = 40
): Pt[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const phase = random(`${seed}-phase`) * Math.PI * 2;
    const k = 1 + Math.sin(a * lumps + phase) * depth * (0.6 + random(`${seed}-l-${i}`) * 0.4);
    return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k] as Pt;
  });
