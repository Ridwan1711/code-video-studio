/**
 * Deterministic particle effects (seeded, frame-driven).
 */
import React from "react";
import { useCurrentFrame } from "remotion";
import { rand } from "../core/motion";
import { INK } from "../core/theme";
import { useStage } from "../stage/Stage";

export type ParticleKind = "confetti" | "star" | "coin" | "bill" | "heart" | "drop";

const DEFAULT_COLORS = ["#FACC15", "#EF4444", "#3B82F6", "#22C55E", "#A855F7", "#F97316", "#EC4899"];

const Particle: React.FC<{ kind: ParticleKind; color: string; size: number }> = ({ kind, color, size }) => {
  const s = size / 20;
  switch (kind) {
    case "star":
      return <path transform={`scale(${s})`} d="M 0 -18 Q 3 -3 18 0 Q 3 3 0 18 Q -3 3 -18 0 Q -3 -3 0 -18 Z" fill={color} stroke={INK} strokeWidth={2} />;
    case "coin":
      return (
        <g transform={`scale(${s})`}>
          <circle r={16} fill="#FACC15" stroke={INK} strokeWidth={3} />
          <circle r={10} fill="none" stroke="#CA8A04" strokeWidth={3} />
        </g>
      );
    case "bill":
      return (
        <g transform={`scale(${s})`}>
          <rect x={-24} y={-13} width={48} height={26} rx={4} fill="#4ADE80" stroke={INK} strokeWidth={3} />
          <circle r={6} fill="none" stroke="#166534" strokeWidth={2.5} />
        </g>
      );
    case "heart":
      return <path transform={`scale(${s})`} d="M 0 12 C -22 -4 -13 -24 0 -12 C 13 -24 22 -4 0 12 Z" fill={color} stroke={INK} strokeWidth={2} />;
    case "drop":
      return <line x1={0} y1={-size} x2={0} y2={size} stroke={color} strokeWidth={Math.max(2, size / 6)} strokeLinecap="round" />;
    default:
      return <rect x={-size / 2} y={-size / 4} width={size} height={size / 2} rx={2} fill={color} />;
  }
};

/**
 * One-shot explosion from (x, y) at frame `at`.
 *   <Burst x={960} y={400} at={cue("APPROVED")} kind="bill" count={18} />
 */
export const Burst: React.FC<{
  x: number;
  y: number;
  at: number;
  kind?: ParticleKind;
  count?: number;
  colors?: string[];
  /** Initial speed in px/frame. */
  power?: number;
  gravity?: number;
  duration?: number;
  size?: number;
  seed?: number;
}> = ({ x, y, at, kind = "confetti", count = 16, colors = DEFAULT_COLORS, power = 22, gravity = 1.1, duration = 45, size = 24, seed = 0 }) => {
  const frame = useCurrentFrame();
  const t = frame - at;
  if (t < 0 || t > duration) return null;
  const fade = t > duration - 12 ? (duration - t) / 12 : 1;
  return (
    <g transform={`translate(${x} ${y})`} opacity={fade}>
      {Array.from({ length: count }).map((_, i) => {
        const a = rand(`ba${seed}-${i}`, -Math.PI * 0.95, -Math.PI * 0.05);
        const v = rand(`bv${seed}-${i}`, power * 0.5, power);
        const px = Math.cos(a) * v * t;
        const py = Math.sin(a) * v * t + 0.5 * gravity * t * t;
        const spin = rand(`bs${seed}-${i}`, -18, 18) * t;
        return (
          <g key={i} transform={`translate(${px} ${py}) rotate(${spin})`}>
            <Particle kind={kind} color={colors[i % colors.length]} size={size * rand(`bz${seed}-${i}`, 0.7, 1.2)} />
          </g>
        );
      })}
    </g>
  );
};

/**
 * Continuous falling loop (money rain, confetti, real rain) over an area.
 * Defaults to the full stage. Visible from `at` until `until`.
 */
export const Rain: React.FC<{
  kind?: ParticleKind;
  count?: number;
  speed?: number;
  area?: { x: number; y: number; w: number; h: number };
  colors?: string[];
  size?: number;
  at?: number;
  until?: number;
  seed?: number;
}> = ({ kind = "bill", count = 24, speed = 6, area, colors = DEFAULT_COLORS, size = 26, at = 0, until, seed = 0 }) => {
  const frame = useCurrentFrame();
  const { W, H } = useStage();
  if (frame < at || (until !== undefined && frame > until)) return null;
  const A = area ?? { x: 0, y: -60, w: W, h: H + 120 };
  const t = frame - at;
  return (
    <g>
      {Array.from({ length: count }).map((_, i) => {
        const x0 = A.x + rand(`rx${seed}-${i}`) * A.w;
        const sp = speed * rand(`rv${seed}-${i}`, 0.7, 1.3);
        const y = A.y + ((rand(`ry${seed}-${i}`) * A.h + t * sp) % A.h);
        const sway = kind === "drop" ? 0 : Math.sin(t * 0.08 + i) * 18;
        const rot = kind === "drop" ? 12 : Math.sin(t * 0.06 + i * 2) * 40;
        return (
          <g key={i} transform={`translate(${x0 + sway} ${y}) rotate(${rot})`}>
            <Particle kind={kind} color={kind === "drop" ? "#93C5FD" : colors[i % colors.length]} size={size * rand(`rz${seed}-${i}`, 0.7, 1.2)} />
          </g>
        );
      })}
    </g>
  );
};

/** Things rising and fading in a loop (hearts above a couple, sparkles...). */
export const FloatUp: React.FC<{
  x: number;
  y: number;
  w?: number;
  h?: number;
  kind?: ParticleKind;
  count?: number;
  period?: number;
  size?: number;
  colors?: string[];
  at?: number;
  seed?: number;
}> = ({ x, y, w = 300, h = 240, kind = "heart", count = 5, period = 60, size = 34, colors = ["#EF4444", "#F472B6"], at = 0, seed = 0 }) => {
  const frame = useCurrentFrame();
  if (frame < at) return null;
  const t0 = frame - at;
  return (
    <g>
      {Array.from({ length: count }).map((_, i) => {
        const t = ((t0 + (i * period) / count) % period) / period;
        const px = x - w / 2 + rand(`fx${seed}-${i}`) * w + Math.sin(t0 * 0.08 + i) * 10;
        const py = y - t * h;
        return (
          <g key={i} transform={`translate(${px} ${py}) scale(${0.7 + t * 0.5})`} opacity={1 - t}>
            <Particle kind={kind} color={colors[i % colors.length]} size={size} />
          </g>
        );
      })}
    </g>
  );
};
