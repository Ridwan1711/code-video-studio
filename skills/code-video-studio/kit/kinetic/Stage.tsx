/**
 * KineticStage: the flat color world kinetic type lives in. It owns the palette (schemes), the safe
 * area, the real-font text measuring and the background flips, and hands them to every kinetic
 * component through context. Hits (slams) shake the whole stage a little.
 */
import React, { createContext, useContext, useMemo } from "react";
import { AbsoluteFill, Easing, useCurrentFrame, useVideoConfig } from "remotion";
import { clamp01 } from "../core/motion";
import { estimateTextWidth } from "../core/text";
import { cueFrame, useSceneOptional } from "../core/timeline";
import { KINETIC_FONT, KineticScheme, kineticSchemes } from "./palette";
import { kineticSafe, KineticRect } from "./layout";

export interface KineticFlip {
  /** Scene-local frame, or a phrase of the narration ("MITOS") resolved with cueFrame. */
  at: number | string;
  /** Index into the mood's schemes (default: next scheme, cycling). */
  scheme?: number;
  /** Override the background color (text color follows by luminance). */
  color?: string;
  /** How the new color arrives. Default "wipe". */
  mode?: "cut" | "wipe" | "iris" | "slide";
  /** Frames the transition takes (default 7). */
  dur?: number;
  /** Which occurrence when `at` is a phrase. */
  nth?: number;
}

export interface KineticTheme {
  W: number;
  H: number;
  vertical: boolean;
  /** 1 at 1080 px wide; scales strokes, gaps and shake. */
  unit: number;
  safe: KineticRect;
  /** Scheme of the background currently showing (text colors read from it). */
  scheme: KineticScheme;
  schemes: KineticScheme[];
  font: string;
  weight: number;
  /** letter-spacing in em (negative = tight). */
  tracking: number;
  /** Real-font text width in px, tracking included. */
  measure: (text: string, size: number) => number;
}

const Ctx = createContext<KineticTheme | null>(null);

function makeMeasure(font: string, weight: number, tracking: number) {
  return (text: string, size: number) => estimateTextWidth(text, size, weight, font) + tracking * size * text.length;
}

/** Theme from the nearest <KineticStage>; a sensible default (punch mood) outside one. */
export const useKinetic = (): KineticTheme => {
  const ctx = useContext(Ctx);
  const { width, height } = useVideoConfig();
  if (ctx) return ctx;
  const schemes = kineticSchemes("punch");
  return {
    W: width,
    H: height,
    vertical: height > width,
    unit: width / 1080,
    safe: kineticSafe(width, height),
    scheme: schemes[0],
    schemes,
    font: KINETIC_FONT,
    weight: 900,
    tracking: -0.03,
    measure: makeMeasure(KINETIC_FONT, 900, -0.03),
  };
};

/** Readable text color for a background: the scheme's dark or light ink. */
export function inkOn(bg: string, dark = "#0B0B0B", light = "#FFFFFF"): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(bg.trim());
  if (!m) return dark;
  const n = parseInt(m[1], 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.55 ? dark : light;
}

/* ------------------------------------------------------------------ ColorFlip */

export interface ColorFlipProps {
  /** Scene-local frame the new color starts to arrive. */
  at: number;
  color: string;
  mode?: "cut" | "wipe" | "iris" | "slide";
  dur?: number;
}

/**
 * A full-frame color that takes over the background at `at`: a hard cut, a left-to-right wipe,
 * a circle opening from the center or a slide up. Inside <KineticStage flips=[...]> text colors
 * follow automatically; used alone it only paints.
 */
export const ColorFlip: React.FC<ColorFlipProps> = ({ at, color, mode = "wipe", dur = 7 }) => {
  const frame = useCurrentFrame();
  if (frame < at) return null;
  const p = mode === "cut" ? 1 : Easing.out(Easing.cubic)(clamp01((frame - at) / Math.max(1, dur)));
  const style: React.CSSProperties = { background: color };
  if (mode === "wipe") style.clipPath = `inset(0 ${(1 - p) * 100}% 0 0)`;
  else if (mode === "iris") style.clipPath = `circle(${p * 142}% at 50% 50%)`;
  else if (mode === "slide") style.transform = `translateY(${(1 - p) * 100}%)`;
  return <AbsoluteFill style={style} />;
};

/* ---------------------------------------------------------------------- Stage */

