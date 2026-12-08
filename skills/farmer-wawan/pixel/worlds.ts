/**
 * Farmer Wawan world registry. A world is a draw function plus named anchors
 * (points that storyboard JSON can refer to: dive targets, leader lines,
 * emotes) and a base magnification for the zoom badge.
 *
 * Built-in worlds: farm (1x), underground (10x), micro-cell (100x),
 * mother-tree (10x). Add a new one for a new topic with registerWorld():
 *
 *   registerWorld("leaf-stomata", {
 *     base: { mag: 100, label: "LEAF" },
 *     anchors: () => ({ pore: { x: 90, y: 150 } }),
 *     draw: (ctx, s) => { ... uses s.t (global frame), s.f (scene frame), s.local, s.opts },
 *   });
 *
 * Frame rules: ambient motion uses `t` (global frame, so it continues across
 * cuts); timed events use `local` (frames since the world appeared, e.g.
 * after a dive) or `f` compared with cue frames resolved by WawanScene.
 */
import { Ctx, ditherGradient, px } from "../kit";
import {
  drawBubbles,
  drawCanopy,
  drawFallingLeaves,
  drawHypha,
  drawMotes,
  drawRoot,
  drawSparkle,
  pathAt,
  pxCircle,
  pxLine,
  wobblyPath,
  type CanopyColors,
  type RootColors,
} from "./art";
import { drawPixelWawan, type WawanFace, type WawanPose } from "./sprites";

const r = Math.round;

export interface ActorState {
  pose: WawanPose;
  face: WawanFace;
  talking: boolean;
  level: number;
}

export interface WorldState {
  /** Global video frame: ambient motion. */
  t: number;
  /** Scene-local frame (compare with resolved cue frames in opts). */
  f: number;
  /** Frames since this world appeared in the scene. */
  local: number;
  w: number;
  h: number;
  opts: Record<string, unknown>;
  actor?: ActorState;
}

export type Anchor = { x: number; y: number };

export interface PixelWorld {
  base: { mag: number; label: string };
  anchors: (opts: Record<string, unknown>) => Record<string, Anchor>;
  draw: (ctx: Ctx, s: WorldState) => void;
}

const WORLDS: Record<string, PixelWorld> = {};
export const registerWorld = (name: string, world: PixelWorld) => {
  WORLDS[name] = world;
};
export const getWorld = (name: string): PixelWorld | undefined => WORLDS[name];
export const worldNames = () => Object.keys(WORLDS);

const num = (v: unknown, d: number) => (typeof v === "number" ? v : d);

const LEAF: CanopyColors = { outline: "#1F3D1E", dark: "#2E6B1E", main: "#4A8228", light: "#7BC448" };
const LEAF_BRIGHT: CanopyColors = { outline: "#1F3D1E", dark: "#386B22", main: "#5C993A", light: "#97CF76" };
const SHIELD: CanopyColors = { outline: "#2D1B4E", dark: "#4527A0", main: "#7E57C2", light: "#B388FF" };
const ROOT: RootColors = { main: "#94653B", dark: "#6D4424", light: "#C4A36C" };
const GLOW = { core: "#E0F7FA", glow: "#00838F", pulse: "#64FFDA" };
const ALARM = { core: "#FFCCBC", glow: "#B3261E", pulse: "#FFD54F" };

/* ======================================================================== *
 * FARM (1x): Wawan's tropical farm, a forest edge on the hills, soil front.
 * ======================================================================== */
export const FARM_H = 300;
export const WAWAN_FEET = { x: 90, y: 204 };

function drawForestLine(ctx: Ctx, w: number, baseY: (x: number) => number, t: number) {
  for (let i = 0, x = -4; x < w + 8; i++, x += 9 + (i % 3) * 2) {
    const by = baseY(x);
    const rad = 5 + ((i * 7) % 4);
    px(ctx, x - 1, by - rad, 2, rad + 2, "#3B2516");
    const sway = Math.sin(t * 0.03 + i) > 0.6 ? 1 : 0;
    pxCircle(ctx, x + sway, by - rad - 2, rad + 1, "#1F3D1E");
    pxCircle(ctx, x + sway, by - rad - 2, rad, "#2E6B1E");
    pxCircle(ctx, x - 2 + sway, by - rad - 4, Math.max(2, rad - 3), "#4A8228");
  }
}

