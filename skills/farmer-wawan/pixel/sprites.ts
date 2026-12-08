/**
 * Farmer Wawan pixel sprites: the full-body field sprite and the 32x33 dialog
 * portrait. Both are painted at native size and outlined with drawOutlined(),
 * so the outline is always exactly one sprite pixel thick.
 */
import { Ctx, drawOutlined, px } from "../kit";

export type WawanPose = "wave" | "talk" | "hold_greens" | "happy" | "point" | "surprised";
export type WawanFace = "normal" | "happy" | "surprised";

const INK = "#221A14";
const SKIN = "#E6AF84";
const SKIN_SH = "#D29266";
const SLEEVE = "#A69685";
const HAIR = "#2C241E";

/** Mouth state from voice level (0-1). */
const mouthOf = (talking: boolean, level: number) => (!talking ? 0 : level > 0.5 ? 2 : level > 0.18 ? 1 : 0);

function paintWawan(
  ctx: Ctx,
  cx: number,
  feetY: number,
  frame: number,
  pose: WawanPose,
  face: WawanFace,
  mouth: number
) {
  const bob = Math.sin(frame * 0.14) > 0.35 ? -1 : 0;
  const blink = frame % 96 >= 92;
  const p = (dx: number, dy: number, w: number, h: number, col: string) => px(ctx, cx + dx, feetY + dy + bob, w, h, col);

  // boots + mud
  p(-6, -6, 5, 6, "#2E2D26");
  p(1, -6, 5, 6, "#2E2D26");
  p(-7, -2, 6, 2, "#1E1D18");
  p(1, -2, 6, 2, "#1E1D18");
  p(-5, -4, 2, 1, "#7C664C");
  p(3, -3, 2, 1, "#7C664C");
  // rolled-up pants
  p(-6, -7, 5, 2, "#8B8A7C");
  p(1, -7, 5, 2, "#8B8A7C");
  p(-6, -15, 12, 8, "#4A4A3E");
  p(3, -15, 3, 8, "#3C3C32");
  p(-1, -11, 2, 4, "#2B2B23");

  // plaid flannel torso with a shaded right side
  p(-7, -25, 14, 10, "#B2A290");
  p(4, -25, 3, 10, "#9C8D7C");
  for (let gx = -6; gx <= 5; gx += 4) p(gx, -25, 1, 10, "#6E655C");
  for (let gy = -24; gy <= -17; gy += 3) p(-7, gy, 14, 1, "#7D7368");
  p(-2, -25, 4, 4, "#4A5142");
  p(0, -21, 1, 1, "#2A241E");
  p(0, -18, 1, 1, "#2A241E");

  // viewer-left arm
  if (pose === "wave") {
    const wv = Math.floor(frame / 6) % 2 === 0 ? -1 : 1;
    p(-10, -26, 3, 4, SLEEVE);
    p(-11 + wv, -31, 3, 5, SLEEVE);
    p(-11 + wv, -34, 3, 3, SKIN);
  } else if (pose === "surprised") {
    p(-10, -30, 3, 6, SLEEVE);
    p(-10, -33, 3, 3, SKIN);
  } else if (pose === "talk") {
    const lift = Math.floor(frame / 7) % 2 === 0 ? -2 : 0;
    p(-10, -23 + lift, 3, 6, SLEEVE);
    p(-11, -18 + lift, 3, 3, SKIN);
  } else {
    p(-10, -23, 3, 7, SLEEVE);
    p(-10, -16, 3, 2, SKIN);
  }

  // viewer-right arm (+ kangkung bunch)
  if (pose === "hold_greens") {
    p(7, -23, 3, 6, SLEEVE);
    p(8, -19, 3, 3, SKIN);
    p(9, -25, 2, 6, "#5FA336");
    p(11, -27, 2, 6, "#7BC448");
    p(12, -24, 2, 4, "#4A8228");
    p(8, -16, 2, 2, "#7C5835");
  } else if (pose === "happy") {
    const lift = Math.floor(frame / 6) % 2 === 0 ? -1 : 0;
    p(7, -27 + lift, 3, 5, SLEEVE);
    p(8, -30 + lift, 3, 3, SKIN);
  } else if (pose === "point") {
    p(7, -24, 3, 4, SLEEVE);
    p(9, -21, 3, 3, SLEEVE);
    p(11, -19, 2, 2, SKIN);
    p(13, -18, 1, 1, SKIN);
  } else if (pose === "surprised") {
    p(7, -30, 3, 6, SLEEVE);
    p(7, -33, 3, 3, SKIN);
  } else {
    p(7, -23, 3, 7, SLEEVE);
    p(7, -16, 3, 2, SKIN);
  }

  // neck, face, ears
  p(-2, -27, 4, 2, SKIN_SH);
  p(-5, -35, 10, 9, SKIN);
  p(3, -35, 2, 9, SKIN_SH);
  p(-6, -33, 1, 5, SKIN_SH);
  p(5, -33, 1, 5, SKIN_SH);
  // hair bangs
  p(-5, -36, 10, 3, HAIR);
  p(-5, -34, 1, 2, HAIR);
  p(4, -34, 1, 2, HAIR);

  // eyes
  if (face === "happy") {
    for (const ex of [-3, 2]) {
      p(ex - 1, -31, 1, 1, INK);
      p(ex, -32, 1, 1, INK);
      p(ex + 1, -31, 1, 1, INK);
    }
  } else if (blink) {
    p(-3, -32, 2, 1, INK);
    p(1, -32, 2, 1, INK);
  } else {
    const tall = face === "surprised" ? 3 : 2;
    p(-3, -33 + (3 - tall), 2, tall, INK);
    p(1, -33 + (3 - tall), 2, tall, INK);
    p(-2, -33 + (3 - tall), 1, 1, "#FFFFFF");
    p(2, -33 + (3 - tall), 1, 1, "#FFFFFF");
  }
  p(-4, -30, 1, 1, "#E07A6B");
  p(3, -30, 1, 1, "#E07A6B");

  // mouth (lip-sync from voice level)
  if (face === "surprised") {
    p(-1, -30, 2, 2, "#5C231C");
  } else if (mouth === 2) {
    p(-2, -29, 4, 2, "#5C231C");
    p(-1, -29, 2, 1, "#FFFFFF");
  } else if (mouth === 1) {
    p(-2, -29, 4, 1, "#5C231C");
  } else {
    p(-2, -29, 4, 1, "#FFFFFF");
    p(-3, -29, 1, 1, INK);
    p(2, -29, 1, 1, INK);
  }

  // wide woven straw hat
  p(-10, -37, 20, 2, "#C9A55C");
  p(-9, -38, 18, 2, "#E8CF92");
  p(-6, -40, 12, 3, "#DFC07A");
  p(-4, -42, 8, 2, "#E8CF92");
  p(-3, -41, 2, 1, "#F6E3B0");
  p(-6, -38, 12, 1, "#5C4223");
  p(-8, -37, 1, 1, "#B08B45");
  p(-4, -37, 1, 1, "#B08B45");
  p(3, -37, 1, 1, "#B08B45");
  p(7, -37, 1, 1, "#B08B45");
}

