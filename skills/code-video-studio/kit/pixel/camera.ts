/**
 * Pixel camera + transition helpers for <PixelStage>. Everything is a pure
 * function of the frame, in VIRTUAL pixels, with integer zoom only — so the
 * pixel grid never breaks.
 *
 * The signature "microscope dive":
 *
 *   const dive = { lockAt: 0, at: 14, x: 90, y: 236 };            // world point
 *   const camera = diveCamera(dive);                               // 1x -> 2x -> 5x -> 10x
 *   const swapAt = diveSwapFrame(dive);                            // frame to switch worlds
 *   <PixelStage
 *     draw={(ctx, f, s) => (f < swapAt ? drawFarm(ctx, f, s) : drawSoil(ctx, f - swapAt, s))}
 *     camera={(f) => (f < swapAt ? camera(f) : undefined)}
 *     mosaic={mosaicPulse(swapAt)}
 *     overlay={(ctx, f) => drawLockOn(ctx, f, dive)} />
 *
 * Magnification shown to the viewer = world base x camera zoom (see zoomAt()).
 */
import type { Ctx } from "./engine";
import { px } from "./engine";

export interface CameraState {
  zoom?: number;
  /** World point at the view center (virtual px). */
  x?: number;
  y?: number;
}

/** Largest integer zoom <= z that divides both w and h (so a zoomed pixel is exactly z x z). */
export function validZoom(z: number, w: number, h: number): number {
  let k = Math.max(1, Math.floor(z));
  while (k > 1 && (w % k !== 0 || h % k !== 0)) k--;
  return k;
}

/** Default dive levels: exact divisors of 180x320 and 320x180. */
export const DIVE_LEVELS = [1, 2, 5, 10];

/** Stepped zoom: levels[0] before `at`, then one level every `hold` frames. */
export function zoomSteps(frame: number, at: number, levels: number[] = DIVE_LEVELS, hold = 6): number {
  if (frame < at) return levels[0];
  const i = Math.min(levels.length - 1, Math.floor((frame - at) / hold) + 1);
  return levels[i];
}

export interface DiveSpec {
  /** World point to dive into. */
  x: number;
  y: number;
  /** First zoom step frame. */
  at: number;
  /** Reticle lock-on start (default at - 12). */
  lockAt?: number;
  levels?: number[];
  /** Frames per zoom step (default 6). */
  hold?: number;
  /** Frames to hold the deepest zoom before the world swap (default 4). */
  linger?: number;
}

/** Frame where the deepest zoom level is reached. */
export const diveDeepFrame = (d: DiveSpec) => d.at + (d.hold ?? 6) * ((d.levels ?? DIVE_LEVELS).length - 2);
/** Frame to swap to the next world (deepest frame + linger). */
export const diveSwapFrame = (d: DiveSpec) => diveDeepFrame(d) + (d.linger ?? 4);
/** Frames at which each zoom step lands (for SFX). */
export const diveStepFrames = (d: DiveSpec) => (d.levels ?? DIVE_LEVELS).slice(1).map((_, i) => d.at + i * (d.hold ?? 6));

export const diveCamera = (d: DiveSpec) => (frame: number): CameraState => ({
  zoom: zoomSteps(frame, d.at, d.levels, d.hold),
  x: d.x,
  y: d.y,
});

export interface PullOutSpec {
  x: number;
  y: number;
  at?: number;
  levels?: number[];
  hold?: number;
}

/** Reverse dive: start deep on (x, y) and step back out to 1x. */
export const pullOutCamera = (p: PullOutSpec) => (frame: number): CameraState => ({
  zoom: zoomSteps(frame, p.at ?? 0, p.levels ?? [...DIVE_LEVELS].reverse(), p.hold),
  x: p.x,
  y: p.y,
});
export const pullOutStepFrames = (p: PullOutSpec) =>
  (p.levels ?? DIVE_LEVELS).slice(1).map((_, i) => (p.at ?? 0) + i * (p.hold ?? 6));

