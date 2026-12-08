/**
 * <PixelStage> — low-res canvas upscaled with crisp pixels.
 *
 *   <PixelStage draw={(ctx, f, { w, h }) => {
 *     ditherGradient(ctx, 0, 0, w, 200, PIXEL_PALETTES.sunset);
 *     drawPixelChar(ctx, w / 2, 250, "gembel", f, { talking: true });
 *   }} />
 *
 * Virtual size defaults to 180x320 (vertical) or 320x180 (landscape).
 * Render at 1080x1920 for an exact 6x upscale (720x1280 = 4x).
 *
 * Pipeline per frame (all in virtual pixels, so nothing ever blurs):
 *   1. `draw`     -> world canvas (snapped to `palette` when given)
 *   2. `camera`   -> integer zoom (1,2,4,5,10,20 for 180x320) + whole-pixel pan
 *   3. `shakeAt`  -> whole-pixel screen shake (amplitude in virtual px)
 *   4. `mosaic`   -> SNES-style mosaic (enter / exit transitions, mid-scene swaps)
 *   5. `overlay`  -> screen-space HUD drawn last: never zoomed, shaken or mosaicked
 *
 * Never wrap a PixelStage in a CSS scale(): fractional scaling makes pixels
 * blurry and uneven. Use `camera` instead.
 */
import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { useSceneOptional } from "../core/timeline";
import { CameraState, mosaicEnter, mosaicExit, validZoom } from "./camera";
import { bayerFade, Ctx } from "./engine";
import { quantizeCanvas } from "./palette";

export const usePixelSize = (w?: number, h?: number) => {
  const { width, height } = useVideoConfig();
  const vertical = height > width;
  return { w: w ?? (vertical ? 180 : 320), h: h ?? (vertical ? 320 : 180), scale: width / (w ?? (vertical ? 180 : 320)) };
};

export type PixelTransition = "mosaic" | "bayer" | "none";

const makeCanvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};

/** Point-sampled mosaic of the whole canvas, `block` virtual px per cell. */
export function applyMosaic(ctx: Ctx, w: number, h: number, block: number, scratch: HTMLCanvasElement) {
  const b = Math.max(1, Math.round(block));
  if (b <= 1) return;
  const sw = Math.ceil(w / b);
  const sh = Math.ceil(h / b);
  if (scratch.width !== sw || scratch.height !== sh) {
    scratch.width = sw;
    scratch.height = sh;
  }
  const s = scratch.getContext("2d");
  if (!s) return;
  s.imageSmoothingEnabled = false;
  s.clearRect(0, 0, sw, sh);
  s.drawImage(ctx.canvas, 0, 0, sw * b, sh * b, 0, 0, sw, sh);
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(scratch, 0, 0, sw, sh, 0, 0, sw * b, sh * b);
}

