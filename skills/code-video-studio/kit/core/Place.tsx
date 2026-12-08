/**
 * <Place> positions an SVG group and gives it an entrance / exit animation.
 * Every kit prop accepts PlaceProps, so the API is the same everywhere:
 *
 *   <Sticker x={1540} y={260} rotate={8} at={cue("dua puluh juta")} enter="stamp" text="Rp20 JUTA" />
 *
 * Coordinates are stage units (the SVG viewBox = video width x height).
 * Props draw themselves around their own origin (0,0); see each prop's doc
 * for where that origin is (center, feet, baseline...).
 */
import React from "react";
import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { useBeatsOptional } from "./beats";
import { SPRINGS, tween } from "./motion";

export type EnterAnim =
  | "pop" // springy scale 0 -> 1
  | "stamp" // slams in from 2.2x with a twist
  | "drop" // falls from above and bounces
  | "rise" // floats up from below
  | "slideL" // slides in from the left
  | "slideR" // slides in from the right
  | "fade"
  | "grow" // scale 0 -> 1 without overshoot
  | "none"; // visible immediately (still respects `at`)

export type ExitAnim = "pop" | "fade" | "drop" | "none";

export interface PlaceProps {
  x?: number;
  y?: number;
  scale?: number;
  rotate?: number;
  /** Scene-local frame when the element appears. Before it, nothing renders. */
  at?: number;
  /** Entrance animation. Default "pop" if `at` is set, otherwise "none". */
  enter?: EnterAnim;
  /** Scene-local frame when the element leaves. */
  exitAt?: number;
  exit?: ExitAnim;
  opacity?: number;
  /** Idle bob amplitude in px (0 = static). */
  float?: number;
  /** Varies idle motion between copies of the same prop. */
  seed?: number;
  /**
   * Element id for storyboard beats: appears on the beat that `show`s it,
   * leaves on the beat that `hide`s it (overrides at / exitAt / enter).
   */
  beat?: string;
  /** Extra frames after the show beat (stagger copies). */
  beatDelay?: number;
}

export interface Placement {
  visible: boolean;
  transform: string;
  opacity: number;
  /** Frames since entrance (negative before `at`). */
  localFrame: number;
}

export function usePlacement(props: PlaceProps): Placement {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const beats = useBeatsOptional();
  let p = props;
  if (props.beat && beats) {
    const show = beats.showAt(props.beat);
    const hide = beats.hideAt(props.beat);
    p = {
      ...props,
      at: show !== undefined ? show + (props.beatDelay ?? 0) : props.at,
      // the beat's own `enter` wins over the component default
      enter: (show !== undefined ? beats.enterFor(props.beat) : undefined) ?? props.enter,
      exitAt: hide ?? props.exitAt,
    };
  }
  const at = p.at ?? 0;
  const enter: EnterAnim = p.enter ?? (p.at === undefined ? "none" : "pop");
  const f = frame - at;
  const hidden: Placement = { visible: false, transform: "", opacity: 0, localFrame: f };
  if (f < 0) return hidden;

  let s = 1;
  let dx = 0;
  let dy = 0;
  let rot = 0;
  let op = 1;

  switch (enter) {
    case "pop":
      s = spring({ frame: f, fps, config: SPRINGS.pop });
      break;
    case "grow":
      s = spring({ frame: f, fps, config: SPRINGS.soft });
      break;
    case "stamp": {
      const k = spring({ frame: f, fps, config: SPRINGS.stamp });
      s = 2.2 - 1.2 * k;
      rot = -10 * (1 - k);
      op = Math.min(1, f / 3);
      break;
    }
    case "drop":
      dy = interpolate(f, [0, 22], [-height * 0.8, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.bounce,
      });
      break;
    case "rise": {
      const k = spring({ frame: f, fps, config: SPRINGS.pop });
      dy = (1 - k) * 260;
      op = Math.min(1, f / 6);
      break;
    }
    case "slideL":
    case "slideR": {
      const k = spring({ frame: f, fps, config: SPRINGS.snappy });
      dx = (enter === "slideL" ? -1 : 1) * (1 - k) * width * 0.6;
      break;
    }
    case "fade":
      op = tween(f, [0, 10], [0, 1]);
      break;
    case "none":
      break;
  }

  if (p.exitAt !== undefined && frame >= p.exitAt) {
    const k = tween(frame - p.exitAt, [0, 8], [1, 0], Easing.in(Easing.cubic));
    if (k <= 0) return hidden;
    const exit = p.exit ?? "pop";
    if (exit === "pop") s *= k;
    else if (exit === "fade") op *= k;
    else if (exit === "drop") dy += (1 - k) * height;
  }

  const bob = p.float ? Math.sin((frame + (p.seed ?? 0) * 13) * 0.08) * p.float : 0;
  const x = (p.x ?? 0) + dx;
  const y = (p.y ?? 0) + dy + bob;
  const scale = (p.scale ?? 1) * s;
  return {
    visible: true,
    transform: `translate(${x} ${y}) rotate(${(p.rotate ?? 0) + rot}) scale(${scale})`,
    opacity: op * (p.opacity ?? 1),
    localFrame: f,
  };
}

/** Generic wrapper: put ANY custom SVG inside and get the same placement + animation API. */
export const Place: React.FC<PlaceProps & { children: React.ReactNode }> = ({ children, ...p }) => {
  const pl = usePlacement(p);
  if (!pl.visible) return null;
  return (
    <g transform={pl.transform} opacity={pl.opacity}>
      {children}
    </g>
  );
};

/** Pick PlaceProps out of a component's props (helper for kit authors). */
export const pickPlace = (p: PlaceProps): PlaceProps => ({
  x: p.x,
  y: p.y,
  scale: p.scale,
  rotate: p.rotate,
  at: p.at,
  enter: p.enter,
  exitAt: p.exitAt,
  exit: p.exit,
  opacity: p.opacity,
  float: p.float,
  seed: p.seed,
  beat: p.beat,
  beatDelay: p.beatDelay,
});
