/**
 * Shared 8BIT EDUCATION 360x640 (3x -> 1080x1920) Scientific Pixel-Art Kit.
 * Source of truth: .agents/skills/8bit-education/kit/eduPrimitives.ts
 */
import { Ctx, drawPixelLine, drawPixelText, measurePixelText, px } from "../kit";

export const INK = "#11121D";
export const W = 360;
export const H = 640;

const r = Math.round;

const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

/** Crisp integer pixel disc. */
export function pxDisc(ctx: Ctx, cx: number, cy: number, rad: number, color: string) {
  const X = r(cx);
  const Y = r(cy);
  const R = Math.max(0, r(rad));
  const r2 = R * R + R * 0.35;
  ctx.fillStyle = color;
  for (let dy = -R; dy <= R; dy++) {
    const span = Math.floor(Math.sqrt(Math.max(0, r2 - dy * dy)));
    ctx.fillRect(X - span, Y + dy, span * 2 + 1, 1);
  }
}

/** Outlined disc with top-left crescent highlight & bottom-right shade. */
export function pxShadedDisc(
  ctx: Ctx,
  cx: number,
  cy: number,
  rad: number,
  colors: { fill: string; light?: string; dark?: string; outline?: string }
) {
  const X = r(cx);
  const Y = r(cy);
  const R = Math.max(1, r(rad));
  pxDisc(ctx, X, Y, R + 1, colors.outline ?? INK);
  if (colors.dark) {
    pxDisc(ctx, X, Y, R, colors.dark);
    pxDisc(ctx, X - 1, Y - 1, R - 1, colors.fill);
  } else {
    pxDisc(ctx, X, Y, R, colors.fill);
  }
  if (colors.light && R >= 4) {
    pxDisc(ctx, X - Math.ceil(R * 0.32), Y - Math.ceil(R * 0.32), Math.max(1, Math.floor(R * 0.36)), colors.light);
  }
}

/** Checkerboard 2x2 or 1x1 dithered circle. */
export function pxDitherDisc(ctx: Ctx, cx: number, cy: number, rad: number, color: string, step = 2) {
  const X = r(cx);
  const Y = r(cy);
  const R = r(rad);
  const r2 = R * R;
  ctx.fillStyle = color;
  for (let dy = -R; dy <= R; dy++) {
    for (let dx = -R; dx <= R; dx++) {
      if (dx * dx + dy * dy <= r2) {
        const gx = Math.floor((X + dx) / step);
        const gy = Math.floor((Y + dy) / step);
        if (((gx + gy) & 1) === 0) ctx.fillRect(X + dx, Y + dy, 1, 1);
      }
    }
  }
}

/** Crisp pixel ring of thickness `thick`. */
export function pxRing(ctx: Ctx, cx: number, cy: number, rad: number, thick: number, color: string) {
  const X = r(cx);
  const Y = r(cy);
  const ro = r(rad);
  const ri = Math.max(0, ro - thick);
  const ro2 = ro * ro + ro * 0.3;
  const ri2 = ri * ri;
  ctx.fillStyle = color;
  for (let dy = -ro; dy <= ro; dy++) {
    for (let dx = -ro; dx <= ro; dx++) {
      const d2 = dx * dx + dy * dy;
      if (d2 <= ro2 && d2 >= ri2) ctx.fillRect(X + dx, Y + dy, 1, 1);
    }
  }
}

