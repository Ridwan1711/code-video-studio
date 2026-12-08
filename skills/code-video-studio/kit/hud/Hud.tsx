/**
 * Screen-space HUD (HTML, positioned over the stage). Use in MainVideo for
 * persistent overlays (saldo, hari, progress) or inside a scene.
 */
import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { springAt } from "../core/motion";
import { FONT, INK } from "../core/theme";
import { useSafeArea } from "../stage/Stage";
import { Sunburst } from "../props/backgrounds";

const box = (bg: string, color: string, fontSize: number, radius: number | string): React.CSSProperties => ({
  background: bg,
  color,
  border: `4px solid ${INK}`,
  borderRadius: radius,
  padding: `${Math.round(fontSize * 0.38)}px ${Math.round(fontSize * 0.85)}px`,
  fontFamily: FONT.display,
  fontWeight: 900,
  fontSize,
  lineHeight: 1.1,
  boxShadow: `0 5px 0 ${INK}`,
  whiteSpace: "nowrap",
  display: "flex",
  alignItems: "center",
  gap: Math.round(fontSize * 0.45),
});

/** Square-ish badge: [HARI 3] */
export const HudBadge: React.FC<{ text: React.ReactNode; bg?: string; color?: string; fontSize?: number }> = ({
  text,
  bg = "#FACC15",
  color = INK,
  fontSize = 26,
}) => <div style={box(bg, color, fontSize, 14)}>{text}</div>;

/** Rounded pill with a colored status dot: [● SALDO: Rp11,9 jt] */
export const HudPill: React.FC<{ text: React.ReactNode; dot?: string; bg?: string; color?: string; fontSize?: number }> = ({
  text,
  dot,
  bg = "#FFFFFF",
  color = INK,
  fontSize = 28,
}) => (
  <div style={box(bg, color, fontSize, 999)}>
    {dot ? (
      <span
        style={{
          width: fontSize * 0.62,
          height: fontSize * 0.62,
          borderRadius: "50%",
          background: dot,
          border: `3px solid ${INK}`,
          display: "inline-block",
        }}
      />
    ) : null}
    <span>{text}</span>
  </div>
);

/** Anchors children to a screen corner (respects platform safe areas). */
export const HudCorner: React.FC<{
  corner: "tl" | "tr" | "bl" | "br" | "tc" | "bc";
  children: React.ReactNode;
  offset?: number;
  gap?: number;
}> = ({ corner, children, offset, gap = 12 }) => {
  const safe = useSafeArea();
  const { width, height } = useVideoConfig();
  const vertical = height > width;
  const o = offset ?? (vertical ? 28 : 40);
  const style: React.CSSProperties = {
    position: "absolute",
    display: "flex",
    gap,
    alignItems: "center",
    pointerEvents: "none",
  };
  if (corner.startsWith("t")) style.top = vertical ? safe.top * 0.5 : o;
  else style.bottom = o;
  if (corner.endsWith("l")) style.left = o;
  else if (corner.endsWith("r")) style.right = vertical && corner.startsWith("b") ? safe.right : o;
  else {
    style.left = 0;
    style.right = 0;
    style.justifyContent = "center";
  }
  return <div style={style}>{children}</div>;
};

/** Tilted pill banner at the top center (scene subtitle). */
export const TopBanner: React.FC<{ text: string; bg?: string; color?: string; tilt?: number; at?: number; fontSize?: number }> = ({
  text,
  bg = "#FFE082",
  color = INK,
  tilt = -1.5,
  at = 0,
  fontSize,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const safe = useSafeArea();
  if (frame < at) return null;
  const s = springAt(frame, at, fps, "pop");
  const fs = fontSize ?? Math.round(height > width ? width * 0.045 : height * 0.032);
  return (
    <div
      style={{
        position: "absolute",
        top: height > width ? safe.top : Math.round(height * 0.048),
        left: 0,
        right: 0,
        display: "flex",
        justifyContent: "center",
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          ...box(bg, color, fs, 999),
          border: `5px solid ${INK}`,
          boxShadow: `0 8px 0 ${INK}`,
          padding: `${Math.round(fs * 0.35)}px ${Math.round(fs * 1.15)}px`,
          transform: `scale(${s}) rotate(${tilt}deg)`,
        }}
      >
        {text}
      </div>
    </div>
  );
};

/** Row of dots showing progress through chapters / scenes. */
export const ProgressDots: React.FC<{ count: number; active: number; color?: string; off?: string; size?: number; square?: boolean }> = ({
  count,
  active,
  color = "#FACC15",
  off = "#334155",
  size = 14,
  square = false,
}) => (
  <div style={{ display: "flex", gap: size * 0.5, justifyContent: "center" }}>
    {Array.from({ length: count }).map((_, i) => (
      <div
        key={i}
        style={{
          width: i === active ? size * 1.4 : size,
          height: i === active ? size * 1.4 : size,
          borderRadius: square ? 0 : "50%",
          background: i <= active ? color : off,
          border: `${Math.max(2, size / 6)}px solid ${INK}`,
          alignSelf: "center",
        }}
      />
    ))}
  </div>
);

/**
 * Full-screen chapter card: sunburst + big outlined title + dot timeline.
 *   <ChapterCard title="HARI 3" subtitle="mulai cuan" steps={7} active={2} />
 */
export const ChapterCard: React.FC<{
  title: string;
  subtitle?: string;
  steps?: number;
  active?: number;
  colors?: [string, string];
  titleColor?: string;
  at?: number;
}> = ({ title, subtitle, steps, active = 0, colors = ["#1E293B", "#334155"], titleColor = "#FACC15", at = 0 }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const s = springAt(frame, at, fps, "bouncy");
  const s2 = springAt(frame, at + 8, fps, "pop");
  const fs = Math.round(Math.min(width, height) * 0.16);
  return (
    <AbsoluteFill>
      <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} style={{ position: "absolute", inset: 0 }}>
        <Sunburst colorA={colors[0]} colorB={colors[1]} />
      </svg>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", flexDirection: "column", gap: fs * 0.2 }}>
        <div
          style={{
            fontFamily: FONT.display,
            fontWeight: 900,
            fontSize: fs,
            color: titleColor,
            WebkitTextStroke: `${Math.round(fs / 14)}px ${INK}`,
            paintOrder: "stroke fill",
            textShadow: `0 ${fs / 12}px 0 ${INK}`,
            transform: `scale(${s})`,
          }}
        >
          {title}
        </div>
        {subtitle ? (
          <div style={{ ...box("#FFFBEB", INK, Math.round(fs * 0.28), 999), transform: `scale(${s2}) rotate(-2deg)` }}>{subtitle}</div>
        ) : null}
        {steps ? (
          <div style={{ marginTop: fs * 0.25, transform: `scale(${s2})` }}>
            <ProgressDots count={steps} active={active} size={Math.round(fs * 0.16)} />
          </div>
        ) : null}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/** Small translucent channel tag. */
export const Watermark: React.FC<{ text: string; icon?: string; corner?: "tl" | "tr" | "bl" | "br" }> = ({ text, icon, corner = "tl" }) => (
  <HudCorner corner={corner}>
    <div
      style={{
        background: "rgba(15,23,42,0.55)",
        color: "#FFFFFF",
        borderRadius: 999,
        padding: "8px 18px",
        fontFamily: FONT.display,
        fontWeight: 800,
        fontSize: 22,
      }}
    >
      {icon ? `${icon} ` : ""}
      {text}
    </div>
  </HudCorner>
);
