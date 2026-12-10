import React from "react";
import { Easing } from "remotion";
import { clamp01, lerp, rand } from "../anim";
import type { HeroDef, HeroProps } from "../hero";

/**
 * Example hero: a toon water drop. Grow -> hang (wobble) -> anticipation (squash up) ->
 * release (fall, one smear drawing) -> splash (crown, droplets, ripples) -> settle. Loops.
 * 100% procedural SVG: copy this file as the starting point for a new hero.
 */
const P = 2.6; // loop length (s)
const ANT: [number, number] = [0.75, 1.1];
const REL: [number, number] = [1.1, 1.28];
const HIT = 1.28;
const SET: [number, number] = [1.28, 2.2];
const GROW: [number, number] = [1.55, 1.9]; // the next drop forms while the splash settles
const SMEAR = 1.22;

const TOP = 230; // hang height (drop centre)
const FLOOR = 770;
const R = 100;

const C = {
  light: "#B8F3FF",
  mid: "#43B4FF",
  deep: "#2F3FD8",
  shade: "#2430A8",
  rim: "#FF5FB0",
  glow: "#5FD3FF",
};

const dropPath = (r: number) =>
  `M 0 ${-1.6 * r} C ${0.32 * r} ${-1.05 * r} ${r} ${-0.45 * r} ${r} ${0.12 * r} ` +
  `A ${r} ${r} 0 0 1 ${-r} ${0.12 * r} C ${-r} ${-0.45 * r} ${-0.32 * r} ${-1.05 * r} 0 ${-1.6 * r} Z`;

const ease = {
  out: Easing.out(Easing.cubic),
  in: Easing.in(Easing.quad),
  back: Easing.out(Easing.back(2.2)),
};
const seg = (t: number, [a, b]: [number, number]) => clamp01((t - a) / (b - a));

type DropState = { y: number; sx: number; sy: number; rot: number; visible: boolean; smear: boolean };

function dropState(t: number, directed: boolean, forceSmear: boolean): DropState {
  if (forceSmear) return { y: lerp(TOP, FLOOR, 0.5), sx: 0.55, sy: 2.0, rot: 0, visible: true, smear: true };
  const gone = { y: FLOOR, sx: 0, sy: 0, rot: 0, visible: false, smear: false };
  if (!directed) {
    // the "described" version: pops in, waits, slides down linearly, vanishes. No craft.
    if (t >= HIT && t < GROW[0]) return gone;
    const g = t >= GROW[0] ? seg(t, GROW) : 1;
    const fall = t < GROW[0] ? seg(t, [ANT[0], HIT]) : 0;
    return { y: lerp(TOP, FLOOR - 40, fall), sx: g, sy: g, rot: 0, visible: true, smear: false };
  }
  if (t >= HIT && t < GROW[0]) return gone;
  if (t >= GROW[0] && t < GROW[1]) {
    const g = ease.back(seg(t, GROW));
    return { y: TOP - 30 * (1 - g), sx: g, sy: g * (0.8 + 0.2 * g), rot: 0, visible: true, smear: false };
  }
  if (t >= GROW[1] || t < ANT[0]) {
    const since = t >= GROW[1] ? t - GROW[1] : t + P - GROW[1];
    const w = Math.sin(since * 9) * Math.exp(-since * 2.2);
    return { y: TOP + Math.sin(since * 4) * 4, sx: 1 + 0.06 * w, sy: 1 - 0.06 * w, rot: Math.sin(since * 3) * 2, visible: true, smear: false };
  }
  if (t < ANT[1]) {
    // anticipation: gather up (squash), rise a little against the direction of travel
    const a = ease.out(seg(t, ANT));
    return { y: TOP - 34 * a, sx: 1 + 0.2 * a, sy: 1 - 0.24 * a, rot: 0, visible: true, smear: false };
  }
  // release: fall with ease-in, stretch, and exactly one smear drawing
  const r = ease.in(seg(t, REL));
  const isSmear = t >= SMEAR && t < SMEAR + 1 / 30;
  return {
    y: lerp(TOP - 34, FLOOR - 50, r),
    sx: isSmear ? 0.55 : lerp(0.9, 0.72, r),
    sy: isSmear ? 2.0 : lerp(1.15, 1.55, r),
    rot: 0,
    visible: true,
    smear: isSmear,
  };
}

const Drop: React.FC<{ s: DropState; glow: number; uid: string }> = ({ s, glow, uid }) => {
  if (!s.visible || s.sx <= 0.001) return null;
  return (
    <g transform={`translate(0 ${s.y}) rotate(${s.rot}) scale(${s.sx} ${s.sy})`}>
      <path d={dropPath(R)} fill={C.glow} opacity={0.55 * glow} filter={`url(#${uid}-blur)`} transform="scale(1.12)" />
      <path d={dropPath(R)} fill={`url(#${uid}-body)`} stroke="#1B2280" strokeWidth={4 / Math.max(0.3, Math.min(s.sx, s.sy))} />
      {/* core shade: a crescent on the lower right */}
      <path
        d={`M ${0.15 * R} ${0.95 * R} A ${R} ${R} 0 0 0 ${0.98 * R} ${0.1 * R} C ${0.8 * R} ${0.7 * R} ${0.5 * R} ${0.9 * R} ${0.15 * R} ${0.95 * R} Z`}
        fill={C.shade}
        opacity={0.55}
      />
      {/* rim light in the accent colour */}
      <path d={dropPath(R)} fill="none" stroke={C.rim} strokeWidth={5} opacity={0.5} strokeDasharray={`${R * 1.6} ${R * 20}`} strokeDashoffset={-R * 3.3} />
      {/* toon highlights */}
      <ellipse cx={-0.38 * R} cy={-0.25 * R} rx={0.17 * R} ry={0.38 * R} fill="#fff" opacity={0.9} transform={`rotate(18 ${-0.38 * R} ${-0.25 * R})`} />
      <circle cx={-0.33 * R} cy={0.32 * R} r={0.08 * R} fill="#fff" opacity={0.85} />
      {s.smear && (
        <g opacity={0.9}>
          {[-0.7, -0.35, 0.3, 0.65].map((x, i) => (
            <line key={i} x1={x * R} x2={x * R} y1={-2.4 * R + i * 9} y2={-1.2 * R + i * 6} stroke="#fff" strokeWidth={2.4 / s.sx} opacity={0.6} />
          ))}
        </g>
      )}
    </g>
  );
};

