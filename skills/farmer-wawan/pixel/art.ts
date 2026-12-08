/**
 * Farmer Wawan pixel art helpers: crisp primitives, organic fungal threads
 * (hyphae) that grow and branch, tapered wobbly roots, cluster canopies and
 * ambient particles. Everything is a pure function of its inputs (no
 * Math.random), so every render is identical.
 */
import { random } from "remotion";
import { Ctx, px } from "../kit";

const r = Math.round;

export type Pt = [number, number];

/** Crisp pixel disc. */
export function pxCircle(ctx: Ctx, cx: number, cy: number, rad: number, color: string) {
  ctx.fillStyle = color;
  const r2 = rad * rad;
  for (let dy = -rad; dy <= rad; dy++) {
    for (let dx = -rad; dx <= rad; dx++) {
      if (dx * dx + dy * dy <= r2) ctx.fillRect(r(cx + dx), r(cy + dy), 1, 1);
    }
  }
}

/** Bresenham line with a square brush. */
export function pxLine(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, color: string, thick = 1) {
  ctx.fillStyle = color;
  let ix = r(x0);
  let iy = r(y0);
  const ex = r(x1);
  const ey = r(y1);
  const dx = Math.abs(ex - ix);
  const sx = ix < ex ? 1 : -1;
  const dy = -Math.abs(ey - iy);
  const sy = iy < ey ? 1 : -1;
  let err = dx + dy;
  for (let guard = 0; guard < 4000; guard++) {
    ctx.fillRect(ix, iy, thick, thick);
    if (ix === ex && iy === ey) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      ix += sx;
    }
    if (e2 <= dx) {
      err += dx;
      iy += sy;
    }
  }
}

/** Twinkling "+" sparkle. */
export function drawSparkle(ctx: Ctx, x: number, y: number, frame: number, phase = 0, color = "#FFF59D") {
  const s = (frame + phase) % 24 < 12 ? 2 : 1;
  px(ctx, x - s, y, s * 2 + 1, 1, color);
  px(ctx, x, y - s, 1, s * 2 + 1, color);
}

/* ------------------------------------------------------------------------ *
 * Organic paths
 * ------------------------------------------------------------------------ */

const pathCache = new Map<string, Pt[]>();

/**
 * A wobbly, gap-free pixel path from (x0, y0) to (x1, y1). Ends stay fixed;
 * the middle meanders by up to `amp` px. Deterministic per `seed`.
 */
export function wobblyPath(x0: number, y0: number, x1: number, y1: number, seed: number, amp = 3, freq = 0.11): Pt[] {
  const key = `${x0},${y0},${x1},${y1},${seed},${amp},${freq}`;
  const hit = pathCache.get(key);
  if (hit) return hit;
  const len = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  const nx = -(y1 - y0) / len;
  const ny = (x1 - x0) / len;
  const out: Pt[] = [];
  let last: Pt | null = null;
  for (let i = 0; i <= len; i++) {
    const t = i / len;
    const env = Math.sin(Math.PI * t);
    const wob = (Math.sin(i * freq + seed * 1.3) * 0.65 + Math.sin(i * freq * 2.3 + seed * 2.1) * 0.35) * amp * env;
    const p: Pt = [r(x0 + (x1 - x0) * t + nx * wob), r(y0 + (y1 - y0) * t + ny * wob)];
    if (last) {
      // fill diagonal jumps so the line never breaks
      let [cx, cy] = last;
      while (Math.abs(p[0] - cx) > 1 || Math.abs(p[1] - cy) > 1) {
        cx += Math.sign(p[0] - cx);
        cy += Math.sign(p[1] - cy);
        out.push([cx, cy]);
      }
      if (p[0] === last[0] && p[1] === last[1]) continue;
    }
    out.push(p);
    last = p;
  }
  pathCache.set(key, out);
  return out;
}

