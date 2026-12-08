/**
 * Pixel-art canvas engine (pixel-sim style).
 * Extracted & generalized from the budi-500jt-pixel project.
 *
 * Draw at a tiny virtual resolution (default 180x320 for 9:16) and let
 * <PixelStage> upscale with image-rendering: pixelated. Every coordinate is
 * integer-snapped so nothing gets anti-aliased.
 */
import { random } from "remotion";
import { PIXEL_INK } from "../core/theme";

export type Ctx = CanvasRenderingContext2D;

/** Integer-snapped filled rect. */
export function px(ctx: Ctx, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** 2x2 checkerboard dither: colorA base with colorB on alternate pixels. */
export function ditherBand(ctx: Ctx, x: number, y: number, w: number, h: number, colorA: string, colorB: string) {
  px(ctx, x, y, w, h, colorA);
  ctx.fillStyle = colorB;
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);
  for (let yy = ry; yy < ry + rh; yy += 2) {
    for (let xx = rx; xx < rx + rw; xx += 2) {
      ctx.fillRect(xx, yy, 1, 1);
      if (xx + 1 < rx + rw && yy + 1 < ry + rh) ctx.fillRect(xx + 1, yy + 1, 1, 1);
    }
  }
}

/** Vertical gradient as stepped bands with dithered seams (retro sky). */
export function ditherGradient(ctx: Ctx, x: number, y: number, w: number, h: number, colors: string[]) {
  const n = colors.length;
  if (n === 0) return;
  const band = h / n;
  for (let i = 0; i < n; i++) px(ctx, x, y + i * band, w, band + 1, colors[i]);
  for (let i = 0; i < n - 1; i++) {
    const seamY = y + (i + 1) * band - 3;
    ditherBand(ctx, x, seamY, w, 6, colors[i], colors[i + 1]);
  }
}

const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

/** Ordered-dither dissolve. progress 0 = fully covered by `color`, 1 = clear. */
export function bayerFade(ctx: Ctx, progress: number, w: number, h: number, color = "#120E1A", cell = 3) {
  if (progress >= 1) return;
  const threshold = Math.floor((1 - Math.max(0, progress)) * 16);
  ctx.fillStyle = color;
  for (let y = 0; y < h; y += cell) {
    const by = Math.floor(y / cell) % 4;
    for (let x = 0; x < w; x += cell) {
      const bx = Math.floor(x / cell) % 4;
      if (BAYER4[by][bx] < threshold) ctx.fillRect(x, y, cell, cell);
    }
  }
}

/**
 * Draw ASCII-art sprites. Each char maps to a palette color; "." or " " is
 * transparent. Anchor is the bottom-center of the sprite.
 *
 *   const CAT = ["..kk..kk..", ".kook.kook", ...];
 *   drawSprite(ctx, CAT, { k: PIXEL_INK, o: "#F97316" }, 90, 200, { scale: 2 });
 */
export function drawSprite(
  ctx: Ctx,
  rows: string[],
  palette: Record<string, string>,
  x: number,
  y: number,
  opts: { scale?: number; flip?: boolean } = {}
) {
  const s = Math.max(1, Math.round(opts.scale ?? 1));
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const ox = Math.round(x - (w * s) / 2);
  const oy = Math.round(y - h * s);
  for (let r = 0; r < h; r++) {
    const row = rows[r];
    for (let c = 0; c < row.length; c++) {
      const ch = row[opts.flip ? row.length - 1 - c : c];
      if (ch === "." || ch === " ") continue;
      const col = palette[ch];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(ox + c * s, oy + r * s, s, s);
    }
  }
}

export type PixelOutfit = "gembel" | "manager" | "tobat" | "banker" | "family" | "casual" | "worker";

const OUTFIT_COLORS: Record<PixelOutfit, [string, string]> = {
  gembel: ["#8D7762", "#6B5847"],
  manager: ["#1E293B", "#0F172A"],
  tobat: ["#F8FAFC", "#CBD5E1"],
  banker: ["#0F766E", "#115E59"],
  family: ["#EC4899", "#BE185D"],
  casual: ["#3B82F6", "#1D4ED8"],
  worker: ["#F97316", "#C2410C"],
};