/** Rounded pixel rectangle / capsule with 1px dark outline. */
export function pxRoundedRect(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  rad: number,
  fill: string,
  outline: string = INK
) {
  const X = r(x);
  const Y = r(y);
  const Wd = Math.max(2, r(w));
  const Ht = Math.max(2, r(h));
  const cr = Math.min(r(rad), Math.floor(Math.min(Wd, Ht) / 2));

  const paint = (ox: number, oy: number, ow: number, oh: number, rr: number, col: string) => {
    ctx.fillStyle = col;
    ctx.fillRect(ox + rr, oy, ow - rr * 2, oh);
    ctx.fillRect(ox, oy + rr, ow, oh - rr * 2);
    for (let dy = 0; dy < rr; dy++) {
      for (let dx = 0; dx < rr; dx++) {
        const cx = rr - 1 - dx;
        const cy = rr - 1 - dy;
        if (cx * cx + cy * cy <= rr * rr) {
          ctx.fillRect(ox + dx, oy + dy, 1, 1);
          ctx.fillRect(ox + ow - 1 - dx, oy + dy, 1, 1);
          ctx.fillRect(ox + dx, oy + oh - 1 - dy, 1, 1);
          ctx.fillRect(ox + ow - 1 - dx, oy + oh - 1 - dy, 1, 1);
        }
      }
    }
  };
  paint(X - 1, Y - 1, Wd + 2, Ht + 2, cr + 1, outline);
  paint(X, Y, Wd, Ht, cr, fill);
}

/** Scalloped atmospheric / soil band with 4x4 Bayer dither fringe. */
export function drawScallopedBand(
  ctx: Ctx,
  yBase: number,
  yBottom: number,
  colorTop: string,
  colorFill: string,
  opts: { lobes?: number; amp?: number; phase?: number; ditherH?: number; outlineBottom?: boolean } = {}
) {
  const lobes = opts.lobes ?? 5;
  const amp = opts.amp ?? 10;
  const phase = opts.phase ?? 0;
  const ditherH = opts.ditherH ?? 6;
  for (let x = 0; x < W; x++) {
    const wave = Math.abs(Math.sin(((x + phase) / W) * Math.PI * lobes));
    const cy = r(yBase + (1 - wave) * amp);
    if (yBottom > cy) {
      ctx.fillStyle = colorFill;
      ctx.fillRect(x, cy, 1, yBottom - cy);
    }
    for (let dy = -ditherH; dy < 0; dy++) {
      const yy = cy + dy;
      if (yy < 0 || yy >= H) continue;
      const density = (dy + ditherH) / ditherH;
      const bayer = BAYER4[yy & 3][x & 3] / 16;
      if (density > bayer) {
        ctx.fillStyle = colorFill;
        ctx.fillRect(x, yy, 1, 1);
      } else if (colorTop) {
        ctx.fillStyle = colorTop;
        ctx.fillRect(x, yy, 1, 1);
      }
    }
    if (opts.outlineBottom) {
      ctx.fillStyle = INK;
      ctx.fillRect(x, cy, 1, 1);
    }
  }
}

/** Ordered 4x4 Bayer dither seam between two flat horizontal regions. */
export function drawDitherSeam(ctx: Ctx, x: number, y: number, w: number, h: number, colA: string, colB: string) {
  const X = r(x);
  const Y = r(y);
  const Wd = r(w);
  const Ht = Math.max(1, r(h));
  for (let dy = 0; dy < Ht; dy++) {
    const p = (dy + 0.5) / Ht;
    const yy = Y + dy;
    for (let dx = 0; dx < Wd; dx++) {
      const xx = X + dx;
      ctx.fillStyle = p > BAYER4[yy & 3][xx & 3] / 16 ? colB : colA;
      ctx.fillRect(xx, yy, 1, 1);
    }
  }
}

/** Full-screen ordered Bayer dither cross-dissolve between worlds. */
let scratchCanvas: HTMLCanvasElement | null = null;
export function drawBayerCrossfade(
  ctx: Ctx,
  progress: number,
  paintTarget: (tctx: Ctx) => void,
  cell = 2
) {
  if (progress <= 0) return;
  if (progress >= 1) {
    paintTarget(ctx);
    return;
  }
  if (!scratchCanvas) {
    scratchCanvas = document.createElement("canvas");
    scratchCanvas.width = W;
    scratchCanvas.height = H;
  }
  const sctx = scratchCanvas.getContext("2d");
  if (!sctx) return;
  sctx.imageSmoothingEnabled = false;
  sctx.clearRect(0, 0, W, H);
  paintTarget(sctx);

  const src = sctx.getImageData(0, 0, W, H);
  const dst = ctx.getImageData(0, 0, W, H);
  const sd = src.data;
  const dd = dst.data;
  const thresh = Math.floor(Math.max(0, Math.min(1, progress)) * 16);

  for (let y = 0; y < H; y++) {
    const by = Math.floor(y / cell) & 3;
    for (let x = 0; x < W; x++) {
      const bx = Math.floor(x / cell) & 3;
      if (BAYER4[by][bx] < thresh) {
        const i = (y * W + x) * 4;
        if (sd[i + 3] > 0) {
          dd[i] = sd[i];
          dd[i + 1] = sd[i + 1];
          dd[i + 2] = sd[i + 2];
          dd[i + 3] = 255;
        }
      }
    }
  }
  ctx.putImageData(dst, 0, 0);
}