/** Mosaic block size for an entrance: big blocks resolving to sharp. */
export function mosaicEnter(frame: number, frames = 8): number {
  if (frame >= frames) return 1;
  const seq = [12, 10, 8, 6, 5, 4, 3, 2];
  return seq[Math.min(seq.length - 1, Math.floor((frame / frames) * seq.length))];
}

/** Mosaic block size for an exit over the last `frames` frames of a scene. */
export function mosaicExit(frame: number, sceneLen: number, frames = 6): number {
  const k = frame - (sceneLen - frames);
  if (k < 0) return 1;
  const seq = [2, 3, 4, 6, 8, 12];
  return seq[Math.min(seq.length - 1, Math.floor((k / frames) * seq.length))];
}

/** Mosaic that peaks at `at` (swap worlds there): out over `pre`, back in over `post`. */
export const mosaicPulse = (at: number, pre = 4, post = 8) => (frame: number): number => {
  if (frame < at - pre || frame >= at + post) return 1;
  if (frame < at) return [2, 4, 6, 10][Math.min(3, Math.floor(((frame - (at - pre)) / pre) * 4))];
  return mosaicEnter(frame - at, post);
};

/**
 * Impact shake: amplitude (virtual px) that kicks at each hit and decays to 0.
 * shakeAt={impulseShake([cue("chomping"), cue("warning")], 3, 12)}
 */
export const impulseShake = (hits: number[], amp = 3, decay = 12) => (frame: number): number => {
  let a = 0;
  for (const h of hits) {
    const k = frame - h;
    if (k >= 0 && k < decay) a = Math.max(a, amp * (1 - k / decay));
  }
  return a < 0.5 ? 0 : a;
};

/**
 * Lock-on reticle: four brackets close in on (x, y) in stepped jumps from
 * `lockAt`, then blink until the dive. Draw it in PixelStage `overlay`
 * (screen space) while the camera is still at 1x.
 */
export function drawLockOn(ctx: Ctx, frame: number, d: DiveSpec, color = "#FFD54F", ink = "#1A1423") {
  const lockAt = d.lockAt ?? d.at - 12;
  if (frame < lockAt || frame >= d.at + 2) return;
  const sizes = [64, 44, 30, 22];
  const k = Math.min(sizes.length - 1, Math.floor((frame - lockAt) / 3));
  const locked = k === sizes.length - 1;
  if (locked && Math.floor((frame - lockAt) / 3) % 2 === 1) return;
  const s = sizes[k];
  const half = Math.round(s / 2);
  const x0 = Math.round(d.x - half);
  const y0 = Math.round(d.y - Math.round(half * 1.4));
  const ww = s;
  const hh = Math.round(s * 1.4);
  const arm = Math.max(4, Math.round(s / 5));
  const bracket = (c: string, o: number) => {
    px(ctx, x0 + o, y0 + o, arm, 2, c);
    px(ctx, x0 + o, y0 + o, 2, arm, c);
    px(ctx, x0 + ww - arm + o, y0 + o, arm, 2, c);
    px(ctx, x0 + ww - 2 + o, y0 + o, 2, arm, c);
    px(ctx, x0 + o, y0 + hh - 2 + o, arm, 2, c);
    px(ctx, x0 + o, y0 + hh - arm + o, 2, arm, c);
    px(ctx, x0 + ww - arm + o, y0 + hh - 2 + o, arm, 2, c);
    px(ctx, x0 + ww - 2 + o, y0 + hh - arm + o, 2, arm, c);
  };
  bracket(ink, 1);
  bracket(color, 0);
  if (locked) {
    px(ctx, Math.round(d.x) - 1, Math.round(d.y) - 1, 3, 3, ink);
    px(ctx, Math.round(d.x), Math.round(d.y), 1, 1, color);
  }
}

/** Frames where the lock-on brackets jump (for blip SFX). */
export const lockOnStepFrames = (d: DiveSpec) => {
  const lockAt = d.lockAt ?? d.at - 12;
  return [0, 3, 6, 9].map((k) => lockAt + k).filter((f) => f < d.at);
};
