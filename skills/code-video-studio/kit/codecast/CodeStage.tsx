/**
 * Code-cast stage: background, series branding and the host webcam card.
 *
 *   <CodeStage series="CODE TO VIDEO" episode={1} chapter="Komposisi">
 *     <CodeEditor ... />  <PreviewPane ... />
 *     <HostCam x={1640} y={760} />
 *   </CodeStage>
 */
import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { Stickman, StickmanProps } from "../characters/Stickman";
import { springAt, tween } from "../core/motion";
import { FONT } from "../core/theme";
import { CODE_THEME, MONO_FONT } from "./syntax";

export interface CodeStageProps {
  series?: string;
  episode?: number;
  /** Section label top-right, slides in at scene start. */
  chapter?: string;
  /** Step number shown before the chapter label. */
  step?: number;
  bg?: string;
  /** Hide the dot grid. */
  plain?: boolean;
  children?: React.ReactNode;
}

export const CodeBackdrop: React.FC<{ bg?: string; plain?: boolean }> = ({ bg = CODE_THEME.bg, plain }) => {
  const frame = useCurrentFrame();
  const drift = frame * 0.15;
  return (
    <AbsoluteFill style={{ background: bg }}>
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(900px 600px at 12% 8%, rgba(56,189,248,0.16), transparent 70%)," +
            "radial-gradient(900px 700px at 92% 95%, rgba(167,139,250,0.16), transparent 70%)",
        }}
      />
      {plain ? null : (
        <AbsoluteFill
          style={{
            backgroundImage: "radial-gradient(rgba(148,163,184,0.18) 1.6px, transparent 1.6px)",
            backgroundSize: "36px 36px",
            backgroundPosition: `${drift % 36}px ${drift % 36}px`,
            maskImage: "radial-gradient(ellipse at 50% 45%, black 30%, transparent 85%)",
            WebkitMaskImage: "radial-gradient(ellipse at 50% 45%, black 30%, transparent 85%)",
          }}
        />
      )}
    </AbsoluteFill>
  );
};

export const SeriesBadge: React.FC<{ series: string; episode?: number; x?: number; y?: number }> = ({
  series,
  episode,
  x = 48,
  y = 34,
}) => (
  <div style={{ position: "absolute", left: x, top: y, display: "flex", alignItems: "center", gap: 12 }}>
    <div
      style={{
        fontFamily: MONO_FONT,
        fontWeight: 700,
        fontSize: 24,
        color: CODE_THEME.bg,
        background: CODE_THEME.accent,
        borderRadius: 10,
        padding: "5px 12px",
      }}
    >
      {"</>"}
    </div>
    <div style={{ fontFamily: FONT.display, fontWeight: 900, fontSize: 26, color: "#FFFFFF", letterSpacing: 2 }}>
      {series}
    </div>
    {episode !== undefined ? (
      <div
        style={{
          fontFamily: FONT.display,
          fontWeight: 800,
          fontSize: 20,
          color: CODE_THEME.accent,
          border: `2px solid ${CODE_THEME.accent}`,
          borderRadius: 99,
          padding: "3px 14px",
          letterSpacing: 1.5,
        }}
      >
        EP {episode}
      </div>
    ) : null}
  </div>
);

export const ChapterTag: React.FC<{ text: string; step?: number; at?: number }> = ({ text, step, at = 4 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = springAt(frame, at, fps, "snappy");
  if (frame < at) return null;
  return (
    <div
      style={{
        position: "absolute",
        right: 48,
        top: 30,
        display: "flex",
        alignItems: "center",
        gap: 12,
        transform: `translateX(${(1 - s) * 60}px)`,
        opacity: tween(frame, [at, at + 6], [0, 1]),
      }}
    >
      {step !== undefined ? (
        <div style={{ fontFamily: MONO_FONT, fontSize: 22, color: CODE_THEME.dim }}>{String(step).padStart(2, "0")}</div>
      ) : null}
      <div
        style={{
          fontFamily: FONT.display,
          fontWeight: 800,
          fontSize: 26,
          color: "#FFFFFF",
          background: "rgba(30,41,59,0.85)",
          border: `1.5px solid ${CODE_THEME.border}`,
          borderRadius: 12,
          padding: "6px 18px",
        }}
      >
        {text}
      </div>
    </div>
  );
};

export const CodeStage: React.FC<CodeStageProps> = ({ series, episode, chapter, step, bg, plain, children }) => (
  <AbsoluteFill>
    <CodeBackdrop bg={bg} plain={plain} />
    {children}
    {series ? <SeriesBadge series={series} episode={episode} /> : null}
    {chapter ? <ChapterTag text={chapter} step={step} /> : null}
  </AbsoluteFill>
);

export interface HostCamProps extends Omit<StickmanProps, "x" | "y" | "scale" | "at"> {
  x: number;
  y: number;
  /** Card width (height = width * 1.05). */
  size?: number;
  at?: number;
  name?: string;
  accent?: string;
}

/** The host in a rounded "webcam" card, upper body framed. Talks with the narration. */
export const HostCam: React.FC<HostCamProps> = ({
  x,
  y,
  size = 260,
  at = 0,
  name,
  accent = CODE_THEME.accent,
  look = { base: "hoodie", eyewear: "glasses" },
  pose = "idle",
  mood = "happy",
  talking = "auto",
  ...rest
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (frame < at) return null;
  const s = springAt(frame, at, fps, "pop");
  const h = Math.round(size * 1.05);
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: size,
        height: h,
        transform: `scale(${s})`,
        transformOrigin: "50% 100%",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: 28,
          overflow: "hidden",
          background: `linear-gradient(160deg, #1E293B, #0F172A)`,
          border: `3px solid ${accent}`,
          boxShadow: `0 20px 50px rgba(0,0,0,0.55), 0 0 40px ${accent}40`,
        }}
      >
        <svg viewBox="-190 -440 380 400" width={size} height={h} style={{ position: "absolute", left: 0, top: 0 }}>
          <circle cx={0} cy={-260} r={150} fill={`${accent}22`} />
          <Stickman x={0} y={0} scale={1} look={look} pose={pose} mood={mood} talking={talking} shadow={false} {...rest} />
        </svg>
      </div>
      {name ? (
        <div
          style={{
            position: "absolute",
            left: "50%",
            bottom: -18,
            transform: "translateX(-50%)",
            background: accent,
            color: CODE_THEME.bg,
            fontFamily: FONT.display,
            fontWeight: 900,
            fontSize: 20,
            letterSpacing: 1.5,
            padding: "4px 16px",
            borderRadius: 99,
            whiteSpace: "nowrap",
          }}
        >
          {name}
        </div>
      ) : null}
      {(() => {
        const rec = Math.floor(frame / 20) % 2 === 0;
        return (
          <div style={{ position: "absolute", right: 16, top: 14, display: "flex", alignItems: "center", gap: 6 }}>
            <div style={{ width: 12, height: 12, borderRadius: 99, background: rec ? "#EF4444" : "#7F1D1D" }} />
            <span style={{ fontFamily: FONT.display, fontWeight: 800, fontSize: 14, color: "#F1F5F9" }}>LIVE</span>
          </div>
        );
      })()}
    </div>
  );
};
