/**
 * "Look" layer: the finishing touches that make flat vector art feel filmed.
 *
 * storyboard root (or per scene) "look": {
 *   "depth": true,      // parallax layers in AutoScene
 *   "drift": 1,         // slow breathing camera (0 = off)
 *   "grain": 0.05,      // grain / paper texture strength (0 = off)
 *   "grainFps": 0,      // 0 = static paper texture (small files); 8-12 = moving film grain (files ~6x bigger)
 *   "vignette": 0.22,   // dark edges (0 = off)
 *   "grade": 1,         // mood color grade strength (0 = off)
 *   "boil": 0           // hand-drawn line wobble in px (try 1.5-2.5)
 * }
 * StoryVideo draws <Atmosphere> over every scene; AutoScene reads depth/drift/boil.
 */
import React, { useMemo } from "react";
import { AbsoluteFill, random, useCurrentFrame, useVideoConfig } from "remotion";
import { tween } from "../core/motion";
import { useSceneOptional } from "../core/timeline";
import { INK } from "../core/theme";
import { useSvgId } from "./Stage";

export interface LookConfig {
  depth?: boolean;
  drift?: number;
  grain?: number;
  /** Grain refresh rate. 0 = static texture (default, compresses well); >0 = animated film grain (much bigger files). */
  grainFps?: number;
  vignette?: number;
  grade?: number;
  boil?: number;
}

/** Merged look: storyboard root "look" overridden by scene "look". */
export const useLook = (): LookConfig => {
  const ctx = useSceneOptional();
  const root = (ctx?.story?.look ?? {}) as LookConfig;
  const scene = (ctx?.meta?.look ?? {}) as LookConfig;
  return { ...root, ...scene };
};

const GRADE: Record<string, string> = {
  hook: "#FFB347",
  hustle: "#FFD08A",
  success: "#B6F09C",
  cta: "#7DB9FF",
  calm: "#BFE3FF",
  wholesome: "#FFC2D1",
  sad: "#4B6CB7",
  tense: "#C0392B",
  twist: "#8E44AD",
  night: "#1E3A8A",
  struggle: "#7F8C8D",
};

export const Vignette: React.FC<{ strength?: number; color?: string }> = ({ strength = 0.22, color = "10,10,20" }) => (
  <AbsoluteFill
    style={{
      pointerEvents: "none",
      background: `radial-gradient(ellipse 75% 70% at 50% 46%, rgba(${color},0) 55%, rgba(${color},${strength}) 100%)`,
    }}
  />
);

export const Grade: React.FC<{ mood?: string; strength?: number; color?: string }> = ({ mood, strength = 1, color }) => {
  const c = color ?? (mood ? GRADE[mood] : undefined);
  if (!c || strength <= 0) return null;
  return <AbsoluteFill style={{ pointerEvents: "none", background: c, mixBlendMode: "soft-light", opacity: 0.32 * strength }} />;
};

/**
 * Grain overlay. Static by default (a paper-like texture that video codecs
 * compress almost for free). `fps` > 0 makes it moving film grain. Changing
 * noise every frame makes H.264 files ~6x bigger, so use it on purpose.
 */