const Splash: React.FC<{ dt: number; uid: string; glow: number }> = ({ dt, uid, glow }) => {
  if (dt < 0 || dt > 1.0) return null;
  const crownUp = clamp01(dt / 0.09);
  const crownDown = clamp01((dt - 0.12) / 0.35);
  const crownH = 95 * ease.out(crownUp) * (1 - ease.in(crownDown));
  const crownW = 70 + 110 * ease.out(clamp01(dt / 0.4));
  const spikes = 7;
  let crown = `M ${-crownW} 0`;
  for (let i = 0; i <= spikes * 2; i++) {
    const x = -crownW + (i / (spikes * 2)) * crownW * 2;
    const edge = 1 - Math.pow(Math.abs(x / crownW), 2);
    const h = i % 2 === 1 ? crownH * (0.55 + 0.45 * edge) : crownH * 0.25 * edge;
    crown += ` L ${x} ${-h}`;
  }
  crown += ` L ${crownW} 0 Z`;
  const flash = Math.exp(-dt * 14);
  return (
    <g transform={`translate(0 ${FLOOR}) scale(1.3)`}>
      <ellipse cx={0} cy={0} rx={150 + 120 * dt} ry={34 + 20 * dt} fill={`url(#${uid}-flash)`} opacity={(0.85 * flash + 0.15) * glow * (1 - dt)} />
      {[0, 0.16].map((d, i) => {
        const p = clamp01((dt - d) / 0.84);
        if (p <= 0) return null;
        const rx = 50 + 230 * ease.out(p);
        return <ellipse key={i} cx={0} cy={0} rx={rx} ry={rx * 0.2} fill="none" stroke={i ? C.rim : C.light} strokeWidth={6 * (1 - p) + 1} opacity={(1 - p) * 0.9} />;
      })}
      {crownH > 1 && <path d={crown} fill={`url(#${uid}-body)`} opacity={0.95} />}
      <ellipse cx={0} cy={0} rx={crownW * 0.9} ry={14 * (1 - crownDown) + 3} fill={C.mid} opacity={0.8 * (1 - ease.in(clamp01((dt - 0.3) / 0.6)))} />
      {Array.from({ length: 11 }).map((_, i) => {
        const vx = (rand(i + 3) - 0.5) * 900;
        const vy = -(380 + rand(i + 17) * 520);
        const x = vx * dt;
        const y = vy * dt + 0.5 * 2600 * dt * dt;
        if (y > 4 && dt > 0.05) return null;
        const r = 7 + rand(i + 31) * 9;
        const ang = (Math.atan2(vy + 2600 * dt, vx) * 180) / Math.PI;
        return <ellipse key={i} cx={x} cy={y} rx={r * 1.5} ry={r * 0.8} transform={`rotate(${ang} ${x} ${y})`} fill={i % 3 === 0 ? C.light : C.mid} />;
      })}
    </g>
  );
};

export const DropletHero: React.FC<HeroProps> = ({ t, quality = "directed", forceSmear = false, glow = 1 }) => {
  const uid = `drop${React.useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const tt = ((t % P) + P) % P;
  const directed = quality === "directed";
  const s = dropState(tt, directed, forceSmear);
  const idleGlow = 0.35 + 0.15 * Math.sin(tt * 5);
  return (
    <svg viewBox="-300 0 600 900" width="100%" height="100%" style={{ overflow: "visible" }}>
      <defs>
        <radialGradient id={`${uid}-body`} cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor={directed ? C.light : "#8a8a90"} />
          <stop offset="45%" stopColor={directed ? C.mid : "#5c5c63"} />
          <stop offset="100%" stopColor={directed ? C.deep : "#2c2c31"} />
        </radialGradient>
        <radialGradient id={`${uid}-flash`}>
          <stop offset="0%" stopColor="#fff" />
          <stop offset="35%" stopColor={C.glow} />
          <stop offset="70%" stopColor={C.rim} stopOpacity={0.4} />
          <stop offset="100%" stopColor={C.rim} stopOpacity={0} />
        </radialGradient>
        <filter id={`${uid}-blur`} x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation={18} />
        </filter>
      </defs>
      {/* floor spark: keeps the bottom of the frame alive between hits */}
      <ellipse cx={0} cy={FLOOR} rx={46} ry={9} fill={`url(#${uid}-flash)`} opacity={directed ? idleGlow * glow : 0.15} />
      {directed && <Splash dt={tt - HIT} uid={uid} glow={glow} />}
      {directed ? (
        <Drop s={s} glow={glow} uid={uid} />
      ) : (
        s.visible && <circle cx={0} cy={s.y} r={R * s.sx} fill={`url(#${uid}-body)`} opacity={0.85} />
      )}
    </svg>
  );
};

export const DROPLET: HeroDef = {
  name: "droplet",
  Component: DropletHero,
  period: P,
  moment: HIT,
  anticipation: ANT,
  release: REL,
  settle: SET,
  smear: SMEAR,
  smearBox: [-80, 160, 160, 560],
  centerY: 520,
  swatches: [C.light, C.mid, C.deep, C.rim],
};