/** 16-bit RPG style character (~24x42 virtual px). Anchor = feet center. */
export function drawPixelChar(
  ctx: Ctx,
  cx: number,
  bottomY: number,
  outfit: PixelOutfit,
  frame: number,
  opts: {
    happy?: boolean;
    sad?: boolean;
    armsUp?: boolean;
    holdCup?: boolean;
    scale?: number;
    /** Two-frame walking animation. */
    walk?: boolean;
    talking?: boolean;
    seed?: number;
  } = {}
) {
  const s = opts.scale ?? 1;
  const seed = opts.seed ?? 0;
  const bob = Math.round(Math.sin(frame * 0.22 + seed) * 1);
  const blink = (frame + seed * 13) % 90 > 86;
  const [bodyMain, bodyShade] = OUTFIT_COLORS[outfit];
  const step = opts.walk ? Math.floor(frame / 6 + seed) % 2 : 0;
  const INK = PIXEL_INK;

  ctx.save();
  ctx.translate(Math.round(cx), Math.round(bottomY));
  ctx.scale(s, s);
  px(ctx, -10, -2, 20, 4, "rgba(0,0,0,0.3)");
  const y = bob;

  // legs + shoes
  const shoe = outfit === "gembel" ? "#6D4C41" : "#1E293B";
  px(ctx, -6, -9 + y - (step ? 2 : 0), 4, 9, INK);
  px(ctx, 2, -9 + y - (step ? 0 : 2), 4, 9, INK);
  px(ctx, -7, -3 + y - (step ? 2 : 0), 5, 3, shoe);
  px(ctx, 2, -3 + y - (step ? 0 : 2), 5, 3, shoe);

  // body
  px(ctx, -9, -24 + y, 18, 16, INK);
  px(ctx, -8, -23 + y, 16, 14, bodyMain);
  px(ctx, 4, -23 + y, 4, 14, bodyShade);
  if (outfit === "gembel") {
    px(ctx, -6, -20 + y, 5, 5, "#C4A484");
    px(ctx, 1, -15 + y, 4, 4, "#5D4037");
  } else if (outfit === "manager" || outfit === "banker") {
    px(ctx, -3, -23 + y, 6, 6, "#FFFFFF");
    px(ctx, -1, -22 + y, 2, 10, outfit === "manager" ? "#EF4444" : "#FACC15");
  } else if (outfit === "tobat") {
    px(ctx, -1, -23 + y, 2, 8, "#94A3B8");
  }

  // arms
  if (opts.armsUp) {
    px(ctx, -13, -32 + y, 4, 12, INK);
    px(ctx, -12, -31 + y, 2, 10, bodyMain);
    px(ctx, 9, -32 + y, 4, 12, INK);
    px(ctx, 10, -31 + y, 2, 10, bodyMain);
    px(ctx, -12, -33 + y, 3, 3, "#FFCC99");
    px(ctx, 9, -33 + y, 3, 3, "#FFCC99");
  } else if (opts.holdCup) {
    px(ctx, -12, -22 + y, 4, 11, INK);
    px(ctx, -11, -21 + y, 2, 9, bodyMain);
    px(ctx, 8, -21 + y, 8, 4, INK);
    px(ctx, 9, -20 + y, 6, 2, bodyMain);
    px(ctx, 15, -24 + y, 7, 8, INK);
    px(ctx, 16, -23 + y, 5, 6, "#CBD5E1");
    px(ctx, 17, -25 + y, 3, 2, "#FACC15");
  } else {
    px(ctx, -12, -22 + y, 4, 11, INK);
    px(ctx, -11, -21 + y, 2, 9, bodyMain);
    px(ctx, 8, -22 + y, 4, 11, INK);
    px(ctx, 9, -21 + y, 2, 9, bodyMain);
  }

  // head
  px(ctx, -9, -40 + y, 18, 17, INK);
  px(ctx, -8, -39 + y, 16, 15, "#FFCC99");
  px(ctx, 5, -39 + y, 3, 15, "#E8A87C");

  // hair / hat
  if (outfit === "tobat") {
    px(ctx, -8, -45 + y, 16, 7, INK);
    px(ctx, -7, -44 + y, 14, 5, "#27272A");
    const hy = -50 + y + Math.round(Math.sin(frame * 0.25) * 1);
    px(ctx, -7, hy, 14, 2, "#FACC15");
    px(ctx, -5, hy - 1, 10, 1, "#FEF08A");
  } else if (outfit === "family") {
    px(ctx, -10, -41 + y, 20, 6, "#F472B6");
    px(ctx, -10, -35 + y, 3, 13, "#F472B6");
    px(ctx, 7, -35 + y, 3, 13, "#DB2777");
  } else if (outfit === "worker") {
    px(ctx, -10, -45 + y, 20, 7, INK);
    px(ctx, -9, -44 + y, 18, 5, "#FACC15");
  } else {
    px(ctx, -9, -42 + y, 18, 6, INK);
    px(ctx, -7, -41 + y, 14, 4, "#27272A");
  }

  // eyes
  if (outfit === "manager") {
    px(ctx, -7, -34 + y, 6, 4, "#0F172A");
    px(ctx, 1, -34 + y, 6, 4, "#0F172A");
    px(ctx, -1, -33 + y, 2, 1, "#0F172A");
    px(ctx, -6, -33 + y, 2, 1, "#38BDF8");
    px(ctx, 2, -33 + y, 2, 1, "#38BDF8");
  } else if (!blink) {
    px(ctx, -5, -34 + y, 2, 3, INK);
    px(ctx, 3, -34 + y, 2, 3, INK);
  } else {
    px(ctx, -5, -32 + y, 2, 1, INK);
    px(ctx, 3, -32 + y, 2, 1, INK);
  }

  // mouth
  const talkOpen = opts.talking && Math.floor(frame / 4 + seed) % 2 === 0;
  if (talkOpen) {
    px(ctx, -2, -29 + y, 4, 3, INK);
    px(ctx, -1, -28 + y, 2, 1, "#EF4444");
  } else if (opts.happy) {
    px(ctx, -3, -28 + y, 6, 2, INK);
    px(ctx, -2, -27 + y, 4, 1, "#EF4444");
  } else if (opts.sad) {
    px(ctx, -3, -27 + y, 6, 1, INK);
    px(ctx, -4, -26 + y, 1, 1, INK);
    px(ctx, 3, -26 + y, 1, 1, INK);
  } else {
    px(ctx, -2, -28 + y, 4, 1, INK);
  }
  ctx.restore();
}

