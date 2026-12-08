/**
 * Sprite helpers: draw a character at its NATIVE pixel size on a scratch
 * canvas, add a 1-sprite-pixel outline, then blit it at an integer scale.
 * Outline and fill share one pixel size, so a 2x character never mixes 1px
 * and 2px detail ("mixels").
 *
 *   drawOutlined(ctx, 32, 48, x, y, 2, (s) => drawMyHero(s, 16, 47, frame), "#221A14");
 */
import type { Ctx } from "./engine";

const pool = new Map<string, HTMLCanvasElement>();
const scratch = (key: string, w: number, h: number) => {
  let c = pool.get(key);
  if (!c) {
    c = document.createElement("canvas");
    pool.set(key, c);
  }
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  return c;
};

const hex = (c: string): [number, number, number] => {
  const m = c.replace("#", "");
  const v = m.length === 3 ? m.split("").map((x) => x + x).join("") : m.slice(0, 6);
  return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
};

/** Adds an outline around every opaque pixel of the canvas (in place). */
export function outlineCanvas(c: HTMLCanvasElement, color: string, diagonal = false) {
  const ctx = c.getContext("2d");
  if (!ctx) return;
  const { width: w, height: h } = c;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 127;
  const mark: number[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (solid(x, y)) continue;
      const near =
        solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1) ||
        (diagonal && (solid(x - 1, y - 1) || solid(x + 1, y - 1) || solid(x - 1, y + 1) || solid(x + 1, y + 1)));
      if (near) mark.push(y * w + x);
    }
  }
  const [r, g, b] = hex(color);
  for (const i of mark) {
    d[i * 4] = r;
    d[i * 4 + 1] = g;
    d[i * 4 + 2] = b;
    d[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

/**
 * Draw `paint` on a w x h scratch canvas (native sprite pixels, 1px margin is
 * added for the outline), outline it, then blit to ctx with the sprite's
 * top-left at (x, y) and an integer `scale`.
 */
export function drawOutlined(
  ctx: Ctx,
  w: number,
  h: number,
  x: number,
  y: number,
  scale: number,
  paint: (s: Ctx) => void,
  outline = "#1A1423",
  key = "sprite"
) {
  const s = Math.max(1, Math.round(scale));
  const c = scratch(key, w + 2, h + 2);
  const sctx = c.getContext("2d");
  if (!sctx) return;
  sctx.setTransform(1, 0, 0, 1, 0, 0);
  sctx.clearRect(0, 0, w + 2, h + 2);
  sctx.imageSmoothingEnabled = false;
  sctx.translate(1, 1);
  paint(sctx);
  sctx.setTransform(1, 0, 0, 1, 0, 0);
  outlineCanvas(c, outline);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(c, Math.round(x) - s, Math.round(y) - s, (w + 2) * s, (h + 2) * s);
}
