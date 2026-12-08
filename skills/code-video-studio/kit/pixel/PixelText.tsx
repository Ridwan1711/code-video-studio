/**
 * <PixelText> — the built-in bitmap font as an HTML element, for overlays
 * that live outside the pixel canvas. `unit` = output px per font pixel
 * (default: one virtual pixel, e.g. 6 at 1080x1920 / 4 at 720x1280).
 */
import React, { useLayoutEffect, useRef } from "react";
import { PIXEL_FONT_HEIGHT, drawPixelText, measurePixelText, PixelTextOptions } from "./font";
import { usePixelSize } from "./PixelStage";

export const PixelText: React.FC<
  {
    text: string;
    unit?: number;
    style?: React.CSSProperties;
  } & Omit<PixelTextOptions, "scale">
> = ({ text, unit, style, ...opts }) => {
  const { scale } = usePixelSize();
  const u = Math.max(1, Math.round(unit ?? scale));
  const ref = useRef<HTMLCanvasElement>(null);
  const lines = text.split("\n");
  const leading = opts.leading ?? 2;
  const pad = opts.outline ? 1 : opts.shadow ? 1 : 0;
  const w = Math.max(1, ...lines.map((l) => measurePixelText(l, { spacing: opts.spacing }))) + pad * 2;
  const h = lines.length * (PIXEL_FONT_HEIGHT + leading) - leading + pad * 2;

  useLayoutEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    const x = opts.align === "center" ? w / 2 : opts.align === "right" ? w - pad : pad;
    drawPixelText(ctx, text, x, pad, { ...opts, scale: 1 });
  });

  return (
    <canvas
      ref={ref}
      width={w}
      height={h}
      style={{ width: w * u, height: h * u, imageRendering: "pixelated", display: "block", ...style }}
    />
  );
};
