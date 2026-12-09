import type React from "react";

/**
 * A hero is the one animated element the whole video is about (the drop, a flame, a cloud,
 * a coin...). It is drawn in a 600 x 900 box (x -300..300, y 0..900) with its "floor" near
 * y = 780, and is a pure function of `t` (seconds inside its loop), so the chapters can
 * scrub it, freeze it, slow it down or play it on twos.
 */
export type HeroProps = {
  /** seconds inside the loop; the hero wraps it with `% period` itself */
  t: number;
  /** "directed" = full craft; "described" = the flat, linear, no-anticipation version */
  quality?: "directed" | "described";
  /** draw the smear drawing regardless of t (chapter "smear frames") */
  forceSmear?: boolean;
  /** 0..1 dims the glow (use behind text-heavy beats) */
  glow?: number;
};

export type HeroDef = {
  name: string;
  Component: React.FC<HeroProps>;
  /** loop length in seconds */
  period: number;
  /** the "one moment" (impact / strike), seconds into the loop */
  moment: number;
  /** [start, end] seconds of each phase, used by the timeline diagrams */
  anticipation: [number, number];
  release: [number, number];
  settle: [number, number];
  /** time of the single smear drawing */
  smear: number;
  /** [x, y, w, h] of the smear drawing in hero-local coords (for the 1 FRAME box) */
  smearBox: [number, number, number, number];
  /** hero-local y of the visual centre (rings / brackets are centred here) */
  centerY: number;
  /** 2-4 colours shown in "the look & the palette" */
  swatches: string[];
};
