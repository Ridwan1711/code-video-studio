/**
 * Deterministic motion helpers. Every function is a pure function of `frame`,
 * so renders are reproducible (no Math.random, no CSS transitions).
 */
import { Easing, interpolate, random, spring } from "remotion";

export const SPRINGS = {
  /** Default prop/pill entrance with a little overshoot. */
  pop: { damping: 12, stiffness: 180 },
  /** Fast and tight: captions, small badges. */
  snappy: { damping: 14, stiffness: 260 },
  /** Cartoon bounce: stickers, coins, comedic beats. */
  bouncy: { damping: 8, stiffness: 200 },
  /** No overshoot: bars, meters, camera-ish moves. */
  soft: { damping: 20, stiffness: 110 },
  /** Hard impact: APPROVED stamps. */
  stamp: { damping: 10, stiffness: 320 },
} as const;

export type SpringName = keyof typeof SPRINGS;

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** 0 before `at`, then a spring from 0 -> 1 (may overshoot slightly). */
export const springAt = (
  frame: number,
  at: number,
  fps: number,
  preset: SpringName = "pop"
): number =>
  frame < at ? 0 : spring({ frame: frame - at, fps, config: SPRINGS[preset] });

/**
 * Clamped interpolate. Safe when start === end (acts as a step).
 * tween(frame, [30, 60], [0, 1])
 */
export const tween = (
  frame: number,
  [start, end]: [number, number],
  [from, to]: [number, number],
  easing: (t: number) => number = Easing.inOut(Easing.cubic)
): number => {
  if (end <= start) return frame >= start ? to : from;
  return interpolate(frame, [start, end], [from, to], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing,
  });
};

/**
 * Multi-key tween: keyframes(frame, [[0, 0], [30, 1], [90, 1], [110, 0]])
 * Keys must be sorted by frame.
 */
export const keyframes = (
  frame: number,
  keys: Array<[number, number]>,
  easing: (t: number) => number = Easing.inOut(Easing.cubic)
): number => {
  if (keys.length === 0) return 0;
  if (frame <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [f0, v0] = keys[i];
    const [f1, v1] = keys[i + 1];
    if (frame <= f1) return tween(frame, [f0, f1], [v0, v1], easing);
  }
  return keys[keys.length - 1][1];
};

/** Gentle sine bob for floating props. */
export const float = (frame: number, amp = 6, speed = 0.06, seed = 0) =>
  Math.sin(frame * speed + seed * 1.7) * amp;

/** Organic jitter (two sines). */
export const wiggle = (frame: number, amp = 4, freq = 0.3, seed = 0) =>
  ((Math.sin(frame * freq + seed) + Math.sin(frame * freq * 2.3 + seed * 3.1) * 0.5) / 1.5) * amp;

/** Oscillates between min and max. */
export const pulse = (frame: number, speed = 0.2, min = 0.9, max = 1.1) =>
  min + (max - min) * (0.5 + 0.5 * Math.sin(frame * speed));

/** Decaying screen-shake offset that starts at `at`. */
export const shakeAt = (
  frame: number,
  at: number,
  duration = 12,
  intensity = 14,
  seed = 0
): { x: number; y: number } => {
  if (frame < at || frame > at + duration) return { x: 0, y: 0 };
  const k = 1 - (frame - at) / duration;
  return {
    x: (random(`shx-${seed}-${frame}`) * 2 - 1) * intensity * k,
    y: (random(`shy-${seed}-${frame}`) * 2 - 1) * intensity * k,
  };
};

/** Start frame for the i-th item of a staggered group. */
export const stagger = (i: number, gap = 8, base = 0) => base + i * gap;

/** True for the 4 frames an eye is closed. Deterministic per seed. */
export const isBlinking = (frame: number, seed = 0, every = 96) => {
  const period = every + ((seed * 17) % 37);
  const t = (frame + seed * 31) % period;
  return t >= period - 4;
};

/** Seeded random in [min, max). Same key -> same value every render. */
export const rand = (key: string | number, min = 0, max = 1) =>
  min + random(String(key)) * (max - min);

export { Easing };