export function drawPixelCoin(ctx: Ctx, x: number, y: number, frame: number) {
  const phase = Math.floor(frame / 4) % 4;
  const w = phase === 1 || phase === 3 ? 4 : phase === 2 ? 2 : 6;
  const ox = Math.round(x - w / 2);
  const oy = Math.round(y - 3);
  px(ctx, ox - 1, oy - 1, w + 2, 8, PIXEL_INK);
  px(ctx, ox, oy, w, 6, "#FACC15");
  if (w >= 4) px(ctx, ox + 1, oy + 1, 1, 4, "#FEF08A");
}

export function drawPixelHeart(ctx: Ctx, x: number, y: number, color = "#EF4444") {
  const rx = Math.round(x);
  const ry = Math.round(y);
  px(ctx, rx - 3, ry - 2, 3, 3, color);
  px(ctx, rx + 1, ry - 2, 3, 3, color);
  px(ctx, rx - 2, ry + 1, 5, 2, color);
  px(ctx, rx - 1, ry + 3, 3, 1, color);
  px(ctx, rx, ry + 4, 1, 1, color);
  px(ctx, rx - 2, ry - 1, 1, 1, "#FCA5A5");
}

export function drawPixelSparkle(ctx: Ctx, x: number, y: number, frame: number, color = "#FEF08A") {
  const r = Math.floor(frame / 5) % 2 === 0 ? 3 : 2;
  px(ctx, x - r, y, r * 2 + 1, 1, color);
  px(ctx, x, y - r, 1, r * 2 + 1, color);
}