/* =========================================================================
 * MOLECULAR, IONIC & BIOCHEMICAL TOKENS
 * ========================================================================= */

export type TokenKind =
  | "H2O"
  | "MIN"
  | "CO2"
  | "O2"
  | "PHOTON"
  | "ATP"
  | "GLUCOSE"
  | "CA2"
  | "K_ION"
  | "POS"
  | "NEG"
  | "ACID"
  | "ENZYME"
  | "NITROGEN";

const MINI_GLYPHS: Record<string, string[]> = {
  H: ["#.#", "#.#", "###", "#.#", "#.#"],
  "2": ["###", "..#", "###", "#..", "###"],
  O: ["###", "#.#", "#.#", "#.#", "###"],
  C: ["###", "#..", "#..", "#..", "###"],
  A: [".#.", "#.#", "###", "#.#", "#.#"],
  E: ["###", "#..", "##.", "#..", "###"],
  Z: ["###", "..#", ".#.", "#..", "###"],
  K: ["#.#", "##.", "#..", "##.", "#.#"],
  "6": ["###", "#..", "###", "#.#", "###"],
  M: ["#.#", "###", "#.#", "#.#", "#.#"],
  N: ["###", "##.", "#.#", "#.#", "#.#"],
  "+": ["...", ".#.", "###", ".#.", "..."],
  "-": ["...", "...", "###", "...", "..."],
};

export function drawMiniLabel(ctx: Ctx, text: string, cx: number, cy: number, color = "#FFFFFF", shadow = INK) {
  const glyphs = Array.from(text).map((c) => MINI_GLYPHS[c]).filter(Boolean);
  const totalW = glyphs.length * 3 + Math.max(0, glyphs.length - 1);
  let x0 = r(cx - totalW / 2);
  const y0 = r(cy - 2.5);
  for (const g of glyphs) {
    for (let ry = 0; ry < 5; ry++) {
      for (let rx = 0; rx < 3; rx++) {
        if (g[ry][rx] === "#") {
          px(ctx, x0 + rx + 1, y0 + ry + 1, 1, 1, shadow);
          px(ctx, x0 + rx, y0 + ry, 1, 1, color);
        }
      }
    }
    x0 += 4;
  }
}

export function drawHexCrystal(
  ctx: Ctx,
  cx: number,
  cy: number,
  rad: number,
  colors: { top: string; mid: string; bot: string; facet: string },
  label?: string
) {
  const X = r(cx);
  const Y = r(cy);
  const R = Math.max(4, r(rad));
  for (let pass = 0; pass < 2; pass++) {
    const rr = pass === 0 ? R + 1 : R;
    for (let dy = -rr; dy <= rr; dy++) {
      const span = Math.min(rr, r(rr * 1.18 - Math.abs(dy) * 0.58));
      if (span < 0) continue;
      const col =
        pass === 0
          ? INK
          : dy < -rr * 0.35
          ? colors.top
          : dy > rr * 0.35
          ? colors.bot
          : colors.mid;
      px(ctx, X - span, Y + dy, span * 2 + 1, 1, col);
    }
  }
  px(ctx, X - r(R * 0.45), Y - r(R * 0.55), r(R * 0.9), 2, colors.facet);
  if (label && R >= 8) drawMiniLabel(ctx, label, X, Y);
}

