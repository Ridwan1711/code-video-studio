/**
 * <SceneEnter> — entrance transition for a whole scene (first N frames).
 * MainVideo wraps each scene with it; scenes never need to animate their
 * own "cut in".
 */
import React from "react";
import { AbsoluteFill, Easing, useCurrentFrame } from "remotion";
import { tween } from "../core/motion";

export type SceneTransition = "whip" | "slideUp" | "zoom" | "iris" | "fade" | "flash" | "none";

export const SceneEnter: React.FC<{
  type?: SceneTransition;
  duration?: number;
  /** Flash color (type="flash"). */
  color?: string;
  children: React.ReactNode;
}> = ({ type = "whip", duration, color = "#FFFFFF", children }) => {
  const frame = useCurrentFrame();
  const d = duration ?? (type === "iris" ? 14 : type === "flash" ? 6 : 9);
  if (type === "none" || frame >= d) return <AbsoluteFill>{children}</AbsoluteFill>;

  const t = tween(frame, [0, d], [0, 1], Easing.out(Easing.cubic));
  let style: React.CSSProperties = {};
  let overlay: React.ReactNode = null;

  switch (type) {
    case "whip":
      style = { transform: `translateX(${(1 - t) * 100}%)`, filter: `blur(${(1 - t) * 14}px)` };
      break;
    case "slideUp":
      style = { transform: `translateY(${(1 - t) * 100}%)` };
      break;
    case "zoom":
      style = { transform: `scale(${1.25 - 0.25 * t})`, opacity: t };
      break;
    case "iris":
      style = { clipPath: `circle(${t * 75}% at 50% 50%)` };
      break;
    case "fade":
      style = { opacity: t };
      break;
    case "flash":
      overlay = <AbsoluteFill style={{ background: color, opacity: 1 - t }} />;
      break;
  }

  return (
    <AbsoluteFill>
      <AbsoluteFill style={style}>{children}</AbsoluteFill>
      {overlay}
    </AbsoluteFill>
  );
};
