/**
 * Humanize helpers: take the "perfect machine" feel out of motion.
 *
 * Everything is a pure, seeded function (remotion `random`, sines). No Math.random, no Date.now:
 * the same seed gives the same frames on every render. Companion to `.agents/skills/anti-slop/`.
 *
 *   const at = humanStagger(5, { seed: "cards", gap: 9 });          // [4, 14, 19, 33, 41]: uneven on purpose
 *   <Pill at={cue("tiga") + jitterFrames("pill", 2)} />
 *   const w = handWobble(frame, { seed: "arrow", amp: 1.5 });       // { x, y, rot } in px / degrees
 *   const enters = pickEnters(6, "scene3");                         // varied, no immediate repeats
 */
import { random } from "remotion";
import type { EnterAnim } from "./Place";

const r01 = (key: string) => random(`hz-${key}`);

/** Deterministic integer offset in [-amount, +amount] frames (people land a hair early or late). */
export const jitterFrames = (seed: string | number, amount = 2): number =>
  Math.round((r01(String(seed)) * 2 - 1) * amount);

/** Deterministic float in [-amount, +amount]. */
export const jitterValue = (seed: string | number, amount = 1): number =>
  (r01(`v-${seed}`) * 2 - 1) * amount;

export interface HumanStaggerOpts {
  /** Mean frames between items (default 8). */
  gap?: number;
  /** 0..1 share of the gap that varies (default 0.6). 0 = metronome. */
  variance?: number;
  /** Frame of the first item (default 0). */
  base?: number;
  /** Smallest allowed gap in frames (default 2). */
  minGap?: number;
  seed?: string | number;
  /** Chance (0..1) that an item lands almost together with the previous one (default 0.2). */
  cluster?: number;
}

/**
 * Start frames for `count` items with natural, uneven spacing: some land together, one hangs back.
 * Monotonic and seeded. Use instead of `stagger(i, 8)` when a group appears.
 */
export const humanStagger = (count: number, opts: HumanStaggerOpts = {}): number[] => {
  const { gap = 8, variance = 0.6, base = 0, minGap = 2, seed = "stagger", cluster = 0.2 } = opts;
  const out: number[] = [];
  let f = base;
  for (let i = 0; i < count; i++) {
    if (i > 0) {
      const k = `${seed}-${i}`;
      let g = gap * (1 + (r01(k) * 2 - 1) * variance);
      if (r01(`c-${k}`) < cluster) g = Math.min(g, minGap + 1); // a pair arriving together
      else if (r01(`h-${k}`) < 0.12) g *= 1.8; // one that hangs back
      f += Math.max(minGap, Math.round(g));
    }
    out.push(Math.round(f));
  }
  return out;
};

export interface HandWobbleOpts {
  /** Positional amplitude in px (default 1.6). */
  amp?: number;
  /** Rotation amplitude in degrees (default 0.6). */
  rot?: number;
  /** Speed multiplier (default 1). Low and slow reads as a steady hand, fast as a nervous one. */
  speed?: number;
  seed?: string | number;
}

/**
 * Subtle hand-made wobble: slow two-sine drift per axis with a seeded phase (not a jittery noise).
 * Apply to stickers, arrows, hand-drawn frames. Keep amp under ~3 px or it reads as a glitch.
 */
export const handWobble = (frame: number, opts: HandWobbleOpts = {}): { x: number; y: number; rot: number } => {
  const { amp = 1.6, rot = 0.6, speed = 1, seed = "hand" } = opts;
  const p1 = r01(`p1-${seed}`) * Math.PI * 2;
  const p2 = r01(`p2-${seed}`) * Math.PI * 2;
  const p3 = r01(`p3-${seed}`) * Math.PI * 2;
  const t = frame * 0.045 * speed;
  const x = (Math.sin(t + p1) + Math.sin(t * 2.3 + p2) * 0.5) / 1.5;
  const y = (Math.sin(t * 1.1 + p2) + Math.sin(t * 1.9 + p3) * 0.5) / 1.5;
  const a = (Math.sin(t * 0.8 + p3) + Math.sin(t * 2.1 + p1) * 0.4) / 1.4;
  return { x: x * amp, y: y * amp, rot: a * rot };
};

/** CSS transform string for `handWobble` (append to an existing transform, or use alone). */
export const wobbleTransform = (frame: number, opts: HandWobbleOpts = {}): string => {
  const w = handWobble(frame, opts);
  return `translate(${w.x.toFixed(2)}px, ${w.y.toFixed(2)}px) rotate(${w.rot.toFixed(3)}deg)`;
};

/** Barely-there breathing scale (1 +- amp) for idle characters and cards. */
export const breathe = (frame: number, seed: string | number = "b", amp = 0.012, period = 90): number => {
  const ph = r01(`br-${seed}`) * Math.PI * 2;
  return 1 + Math.sin((frame / period) * Math.PI * 2 + ph) * amp;
};

const DEFAULT_ENTER_POOL: EnterAnim[] = ["pop", "rise", "drop", "slideL", "slideR", "grow", "fade", "stamp"];

/**
 * Entrance animations for `count` items: seeded, varied, never the same twice in a row.
 * Pass a smaller `pool` to keep the meaning (e.g. ["rise", "fade", "grow"] for gentle reveals).
 */
export const pickEnters = (count: number, seed: string | number = "enter", pool: EnterAnim[] = DEFAULT_ENTER_POOL): EnterAnim[] => {
  const out: EnterAnim[] = [];
  if (pool.length === 0) return out;
  for (let i = 0; i < count; i++) {
    let idx = Math.floor(r01(`${seed}-e${i}`) * pool.length);
    if (pool.length > 1 && i > 0 && pool[idx] === out[i - 1]) idx = (idx + 1) % pool.length;
    out.push(pool[idx]);
  }
  return out;
};

/**
 * Anchor a visual to a spoken word with a human lag: people point a hair before or after the word.
 * `cueFrame` comes from `useCue()`. Default spread: 3 frames early to 2 frames late, never negative.
 */
export const humanAt = (cueFrame: number, seed: string | number, early = 3, late = 2): number =>
  Math.max(0, cueFrame + Math.round(-early + r01(`at-${seed}`) * (early + late)));