function drawFarm(ctx: Ctx, s: WorldState) {
  const { t, f, w, h, opts } = s;
  px(ctx, 0, 0, w, h, "#3B2516");
  const H = FARM_H;
  const horizon = r(H * 0.54);

  ditherGradient(ctx, 0, 0, w, horizon, ["#73C2FB", "#AEE0FA", "#DCF2FA", "#F2F8E8"]);
  pxCircle(ctx, 148, 44, 11, "#FFF59D");
  pxCircle(ctx, 148, 44, 8, "#FFD54F");

  // two cloud layers (far = small + slow, near = big + faster)
  const far = ((t * 0.08) % (w + 40)) - 20;
  px(ctx, r(far), 34, 14, 3, "#FFFFFF");
  px(ctx, r(far + 3), 32, 7, 2, "#FFFFFF");
  const c1 = ((t * 0.22) % (w + 40)) - 20;
  const c2 = ((t * 0.14 + 95) % (w + 40)) - 20;
  for (const [cx, cy] of [
    [c1, 62],
    [c2, 92],
  ]) {
    px(ctx, r(cx), cy, 24, 6, "#FFFFFF");
    px(ctx, r(cx + 4), cy - 4, 14, 5, "#FFFFFF");
    px(ctx, r(cx + 2), cy + 5, 20, 2, "#DCF2FA");
  }

  // hills + forest edge ("the trees in a forest")
  const hillY = (x: number) => horizon - 14 - r(Math.sin(x * 0.035) * 9 + Math.cos(x * 0.02) * 5);
  for (let x = 0; x < w; x++) {
    const hy = hillY(x);
    px(ctx, x, hy, 1, horizon - hy + 2, "#5C993A");
    px(ctx, x, hy, 1, 2, "#97CF76");
  }
  if (opts.forest !== false) drawForestLine(ctx, w, (x) => hillY(x) + 3, t);

  // meadow + soil front
  px(ctx, 0, horizon, w, H - horizon, "#5C993A");
  ditherGradient(ctx, 0, horizon + 44, w, H - (horizon + 44), ["#7D5A3C", "#6D4424", "#543722"]);

  // bamboo saung
  const sx = 10;
  const sy = horizon - 30;
  px(ctx, sx + 6, sy + 20, 3, 28, "#94653B");
  px(ctx, sx + 42, sy + 20, 3, 28, "#94653B");
  px(ctx, sx + 24, sy + 20, 3, 28, "#A67F46");
  px(ctx, sx + 8, sy + 22, 35, 16, "#C4A36C");
  for (let gy = sy + 25; gy < sy + 37; gy += 3) px(ctx, sx + 8, gy, 35, 1, "#94653B");
  px(ctx, sx + 4, sy + 37, 44, 4, "#A67F46");
  for (let row = 0; row < 20; row++) {
    const rw = 8 + row * 2.5;
    px(ctx, r(sx + 26 - rw / 2), sy + row, r(rw), 1, row % 3 === 0 ? "#94653B" : "#A67F46");
  }

  // banana tree
  const sway = Math.sin(t * 0.08) > 0.3 ? 1 : 0;
  const bx = 148;
  const by = horizon + 6;
  px(ctx, bx - 3, by - 34, 6, 36, "#4A8228");
  px(ctx, bx - 2, by - 34, 2, 36, "#7BC448");
  px(ctx, bx - 22 + sway, by - 42, 22, 6, "#386B22");
  px(ctx, bx - 18 + sway, by - 44, 16, 4, "#5C993A");
  px(ctx, bx + 1 + sway, by - 44, 22, 6, "#386B22");
  px(ctx, bx + 4 + sway, by - 46, 16, 4, "#7BC448");
  px(ctx, bx - 12 + sway, by - 52, 24, 6, "#5C993A");
  px(ctx, bx - 6, by - 32, 5, 7, "#FFD54F");
  px(ctx, bx - 5, by - 25, 3, 3, "#5C231C");

  // bamboo fence
  for (let fx = 72; fx < w; fx += 14) {
    px(ctx, fx, horizon + 6, 3, 18, "#A67F46");
    px(ctx, fx + 2, horizon + 6, 1, 18, "#6D4424");
  }
  px(ctx, 68, horizon + 11, w - 68, 2, "#C4A36C");
  px(ctx, 68, horizon + 18, w - 68, 2, "#A67F46");

  // kangkung rows with little roots in the soil front
  const crops: Array<[number, number]> = [
    [22, horizon + 54],
    [48, horizon + 62],
    [134, horizon + 56],
    [156, horizon + 66],
    [18, horizon + 92],
    [150, horizon + 96],
  ];
  crops.forEach(([cx, cy], i) => {
    drawRoot(ctx, cx, cy + 3, cx + ((i % 2) * 2 - 1) * 3, cy + 14, 2, i + 3, ROOT);
    const sw = Math.sin(t * 0.1 + i) > 0.4 ? 1 : 0;
    px(ctx, cx - 5, cy, 10, 3, "#3B2516");
    px(ctx, cx - 4 + sw, cy - 5, 3, 6, "#4A8228");
    px(ctx, cx - 1 + sw, cy - 7, 3, 8, "#7BC448");
    px(ctx, cx + 2 + sw, cy - 4, 3, 5, "#386B22");
  });

  // x-ray teaser: the secret internet lights up under the soil
  const teaserAt = opts.teaserAt;
  if (typeof teaserAt === "number" && f >= teaserAt) {
    const k = f - teaserAt;
    const flicker = k < 8 && k % 4 >= 2;
    if (!flicker) {
      const grow = Math.min(1, k / 18);
      // kept in the soil band between the meadow and the dialog box (y ~214-231)
      const webs: Array<[number, number, number, number]> = [
        [6, horizon + 63, 84, horizon + 58],
        [84, horizon + 58, 174, horizon + 64],
        [22, horizon + 58, 30, horizon + 68],
        [134, horizon + 60, 128, horizon + 68],
      ];
      webs.forEach(([x0, y0, x1, y1], i) => drawHypha(ctx, wobblyPath(x0, y0, x1, y1, 40 + i, 3), grow, GLOW, 40 + i, t));
    }
  }

  // butterfly + pollen
  const bfx = 36 + Math.sin(t * 0.06) * 24;
  const bfy = horizon - 38 + Math.cos(t * 0.12) * 8;
  const wing = Math.floor(t / 4) % 2 === 0 ? 2 : 1;
  px(ctx, r(bfx - wing), r(bfy), wing, 2, "#FFD54F");
  px(ctx, r(bfx + 1), r(bfy), wing, 2, "#FFD54F");
  px(ctx, r(bfx), r(bfy), 1, 2, "#1A1423");
  drawMotes(ctx, t, 0, horizon - 60, w, 90, 12, ["#FFF59D", "#FFFFFF"], 1);

  if (s.actor && opts.showWawan !== false) {
    drawPixelWawan(ctx, WAWAN_FEET.x, WAWAN_FEET.y, t, {
      scale: 2,
      talking: s.actor.talking,
      level: s.actor.level,
      pose: s.actor.pose,
      face: s.actor.face,
    });
  }
  const sparkleAt = opts.sparkleAt;
  if (typeof sparkleAt === "number" && f >= sparkleAt) {
    drawSparkle(ctx, 60, 150, t, 0, "#FFF59D");
    drawSparkle(ctx, 122, 140, t, 8, "#64FFDA");
    drawSparkle(ctx, 40, 118, t, 15, "#FFFFFF");
  }
}