/** Point at fraction p (0-1) along a path. */
export const pathAt = (path: Pt[], p: number): Pt => path[Math.max(0, Math.min(path.length - 1, Math.floor(p * (path.length - 1))))];

export interface HyphaStyle {
  core: string;
  glow: string;
  /** Bright pulse color running along the thread. */
  pulse?: string;
}

/**
 * Glowing fungal thread: 1px core + 1px glow halo, drawn up to `grow` (0-1),
 * with short side branches that sprout once the tip has passed them and a
 * pulse that travels along it (pulseT = any increasing frame counter).
 */
export function drawHypha(ctx: Ctx, path: Pt[], grow: number, style: HyphaStyle, seed: number, pulseT?: number) {
  const n = Math.max(0, Math.min(path.length, Math.floor(path.length * grow)));
  if (n < 2) return;
  // side branches (under the main thread)
  for (let b = 10 + (seed % 5); b < n - 4; b += 13 + ((seed * 7 + b) % 6)) {
    const [bx, by] = path[b];
    const [ax, ay] = path[Math.max(0, b - 3)];
    const dx = bx - ax;
    const dy = by - ay;
    const side = (b + seed) % 2 === 0 ? 1 : -1;
    const blen = 5 + ((b * 3 + seed) % 6);
    const ex = bx + (dx * 0.6 - dy * side) * (blen / 4);
    const ey = by + (dy * 0.6 + dx * side) * (blen / 4);
    const bp = wobblyPath(bx, by, r(ex), r(ey), seed * 31 + b, 1.2, 0.5);
    const shown = Math.min(bp.length, Math.max(0, n - b));
    for (let i = 0; i < shown; i++) px(ctx, bp[i][0], bp[i][1], 1, 1, i === shown - 1 ? style.core : style.glow);
  }
  for (let i = 0; i < n; i++) {
    const [x, y] = path[i];
    px(ctx, x, y - 1, 1, 1, style.glow);
    px(ctx, x, y + 1, 1, 1, style.glow);
  }
  for (let i = 0; i < n; i++) px(ctx, path[i][0], path[i][1], 1, 1, style.core);
  // growing tip
  if (grow < 1) {
    const [tx, ty] = path[n - 1];
    px(ctx, tx - 1, ty - 1, 3, 3, style.core);
  }
  if (pulseT !== undefined && style.pulse) {
    const head = Math.floor((pulseT * 1.6 + seed * 17) % (path.length + 40));
    for (let k = 0; k < 5; k++) {
      const i = head - k;
      if (i >= 0 && i < n) px(ctx, path[i][0], path[i][1], 1, 1, style.pulse);
    }
  }
}

export interface RootColors {
  main: string;
  dark: string;
  light: string;
}

/** Tapered, wobbly root (thick at the base, 1px at the tip) with tiny root hairs. */
export function drawRoot(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, thick: number, seed: number, c: RootColors) {
  const path = wobblyPath(x0, y0, x1, y1, seed, 2.2, 0.16);
  const n = path.length;
  for (let i = 0; i < n; i++) {
    const t = i / Math.max(1, n - 1);
    const th = Math.max(1, r(thick * (1 - t * 0.85)));
    const [x, y] = path[i];
    const ox = Math.floor(th / 2);
    px(ctx, x - ox, y, th, 1, c.main);
    if (th >= 2) {
      px(ctx, x - ox, y, 1, 1, c.dark);
      px(ctx, x - ox + th - 1, y, 1, 1, c.light);
    }
    if (i > 6 && i % 9 === seed % 9 && th <= 2) {
      const side = (i + seed) % 2 === 0 ? 1 : -1;
      px(ctx, x + side * (ox + 1), y + 1, 1, 1, c.dark);
      px(ctx, x + side * (ox + 2), y + 2, 1, 1, c.dark);
    }
  }
}

export interface CanopyColors {
  outline: string;
  dark: string;
  main: string;
  light: string;
}