export const Grain: React.FC<{ amount?: number; size?: number; fps?: number }> = ({ amount = 0.05, size = 180, fps = 0 }) => {
  const frame = useCurrentFrame();
  const { fps: vfps } = useVideoConfig();
  const tile = useMemo(() => {
    if (typeof document === "undefined") return "";
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const ctx = c.getContext("2d");
    if (!ctx) return "";
    const img = ctx.createImageData(size, size);
    for (let i = 0; i < size * size; i++) {
      const v = Math.floor(random(`grain-${i}`) * 255);
      img.data[i * 4] = v;
      img.data[i * 4 + 1] = v;
      img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return c.toDataURL("image/png");
  }, [size]);
  if (!tile || amount <= 0) return null;
  const step = fps > 0 ? Math.floor(frame / Math.max(1, Math.round(vfps / fps))) : 0;
  const ox = Math.floor(random(`gx-${step}`) * size);
  const oy = Math.floor(random(`gy-${step}`) * size);
  return (
    <AbsoluteFill
      style={{
        pointerEvents: "none",
        backgroundImage: `url(${tile})`,
        backgroundPosition: `${ox}px ${oy}px`,
        backgroundSize: `${size * 1.5}px ${size * 1.5}px`,
        mixBlendMode: "overlay",
        opacity: Math.min(1, amount * 4),
      }}
    />
  );
};

/** Grain + vignette + mood grade, driven by the merged look. */
export const Atmosphere: React.FC<{ mood?: string } & LookConfig> = (p) => {
  const look = useLook();
  const ctx = useSceneOptional();
  const mood = p.mood ?? (typeof ctx?.meta?.mood === "string" ? ctx.meta.mood : undefined);
  const grain = p.grain ?? look.grain ?? 0;
  const vignette = p.vignette ?? look.vignette ?? 0;
  const grade = p.grade ?? look.grade ?? (look.grain || look.vignette ? 1 : 0);
  return (
    <>
      {grade > 0 ? <Grade mood={mood} strength={grade} /> : null}
      {vignette > 0 ? <Vignette strength={vignette} /> : null}
      {grain > 0 ? <Grain amount={grain} fps={p.grainFps ?? look.grainFps ?? 0} /> : null}
    </>
  );
};

/**
 * SVG filter that makes every line wobble like hand-drawn animation ("line
 * boil"). Wrap stage content: <BoilFilter amount={2}>...</BoilFilter>.
 */
export const BoilFilter: React.FC<{ amount?: number; fps?: number; children: React.ReactNode }> = ({ amount = 2, fps = 8, children }) => {
  const frame = useCurrentFrame();
  const { fps: vfps } = useVideoConfig();
  const id = useSvgId("boil");
  if (amount <= 0) return <>{children}</>;
  const seed = Math.floor(frame / Math.max(1, Math.round(vfps / fps))) % 97;
  return (
    <>
      <defs>
        <filter id={id} x="-2%" y="-2%" width="104%" height="104%">
          <feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves={1} seed={seed} result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale={amount * 2} xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
      <g filter={`url(#${id})`}>{children}</g>
    </>
  );
};

/**
 * Manga impact / speed lines bursting toward a point for a few frames.
 * Screen-space (HTML overlay). Beats: { "on": "...", "impact": true }.
 */
export const ImpactLines: React.FC<{
  at: number;
  x?: number;
  y?: number;
  duration?: number;
  color?: string;
  flash?: boolean;
  count?: number;
}> = ({ at, x, y, duration = 14, color = INK, flash = true, count = 46 }) => {
  const frame = useCurrentFrame();
  const { width: W, height: H } = useVideoConfig();
  const t = frame - at;
  if (t < 0 || t > duration) return null;
  const cx = x ?? W / 2;
  const cy = y ?? H / 2;
  const R = Math.hypot(W, H);
  const step = Math.floor(t / 2);
  const fade = tween(t, [duration - 5, duration], [1, 0]);
  const inner = 0.32 * Math.min(W, H) * (0.85 + 0.15 * Math.sin(t));
  const wedges: React.ReactNode[] = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + random(`im-a-${i}-${step}`) * 0.12;
    const w = 0.006 + random(`im-w-${i}-${step}`) * 0.014;
    const r0 = inner * (1 + random(`im-r-${i}-${step}`) * 0.6);
    const p = (ang: number, r: number) => `${cx + Math.cos(ang) * r},${cy + Math.sin(ang) * r}`;
    wedges.push(<polygon key={i} points={`${p(a - w, R)} ${p(a + w, R)} ${p(a, r0)}`} fill={color} />);
  }
  return (
    <AbsoluteFill style={{ pointerEvents: "none", opacity: fade }}>
      {flash && t < 3 ? <AbsoluteFill style={{ background: "#FFFFFF", opacity: 0.55 * (1 - t / 3) }} /> : null}
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0 }}>
        {wedges}
      </svg>
    </AbsoluteFill>
  );
};