/**
 * Full-body Wawan, ~28x46 sprite pixels, anchor = feet center. `scale` is an
 * integer (2 = hero size on the 180x320 grid).
 */
export function drawPixelWawan(
  ctx: Ctx,
  cx: number,
  feetY: number,
  frame: number,
  opts: { scale?: number; talking?: boolean; level?: number; pose?: WawanPose; face?: WawanFace } = {}
) {
  const s = Math.max(1, Math.round(opts.scale ?? 2));
  const mouth = mouthOf(opts.talking ?? false, opts.level ?? (opts.talking ? 0.6 : 0));
  const W = 30;
  const H = 48;
  // soft ground shadow (not outlined, does not bob)
  px(ctx, Math.round(cx - 9 * s), Math.round(feetY - s), Math.round(18 * s), Math.round(2 * s), "rgba(25,18,12,0.32)");
  drawOutlined(
    ctx,
    W,
    H,
    Math.round(cx - 15 * s),
    Math.round(feetY - 47 * s),
    s,
    (c) => paintWawan(c, 15, 47, frame, opts.pose ?? "hold_greens", opts.face ?? "normal", mouth),
    INK,
    "wawan-body"
  );
}

/** Head-top Y of the full-body sprite (for emote bubbles). */
export const wawanHeadTop = (feetY: number, scale = 2) => feetY - 44 * scale;