export const PixelStage: React.FC<{
  draw: (ctx: Ctx, frame: number, size: { w: number; h: number }) => void;
  width?: number;
  height?: number;
  /** Frames of Bayer-dither fade-in at the start (legacy; ignored when `enter` is set). */
  fadeIn?: number;
  fadeColor?: string;
  /** Entrance transition (default: legacy Bayer `fadeIn`). */
  enter?: PixelTransition;
  enterFrames?: number;
  /** Exit transition over the last `exitFrames` frames of the scene. */
  exit?: PixelTransition;
  exitFrames?: number;
  /** Camera per frame: integer zoom and the world point at the view center. */
  camera?: (frame: number) => CameraState | undefined;
  /** Screen shake amplitude in VIRTUAL px per frame (see impulseShake()). */
  shakeAt?: (frame: number) => number;
  /** Extra mosaic block size per frame (mid-scene world swaps, see mosaicPulse()). */
  mosaic?: (frame: number) => number;
  /** Screen-space layer drawn after camera/shake/mosaic (HUD, dialog, reticles). */
  overlay?: (ctx: Ctx, frame: number, size: { w: number; h: number; camera: Required<CameraState> }) => void;
  /** Palette lock: every world pixel snaps to the nearest of these colors (HUD overlay is not touched). */
  palette?: readonly string[];
  /** Legacy CSS shake in OUTPUT px (prefer shakeAt). */
  shake?: number;
  bg?: string;
  children?: React.ReactNode;
}> = ({
  draw,
  width,
  height,
  fadeIn = 12,
  fadeColor = "#120E1A",
  enter,
  enterFrames = 8,
  exit = "none",
  exitFrames = 6,
  camera,
  shakeAt,
  mosaic,
  overlay,
  palette,
  shake = 0,
  bg = "#120E1A",
  children,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const sceneCtx = useSceneOptional();
  const sceneLen = sceneCtx?.scene.durationFrames ?? durationInFrames;
  const { w, h } = usePixelSize(width, height);
  const ref = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<HTMLCanvasElement | null>(null);
  const scratchRef = useRef<HTMLCanvasElement | null>(null);

  useLayoutEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    if (!worldRef.current || worldRef.current.width !== w || worldRef.current.height !== h) worldRef.current = makeCanvas(w, h);
    if (!scratchRef.current) scratchRef.current = makeCanvas(1, 1);
    const world = worldRef.current;
    const wctx = world.getContext("2d");
    if (!wctx) return;

    // 1. world
    wctx.imageSmoothingEnabled = false;
    wctx.setTransform(1, 0, 0, 1, 0, 0);
    wctx.clearRect(0, 0, w, h);
    draw(wctx, frame, { w, h });
    if (palette?.length) {
      wctx.setTransform(1, 0, 0, 1, 0, 0);
      quantizeCanvas(wctx, w, h, palette);
    }

    // 2. camera (integer zoom, whole-pixel pan, clamped to the world)
    const cam = camera?.(frame) ?? {};
    const zoom = validZoom(cam.zoom ?? 1, w, h);
    const vw = w / zoom;
    const vh = h / zoom;
    const cx = cam.x ?? w / 2;
    const cy = cam.y ?? h / 2;
    const sx = Math.max(0, Math.min(w - vw, Math.round(cx - vw / 2)));
    const sy = Math.max(0, Math.min(h - vh, Math.round(cy - vh / 2)));

    // 3. shake
    const amp = shakeAt?.(frame) ?? 0;
    const ox = amp > 0 ? Math.round(Math.sin(frame * 2.7) * amp) : 0;
    const oy = amp > 0 ? Math.round(Math.cos(frame * 3.3) * amp) : 0;

    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(world, sx, sy, vw, vh, ox, oy, w, h);

    // 4. mosaic: enter, exit and manual pulses combine (largest wins)
    let block = mosaic?.(frame) ?? 1;
    if (enter === "mosaic") block = Math.max(block, mosaicEnter(frame, enterFrames));
    if (exit === "mosaic") block = Math.max(block, mosaicExit(frame, sceneLen, exitFrames));
    if (block > 1) applyMosaic(ctx, w, h, block, scratchRef.current);

    if (enter === "bayer" && frame < enterFrames) bayerFade(ctx, frame / enterFrames, w, h, fadeColor);
    if (enter === undefined && fadeIn > 0 && frame < fadeIn) bayerFade(ctx, frame / fadeIn, w, h, fadeColor);
    if (exit === "bayer" && frame >= sceneLen - exitFrames) bayerFade(ctx, (sceneLen - 1 - frame) / exitFrames, w, h, fadeColor);

    // 5. screen-space overlay
    overlay?.(ctx, frame, { w, h, camera: { zoom, x: sx + vw / 2, y: sy + vh / 2 } });
  }, [frame, draw, w, h, fadeIn, fadeColor, enter, enterFrames, exit, exitFrames, camera, shakeAt, mosaic, overlay, palette, bg, sceneLen]);

  const sx = shake > 0 ? Math.round(Math.sin(frame * 2.5) * shake) : 0;
  const sy = shake > 0 ? Math.round(Math.cos(frame * 3.1) * shake) : 0;

  return (
    <AbsoluteFill style={{ background: bg }}>
      <canvas
        ref={ref}
        width={w}
        height={h}
        style={{
          width: "100%",
          height: "100%",
          imageRendering: "pixelated",
          transform: shake > 0 ? `translate(${sx}px, ${sy}px)` : undefined,
        }}
      />
      {children}
    </AbsoluteFill>
  );
};