/** Cluster canopy: outlined blob of overlapping leaf clumps, shaded underneath, lit top-left. */
export function drawCanopy(ctx: Ctx, cx: number, cy: number, rad: number, c: CanopyColors, sway = 0) {
  const k = Math.max(3, r(rad * 0.62));
  const clumps: Array<[number, number]> = [
    [-rad * 0.42, rad * 0.12],
    [rad * 0.42, rad * 0.12],
    [0, -rad * 0.36],
    [-rad * 0.2, rad * 0.3],
    [rad * 0.22, rad * 0.32],
  ];
  for (const [dx, dy] of clumps) pxCircle(ctx, cx + dx + sway, cy + dy, k + 1, c.outline);
  for (const [dx, dy] of clumps) pxCircle(ctx, cx + dx + sway, cy + dy, k, c.dark);
  for (const [dx, dy] of clumps) pxCircle(ctx, cx + dx + sway - 1, cy + dy - 2, k - 1, c.main);
  pxCircle(ctx, cx - rad * 0.3 + sway, cy - rad * 0.38, Math.max(2, r(k * 0.55)), c.light);
  pxCircle(ctx, cx + rad * 0.25 + sway, cy - rad * 0.05, Math.max(1, r(k * 0.3)), c.light);
}

/* ------------------------------------------------------------------------ *
 * Particles (deterministic, looping)
 * ------------------------------------------------------------------------ */

/** Floating motes (pollen, spores, dust in light): rise slowly, drift, twinkle. */
export function drawMotes(ctx: Ctx, t: number, x: number, y: number, w: number, h: number, count: number, colors: string[], seed = 0) {
  for (let i = 0; i < count; i++) {
    const sx = random(`mote-x-${seed}-${i}`) * w;
    const sp = 0.12 + random(`mote-s-${seed}-${i}`) * 0.18;
    const yy = h - ((random(`mote-y-${seed}-${i}`) * h + t * sp) % h);
    const xx = sx + Math.sin(t * 0.05 + i * 1.7) * 3;
    if ((t + i * 11) % 40 < 4) continue; // twinkle off
    px(ctx, r(x + xx), r(y + yy), 1, 1, colors[i % colors.length]);
  }
}

/** Falling leaves that sway and flip (2x1 / 1x2). */
export function drawFallingLeaves(ctx: Ctx, t: number, x: number, y: number, w: number, h: number, count: number, colors: string[], seed = 0) {
  for (let i = 0; i < count; i++) {
    const sx = random(`leaf-x-${seed}-${i}`) * w;
    const sp = 0.25 + random(`leaf-s-${seed}-${i}`) * 0.25;
    const yy = (random(`leaf-y-${seed}-${i}`) * h + t * sp) % h;
    const xx = sx + Math.sin(t * 0.07 + i * 2.3) * 6;
    const flip = Math.floor((t + i * 5) / 9) % 2 === 0;
    const col = colors[i % colors.length];
    px(ctx, r(x + xx), r(y + yy), flip ? 2 : 1, flip ? 1 : 2, col);
  }
}

/** Rising bubbles (micro world). */
export function drawBubbles(ctx: Ctx, t: number, x: number, y: number, w: number, h: number, count: number, color: string, seed = 0) {
  for (let i = 0; i < count; i++) {
    const sx = random(`bub-x-${seed}-${i}`) * w;
    const sp = 0.3 + random(`bub-s-${seed}-${i}`) * 0.4;
    const yy = h - ((random(`bub-y-${seed}-${i}`) * h + t * sp) % h);
    const xx = sx + Math.sin(t * 0.09 + i) * 2;
    const big = i % 3 === 0;
    const bx = r(x + xx);
    const by = r(y + yy);
    if (big) {
      px(ctx, bx, by - 1, 2, 1, color);
      px(ctx, bx - 1, by, 1, 2, color);
      px(ctx, bx + 2, by, 1, 2, color);
      px(ctx, bx, by + 2, 2, 1, color);
    } else px(ctx, bx, by, 1, 1, color);
  }
}