function paintPortrait(ctx: Ctx, frame: number, face: WawanFace, mouth: number, nod: number) {
  const p = (x: number, y: number, w: number, h: number, c: string) => px(ctx, x, y, w, h, c);
  const q = (x: number, y: number, w: number, h: number, c: string) => px(ctx, x, y + nod, w, h, c);
  const blink = frame % 90 >= 86;

  // shoulders: plaid flannel + olive undershirt
  p(3, 27, 26, 6, "#B2A290");
  p(22, 27, 7, 6, "#9C8D7C");
  for (const gx of [6, 10, 21, 25]) p(gx, 27, 1, 6, "#6E655C");
  p(3, 30, 26, 1, "#7D7368");
  p(13, 27, 6, 1, "#4A5142");
  p(14, 28, 4, 1, "#4A5142");
  p(15, 29, 2, 1, "#4A5142");
  p(12, 27, 1, 2, "#8B7F72");
  p(19, 27, 1, 2, "#8B7F72");
  // neck
  q(13, 25, 6, 2, SKIN_SH);

  // face
  q(9, 12, 14, 12, SKIN);
  q(10, 24, 12, 1, SKIN);
  q(20, 13, 3, 11, SKIN_SH);
  q(7, 16, 2, 4, SKIN_SH);
  q(23, 16, 1, 4, SKIN_SH);
  // hair
  q(8, 12, 16, 2, HAIR);
  q(8, 14, 2, 3, HAIR);
  q(22, 14, 2, 3, HAIR);
  q(12, 14, 2, 1, HAIR);
  // brows
  const by = face === "surprised" ? 13 : 14;
  q(11, by, 3, 1, HAIR);
  q(18, by, 3, 1, HAIR);

  // eyes
  if (face === "happy") {
    for (const ex of [12, 19]) {
      q(ex - 1, 18, 1, 1, INK);
      q(ex, 17, 1, 1, INK);
      q(ex + 1, 18, 1, 1, INK);
    }
  } else if (blink) {
    q(11, 18, 3, 1, INK);
    q(18, 18, 3, 1, INK);
  } else {
    const top = face === "surprised" ? 15 : 16;
    q(11, top, 2, 19 - top, INK);
    q(19, top, 2, 19 - top, INK);
    q(11, top, 1, 1, "#FFFFFF");
    q(19, top, 1, 1, "#FFFFFF");
  }
  // nose + cheeks
  q(15, 19, 2, 1, SKIN_SH);
  q(10, 20, 2, 1, "#E8907E");
  q(20, 20, 2, 1, "#E8907E");

  // mouth
  if (face === "surprised") {
    q(15, 21, 2, 3, "#5C231C");
    q(14, 22, 1, 1, "#5C231C");
    q(17, 22, 1, 1, "#5C231C");
  } else if (mouth === 2) {
    q(13, 21, 6, 3, "#5C231C");
    q(14, 21, 4, 1, "#FFFFFF");
    q(15, 23, 2, 1, "#D9645A");
  } else if (mouth === 1) {
    q(13, 21, 6, 2, "#5C231C");
    q(14, 21, 4, 1, "#FFFFFF");
  } else {
    q(13, 21, 1, 1, INK);
    q(14, 22, 4, 1, INK);
    q(18, 21, 1, 1, INK);
    if (face === "happy") q(14, 21, 4, 1, "#FFFFFF");
  }

  // straw hat: crown, band, wide brim
  q(11, 2, 10, 1, "#E8CF92");
  q(9, 3, 14, 6, "#DFC07A");
  q(11, 4, 4, 1, "#F6E3B0");
  for (let x = 10; x < 23; x += 3) q(x, 6, 1, 1, "#C9A55C");
  q(9, 8, 14, 1, "#5C4223");
  q(2, 9, 28, 1, "#E8CF92");
  q(1, 10, 30, 2, "#C9A55C");
  for (let x = 3; x < 30; x += 4) q(x, 11, 1, 1, "#A8843F");
}

/** 32x33 dialog portrait with voice lip-sync, blinks and expressions. */
export function drawWawanPortrait(
  ctx: Ctx,
  x: number,
  y: number,
  frame: number,
  opts: { level?: number; talking?: boolean; face?: WawanFace } = {}
) {
  const level = opts.level ?? 0;
  const mouth = mouthOf(opts.talking ?? level > 0, level);
  const nod = (opts.talking ?? level > 0) && level > 0.55 && Math.floor(frame / 5) % 2 === 0 ? 1 : 0;
  drawOutlined(ctx, 32, 33, x, y, 1, (c) => paintPortrait(c, frame, opts.face ?? "normal", mouth, nod), INK, "wawan-portrait");
}