export function drawToken(ctx: Ctx, kind: TokenKind, cx: number, cy: number, frame = 0, scale = 1) {
  const X = r(cx);
  const Y = r(cy);

  if (kind === "H2O") {
    const rad = r(8 * scale);
    pxShadedDisc(ctx, X, Y, rad, { fill: "#0288D1", light: "#4FC3F7", dark: "#01579B" });
    if (rad >= 7) drawMiniLabel(ctx, "H2O", X, Y);
    else px(ctx, X - 1, Y - 1, 2, 2, "#FFFFFF");
    return;
  }

  if (kind === "MIN") {
    const rad = r(7 * scale);
    for (let dy = -rad - 1; dy <= rad + 1; dy++) {
      const span = rad + 1 - Math.abs(dy);
      px(ctx, X - span, Y + dy, span * 2 + 1, 1, INK);
    }
    for (let dy = -rad; dy <= rad; dy++) {
      const span = rad - Math.abs(dy);
      px(ctx, X - span, Y + dy, span * 2 + 1, 1, dy > 1 ? "#00796B" : "#26A69A");
    }
    px(ctx, X - 2, Y - 2, 2, 2, "#A7FFEB");
    drawMiniLabel(ctx, "+", X + 1, Y);
    return;
  }

  if (kind === "CO2") {
    const rad = r(8 * scale);
    pxShadedDisc(ctx, X, Y, rad, { fill: "#7E57C2", light: "#B39DDB", dark: "#4527A0" });
    if (rad >= 7) drawMiniLabel(ctx, "CO2", X, Y);
    return;
  }

  if (kind === "O2") {
    const rad = r(8 * scale);
    pxShadedDisc(ctx, X, Y, rad, { fill: "#00BCD4", light: "#B2EBF2", dark: "#00838F" });
    px(ctx, X - 4, Y - 5, 3, 1, "#E0F7FA");
    if (rad >= 7) drawMiniLabel(ctx, "O2", X, Y + 1);
    return;
  }

  if (kind === "CA2") {
    const rad = r(8 * scale);
    pxShadedDisc(ctx, X, Y, rad, { fill: "#00ACC1", light: "#84FFFF", dark: "#006064" });
    if (rad >= 7) drawMiniLabel(ctx, "CA", X, Y);
    return;
  }

  if (kind === "K_ION") {
    const rad = r(8 * scale);
    pxShadedDisc(ctx, X, Y, rad, { fill: "#FB8C00", light: "#FFE082", dark: "#E65100" });
    if (rad >= 7) drawMiniLabel(ctx, "K+", X, Y);
    return;
  }

  if (kind === "POS") {
    // Classic 8BIT EDUCATION Red (+) Charge Token (from reference f04_charges.png!)
    const rad = r(8 * scale);
    pxShadedDisc(ctx, X, Y, rad, { fill: "#E53935", light: "#FF8A80", dark: "#B71C1C" });
    px(ctx, X - 3, Y - 1, 7, 3, "#FFFFFF");
    px(ctx, X - 1, Y - 3, 3, 7, "#FFFFFF");
    return;
  }

  if (kind === "NEG") {
    // Classic 8BIT EDUCATION Blue (-) Charge Token
    const rad = r(8 * scale);
    pxShadedDisc(ctx, X, Y, rad, { fill: "#039BE5", light: "#80D8FF", dark: "#01579B" });
    px(ctx, X - 3, Y - 1, 7, 3, "#FFFFFF");
    return;
  }

  if (kind === "ACID") {
    const rad = r(8 * scale);
    pxShadedDisc(ctx, X, Y, rad, { fill: "#F4511E", light: "#FFAB91", dark: "#BF360C" });
    if (rad >= 7) drawMiniLabel(ctx, "H+", X, Y);
    return;
  }

  if (kind === "ENZYME") {
    const rad = r(8 * scale);
    pxShadedDisc(ctx, X, Y, rad, { fill: "#7CB342", light: "#CCFF90", dark: "#33691E" });
    if (rad >= 7) drawMiniLabel(ctx, "EZ", X, Y);
    return;
  }

  if (kind === "PHOTON") {
    const pulse = (frame >> 1) & 1;
    const rad = 4 + pulse;
    pxDisc(ctx, X, Y, rad + 2, "#FF8F00");
    pxDisc(ctx, X, Y, rad, "#FFD54F");
    px(ctx, X - rad - 3, Y, (rad + 3) * 2 + 1, 1, "#FFF59D");
    px(ctx, X, Y - rad - 3, 1, (rad + 3) * 2 + 1, "#FFF59D");
    px(ctx, X - 1, Y - 1, 3, 3, "#FFFFFF");
    return;
  }

  if (kind === "ATP") {
    pxDisc(ctx, X, Y, 5, INK);
    pxDisc(ctx, X, Y, 4, "#FFD600");
    px(ctx, X - 1, Y - 3, 3, 2, "#FFFFFF");
    px(ctx, X - 2, Y - 1, 4, 2, "#FFFF8D");
    px(ctx, X - 1, Y + 1, 2, 3, "#FFFFFF");
    return;
  }

  if (kind === "GLUCOSE") {
    drawHexCrystal(
      ctx,
      X,
      Y,
      11 * scale,
      { top: "#FFE082", mid: "#FFB300", bot: "#EF6C00", facet: "#FFF8E1" },
      "C6"
    );
    return;
  }

  if (kind === "NITROGEN") {
    drawHexCrystal(
      ctx,
      X,
      Y,
      11 * scale,
      { top: "#B9F6CA", mid: "#00C853", bot: "#1B5E20", facet: "#E8F5E9" },
      "N+"
    );
  }
}

