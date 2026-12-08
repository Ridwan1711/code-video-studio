/**
 * <Stage> = full-frame SVG whose viewBox equals the video size, so stage
 * units == output pixels (1920x1080, 1080x1920, 720x1280...).
 */
import React, { useId } from "react";
import { AbsoluteFill, useVideoConfig } from "remotion";

export const useStage = () => {
  const { width, height } = useVideoConfig();
  return { W: width, H: height, cx: width / 2, cy: height / 2, vertical: height > width };
};

/**
 * Margins (px) that stay clear of platform UI. Vertical values follow
 * Shorts/Reels/TikTok overlays (caption + buttons bottom/right).
 */
export const useSafeArea = () => {
  const { W, H, vertical } = useStage();
  return vertical
    ? { top: Math.round(H * 0.08), bottom: Math.round(H * 0.17), left: Math.round(W * 0.05), right: Math.round(W * 0.12) }
    : { top: Math.round(H * 0.05), bottom: Math.round(H * 0.08), left: Math.round(W * 0.03), right: Math.round(W * 0.03) };
};

/** Stable, url()-safe id for SVG gradients/filters/clipPaths. */
export const useSvgId = (prefix = "k") => `${prefix}${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

export const Stage: React.FC<{
  /** CSS background behind the SVG (color or gradient). */
  bg?: string;
  children?: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ bg, children, style }) => {
  const { width, height } = useVideoConfig();
  return (
    <AbsoluteFill style={{ background: bg, ...style }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width={width}
        height={height}
        style={{ position: "absolute", inset: 0, overflow: "visible" }}
      >
        {children}
      </svg>
    </AbsoluteFill>
  );
};

/** Vertical gradient filling the stage (use as the first child of <Stage>). */
export const SkyGradient: React.FC<{ top: string; bottom: string; height?: number }> = ({
  top,
  bottom,
  height,
}) => {
  const { W, H } = useStage();
  const id = useSvgId("sky");
  return (
    <>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={top} />
          <stop offset="100%" stopColor={bottom} />
        </linearGradient>
      </defs>
      <rect x={0} y={0} width={W} height={height ?? H} fill={`url(#${id})`} />
    </>
  );
};
