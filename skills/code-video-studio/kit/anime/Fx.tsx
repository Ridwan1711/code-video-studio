/**
 * Manga effects, all SVG, all deterministic: focus / speed lines, halftone screentone, an impact
 * frame (the 2-4 frame black/white flash before a big reaction) and comic panel splits.
 * Draw them inside the Stage <svg> (full-screen ones use the stage size).
 */
import React from "react";
import { Easing, interpolate, useCurrentFrame } from "remotion";
import { useBeatsOptional } from "../core/beats";
import { FONT } from "../core/theme";
import { useStage, useSvgId } from "../stage/Stage";
import { ANIME, hash01 } from "./anime";

/** Frame an effect starts: explicit `at`, or the beat that shows it (`beat`/id). */
function useAt(at?: number, beat?: string): number {
  const beats = useBeatsOptional();
  const shown = beat && beats ? beats.showAt(beat) : undefined;
  return shown ?? at ?? 0;
}

/* ------------------------------------------------------------------ */
/* FocusLines                                                          */
/* ------------------------------------------------------------------ */

export interface FocusLinesProps {
  /** Start frame (scene-local). */
  at?: number;
  beat?: string;
  /** Frame it goes away (default: stays). */
  until?: number;
  /** Focus point (default: stage center). */
  cx?: number;
  cy?: number;
  /** "focus" = radial lines pointing at the point; "speed" = parallel lines (direction in degrees, 0 = rightwards). */
  kind?: "focus" | "speed";
  angle?: number;
  count?: number;
  /** Radius of the clear zone as a fraction of the shorter side. */
  clear?: number;
  color?: string;
  opacity?: number;
  /** Frames each drawing is held (anime animates lines on 2s or 3s). */
  hold?: number;
  seed?: number;
}