/* =========================================================================
 * ARROWS, SPARKLES, ELECTRIC ARCS & THRESHOLD METERS
 * ========================================================================= */

export function drawBlockArrow(
  ctx: Ctx,
  cx: number,
  cy: number,
  dir: "up" | "down" | "left" | "right",
  fill = "#FF7043"
) {
  const X = r(cx);
  const Y = r(cy);
  const plot = (dx: number, dy: number, col: string) => {
    let rx = dx;
    let ry = dy;
    if (dir === "down") ry = -dy;
    else if (dir === "left") {
      rx = dy;
      ry = dx;
    } else if (dir === "right") {
      rx = -dy;
      ry = dx;
    }
    px(ctx, X + rx, Y + ry, 1, 1, col);
  };

  const rows = [
    "......k......",
    ".....kkk.....",
    "....kkfkk....",
    "...kkfffkk...",
    "..kkfffffkk..",
    ".kkfffffffkk.",
    ".kkkkfffkkkk.",
    "....kfffk....",
    "....kfffk....",
    "....kfffk....",
    "....kfffk....",
    "....kkkkk....",
  ];
  for (let ry = 0; ry < rows.length; ry++) {
    for (let rx = 0; rx < rows[ry].length; rx++) {
      const ch = rows[ry][rx];
      if (ch === ".") continue;
      plot(rx - 6, ry - 6, ch === "k" ? INK : fill);
    }
  }
}

export function drawPlusSparkle(ctx: Ctx, x: number, y: number, frame: number, color = "#FFF59D") {
  const X = r(x);
  const Y = r(y);
  const arm = ((frame >> 2) % 3) + 2;
  px(ctx, X - arm - 1, Y - 1, (arm + 1) * 2 + 1, 3, INK);
  px(ctx, X - 1, Y - arm - 1, 3, (arm + 1) * 2 + 1, INK);
  px(ctx, X - arm, Y, arm * 2 + 1, 1, color);
  px(ctx, X, Y - arm, 1, arm * 2 + 1, color);
  px(ctx, X, Y, 1, 1, "#FFFFFF");
}

/** Jagged 8-bit electrical action-potential / lightning bolt between (x0,y0) and (x1,y1). */
export function drawElectricArc(
  ctx: Ctx,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  frame: number,
  opts: { segments?: number; amp?: number; outer?: string; core?: string } = {}
) {
  const segs = opts.segments ?? 7;
  const amp = opts.amp ?? 9;
  const outer = opts.outer ?? "#FFD600";
  const core = opts.core ?? "#FFFFFF";
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;

  const pts: Array<[number, number]> = [[r(x0), r(y0)]];
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const alt = (i % 2 === 0 ? 1 : -1) * (0.6 + 0.4 * Math.sin(frame * 0.9 + i * 2.1));
    pts.push([r(x0 + dx * t + nx * amp * alt), r(y0 + dy * t + ny * amp * alt)]);
  }
  pts.push([r(x1), r(y1)]);

  for (let i = 0; i < pts.length - 1; i++) {
    drawPixelLine(ctx, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], INK, 4);
  }
  for (let i = 0; i < pts.length - 1; i++) {
    drawPixelLine(ctx, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], outer, 2);
    drawPixelLine(ctx, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], core, 1);
  }
}