registerWorld("farm", {
  base: { mag: 1, label: "FARM" },
  anchors: () => ({
    boots: { x: 96, y: 222 },
    soil: { x: 96, y: 222 },
    wawanFeet: { ...WAWAN_FEET },
    wawanHead: { x: WAWAN_FEET.x, y: WAWAN_FEET.y - 90 },
    forest: { x: 40, y: 140 },
    crops: { x: 22, y: 216 },
    sun: { x: 148, y: 44 },
  }),
  draw: drawFarm,
});

/* ======================================================================== *
 * UNDERGROUND (10x): soil cross-section, two trees, the Wood Wide Web.
 * opts: mode "grow" | "wifi" | "warning", surfaceY (120), shieldAt, growAt
 * ======================================================================== */
const linksOf = (sY: number): Array<[number, number, number, number]> => [
  [54, sY + 58, 128, sY + 54],
  [42, sY + 82, 140, sY + 86],
  [48, sY + 104, 130, sY + 100],
];

function drawUnderground(ctx: Ctx, s: WorldState) {
  const { t, f, local, w, h, opts } = s;
  const mode = (opts.mode as string) ?? "wifi";
  const sY = num(opts.surfaceY, 120);

  ditherGradient(ctx, 0, 0, w, sY, ["#73C2FB", "#AEE0FA", "#F2F8E8"]);
  // distant forest on the horizon
  for (let i = 0, x = -2; x < w + 6; i++, x += 7 + (i % 2) * 3) {
    const rad = 4 + (i % 3);
    pxCircle(ctx, x, sY - rad - 1, rad, i % 2 ? "#97CF76" : "#7BC448");
  }

  px(ctx, 0, sY, w, 10, "#5C993A");
  px(ctx, 0, sY, w, 3, "#7BC448");
  px(ctx, 0, sY + 10, w, 24, "#7D5A3C");
  ditherGradient(ctx, 0, sY + 34, w, h - (sY + 34), ["#543722", "#3B2516", "#2A1A10"]);
  for (let i = 0; i < 36; i++) {
    const x = (i * 47 + 13) % w;
    const y = sY + 16 + ((i * 29) % Math.max(1, h - sY - 40));
    px(ctx, x, y, 3, 2, i % 2 === 0 ? "#2A1A10" : "#6D4424");
  }
  const wx = 132 + Math.sin(t * 0.08) * 6;
  const wy = sY + 142;
  for (let seg = 0; seg < 6; seg++) px(ctx, r(wx + seg * 2), r(wy + Math.sin(t * 0.2 + seg) * 1.5), 2, 2, seg % 2 === 0 ? "#E08A8A" : "#E07A6B");

  const leftX = 36;
  const rightX = 144;
  const shieldAt = num(opts.shieldAt, 75);
  const shield = mode === "warning" && f >= shieldAt;

  ([
    [leftX, false],
    [rightX, true],
  ] as const).forEach(([tx, isRight], ti) => {
    px(ctx, tx - 6, sY - 38, 12, 40, "#6D4424");
    px(ctx, tx - 4, sY - 38, 4, 40, "#94653B");
    px(ctx, tx + 4, sY - 38, 2, 40, "#543722");
    const sway = Math.sin(t * 0.05 + ti * 2) > 0.7 ? 1 : 0;
    drawCanopy(ctx, tx, sY - 58, 22, isRight && shield ? SHIELD : LEAF_BRIGHT, sway);
    if (isRight && shield) {
      drawSparkle(ctx, tx - 14, sY - 72, t, 0, "#E1BEE7");
      drawSparkle(ctx, tx + 16, sY - 58, t, 8, "#FFF59D");
    }
    drawRoot(ctx, tx - 2, sY + 2, tx - 18, sY + 56, 4, 11 + ti, ROOT);
    drawRoot(ctx, tx, sY + 2, tx + 4, sY + 88, 4, 13 + ti, ROOT);
    drawRoot(ctx, tx + 3, sY + 2, tx + 22, sY + 62, 4, 17 + ti, ROOT);
    drawRoot(ctx, tx - 14, sY + 40, tx - 26, sY + 88, 2, 19 + ti, ROOT);
    drawRoot(ctx, tx + 18, sY + 50, tx + 10, sY + 108, 2, 23 + ti, ROOT);
  });

  if (mode === "warning") {
    for (let b = 0; b < 3; b++) {
      const bx = leftX - 18 + b * 14 + Math.sin(t * 0.25 + b * 2) * 3;
      const by = sY - 62 + (b % 2) * 14;
      px(ctx, r(bx), r(by), 5, 3, "#E53935");
      px(ctx, r(bx + 1), r(by - 1), 3, 2, "#FF8A65");
      px(ctx, r(bx + 4), r(by), 1, 1, "#FFFFFF");
      // chewed leaf bits
      if ((t + b * 7) % 20 < 3) px(ctx, r(bx - 2), r(by + 4), 1, 1, "#7BC448");
    }
    if (opts.alert === true && Math.floor(t / 8) % 2 === 0) {
      px(ctx, leftX - 4, sY - 94, 8, 12, "#B3261E");
      px(ctx, leftX - 1, sY - 92, 2, 5, "#FFFFFF");
      px(ctx, leftX - 1, sY - 85, 2, 2, "#FFFFFF");
    }
  }

  // glowing spores drifting around the web
  drawMotes(ctx, t, 30, sY + 40, 120, 80, 10, mode === "warning" ? ["#FF8A65", "#FFCCBC"] : ["#64FFDA", "#00838F"], 7);

  const growAt = num(opts.growAt, 0);
  const grow = mode === "grow" ? Math.max(0, Math.min(1, (local - growAt) / 70)) : 1;
  const style = mode === "warning" ? ALARM : GLOW;
  const links = linksOf(sY);
  const paths = links.map(([x0, y0, x1, y1], i) => wobblyPath(x0, y0, x1, y1, i + 1, 3.5));
  paths.forEach((p, i) => drawHypha(ctx, p, grow, style, i + 1, mode === "wifi" ? t : undefined));

  if (mode === "wifi") {
    const pulse = Math.floor(t / 10) % 3;
    const cx = w / 2;
    const cy = sY + 34;
    px(ctx, cx - 1, cy, 3, 3, "#64FFDA");
    if (pulse >= 1) px(ctx, cx - 5, cy - 5, 11, 2, "#64FFDA");
    if (pulse >= 2) px(ctx, cx - 9, cy - 10, 19, 2, "#64FFDA");
    paths.forEach((p, i) => {
      const [wx1, wy1] = pathAt(p, (t * 0.018 + i * 0.33) % 1);
      pxCircle(ctx, wx1, wy1, 2, "#29B6F6");
      px(ctx, wx1 - 1, wy1 - 1, 1, 1, "#FFFFFF");
      const [sx1, sy1] = pathAt(p, 1 - ((t * 0.015 + i * 0.27) % 1));
      px(ctx, sx1 - 2, sy1 - 2, 5, 5, "#B8710E");
      px(ctx, sx1 - 1, sy1 - 2, 3, 3, "#FFD54F");
    });
  } else if (mode === "warning") {
    paths.forEach((p, i) => {
      const [x, y] = pathAt(p, (t * 0.028 + i * 0.28) % 1);
      pxCircle(ctx, x, y, 3, "#E53935");
      pxCircle(ctx, x, y, 1, "#FFD54F");
    });
  }
}

