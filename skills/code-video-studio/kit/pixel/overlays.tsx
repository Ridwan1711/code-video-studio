/**
 * Pixel-style HTML overlays on top of a <PixelStage>, using the built-in
 * bitmap font (<PixelText>) so text matches the pixel grid. Positions given
 * in VIRTUAL canvas pixels are converted for you.
 *
 * For new work prefer the canvas versions in hud.ts / dialog.ts, drawn in
 * <PixelStage overlay>: same grid, never zoomed, cheaper.
 */
import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { PIXEL_INK } from "../core/theme";
import { measurePixelText, wrapPixelText } from "./font";
import { drawPixelLine } from "./hud";
import { usePixelSize } from "./PixelStage";
import { PixelText } from "./PixelText";

const pixelBox = (bg: string, u: number): React.CSSProperties => ({
  background: bg,
  border: `${u}px solid ${PIXEL_INK}`,
  boxShadow: `inset 0 0 0 ${u}px #FFF3C4, ${u}px ${u}px 0 ${PIXEL_INK}`,
});

/** Title panel (top area). Unfolds in three hard steps. */
export const PixelPanel: React.FC<{
  title: string;
  subtitle?: string;
  top?: number;
  bg?: string;
  color?: string;
  at?: number;
}> = ({ title, subtitle, top, bg = "#1E1B4B", color = "#FACC15", at = 0 }) => {
  const frame = useCurrentFrame();
  const { height } = useVideoConfig();
  const { w, scale } = usePixelSize();
  if (frame < at) return null;
  const u = Math.round(scale);
  const k = frame < at + 2 ? 0.34 : frame < at + 4 ? 0.67 : 1;
  const lines = wrapPixelText(title.toUpperCase(), w - 32);
  const sub = subtitle ? wrapPixelText(subtitle.toUpperCase(), w - 32) : [];
  return (
    <div
      style={{
        position: "absolute",
        top: top ?? Math.round(height * 0.12),
        left: 0,
        right: 0,
        display: "flex",
        justifyContent: "center",
        pointerEvents: "none",
      }}
    >
      <div style={{ ...pixelBox(bg, u), padding: `${3 * u}px ${5 * u}px`, transform: `scaleX(${k})` }}>
        {k === 1 ? (
          <>
            <PixelText text={lines.join("\n")} align="center" color={color} shadow={PIXEL_INK} />
            {sub.length ? (
              <PixelText text={sub.join("\n")} align="center" color="#FFFFFF" shadow={PIXEL_INK} style={{ marginTop: 2 * u }} />
            ) : null}
          </>
        ) : (
          <div style={{ height: 7 * u, width: measurePixelText(lines[0] ?? "") * u }} />
        )}
      </div>
    </div>
  );
};

/** Compact time / phase badge: ">> DAY 4", "0 SEC". fontSize ~ cap height in output px. */
export const PixelBadge: React.FC<{ text: string; bg?: string; color?: string; fontSize?: number }> = ({
  text,
  bg = "#1D4ED8",
  color = "#FFFFFF",
  fontSize,
}) => {
  const { scale } = usePixelSize();
  const u = Math.max(2, Math.round(fontSize ? fontSize / 7 : scale));
  return (
    <div style={{ ...pixelBox(bg, Math.round(scale)), padding: `${2 * u}px ${3 * u}px`, display: "inline-block" }}>
      <PixelText text={text.toUpperCase()} unit={u} color={color} shadow={PIXEL_INK} />
    </div>
  );
};

/** Square progress dots under a series label ("8BIT EDUCATION ■■■□□"). */
export const PixelProgress: React.FC<{ label?: string; count: number; active: number; color?: string }> = ({
  label,
  count,
  active,
  color = "#FACC15",
}) => {
  const { scale } = usePixelSize();
  const u = Math.round(scale);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 * u }}>
      {label ? <PixelText text={label.toUpperCase()} color="#FFFFFF" outline={PIXEL_INK} /> : null}
      <div style={{ display: "flex", gap: u }}>
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} style={{ width: 4 * u, height: 4 * u, border: `${u}px solid ${PIXEL_INK}`, background: i <= active ? color : "#3A3550" }} />
        ))}
      </div>
    </div>
  );
};

/**
 * Leader-line callout from a point on the pixel canvas to a floating label.
 * from / to are VIRTUAL canvas coordinates (e.g. 180x320 space). The line is
 * drawn on the virtual grid and the label is kept inside the screen.
 */
export const LeaderCallout: React.FC<{
  from: { x: number; y: number };
  to: { x: number; y: number };
  label: string;
  at?: number;
  until?: number;
  color?: string;
  canvasWidth?: number;
  canvasHeight?: number;
}> = ({ from, to, label, at = 0, until, color = "#FFFFFF", canvasWidth, canvasHeight }) => {
  const frame = useCurrentFrame();
  const { w, h, scale } = usePixelSize(canvasWidth, canvasHeight);
  const ref = React.useRef<HTMLCanvasElement>(null);
  const visible = frame >= at && (until === undefined || frame <= until);
  const k = Math.min(3, Math.floor((frame - at) / 2) + 1) / 3;
  React.useLayoutEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    if (!visible) return;
    const ex = from.x + (to.x - from.x) * k;
    const ey = from.y + (to.y - from.y) * k;
    drawPixelLine(ctx, from.x + 1, from.y + 1, ex + 1, ey + 1, PIXEL_INK);
    drawPixelLine(ctx, from.x, from.y, ex, ey, color);
    ctx.fillStyle = PIXEL_INK;
    ctx.fillRect(Math.round(from.x) - 2, Math.round(from.y) - 2, 5, 5);
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(from.x) - 1, Math.round(from.y) - 1, 3, 3);
  });
  if (!visible) return null;
  const text = label.toUpperCase();
  const lw = measurePixelText(text) + 2;
  const leftSide = to.x < from.x;
  const lx = Math.max(2, Math.min(w - lw - 2, leftSide ? to.x - lw - 3 : to.x + 3));
  return (
    <>
      <canvas
        ref={ref}
        width={w}
        height={h}
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", imageRendering: "pixelated", pointerEvents: "none" }}
      />
      {k >= 1 ? (
        <PixelText
          text={text}
          color={color}
          outline={PIXEL_INK}
          style={{ position: "absolute", left: Math.round(lx * scale), top: Math.round((to.y - 5) * scale), pointerEvents: "none" }}
        />
      ) : null}
    </>
  );
};