export interface KineticStageProps {
  /** Palette mood ("punch" | "neon" | "calm" | "mono" | "fresh") or your own scheme list. */
  mood?: string | KineticScheme[];
  /** Background flips on beats (colors and text colors change together). */
  flips?: KineticFlip[];
  /** Frames (or phrases) where something lands hard: the whole stage shakes a little. */
  hits?: Array<number | string>;
  /** Subtle background texture. Default "dots". */
  decor?: "none" | "dots" | "grid";
  font?: string;
  weight?: number;
  /** letter-spacing in em. Default -0.03. */
  tracking?: number;
  /** Override the safe rect (default: platform-safe area for the aspect ratio). */
  safe?: KineticRect;
  /** Draw the safe area outline (debugging layouts). */
  showSafe?: boolean;
  children?: React.ReactNode;
  /** Drawn above everything and never shaken (progress bar, watermark, captions). */
  overlay?: React.ReactNode;
}

export const KineticStage: React.FC<KineticStageProps> = ({
  mood = "punch",
  flips = [],
  hits = [],
  decor = "dots",
  font = KINETIC_FONT,
  weight = 900,
  tracking = -0.03,
  safe,
  showSafe = false,
  children,
  overlay,
}) => {
  const frame = useCurrentFrame();
  const { width: W, height: H } = useVideoConfig();
  const scene = useSceneOptional();
  const schemes = useMemo(() => kineticSchemes(mood), [mood]);
  const unit = W / 1080;
  const rect = safe ?? kineticSafe(W, H);
  const measure = useMemo(() => makeMeasure(font, weight, tracking), [font, weight, tracking]);

  const at = (v: number | string, nth = 1): number | null =>
    typeof v === "number" ? v : scene ? cueFrame(scene.scene.words, v, { nth, offset: -3 }) : null;

  // Resolve flips -> frames + schemes, in time order.
  const resolved = flips
    .map((fl, i) => {
      const f = at(fl.at, fl.nth);
      if (f === null) return null;
      const base = schemes[(fl.scheme ?? i + 1) % schemes.length];
      const sch: KineticScheme = fl.color
        ? { ...base, bg: fl.color, ink: inkOn(fl.color) }
        : base;
      return { f, sch, mode: fl.mode ?? "wipe", dur: fl.dur ?? 7 };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => a.f - b.f);

  let settled = schemes[0];
  let current = schemes[0];
  const layers: React.ReactNode[] = [];
  resolved.forEach((r, i) => {
    if (frame < r.f) return;
    const p = r.mode === "cut" ? 1 : (frame - r.f) / Math.max(1, r.dur);
    if (p >= 1) settled = r.sch;
    else layers.push(<ColorFlip key={i} at={r.f} color={r.sch.bg} mode={r.mode} dur={r.dur} />);
    if (p >= (r.mode === "cut" ? 0 : 0.45)) current = r.sch;
  });

  // Stage shake on hits.
  let dx = 0;
  let dy = 0;
  for (const h of hits) {
    const hf = at(h);
    if (hf === null) continue;
    const t = frame - hf;
    if (t < 0 || t >= 12) continue;
    const a = 15 * unit * Math.pow(1 - t / 12, 2);
    dx += a * Math.sin(t * 2.9 + hf);
    dy += a * Math.cos(t * 3.7 + hf * 1.3);
  }

  const theme: KineticTheme = {
    W,
    H,
    vertical: H > W,
    unit,
    safe: rect,
    scheme: current,
    schemes,
    font,
    weight,
    tracking,
    measure,
  };

  const dot = `${current.ink}1F`;
  const texture: React.CSSProperties =
    decor === "dots"
      ? { backgroundImage: `radial-gradient(circle, ${dot} ${2.2 * unit}px, transparent ${2.8 * unit}px)`, backgroundSize: `${54 * unit}px ${54 * unit}px` }
      : decor === "grid"
        ? {
            backgroundImage: `linear-gradient(${dot} ${1.5 * unit}px, transparent ${1.5 * unit}px), linear-gradient(90deg, ${dot} ${1.5 * unit}px, transparent ${1.5 * unit}px)`,
            backgroundSize: `${90 * unit}px ${90 * unit}px`,
          }
        : {};

  return (
    <Ctx.Provider value={theme}>
      <AbsoluteFill style={{ background: settled.bg, overflow: "hidden", fontFamily: font }}>
        {layers}
        {decor !== "none" ? <AbsoluteFill style={texture} /> : null}
        <AbsoluteFill style={{ transform: dx || dy ? `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px)` : undefined }}>{children}</AbsoluteFill>
        {showSafe ? (
          <div
            style={{
              position: "absolute",
              left: rect.x,
              top: rect.y,
              width: rect.w,
              height: rect.h,
              border: `${3 * unit}px dashed #ff00aa`,
              boxSizing: "border-box",
              pointerEvents: "none",
            }}
          />
        ) : null}
        {overlay}
      </AbsoluteFill>
    </Ctx.Provider>
  );
};
