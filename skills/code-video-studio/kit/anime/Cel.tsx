/**
 * Cel-shading primitives: a flat fill, a hard-edged two-tone shadow, a thin rim light and a
 * variable-width ink outline, all derived from ONE path. Light comes from the top-left by default.
 *
 *   <CelShape d="M0 0 ..." fill="#E6AE82" />          // shade + outline from the fill color
 *   <CelShape d={...} fill={c} shade={false} />        // flat shape with outline only
 */
import React from "react";
import { useSvgId } from "../stage/Stage";
import { ANIME, shadeOf } from "./anime";

export type LightDir = [number, number];
/** Light from the upper left (unit-ish vector pointing TO the light). */
export const LIGHT_LEFT: LightDir = [-0.72, -0.69];
export const LIGHT_RIGHT: LightDir = [0.72, -0.69];

export interface CelShapeProps {
  d: string;
  fill: string;
  /** Shadow color; undefined = derived from fill, false = no shadow. */
  shade?: string | false;
  /** Thickness of the shadow crescent in px. */
  shadeDepth?: number;
  /** Rim light color, false/undefined = none. */
  rim?: string | false;
  /** Outline width in px (0 = none). The shadow side gets a bit heavier. */
  outline?: number;
  ink?: string;
  light?: LightDir;
  /** Extra detail drawn inside the shape (clipped to it), above the shadow. */
  children?: React.ReactNode;
  transform?: string;
  opacity?: number;
}

export const CelShape: React.FC<CelShapeProps> = ({
  d,
  fill,
  shade,
  shadeDepth = 14,
  rim = false,
  outline = 4,
  ink = ANIME.ink,
  light = LIGHT_LEFT,
  children,
  transform,
  opacity,
}) => {
  const id = useSvgId("cel");
  const [lx, ly] = light;
  const shadeColor = shade === undefined ? shadeOf(fill) : shade;
  const big = { x: -4000, y: -4000, width: 8000, height: 8000 };
  return (
    <g transform={transform} opacity={opacity}>
      <defs>
        <clipPath id={`${id}c`}>
          <path d={d} />
        </clipPath>
        {shadeColor ? (
          <mask id={`${id}s`} maskUnits="userSpaceOnUse" {...big}>
            <path d={d} fill="#fff" />
            <path d={d} fill="#000" transform={`translate(${lx * shadeDepth} ${ly * shadeDepth})`} />
          </mask>
        ) : null}
        {rim ? (
          <mask id={`${id}r`} maskUnits="userSpaceOnUse" {...big}>
            <path d={d} fill="#fff" transform={`translate(${lx * 3} ${ly * 3})`} />
            <path d={d} fill="#000" transform={`translate(${lx * 8} ${ly * 8})`} />
          </mask>
        ) : null}
      </defs>
      {outline > 0 ? (
        <path d={d} fill={ink} stroke={ink} strokeWidth={outline} strokeLinejoin="round" transform={`translate(${-lx * outline * 0.45} ${-ly * outline * 0.45})`} />
      ) : null}
      <path d={d} fill={fill} />
      {shadeColor ? <path d={d} fill={shadeColor} mask={`url(#${id}s)`} /> : null}
      {children ? <g clipPath={`url(#${id}c)`}>{children}</g> : null}
      {rim ? <path d={d} fill={rim} mask={`url(#${id}r)`} clipPath={`url(#${id}c)`} /> : null}
      {outline > 0 ? <path d={d} fill="none" stroke={ink} strokeWidth={outline} strokeLinejoin="round" /> : null}
    </g>
  );
};

/** A curved blade: root edge (x1,y1)-(x2,y2) narrowing to a tip. `bulge` bows the sides outward. */
export function bladePath(x1: number, y1: number, x2: number, y2: number, tx: number, ty: number, bulge = 0.18): string {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = tx - mx;
  const dy = ty - my;
  // normal to the root->tip axis
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const b = len * bulge;
  const c1x = (x1 + tx) / 2 + nx * b;
  const c1y = (y1 + ty) / 2 + ny * b;
  const c2x = (x2 + tx) / 2 + nx * b * 0.35;
  const c2y = (y2 + ty) / 2 + ny * b * 0.35;
  return `M ${x1} ${y1} Q ${c1x} ${c1y} ${tx} ${ty} Q ${c2x} ${c2y} ${x2} ${y2} Z`;
}

/** Four-point sparkle star centered on 0,0 with outer radius r. */
export const starPath = (r: number, pinch = 0.22): string => {
  const p = r * pinch;
  return `M 0 ${-r} Q ${p} ${-p} ${r} 0 Q ${p} ${p} 0 ${r} Q ${-p} ${p} ${-r} 0 Q ${-p} ${-p} 0 ${-r} Z`;
};

/** Heart centered on 0,0, roughly `s` wide. */
export const heartPath = (s: number): string => {
  const k = s / 40;
  return `M 0 ${18 * k} C ${-34 * k} ${-6 * k} ${-22 * k} ${-30 * k} 0 ${-12 * k} C ${22 * k} ${-30 * k} ${34 * k} ${-6 * k} 0 ${18 * k} Z`;
};
