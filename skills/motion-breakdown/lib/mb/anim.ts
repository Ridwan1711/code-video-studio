import { Easing, interpolate } from "remotion";

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

/** 0..1 progress of `f` through [from, from + dur], eased. */
export const prog = (f: number, from: number, dur: number, ease: (t: number) => number = Easing.out(Easing.cubic)) =>
  ease(clamp01((f - from) / Math.max(1, dur)));

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const map = (f: number, input: number[], output: number[], ease?: (t: number) => number) =>
  interpolate(f, input, output, { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });

/** Motion-design curves. Strong ease-out for arrivals, ease-in for exits, back for pops. */
export const EASE = {
  out: Easing.out(Easing.cubic),
  outStrong: Easing.out(Easing.exp),
  in: Easing.in(Easing.cubic),
  inOut: Easing.inOut(Easing.cubic),
  back: Easing.out(Easing.back(1.8)),
  backSoft: Easing.out(Easing.back(1.1)),
};

/** Damped spring settle (0 -> 1 with overshoot), cheap and deterministic. */
export const settle = (t: number, freq = 3.2, damp = 5.5) => {
  if (t <= 0) return 0;
  return 1 - Math.exp(-damp * t) * Math.cos(freq * Math.PI * 2 * t * 0.5);
};

/** Deterministic pseudo random in [0,1) from an integer seed. */
export const rand = (seed: number) => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Quantise a frame number to "twos" (hold every drawing for n frames). */
export const onTwos = (f: number, n = 2) => Math.floor(f / n) * n;
