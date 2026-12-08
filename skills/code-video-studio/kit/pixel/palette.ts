/**
 * Palette lock for pixel-sim: snap every world pixel to the nearest color of
 * a fixed palette, once per frame (PixelStage `palette` prop). New art,
 * translucent overlays and blends all land on the series palette, so episodes
 * made by different people (or agents) stay visually consistent.
 */
import type { Ctx } from "./engine";

const parse = (hex: string): [number, number, number] => {
  const m = hex.replace("#", "");
  return [parseInt(m.slice(0, 2), 16), parseInt(m.slice(2, 4), 16), parseInt(m.slice(4, 6), 16)];
};

const caches = new WeakMap<readonly string[], { rgb: Array<[number, number, number]>; map: Map<number, number> }>();

/** Perceptual-ish RGB distance ("redmean"). */
function dist(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number) {
  const rm = (r1 + r2) / 2;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db;
}

/** Nearest palette index for an RGB color (cached). */
export function nearestPaletteColor(palette: readonly string[], r: number, g: number, b: number): [number, number, number] {
  let c = caches.get(palette);
  if (!c) {
    c = { rgb: palette.map(parse), map: new Map() };
    caches.set(palette, c);
  }
  const key = (r << 16) | (g << 8) | b;
  let idx = c.map.get(key);
  if (idx === undefined) {
    let best = Infinity;
    idx = 0;
    for (let i = 0; i < c.rgb.length; i++) {
      const [pr, pg, pb] = c.rgb[i];
      const d = dist(r, g, b, pr, pg, pb);
      if (d < best) {
        best = d;
        idx = i;
      }
    }
    c.map.set(key, idx);
  }
  return c.rgb[idx];
}

/** Snap the whole canvas to `palette` (opaque pixels only; transparent stays transparent). */
export function quantizeCanvas(ctx: Ctx, w: number, h: number, palette: readonly string[]) {
  if (!palette.length) return;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const [r, g, b] = nearestPaletteColor(palette, d[i], d[i + 1], d[i + 2]);
    d[i] = r;
    d[i + 1] = g;
    d[i + 2] = b;
    d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}
