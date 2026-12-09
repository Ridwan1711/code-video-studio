import { Easing } from "remotion";
import { PlaceProps, usePlacement, type Placement } from "../core/Place";
import { tween } from "../core/motion";

/**
 * Shared by every data component: placement (at / beat / enter ...) + a 0..1 progress that starts
 * when the element appears. `dur` is in frames, `delay` shifts the start inside the element.
 */
export function useReveal(props: PlaceProps, dur: number, delay = 0, easing: (t: number) => number = Easing.out(Easing.cubic)) {
  const pl: Placement = usePlacement(props);
  const p = tween(pl.localFrame, [delay, delay + Math.max(1, dur)], [0, 1], easing);
  return { pl, p, local: pl.localFrame };
}

/** Progress of item i of n when they start staggered (each takes `each` frames, starts `gap` after the last). */
export const itemProgress = (local: number, i: number, gap: number, each: number, easing: (t: number) => number = Easing.out(Easing.cubic)) =>
  tween(local, [i * gap, i * gap + each], [0, 1], easing);
