import React from "react";
import { interpolate, spring, useVideoConfig } from "remotion";
import { boil, paperColor, tornPath, type Pt } from "./paper";
import { usePaperBoil, usePaperFrame } from "./PaperStage";

export type PaperEnter = "none" | "drop" | "rise" | "slide-left" | "slide-right" | "flip" | "pop";

export interface PaperShapeProps {
  /** Outline (closed polygon) in stage px. Use rectPoints / ellipsePoints / blobPoints. */
  points?: Pt[];
  /** Or a raw SVG path (no torn edge applied). */
  d?: string;
  fill?: string;
  /** Lift above the table: shadow offset in px (0 = glued flat). */
  depth?: number;
  /** Seed for torn edge + boil. Give each piece its own. */
  seed: string;
  /** Torn-edge roughness in px (0 = clean scissor cut). */
  rough?: number;
  /** Frame the piece arrives (relative to the scene). */
  at?: number;
  enter?: PaperEnter;
  /** Pivot for rotation / flip (defaults to the shape's bounding-box center). */
  origin?: Pt;
  /** Extra rotation in degrees (animate it yourself for hinged parts). */
  rotate?: number;
  /** Per-piece boil amplitude in px (multiplied by the stage boil). */
  jitter?: number;
  /** Light "cut edge" outline color (null = none). */
  edge?: string | null;
  opacity?: number;
  /** Pieces glued on top of this one (move with it). */
  children?: React.ReactNode;
}

const bboxCenter = (pts: Pt[]): Pt => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  return [(x0 + x1) / 2, (y0 + y1) / 2];
};

/**
 * PaperShape: one cutout piece. Torn outline, soft drop shadow (depth),
 * hand-placed entrance that settles with a tiny overshoot, and a boil that
 * changes every few frames. Children are glued to it and share its motion.
 */
export const PaperShape: React.FC<PaperShapeProps> = ({
  points,
  d,
  fill = "cream",
  depth = 6,
  seed,
  rough = 2.5,
  at = 0,
  enter = "drop",
  origin,
  rotate = 0,
  jitter = 1.2,
  edge = "rgba(255,255,255,0.35)",
  opacity = 1,
  children,
}) => {
  const f = usePaperFrame();
  const { fps, height, width } = useVideoConfig();
  const stageBoil = usePaperBoil();
  const path = d ?? (points ? tornPath(points, seed, rough) : "");
  const [ox, oy] = origin ?? (points ? bboxCenter(points) : [width / 2, height / 2]);

  if (enter !== "none" && f < at) return null;
  const p = enter === "none" ? 1 : spring({ frame: f - at, fps, config: { damping: 11, stiffness: 150 } });

  let dx = 0, dy = 0, rot = 0, sx = 1, sy = 1;
  switch (enter) {
    case "drop": dy = interpolate(p, [0, 1], [-height * 0.25, 0]); rot = interpolate(p, [0, 1], [-9, 0]); break;
    case "rise": dy = interpolate(p, [0, 1], [height * 0.3, 0]); break;
    case "slide-left": dx = interpolate(p, [0, 1], [-width * 0.6, 0]); rot = interpolate(p, [0, 1], [6, 0]); break;
    case "slide-right": dx = interpolate(p, [0, 1], [width * 0.6, 0]); rot = interpolate(p, [0, 1], [-6, 0]); break;
    case "flip": sx = interpolate(p, [0, 1], [0.05, 1]); break;
    case "pop": sx = sy = interpolate(p, [0, 1], [0.2, 1]); break;
  }
  const b = boil(f, seed, jitter * stageBoil);
  // Lifted while moving in: shadow grows then lands.
  const lift = enter === "none" ? 0 : Math.max(0, 1 - p) * 14;
  const sh = depth + lift;

  const transform =
    `translate(${dx + b.x} ${dy + b.y}) ` +
    `rotate(${rot + rotate + b.r} ${ox} ${oy}) ` +
    `translate(${ox} ${oy}) scale(${sx} ${sy}) translate(${-ox} ${-oy})`;

  return (
    <g transform={transform} opacity={opacity}>
      {sh > 0 && (
        <path d={path} fill="rgba(40,22,8,0.42)" transform={`translate(${sh * 0.6} ${sh})`} filter="url(#paper-shadow)" />
      )}
      <path d={path} fill={paperColor(fill)} />
      {edge && <path d={path} fill="none" stroke={edge} strokeWidth={1.5} />}
      {children}
    </g>
  );
};