/** Blinking 4-corner target reticle [   ]. */
export function drawReticle(ctx: Ctx, x: number, y: number, w: number, h: number, frame: number, color = "#FFFFFF") {
  if (Math.floor(frame / 6) % 2 === 1) return;
  const b = 5;
  px(ctx, x, y, b, 1, color);
  px(ctx, x, y, 1, b, color);
  px(ctx, x + w - b, y, b, 1, color);
  px(ctx, x + w - 1, y, 1, b, color);
  px(ctx, x, y + h - 1, b, 1, color);
  px(ctx, x, y + h - b, 1, b, color);
  px(ctx, x + w - b, y + h - 1, b, 1, color);
  px(ctx, x + w - 1, y + h - b, 1, b, color);
}

/** Pixel check stamp (green circle + check). */
export function drawPixelCheck(ctx: Ctx, cx: number, cy: number, r = 9) {
  for (let yy = -r; yy <= r; yy++) {
    for (let xx = -r; xx <= r; xx++) {
      if (xx * xx + yy * yy <= r * r) px(ctx, cx + xx, cy + yy, 1, 1, xx * xx + yy * yy > (r - 1.5) * (r - 1.5) ? PIXEL_INK : "#22C55E");
    }
  }
  const pts: Array<[number, number]> = [
    [-4, 0],
    [-3, 1],
    [-2, 2],
    [-1, 3],
    [0, 2],
    [1, 1],
    [2, 0],
    [3, -1],
    [4, -2],
    [5, -3],
  ];
  pts.forEach(([a, b]) => px(ctx, cx + a, cy + b, 2, 2, "#FFFFFF"));
}

/** Twinkling star field in the rect. */
export function drawStars(ctx: Ctx, frame: number, x: number, y: number, w: number, h: number, count = 16, color = "#FEF08A", seed = 0) {
  for (let i = 0; i < count; i++) {
    const sx = x + Math.floor(random(`st-x${seed}-${i}`) * w);
    const sy = y + Math.floor(random(`st-y${seed}-${i}`) * h);
    if ((frame + i * 7) % 24 < 18) px(ctx, sx, sy, i % 3 === 0 ? 2 : 1, i % 3 === 0 ? 2 : 1, color);
  }
}

/** Falling rain streaks across the whole canvas. */
export function drawPixelRain(ctx: Ctx, frame: number, w: number, h: number, color = "#93C5FD", count = 40, seed = 0) {
  for (let i = 0; i < count; i++) {
    const x = Math.floor(random(`rn-x${seed}-${i}`) * (w + 20)) - 10;
    const sp = 4 + random(`rn-v${seed}-${i}`) * 3;
    const yy = Math.floor((random(`rn-y${seed}-${i}`) * h + frame * sp) % (h + 10)) - 5;
    px(ctx, x - Math.floor(yy / 12), yy, 1, 4, color);
  }
}

/** Silhouette city on groundY with optional lit windows. */
export function drawPixelCity(ctx: Ctx, groundY: number, w: number, color = PIXEL_INK, windowColor = "#FDE68A", seed = 0) {
  let x = 0;
  let i = 0;
  while (x < w) {
    const bw = 16 + Math.floor(random(`cw${seed}-${i}`) * 22);
    const bh = 30 + Math.floor(random(`ch${seed}-${i}`) * 60);
    px(ctx, x, groundY - bh, bw - 2, bh, color);
    for (let wy = groundY - bh + 5; wy < groundY - 6; wy += 7) {
      for (let wx = x + 3; wx < x + bw - 5; wx += 5) {
        if (random(`cl${seed}-${i}-${wx}-${wy}`) > 0.55) px(ctx, wx, wy, 2, 3, windowColor);
      }
    }
    x += bw;
    i++;
  }
}

/** Handy retro palettes (SNES / GBA feel). */
export const PIXEL_PALETTES = {
  sunset: ["#1E1B4B", "#4C1D95", "#BE185D", "#F97316"],
  night: ["#0B1026", "#1E1B4B", "#312E81"],
  day: ["#38BDF8", "#7DD3FC", "#BAE6FD"],
  storm: ["#0F172A", "#1E293B", "#334155"],
  flesh: ["#F4A6A6", "#E07A8B", "#C85A6E", "#8B1E2B"],
} as const;
