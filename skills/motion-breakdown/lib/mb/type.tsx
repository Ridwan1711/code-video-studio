import React from "react";
import { useCurrentFrame } from "remotion";
import { EASE, clamp01, map, prog } from "./anim";
import { FONT, PALETTE } from "./theme";

/** Text styles. Titles are heavy and tight, accents are italic serif in the accent colour. */
export const TITLE: React.CSSProperties = {
  fontFamily: FONT.display,
  fontWeight: 800,
  letterSpacing: "-0.045em",
  lineHeight: 0.98,
  color: PALETTE.ink,
};
export const ITALIC: React.CSSProperties = {
  fontFamily: FONT.serif,
  fontStyle: "italic",
  fontWeight: 400,
  letterSpacing: "-0.01em",
  color: PALETTE.accent,
};
export const CAPS: React.CSSProperties = {
  fontFamily: FONT.ui,
  fontWeight: 700,
  letterSpacing: "0.22em",
  textTransform: "uppercase",
  color: PALETTE.ink,
};

/** Accent words inside a title: <Title>It's <Em>direction.</Em></Title> */
export const Em: React.FC<{ children: React.ReactNode; color?: string }> = ({ children, color }) => (
  <span style={{ ...ITALIC, color: color ?? PALETTE.accent, fontSize: "1.12em", letterSpacing: "-0.02em" }}>{children}</span>
);

/**
 * A line that rises out of a mask on `at` and (optionally) leaves upwards on `out`.
 * This push-up is the format's main text transition.
 */
export const Rise: React.FC<{
  at: number;
  out?: number;
  dur?: number;
  dist?: number;
  style?: React.CSSProperties;
  children: React.ReactNode;
}> = ({ at, out, dur = 10, dist = 1.05, style, children }) => {
  const f = useCurrentFrame();
  const pIn = prog(f, at, dur, EASE.outStrong);
  const pOut = out === undefined ? 0 : prog(f, out, dur, EASE.in);
  if (f < at) return null;
  if (out !== undefined && f > out + dur) return null;
  const y = (1 - pIn) * dist * 100 - pOut * dist * 100;
  return (
    <div style={{ overflow: "hidden", paddingBottom: "0.12em", marginBottom: "-0.12em", ...style }}>
      <div style={{ transform: `translateY(${y}%)` }}>{children}</div>
    </div>
  );
};

/** Words land one after another (each rises + fades), `gap` frames apart. */
export const Words: React.FC<{ text: string; at: number; gap?: number; style?: React.CSSProperties; emph?: string[] }> = ({
  text,
  at,
  gap = 4,
  style,
  emph = [],
}) => {
  const f = useCurrentFrame();
  const words = text.split(" ");
  return (
    <div style={{ display: "flex", flexWrap: "wrap", columnGap: "0.24em", ...style }}>
      {words.map((w, i) => {
        const p = prog(f, at + i * gap, 9, EASE.outStrong);
        const isEm = emph.some((e) => w.toLowerCase().startsWith(e.toLowerCase()));
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              opacity: p,
              transform: `translateY(${(1 - p) * 40}px)`,
              ...(isEm ? { ...ITALIC, fontSize: "1.12em" } : {}),
            }}
          >
            {w}
          </span>
        );
      })}
    </div>
  );
};

/** A word that gets struck through by an accent line drawn left to right at `at`. */
export const Strike: React.FC<{ at: number; children: React.ReactNode; color?: string }> = ({ at, children, color }) => {
  const f = useCurrentFrame();
  const p = prog(f, at, 8, EASE.out);
  return (
    <span style={{ position: "relative", display: "inline-block" }}>
      <span style={{ opacity: 1 - 0.55 * p }}>{children}</span>
      <span
        style={{
          position: "absolute",
          left: "-3%",
          top: "54%",
          height: "0.09em",
          width: `${106 * p}%`,
          background: color ?? PALETTE.accent,
          borderRadius: 4,
        }}
      />
    </span>
  );
};

/** Typed text with a blinking caret. */
export const TypeOn: React.FC<{ text: string; at: number; cps?: number; caret?: boolean; style?: React.CSSProperties }> = ({
  text,
  at,
  cps = 18,
  caret = true,
  style,
}) => {
  const f = useCurrentFrame();
  const n = Math.max(0, Math.min(text.length, Math.floor(((f - at) / 30) * cps)));
  const done = n >= text.length;
  const blink = Math.floor(f / 8) % 2 === 0;
  return (
    <span style={style}>
      {text.slice(0, n)}
      {caret && (!done || blink) && f >= at && <span style={{ opacity: 0.9, fontWeight: 300 }}>|</span>}
    </span>
  );
};

/** "● LABEL": the small spaced caps tag in the corner of panels. */
export const Kicker: React.FC<{ text: string; at?: number; dot?: string; size?: number; color?: string }> = ({
  text,
  at = 0,
  dot,
  size = 24,
  color,
}) => {
  const f = useCurrentFrame();
  const p = prog(f, at, 8);
  return (
    <div style={{ ...CAPS, fontSize: size, color: color ?? PALETTE.ink, display: "flex", alignItems: "center", gap: 12, opacity: p }}>
      <span style={{ width: size * 0.36, height: size * 0.36, borderRadius: 99, background: dot ?? PALETTE.accent }} />
      {text}
    </div>
  );
};

/** Outlined capsule tag (● THE DIRECTOR). Pops with a back ease. */
export const Pill: React.FC<{ text: string; at: number; size?: number; filled?: boolean }> = ({ text, at, size = 26, filled }) => {
  const f = useCurrentFrame();
  const p = prog(f, at, 10, EASE.back);
  return (
    <div
      style={{
        ...CAPS,
        fontSize: size,
        display: "inline-flex",
        alignItems: "center",
        gap: 12,
        padding: `${size * 0.4}px ${size * 0.9}px`,
        border: `3px solid ${PALETTE.accent}`,
        borderRadius: 999,
        background: filled ? PALETTE.accent : "transparent",
        transform: `scale(${p})`,
        opacity: clamp01(p * 2),
      }}
    >
      <span style={{ width: size * 0.32, height: size * 0.32, borderRadius: 99, background: filled ? PALETTE.ink : PALETTE.accent }} />
      {text}
    </div>
  );
};

/** Big italic word set vertically along the left edge ("directed." / "described."). */
export const SideWord: React.FC<{ text: string; at: number; color?: string; size?: number }> = ({ text, at, color, size = 110 }) => {
  const f = useCurrentFrame();
  const p = prog(f, at, 12, EASE.outStrong);
  return (
    <div
      style={{
        ...ITALIC,
        color: color ?? PALETTE.accent,
        fontSize: size,
        lineHeight: 1,
        transform: `rotate(-90deg) translateX(${-(1 - p) * 120}px)`,
        transformOrigin: "left top",
        whiteSpace: "nowrap",
        opacity: p,
      }}
    >
      {text}
    </div>
  );
};

/** Fade helper for whole layers. */
export const useFade = (inAt: number, outAt?: number, dur = 8) => {
  const f = useCurrentFrame();
  const a = map(f, [inAt, inAt + dur], [0, 1]);
  const b = outAt === undefined ? 1 : map(f, [outAt, outAt + dur], [1, 0]);
  return Math.min(a, b);
};
