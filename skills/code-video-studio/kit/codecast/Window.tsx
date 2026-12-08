/**
 * <AppWindow> — macOS-ish window chrome for code-cast scenes (HTML, screen space).
 * Used by CodeEditor, Terminal and PreviewPane; also handy on its own.
 */
import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { springAt, tween } from "../core/motion";
import { FONT } from "../core/theme";
import { CODE_THEME, MONO_FONT } from "./syntax";

export type WindowEnter = "pop" | "rise" | "slideL" | "slideR" | "fade" | "none";

export interface WindowBox {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Frame (scene-local) the window appears. Default 0 (already there). */
  at?: number;
  enter?: WindowEnter;
  /** Frame the window leaves (fade + sink). */
  exitAt?: number;
}

export interface AppWindowProps extends WindowBox {
  title?: string;
  /** Small colored dot left of the title (file-type hint). */
  titleDot?: string;
  /** Right side of the title bar (e.g. "TSX", "zsh"). */
  badge?: string;
  bg?: string;
  /** Glow color around the window (focus). */
  glow?: string;
  barHeight?: number;
  children?: React.ReactNode;
  style?: React.CSSProperties;
}

export function useWindowMotion({ at = 0, enter = "pop", exitAt }: Pick<WindowBox, "at" | "enter" | "exitAt">) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (frame < at && enter !== "none") return { visible: false, style: {} as React.CSSProperties };
  const s = enter === "none" ? 1 : springAt(frame, at, fps, "snappy");
  const o = enter === "none" ? 1 : tween(frame, [at, at + 8], [0, 1]);
  const out = exitAt !== undefined ? tween(frame, [exitAt, exitAt + 10], [0, 1]) : 0;
  let transform = "";
  if (enter === "pop") transform = `scale(${0.9 + 0.1 * s})`;
  if (enter === "rise") transform = `translateY(${(1 - s) * 80}px)`;
  if (enter === "slideL") transform = `translateX(${(1 - s) * -140}px)`;
  if (enter === "slideR") transform = `translateX(${(1 - s) * 140}px)`;
  if (out > 0) transform += ` translateY(${out * 40}px) scale(${1 - out * 0.05})`;
  return {
    visible: out < 1,
    style: { opacity: o * (1 - out), transform } as React.CSSProperties,
  };
}

export const AppWindow: React.FC<AppWindowProps> = ({
  x,
  y,
  w,
  h,
  at,
  enter,
  exitAt,
  title,
  titleDot,
  badge,
  bg = CODE_THEME.panel,
  glow,
  barHeight = 50,
  children,
  style,
}) => {
  const m = useWindowMotion({ at, enter, exitAt });
  if (!m.visible) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: w,
        height: h,
        borderRadius: 18,
        background: bg,
        border: `1.5px solid ${CODE_THEME.border}`,
        boxShadow: `0 30px 80px rgba(0,0,0,0.55), 0 0 0 1px rgba(0,0,0,0.4)${glow ? `, 0 0 60px ${glow}` : ""}`,
        overflow: "hidden",
        transformOrigin: "50% 60%",
        ...m.style,
        ...style,
      }}
    >
      <div
        style={{
          height: barHeight,
          background: CODE_THEME.bar,
          borderBottom: `1.5px solid ${CODE_THEME.border}`,
          display: "flex",
          alignItems: "center",
          padding: "0 18px",
          gap: 10,
        }}
      >
        {["#FF5F57", "#FEBC2E", "#28C840"].map((c) => (
          <div key={c} style={{ width: 15, height: 15, borderRadius: 99, background: c }} />
        ))}
        {title ? (
          <div
            style={{
              marginLeft: 18,
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "7px 16px",
              borderRadius: 10,
              background: CODE_THEME.panelLight,
              color: CODE_THEME.text,
              fontFamily: MONO_FONT,
              fontSize: 21,
            }}
          >
            {titleDot ? <div style={{ width: 10, height: 10, borderRadius: 99, background: titleDot }} /> : null}
            {title}
          </div>
        ) : null}
        <div style={{ flex: 1 }} />
        {badge ? (
          <div
            style={{
              fontFamily: FONT.display,
              fontWeight: 800,
              fontSize: 17,
              letterSpacing: 1.5,
              color: CODE_THEME.dim,
            }}
          >
            {badge}
          </div>
        ) : null}
      </div>
      <div style={{ position: "absolute", top: barHeight, left: 0, right: 0, bottom: 0 }}>{children}</div>
    </div>
  );
};