/** Crisp 8-bit Threshold / Charge Meter (e.g. Venus Flytrap 1/2 -> 2/2 Ca2+ counter!). */
export function drawChargeMeter(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  fillRatio: number,
  opts: { label?: string; stepCount?: number; hot?: boolean } = {}
) {
  const X = r(x);
  const Y = r(y);
  const Wd = r(w);
  const Ht = r(h);
  px(ctx, X + 2, Y + 2, Wd, Ht, INK);
  px(ctx, X, Y, Wd, Ht, INK);
  px(ctx, X + 1, Y + 1, Wd - 2, Ht - 2, "#1A2234");

  const innerW = Wd - 4;
  const fillW = r(innerW * Math.max(0, Math.min(1, fillRatio)));
  if (fillW > 0) {
    const barCol = opts.hot ? "#FFEA00" : "#00E5FF";
    const hiCol = opts.hot ? "#FFFFFF" : "#B2EBF2";
    px(ctx, X + 2, Y + 2, fillW, Ht - 4, barCol);
    px(ctx, X + 2, Y + 2, fillW, 2, hiCol);
  }

  const steps = opts.stepCount ?? 2;
  for (let s = 1; s < steps; s++) {
    const sx = X + 2 + r((innerW * s) / steps);
    px(ctx, sx, Y + 1, 1, Ht - 2, INK);
  }

  if (opts.label) {
    drawPixelText(ctx, opts.label.toUpperCase(), X + Wd / 2, Y - 10, {
      align: "center",
      color: opts.hot ? "#FFEA00" : "#FFFFFF",
      outline: INK,
    });
  }
}

/* =========================================================================
 * EXACT `8BIT EDUCATION` HUD, LEADER CALLOUTS & VIEWFINDER RETICLE
 * ========================================================================= */

export function drawEduHud(
  ctx: Ctx,
  frame: number,
  opts: {
    badge: string;
    badgeBg?: string;
    badgeHi?: string;
    activeStep: number;
    totalSteps?: number;
    flashAt?: number;
  }
) {
  drawPixelText(ctx, "8BIT EDUCATION", W / 2, 46, {
    align: "center",
    color: "#FFFFFF",
    outline: INK,
    scale: 1,
  });

  const count = opts.totalSteps ?? 5;
  const boxSize = 6;
  const gap = 3;
  const totalW = count * boxSize + (count - 1) * gap;
  const x0 = r(W / 2 - totalW / 2);
  const y0 = 59;
  for (let i = 0; i < count; i++) {
    const bx = x0 + i * (boxSize + gap);
    px(ctx, bx, y0, boxSize, boxSize, INK);
    const isAct = i === opts.activeStep;
    const isPast = i < opts.activeStep;
    px(ctx, bx + 1, y0 + 1, boxSize - 2, boxSize - 2, isAct ? "#FFB732" : isPast ? "#7E92B5" : "#363D54");
    if (isAct) px(ctx, bx + 1, y0 + 1, 2, 1, "#FFF3C4");
  }

  const flash = opts.flashAt !== undefined && frame >= opts.flashAt && frame < opts.flashAt + 3;
  const text = opts.badge.toUpperCase();
  const tw = measurePixelText(text, { scale: 1 });
  const bw = Math.max(54, tw + 16);
  const bh = 16;
  const bx = 12;
  const by = 63;

  px(ctx, bx + 2, by + 2, bw, bh, INK);
  px(ctx, bx, by, bw, bh, INK);
  const bg = flash ? "#FFFFFF" : opts.badgeBg ?? "#008CE6";
  const hi = flash ? "#FFF59D" : opts.badgeHi ?? "#38B6FF";
  px(ctx, bx + 1, by + 1, bw - 2, bh - 2, bg);
  px(ctx, bx + 1, by + 1, bw - 2, 1, hi);
  px(ctx, bx + 1, by + 1, 1, bh - 2, hi);

  drawPixelText(ctx, text, bx + bw / 2, by + 5, {
    align: "center",
    color: flash ? INK : "#FFFFFF",
    shadow: flash ? undefined : INK,
    scale: 1,
  });
}