registerWorld("underground", {
  base: { mag: 10, label: "SOIL" },
  anchors: (o) => {
    const sY = num(o.surfaceY, 120);
    return {
      web: { x: 91, y: sY + 56 },
      rootJunction: { x: 54, y: sY + 58 },
      wifi: { x: 90, y: sY + 34 },
      leftTree: { x: 36, y: sY - 58 },
      rightTree: { x: 144, y: sY - 58 },
      leftRoot: { x: 48, y: sY + 30 },
      water: { x: 60, y: sY + 83 },
      sugar: { x: 120, y: sY + 101 },
      bugs: { x: 34, y: sY - 56 },
      shield: { x: 150, y: sY - 62 },
    };
  },
  draw: drawUnderground,
});

/* ======================================================================== *
 * MICRO-CELL (100x): a root cell, an arbuscule, soil grains, nutrient trade.
 * ======================================================================== */
function drawMicroCell(ctx: Ctx, s: WorldState) {
  const { t, w, h } = s;
  ditherGradient(ctx, 0, 0, w, h, ["#1C120D", "#2A1A10", "#1C120D"]);
  drawBubbles(ctx, t, 70, 40, 110, 240, 8, "#3B2516", 3);

  const rocks: Array<[number, number, number]> = [
    [138, 108, 16],
    [164, 146, 18],
    [134, 186, 15],
    [162, 224, 17],
    [122, 142, 11],
    [148, 256, 14],
    [116, 232, 12],
  ];
  for (const [rx, ry, rr] of rocks) {
    pxCircle(ctx, rx, ry, rr, "#3B2516");
    pxCircle(ctx, rx - 2, ry - 2, rr - 3, "#543722");
    pxCircle(ctx, rx - 4, ry - 4, Math.max(2, rr - 8), "#6D4424");
  }

  px(ctx, 0, 74, 62, 178, "#543722");
  px(ctx, 0, 80, 56, 166, "#7D5A3C");
  px(ctx, 0, 86, 50, 154, "#2E6B1E");
  px(ctx, 0, 92, 44, 142, "#386B22");
  // cytoplasm specks + gentle stream
  for (let i = 0; i < 10; i++) {
    const yy = 96 + ((i * 37 + Math.floor(t * 0.4)) % 136);
    px(ctx, 4 + ((i * 13) % 36), yy, 1, 1, "#7BC448");
  }
  const nuc = Math.sin(t * 0.1) > 0 ? 1 : 0;
  pxCircle(ctx, 20, 162, 12 + nuc, "#2E6B1E");
  pxCircle(ctx, 18, 160, 8, "#5C993A");
  pxCircle(ctx, 16, 158, 3, "#D8F0B0");

  px(ctx, 42, 157, 138, 11, "#00838F");
  px(ctx, 42, 159, 138, 7, "#64FFDA");
  px(ctx, 42, 161, 138, 3, "#E0F7FA");
  pxLine(ctx, 48, 162, 34, 132, "#64FFDA", 3);
  pxLine(ctx, 48, 162, 34, 192, "#64FFDA", 3);
  pxLine(ctx, 34, 132, 26, 118, "#E0F7FA", 2);
  pxLine(ctx, 34, 192, 26, 206, "#E0F7FA", 2);
  // fine feeder threads into the soil cracks
  drawHypha(ctx, wobblyPath(118, 160, 146, 124, 61, 2), 1, GLOW, 61, t);
  drawHypha(ctx, wobblyPath(124, 164, 152, 202, 62, 2), 1, GLOW, 62, t);
  drawHypha(ctx, wobblyPath(140, 162, 172, 166, 63, 1.5), 1, GLOW, 63, t);

  for (let i = 0; i < 4; i++) {
    const p = (t * 0.02 + i * 0.25) % 1;
    const mx = r(172 - p * 134);
    const my = 159 + (i % 2 === 0 ? -1 : 1);
    pxCircle(ctx, mx, my, 3, i % 2 === 0 ? "#29B6F6" : "#64FFDA");
    px(ctx, mx - 1, my - 1, 2, 2, "#FFFFFF");
  }
  for (let i = 0; i < 3; i++) {
    const p = (t * 0.017 + i * 0.33) % 1;
    const sx = r(44 + p * 124);
    px(ctx, sx - 2, 163, 5, 5, "#FFA000");
    px(ctx, sx - 1, 164, 3, 3, "#FFD54F");
  }
  // microscope frame corners
  if (Math.floor(t / 6) % 2 === 0) {
    const c = "#64FFDA";
    const L = 6;
    const [x0, y0, x1, y1] = [8, 68, w - 9, 257];
    px(ctx, x0, y0, L, 2, c);
    px(ctx, x0, y0, 2, L, c);
    px(ctx, x1 - L + 1, y0, L, 2, c);
    px(ctx, x1 - 1, y0, 2, L, c);
    px(ctx, x0, y1 - 1, L, 2, c);
    px(ctx, x0, y1 - L + 1, 2, L, c);
    px(ctx, x1 - L + 1, y1 - 1, L, 2, c);
    px(ctx, x1 - 1, y1 - L + 1, 2, L, c);
  }
}

