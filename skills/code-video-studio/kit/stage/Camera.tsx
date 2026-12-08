/**
 * <Camera> — deterministic zoom / pan / shake for everything inside it.
 *
 *   <Camera keys={[
 *     { at: cue("Budi"), zoom: 1.35, x: 420, y: 520 },   // punch in on Budi
 *     { at: cue("Budi") + 45, zoom: 1 },                   // back out (x/y return to center)
 *   ]} shakes={[{ at: cue("APPROVED") }]}>
 *     <Stage>...</Stage>
 *   </Camera>
 *
 * x / y are the stage point the camera looks at. Each key starts moving at
 * `at` and arrives `dur` frames later (default 15); values carry forward.
 */
import React, { createContext, useContext } from "react";
import { AbsoluteFill, Easing, useCurrentFrame, useVideoConfig } from "remotion";
import { useBeatsOptional } from "../core/beats";
import { clamp01, shakeAt } from "../core/motion";
import { useSceneOptional } from "../core/timeline";

export interface CamKey {
  at: number;
  zoom?: number;
  x?: number;
  y?: number;
  dur?: number;
  ease?: (t: number) => number;
}

export interface CamShake {
  at: number;
  duration?: number;
  intensity?: number;
}

interface CamState {
  zoom: number;
  x: number;
  y: number;
}

function evalCam(keys: CamKey[], frame: number, init: CamState): CamState {
  let cur = init;
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (frame < k.at) break;
    const from = i === 0 ? init : evalCam(keys.slice(0, i), k.at, init);
    // Zooming back to 1 without x/y returns to center; otherwise carry forward.
    const backToWide = k.zoom === 1 && k.x === undefined && k.y === undefined;
    const target: CamState = {
      zoom: k.zoom ?? from.zoom,
      x: k.x ?? (backToWide ? init.x : from.x),
      y: k.y ?? (backToWide ? init.y : from.y),
    };
    const dur = k.dur ?? 15;
    const t = dur <= 0 ? 1 : clamp01((frame - k.at) / dur);
    const e = (k.ease ?? Easing.inOut(Easing.cubic))(t);
    cur = {
      zoom: from.zoom + (target.zoom - from.zoom) * e,
      x: from.x + (target.x - from.x) * e,
      y: from.y + (target.y - from.y) * e,
    };
  }
  return cur;
}

interface CamView {
  zoom: number;
  fx: number;
  fy: number;
  W: number;
  H: number;
}

const CamCtx = createContext<CamView | null>(null);

export const Camera: React.FC<{
  keys?: CamKey[];
  shakes?: CamShake[];
  /** Keep the frame edges inside the stage when zoomed in (default true). */
  clampEdges?: boolean;
  /**
   * 2.5D: do not transform children as one flat picture; instead every
   * <Depth z> layer inside moves by its own amount (z < 1 far / slow,
   * z = 1 the action plane, z > 1 foreground / fast).
   */
  parallax?: boolean;
  /** Slow "breathing" push-in + pan across the scene (0 = off, 1 = default). */
  drift?: number;
  children: React.ReactNode;
}> = ({ keys = [], shakes = [], clampEdges = true, parallax = false, drift = 0, children }) => {
  const frame = useCurrentFrame();
  const { width: W, height: H } = useVideoConfig();
  const sceneCtx = useSceneOptional();
  const sorted = [...keys].sort((a, b) => a.at - b.at);
  let cam = evalCam(sorted, frame, { zoom: 1, x: W / 2, y: H / 2 });
  if (drift > 0) {
    const dur = sceneCtx?.scene.durationFrames ?? 300;
    const p = clamp01(frame / Math.max(1, dur));
    const dir = (sceneCtx?.index ?? 0) % 2 ? -1 : 1;
    cam = { zoom: cam.zoom * (1 + 0.05 * drift * p), x: cam.x + dir * W * 0.022 * drift * (p - 0.5), y: cam.y };
  }
  const z = Math.max(0.1, cam.zoom);
  let tx = W / 2 - cam.x * z;
  let ty = H / 2 - cam.y * z;
  if (clampEdges && z >= 1) {
    tx = Math.min(0, Math.max(W - W * z, tx));
    ty = Math.min(0, Math.max(H - H * z, ty));
  }
  let sx = 0;
  let sy = 0;
  shakes.forEach((s, i) => {
    const o = shakeAt(frame, s.at, s.duration ?? 12, s.intensity ?? 14, i);
    sx += o.x;
    sy += o.y;
  });
  if (parallax) {
    const view: CamView = { zoom: z, fx: (W / 2 - tx) / z, fy: (H / 2 - ty) / z, W, H };
    return (
      <CamCtx.Provider value={view}>
        <AbsoluteFill style={{ transform: `translate(${sx}px, ${sy}px)` }}>{children}</AbsoluteFill>
      </CamCtx.Provider>
    );
  }
  return (
    <AbsoluteFill
      style={{
        transform: `translate(${tx + sx}px, ${ty + sy}px) scale(${z})`,
        transformOrigin: "0 0",
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

/**
 * A parallax layer (SVG group) inside <Camera parallax>. z = how much it
 * follows the camera: 0.2 sky, 0.5 far buildings, 1 characters & floor,
 * 1.2 foreground props. Outside a parallax camera it is a plain <g>.
 */
export const Depth: React.FC<{ z?: number; children: React.ReactNode }> = ({ z = 1, children }) => {
  const v = useContext(CamCtx);
  if (!v) return <g>{children}</g>;
  const zk = 1 + (v.zoom - 1) * z;
  const cx = v.W / 2;
  const cy = v.H / 2;
  const fx = cx + (v.fx - cx) * z;
  const fy = cy + (v.fy - cy) * z;
  return <g transform={`translate(${cx} ${cy}) scale(${zk}) translate(${-fx} ${-fy})`}>{children}</g>;
};

/** Two keys for a quick punch-in that returns after `hold` frames. */
export const punchIn = (at: number, x: number, y: number, zoom = 1.35, hold = 45): CamKey[] => [
  { at, zoom, x, y, dur: 12, ease: Easing.out(Easing.cubic) },
  { at: at + hold, zoom: 1, dur: 15 },
];

/**
 * Camera driven by storyboard beats ({ "camera": {...} }, { "shake": true })
 * plus any extra keys you pass. `focus` maps element ids to stage points.
 */
export const SceneCamera: React.FC<{
  focus?: Record<string, { x: number; y: number }>;
  keys?: CamKey[];
  shakes?: CamShake[];
  parallax?: boolean;
  drift?: number;
  children: React.ReactNode;
}> = ({ focus, keys = [], shakes = [], parallax, drift, children }) => {
  const beats = useBeatsOptional();
  const k = [...keys, ...(beats ? beats.cameraKeys(focus) : [])];
  const s = [...shakes, ...(beats ? beats.shakes() : [])];
  return (
    <Camera keys={k} shakes={s} parallax={parallax} drift={drift}>
      {children}
    </Camera>
  );
};