export function drawEduCallout(
  ctx: Ctx,
  frame: number,
  opts: {
    from: { x: number; y: number };
    to: { x: number; y: number };
    label: string;
    at: number;
    until: number;
    color?: string;
  }
) {
  if (frame < opts.at || frame > opts.until) return;
  const grow = Math.min(1, (frame - opts.at + 1) / 5);
  const fx = r(opts.from.x);
  const fy = r(opts.from.y);
  const tx = r(opts.from.x + (opts.to.x - opts.from.x) * grow);
  const ty = r(opts.from.y + (opts.to.y - opts.from.y) * grow);

  for (const [ox, oy] of [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
    [1, 1],
  ]) {
    drawPixelLine(ctx, fx + ox, fy + oy, tx + ox, ty + oy, INK, 1);
  }
  drawPixelLine(ctx, fx, fy, tx, ty, "#FFFFFF", 1);

  px(ctx, fx - 2, fy - 2, 5, 5, INK);
  px(ctx, fx - 1, fy - 1, 3, 3, "#FFD54F");

  if (grow < 1) return;

  const text = opts.label.toUpperCase();
  const tw = measurePixelText(text, { scale: 1 });
  const goLeft = opts.to.x < opts.from.x;
  let lx = goLeft ? tx - tw - 5 : tx + 5;
  lx = Math.max(8, Math.min(W - tw - 8, lx));
  const ly = Math.max(88, Math.min(H - 22, ty - 4));

  px(ctx, lx - 2, ly - 2, tw + 4, 11, INK);
  drawPixelText(ctx, text, lx, ly, {
    color: opts.color ?? "#FFFFFF",
    scale: 1,
  });
}

export function drawViewfinder(
  ctx: Ctx,
  frame: number,
  opts: { cx: number; cy: number; w: number; h: number; at: number; dur?: number }
) {
  const dur = opts.dur ?? 28;
  const k = frame - opts.at;
  if (k < 0 || k >= dur) return;

  const scales = [1.45, 1.2, 1.0];
  const stepIdx = Math.min(2, Math.floor(k / 4));
  const locked = stepIdx === 2 && k >= 10;
  if (locked && Math.floor((k - 10) / 3) % 2 === 1 && k < dur - 6) return;

  const sc = scales[stepIdx];
  const bw = r(opts.w * sc);
  const bh = r(opts.h * sc);
  const x0 = r(opts.cx - bw / 2);
  const y0 = r(opts.cy - bh / 2);
  const arm = Math.max(10, r(Math.min(bw, bh) * 0.24));
  const th = 3;

  const drawCorners = (col: string, off: number) => {
    px(ctx, x0 + off, y0 + off, arm, th, col);
    px(ctx, x0 + off, y0 + off, th, arm, col);
    px(ctx, x0 + bw - arm + off, y0 + off, arm, th, col);
    px(ctx, x0 + bw - th + off, y0 + off, th, arm, col);
    px(ctx, x0 + off, y0 + bh - th + off, arm, th, col);
    px(ctx, x0 + off, y0 + bh - arm + off, th, arm, col);
    px(ctx, x0 + bw - arm + off, y0 + bh - th + off, arm, th, col);
    px(ctx, x0 + bw - th + off, y0 + bh - arm + off, th, arm, col);
  };

  drawCorners(INK, 1);
  drawCorners("#FFF3E0", 0);

  if (locked) {
    px(ctx, r(opts.cx) - 2, r(opts.cy) - 2, 5, 5, INK);
    px(ctx, r(opts.cx) - 1, r(opts.cy) - 1, 3, 3, "#FFD54F");
  }
}
