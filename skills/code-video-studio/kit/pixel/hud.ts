/**
 * Canvas HUD for pixel-sim, drawn in screen space on the SAME pixel grid as
 * the art (use inside <PixelStage overlay={...}>). RPG windows, zoom badge,
 * chapter dots, leader-line callouts and emote bubbles.
 *
 * Layout for 180x320 vertical Shorts (TikTok/Reels/Shorts UI safe zones):
 *   y 0-27    app tabs        -> art only, no HUD
 *   y 28-100  HUD + title     -> badge left, dots right, title window
 *   y 206-262 dialog box      -> keep x <= 150 clear of the right-side buttons
 *   y 263-320 app caption     -> art only
 */
import { PIXEL_INK } from "../core/theme";
import type { Ctx } from "./engine";
import { px } from "./engine";
import { drawPixelText, measurePixelText, wrapPixelText } from "./font";

export const SAFE = { top: 28, bottom: 262, right: 150 } as const;

/** Bresenham line with square brush. */
export function drawPixelLine(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, color: string, thick = 1) {
  ctx.fillStyle = color;
  let ix = Math.round(x0);
  let iy = Math.round(y0);
  const ex = Math.round(x1);
  const ey = Math.round(y1);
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

/** RPG window: ink border with clipped corners, light inner rim, drop shadow. */
export function drawPixelBox(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: { fill?: string; rim?: string; border?: string; shadow?: boolean } = {}
) {
  const X = Math.round(x);
  const Y = Math.round(y);
  const W = Math.round(w);
  const H = Math.round(h);
  const border = opts.border ?? PIXEL_INK;
  if (W < 4 || H < 4) return;
  if (opts.shadow !== false) {
    px(ctx, X + 2, Y + H, W - 2, 1, border);
    px(ctx, X + W, Y + 2, 1, H - 1, border);
  }
  px(ctx, X + 1, Y, W - 2, H, border);
  px(ctx, X, Y + 1, W, H - 2, border);
  px(ctx, X + 1, Y + 1, W - 2, H - 2, opts.rim ?? "#FFF3C4");
  px(ctx, X + 2, Y + 2, W - 4, H - 4, opts.fill ?? "#1E1B2E");
}

/** Window unfold: 0 -> 1 width fraction in three hard steps (no smooth scaling). */
export const unfoldAt = (frame: number, at: number) => (frame < at ? 0 : frame < at + 2 ? 0.34 : frame < at + 4 ? 0.67 : 1);

/** Centered title window. Long titles wrap to two lines. Returns its bottom y. */
export function drawPixelPanel(
  ctx: Ctx,
  frame: number,
  opts: {
    title: string;
    subtitle?: string;
    y?: number;
    at?: number;
    fill?: string;
    rim?: string;
    color?: string;
    subColor?: string;
    canvasWidth?: number;
    maxWidth?: number;
  }
): number {
  const cw = opts.canvasWidth ?? 180;
  const at = opts.at ?? 0;
  const k = unfoldAt(frame, at);
  if (k === 0) return opts.y ?? 62;
  const maxW = opts.maxWidth ?? cw - 20;
  const lines = wrapPixelText(opts.title.toUpperCase(), maxW - 12);
  const sub = opts.subtitle ? wrapPixelText(opts.subtitle.toUpperCase(), maxW - 12) : [];
  const textW = Math.max(...lines.map((l) => measurePixelText(l)), ...sub.map((l) => measurePixelText(l)));
  const fullW = Math.min(maxW, textW + 14);
  const h = 8 + lines.length * 9 + (sub.length ? 2 + sub.length * 9 : 0) + 2;
  const y = opts.y ?? 62;
  const w = Math.max(8, Math.round(fullW * k));
  const x = Math.round(cw / 2 - w / 2);
  drawPixelBox(ctx, x, y, w, h, { fill: opts.fill ?? "#1B3B2B", rim: opts.rim });
  if (k < 1) return y + h;
  drawPixelText(ctx, lines.join("\n"), cw / 2, y + 5, { align: "center", color: opts.color ?? "#FFD54F", shadow: PIXEL_INK });
  if (sub.length) {
    drawPixelText(ctx, sub.join("\n"), cw / 2, y + 7 + lines.length * 9, {
      align: "center",
      color: opts.subColor ?? "#FFFFFF",
      shadow: PIXEL_INK,
    });
  }
  return y + h;
}

/** Tiny magnifier icon (11x11) at top-left (x, y). */
function drawLens(ctx: Ctx, x: number, y: number, glass: string) {
  const ring = [
    "..####..",
    ".#....#.",
    "#......#",
    "#......#",
    "#......#",
    "#......#",
    ".#....#.",
    "..####..",
  ];
  ring.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      if (row[c] === "#") px(ctx, x + c, y + r, 1, 1, "#FFFFFF");
      else if (r > 0 && r < 7 && c > 0 && c < 7 && !(r === 1 && (c === 1 || c === 6)) && !(r === 6 && (c === 1 || c === 6)))
        px(ctx, x + c, y + r, 1, 1, glass);
    }
  });
  px(ctx, x + 2, y + 2, 2, 1, "#FFFFFF");
  px(ctx, x + 7, y + 7, 2, 2, "#C9A55C");
  px(ctx, x + 9, y + 9, 2, 2, "#C9A55C");
}

/**
 * Microscope magnification badge: lens + big "x10" + small label. Flashes
 * (inverted) for 4 frames whenever `mag` changes at `changedAt`.
 */