registerWorld("micro-cell", {
  base: { mag: 100, label: "CELL" },
  anchors: () => ({
    cell: { x: 30, y: 120 },
    nucleus: { x: 20, y: 162 },
    arbuscule: { x: 34, y: 132 },
    hypha: { x: 110, y: 162 },
    water: { x: 150, y: 160 },
    sugar: { x: 100, y: 166 },
  }),
  draw: drawMicroCell,
});

/* ======================================================================== *
 * MOTHER-TREE (10x): sunlit mother tree, shaded sapling, sugar highway.
 * opts: growFrames (180)
 * ======================================================================== */
function drawMotherTree(ctx: Ctx, s: WorldState) {
  const { t, local, w, h, opts } = s;
  const sY = 126;
  ditherGradient(ctx, 0, 0, w, sY, ["#64B5F6", "#AEE0FA", "#F2F8E8"]);
  // deep forest shade on the sapling's side: cool palette ramp, not a translucent overlay
  ditherGradient(ctx, 98, 0, w - 98, sY, ["#2E5C7E", "#4A86A8", "#7FAFC8"]);
  for (let i = 0, x = 100; x < w; i++, x += 11) pxCircle(ctx, x, 8 + (i % 2) * 6, 7, "#2E5C7E");

  pxCircle(ctx, 80, 34, 10, "#FFF59D");
  pxCircle(ctx, 80, 34, 7, "#FFD54F");
  for (let i = 0; i < 3; i++) pxLine(ctx, 74 - i * 6, 44, 58 - i * 12, 84, "rgba(255,245,157,0.35)", 3);
  drawMotes(ctx, t, 40, 40, 50, 50, 8, ["#FFF59D", "#FFFFFF"], 5);

  px(ctx, 0, sY, w, 9, "#4A8228");
  px(ctx, 0, sY, w, 3, "#7BC448");
  px(ctx, 0, sY + 9, w, 20, "#7D5A3C");
  ditherGradient(ctx, 0, sY + 29, w, h - (sY + 29), ["#543722", "#3B2516", "#2A1A10"]);

  const mx = 44;
  px(ctx, mx - 11, sY - 58, 22, 60, "#6D4424");
  px(ctx, mx - 8, sY - 58, 6, 60, "#94653B");
  px(ctx, mx + 7, sY - 58, 3, 60, "#543722");
  drawCanopy(ctx, mx, sY - 78, 32, LEAF, Math.sin(t * 0.04) > 0.8 ? 1 : 0);
  drawRoot(ctx, mx - 6, sY + 2, mx - 24, sY + 66, 5, 31, ROOT);
  drawRoot(ctx, mx, sY + 2, mx + 6, sY + 94, 5, 32, ROOT);
  drawRoot(ctx, mx + 8, sY + 2, mx + 32, sY + 62, 4, 33, ROOT);
  drawFallingLeaves(ctx, t, 14, 60, 70, 66, 4, ["#7BC448", "#4A8228"], 9);

  const bx = 138;
  const grow = Math.min(1, local / num(opts.growFrames, 180));
  const stemH = r(14 + grow * 22);
  px(ctx, bx - 2, sY - stemH, 4, stemH + 2, "#6D4424");
  const leafR = r(5 + grow * 8);
  pxCircle(ctx, bx - 4, sY - stemH - 2, leafR + 1, "#1F3D1E");
  pxCircle(ctx, bx + 5, sY - stemH - 4, leafR + 1, "#1F3D1E");
  pxCircle(ctx, bx - 4, sY - stemH - 2, leafR, "#5C993A");
  pxCircle(ctx, bx + 5, sY - stemH - 4, leafR, "#7BC448");
  if (grow > 0.45) {
    drawSparkle(ctx, bx - 12, sY - stemH - 12, t, 0, "#FFF59D");
    drawSparkle(ctx, bx + 13, sY - stemH - 8, t, 10, "#A5D6A7");
  }
  drawRoot(ctx, bx, sY + 2, bx - 14, sY + 50, 2, 34, ROOT);
  drawRoot(ctx, bx, sY + 2, bx + 12, sY + 46, 2, 35, ROOT);

  const links: Array<[number, number, number, number]> = [
    [mx + 24, sY + 56, bx - 12, sY + 48],
    [mx + 10, sY + 78, bx - 8, sY + 56],
  ];
  const paths = links.map(([x0, y0, x1, y1], i) => wobblyPath(x0, y0, x1, y1, 50 + i, 3));
  paths.forEach((p, i) => drawHypha(ctx, p, 1, GLOW, 50 + i, t));
  for (let i = 0; i < 4; i++) {
    const [gx, gy] = pathAt(paths[i % 2], (t * 0.022 + i * 0.25) % 1);
    px(ctx, gx - 3, gy - 3, 6, 6, "#FFA000");
    px(ctx, gx - 2, gy - 2, 4, 4, "#FFD54F");
  }
}

registerWorld("mother-tree", {
  base: { mag: 10, label: "FOREST" },
  anchors: () => ({
    motherTree: { x: 44, y: 80 },
    sun: { x: 80, y: 34 },
    sapling: { x: 136, y: 104 },
    saplingTop: { x: 138, y: 72 },
    highway: { x: 100, y: 190 },
    sugar: { x: 97, y: 178 },
  }),
  draw: drawMotherTree,
});