export const FocusLines: React.FC<FocusLinesProps> = ({
  at: atProp,
  beat,
  until,
  cx,
  cy,
  kind = "focus",
  angle = 0,
  count = 72,
  clear = 0.34,
  color = ANIME.ink,
  opacity = 0.9,
  hold = 2,
  seed = 0,
}) => {
  const frame = useCurrentFrame();
  const { W, H } = useStage();
  const at = useAt(atProp, beat);
  if (frame < at || (until !== undefined && frame >= until)) return null;
  const f = Math.floor((frame - at) / hold);
  const x0 = cx ?? W / 2;
  const y0 = cy ?? H / 2;
  const R = Math.hypot(W, H);
  const inner = Math.min(W, H) * clear;
  const grow = interpolate(frame - at, [0, 4], [0.6, 1], { extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  const lines: React.ReactNode[] = [];
  if (kind === "focus") {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (hash01(i * 3 + seed) - 0.5) * 0.06;
      const wid = 0.012 + hash01(i + 11 + f * 7 + seed) * 0.03;
      const r0 = inner * (0.9 + hash01(i * 5 + f * 3 + seed) * 0.5) * grow;
      const p = (rr: number, da: number) => `${x0 + Math.cos(a + da) * rr},${y0 + Math.sin(a + da) * rr}`;
      lines.push(<polygon key={i} points={`${p(r0, -wid)} ${p(R, 0)} ${p(r0, wid)}`} fill={color} />);
    }
  } else {
    const a = (angle * Math.PI) / 180;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const nx = -dy;
    const ny = dx;
    for (let i = 0; i < count; i++) {
      const off = (hash01(i * 2 + seed) - 0.5) * R;
      const len = R * (0.25 + hash01(i * 4 + f * 5 + seed) * 0.5);
      const start = (hash01(i * 6 + f * 3 + seed) - 0.5) * R;
      const wid = 1.5 + hash01(i * 8 + 3) * 5;
      const bx = x0 + nx * off + dx * start;
      const by = y0 + ny * off + dy * start;
      lines.push(<polygon key={i} points={`${bx},${by} ${bx + dx * len},${by + dy * len} ${bx + dx * len + nx * wid},${by + dy * len + ny * wid}`} fill={color} />);
    }
  }
  return <g opacity={opacity}>{lines}</g>;
};

/* ------------------------------------------------------------------ */
/* Halftone                                                            */
/* ------------------------------------------------------------------ */

export interface HalftoneProps {
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  color?: string;
  opacity?: number;
  /** Distance between dots in px. */
  spacing?: number;
  /** Dot radius at full strength, px. */
  size?: number;
  /** Screen angle in degrees. */
  angle?: number;
  /** Where the screentone is strongest; it fades to nothing on the opposite side. */
  from?: "top" | "bottom" | "left" | "right" | "center" | "edges" | "none";
  at?: number;
  beat?: string;
}

/** Comic screentone (dots), optionally fading across the area. Great behind a reaction or under a shadow. */
export const Halftone: React.FC<HalftoneProps> = ({ x = 0, y = 0, w, h, color = ANIME.ink, opacity = 0.22, spacing = 16, size = 5, angle = 45, from = "bottom", at: atProp, beat }) => {
  const frame = useCurrentFrame();
  const { W, H } = useStage();
  const at = useAt(atProp, beat);
  const id = useSvgId("ht");
  if (frame < at) return null;
  const ww = w ?? W;
  const hh = h ?? H;
  const grad =
    from === "top" ? [0, 0, 0, 1] : from === "bottom" ? [0, 1, 0, 0] : from === "left" ? [0, 0, 1, 0] : from === "right" ? [1, 0, 0, 0] : [0, 0, 0, 1];
  const fade = interpolate(frame - at, [0, 6], [0, 1], { extrapolateRight: "clamp" });
  return (
    <g opacity={opacity * fade}>
      <defs>
        <pattern id={`${id}p`} width={spacing} height={spacing} patternUnits="userSpaceOnUse" patternTransform={`rotate(${angle})`}>
          <circle cx={spacing / 2} cy={spacing / 2} r={size} fill={color} />
        </pattern>
        {from === "center" || from === "edges" ? (
          <radialGradient id={`${id}g`} cx="50%" cy="50%" r="70%">
            <stop offset="0%" stopColor={from === "center" ? "#fff" : "#000"} />
            <stop offset="100%" stopColor={from === "center" ? "#000" : "#fff"} />
          </radialGradient>
        ) : (
          <linearGradient id={`${id}g`} x1={grad[0]} y1={grad[1]} x2={grad[2]} y2={grad[3]}>
            <stop offset="0%" stopColor="#fff" />
            <stop offset="100%" stopColor={from === "none" ? "#fff" : "#000"} />
          </linearGradient>
        )}
        <mask id={`${id}m`} maskUnits="userSpaceOnUse" x={x} y={y} width={ww} height={hh}>
          <rect x={x} y={y} width={ww} height={hh} fill={`url(#${id}g)`} />
        </mask>
      </defs>
      <rect x={x} y={y} width={ww} height={hh} fill={`url(#${id}p)`} mask={`url(#${id}m)`} />
    </g>
  );
};

/* ------------------------------------------------------------------ */
/* ImpactFrame                                                         */
/* ------------------------------------------------------------------ */

export interface ImpactFrameProps {
  at?: number;
  beat?: string;
  /** Total frames (default 7): white flash, inverted flash, then a quick settle. */
  dur?: number;
  cx?: number;
  cy?: number;
  /** Big sound-effect word drawn on the inverted frames ("DUAR!", "HAH?!"). */
  text?: string;
  /** Accent color for the burst on the settle frames. */
  color?: string;
}

/** The manga "impact frame": 2 frames of stark black/white with radial lines, then a quick fade out. */
export const ImpactFrame: React.FC<ImpactFrameProps> = ({ at: atProp, beat, dur = 7, cx, cy, text, color = "#FF3B30" }) => {
  const frame = useCurrentFrame();
  const { W, H } = useStage();
  const at = useAt(atProp, beat);
  const f = frame - at;
  if (f < 0 || f >= dur) return null;
  const phase = f < 2 ? 0 : f < 4 ? 1 : 2;
  const bg = phase === 0 ? "#FFFFFF" : phase === 1 ? "#0B0714" : "transparent";
  const fg = phase === 0 ? "#0B0714" : phase === 1 ? "#FFFFFF" : color;
  const fadeOut = phase === 2 ? 1 - (f - 4) / Math.max(1, dur - 4) : 1;
  const x0 = cx ?? W / 2;
  const y0 = cy ?? H / 2;
  return (
    <g opacity={fadeOut}>
      <rect x={0} y={0} width={W} height={H} fill={bg} />
      <FocusLines at={at} cx={x0} cy={y0} count={phase === 2 ? 48 : 90} clear={phase === 2 ? 0.42 : 0.18} color={fg} opacity={1} hold={1} seed={f} />
      {text && phase < 2 ? (
        <text x={x0} y={y0 + Math.min(W, H) * 0.08} textAnchor="middle" fontFamily={FONT.display} fontWeight={900} fontSize={Math.min(W, H) * 0.2} fill={fg} stroke={phase === 0 ? "#FFFFFF" : "#0B0714"} strokeWidth={10} paintOrder="stroke" transform={`rotate(-6 ${x0} ${y0})`}>
          {text}
        </text>
      ) : null}
    </g>
  );
};

/* ------------------------------------------------------------------ */
/* PanelSplit                                                          */
/* ------------------------------------------------------------------ */

export interface PanelSpec {
  children: React.ReactNode;
  /** Frame this panel slams in (scene-local). */
  at?: number;
  /** Panel background (shown behind its children). */
  bg?: string;
}

export interface PanelSplitProps {
  panels: PanelSpec[];
  /** "diagonal": slanted gutters (dynamic), "vertical": side by side, "horizontal": stacked. */
  layout?: "diagonal" | "vertical" | "horizontal";
  /** White gutter between panels, px. */
  gutter?: number;
  /** Slant of diagonal gutters, px of horizontal shift over the full height. */
  slant?: number;
  /** Border color of each panel. */
  ink?: string;
}

const panelPolys = (n: number, layout: NonNullable<PanelSplitProps["layout"]>, W: number, H: number, g: number, slant: number): string[] => {
  const polys: string[] = [];
  for (let i = 0; i < n; i++) {
    if (layout === "horizontal") {
      const y0 = (H / n) * i + (i ? g / 2 : 0);
      const y1 = (H / n) * (i + 1) - (i < n - 1 ? g / 2 : 0);
      polys.push(`0,${y0} ${W},${y0} ${W},${y1} 0,${y1}`);
    } else {
      const s = layout === "diagonal" ? slant : 0;
      const xa = (W / n) * i;
      const xb = (W / n) * (i + 1);
      const l = i ? g / 2 : 0;
      const r = i < n - 1 ? g / 2 : 0;
      polys.push(`${xa + l + (i ? s / 2 : 0)},0 ${xb - r + (i < n - 1 ? s / 2 : 0)},0 ${xb - r - (i < n - 1 ? s / 2 : 0)},${H} ${xa + l - (i ? s / 2 : 0)},${H}`);
    }
  }
  return polys;
};

/** Comic panel layout: each panel clips its own scene and slams in from its side on its `at` frame. */
export const PanelSplit: React.FC<PanelSplitProps> = ({ panels, layout = "diagonal", gutter = 14, slant = 220, ink = ANIME.ink }) => {
  const frame = useCurrentFrame();
  const { W, H } = useStage();
  const id = useSvgId("pn");
  const polys = panelPolys(panels.length, layout, W, H, gutter, slant);
  return (
    <g>
      <rect x={0} y={0} width={W} height={H} fill="#FFFDF8" />
      {panels.map((p, i) => {
        const f = frame - (p.at ?? 0);
        if (f < 0) return null;
        const k = interpolate(f, [0, 8], [0, 1], { extrapolateRight: "clamp", easing: Easing.out(Easing.back(1.4)) });
        const dir = layout === "horizontal" ? [0, i % 2 ? 1 : -1] : [i % 2 ? 1 : -1, 0];
        const dx = dir[0] * (1 - k) * W * 0.6;
        const dy = dir[1] * (1 - k) * H * 0.6;
        return (
          <g key={i} transform={`translate(${dx} ${dy})`}>
            <clipPath id={`${id}${i}`}>
              <polygon points={polys[i]} />
            </clipPath>
            <g clipPath={`url(#${id}${i})`}>
              {p.bg ? <rect x={-W} y={-H} width={W * 3} height={H * 3} fill={p.bg} /> : null}
              {p.children}
            </g>
            <polygon points={polys[i]} fill="none" stroke={ink} strokeWidth={6} strokeLinejoin="round" />
          </g>
        );
      })}
    </g>
  );
};