export function drawZoomBadge(
  ctx: Ctx,
  frame: number,
  opts: { x?: number; y?: number; mag: number; label?: string; color?: string; fill?: string; changedAt?: number }
) {
  const x = opts.x ?? 5;
  const y = opts.y ?? 30;
  const flash = opts.changedAt !== undefined && frame >= opts.changedAt && frame < opts.changedAt + 4;
  const fill = flash ? "#FFFFFF" : opts.fill ?? "#1E1B2E";
  const color = flash ? PIXEL_INK : opts.color ?? "#64FFDA";
  const num = `×${opts.mag}`;
  const numW = measurePixelText(num, { scale: 2 });
  const label = (opts.label ?? "").toUpperCase();
  const labelW = label ? measurePixelText(label) : 0;
  const w = Math.max(14 + numW + 6, labelW + 8);
  const h = label ? 30 : 20;
  drawPixelBox(ctx, x, y, w, h, { fill, rim: flash ? "#FFD54F" : "#64FFDA" });
  drawLens(ctx, x + 4, y + 4, flash ? "#64FFDA" : "#1F6F68");
  drawPixelText(ctx, num, x + 15, y + 3, { scale: 2, color, shadow: flash ? undefined : PIXEL_INK });
  if (label) drawPixelText(ctx, label, x + 4, y + 20, { color: flash ? PIXEL_INK : "#FFFFFF", shadow: flash ? undefined : PIXEL_INK });
}

/** Chapter dots with a small label, right-aligned at xRight. */
export function drawProgressDots(
  ctx: Ctx,
  opts: { xRight?: number; y?: number; count: number; active: number; label?: string; color?: string }
) {
  const xr = opts.xRight ?? 175;
  const y = opts.y ?? 31;
  const dotsW = opts.count * 5 - 1;
  const label = opts.label?.toUpperCase();
  if (label) drawPixelText(ctx, label, xr, y, { align: "right", color: "#FFFFFF", outline: PIXEL_INK });
  const dy = label ? y + 10 : y;
  for (let i = 0; i < opts.count; i++) {
    const dx = xr - dotsW + i * 5;
    px(ctx, dx - 1, dy - 1, 6, 6, PIXEL_INK);
    px(ctx, dx, dy, 4, 4, i <= opts.active ? opts.color ?? "#FFD54F" : "#3A3550");
    if (i === opts.active) px(ctx, dx, dy, 2, 1, "#FFFFFF");
  }
}

/**
 * Leader-line callout: a line grows from `from` to `to` in three steps, then
 * an outlined label appears next to `to` (kept inside the screen).
 */
export function drawLeader(
  ctx: Ctx,
  frame: number,
  opts: {
    from: { x: number; y: number };
    to: { x: number; y: number };
    label: string;
    at?: number;
    until?: number;
    color?: string;
    canvasWidth?: number;
  }
) {
  const at = opts.at ?? 0;
  if (frame < at || (opts.until !== undefined && frame > opts.until)) return;
  const cw = opts.canvasWidth ?? 180;
  const k = Math.min(3, Math.floor((frame - at) / 2) + 1) / 3;
  const color = opts.color ?? "#FFFFFF";
  const ex = opts.from.x + (opts.to.x - opts.from.x) * k;
  const ey = opts.from.y + (opts.to.y - opts.from.y) * k;
  drawPixelLine(ctx, opts.from.x + 1, opts.from.y + 1, ex + 1, ey + 1, PIXEL_INK);
  drawPixelLine(ctx, opts.from.x, opts.from.y, ex, ey, color);
  px(ctx, Math.round(opts.from.x) - 2, Math.round(opts.from.y) - 2, 5, 5, PIXEL_INK);
  px(ctx, Math.round(opts.from.x) - 1, Math.round(opts.from.y) - 1, 3, 3, color);
  if (k < 1) return;
  const label = opts.label.toUpperCase();
  const lw = measurePixelText(label);
  const leftSide = opts.to.x < opts.from.x;
  let lx = leftSide ? opts.to.x - lw - 3 : opts.to.x + 3;
  lx = Math.max(3, Math.min(cw - lw - 3, lx));
  drawPixelText(ctx, label, lx, opts.to.y - 4, { color, outline: PIXEL_INK });
}

export type EmoteKind = "!" | "?" | "♥" | "…" | "!!" | "+";

/**
 * RPG emote bubble above a head at (x, bottomY). Pops in over 2 frames,
 * bobs 1px, lasts `dur` frames from `at`.
 */
export function drawEmote(ctx: Ctx, kind: EmoteKind, x: number, bottomY: number, frame: number, at: number, dur = 36) {
  const k = frame - at;
  if (k < 0 || k >= dur) return;
  const small = k < 2 || k >= dur - 2;
  const bob = Math.floor(k / 8) % 2 === 0 ? 0 : -1;
  const text = kind === "…" ? "…" : kind;
  const tw = measurePixelText(text);
  const w = small ? 7 : Math.max(11, tw + 6);
  const h = small ? 6 : 11;
  const bx = Math.round(x - w / 2);
  const by = Math.round(bottomY - h - 3 + bob);
  px(ctx, bx + 1, by, w - 2, h, PIXEL_INK);
  px(ctx, bx, by + 1, w, h - 2, PIXEL_INK);
  px(ctx, bx + 1, by + 1, w - 2, h - 2, "#FFFFFF");
  px(ctx, Math.round(x) - 1, by + h, 3, 1, PIXEL_INK);
  px(ctx, Math.round(x), by + h - 1, 1, 1, "#FFFFFF");
  px(ctx, Math.round(x), by + h + 1, 1, 1, PIXEL_INK);
  if (small) return;
  const color = kind === "♥" ? "#E53935" : kind === "?" ? "#1E88E5" : kind === "+" ? "#2E9E4A" : kind === "…" ? "#4A4458" : "#E53935";
  drawPixelText(ctx, text, Math.round(x), by + 2, { align: "center", color });
}
