import React, { createContext, useContext } from "react";
import { AbsoluteFill, Easing, interpolate, random, spring, useCurrentFrame, useVideoConfig } from "remotion";
import {
  arrowStrokes,
  ellipseStroke,
  partial,
  polyLength,
  rectStrokes,
  roughen,
  SKETCH,
  sketchColor,
  toPath,
  type SPt,
} from "./sketchGeo";
import { loadPatrickHand } from "./patrickHandFont";

// Register the embedded handwriting font as soon as the sketch module loads (see patrickHandFont.ts).
loadPatrickHand();

/** Handwriting stack. "Patrick Hand" is embedded in the kit and registered above; the rest are fallbacks. */
export const SKETCH_FONT = "'Patrick Hand', 'Caveat', 'Kalam', 'Comic Neue', 'Comic Sans MS', 'Segoe Print', cursive";

export type SketchBoard = "whiteboard" | "notebook" | "chalk" | "kraft";

interface SketchCtx {
  ink: string;
  board: SketchBoard;
}
const Ctx = createContext<SketchCtx>({ ink: SKETCH.ink, board: "whiteboard" });
export const useSketch = () => useContext(Ctx);

/* ------------------------------------------------------------------ */
/* Stage                                                              */
/* ------------------------------------------------------------------ */

export interface SketchStageProps {
  board?: SketchBoard;
  /** Default ink for every stroke inside (auto: dark on boards, chalk-white on chalk). */
  ink?: string;
  /** SVG content in a viewBox the size of the video. */
  children?: React.ReactNode;
  /** HTML overlays above the board (captions...). */
  overlay?: React.ReactNode;
}

const BOARD_BG: Record<SketchBoard, string> = {
  whiteboard: SKETCH.board,
  notebook: SKETCH.notebook,
  chalk: SKETCH.chalk,
  kraft: SKETCH.kraft,
};

export const SketchStage: React.FC<SketchStageProps> = ({ board = "whiteboard", ink, children, overlay }) => {
  const { width, height } = useVideoConfig();
  const defaultInk = ink ?? (board === "chalk" ? SKETCH.chalkInk : SKETCH.ink);
  const unit = Math.min(width, height);
  return (
    <Ctx.Provider value={{ ink: sketchColor(defaultInk), board }}>
      <AbsoluteFill style={{ background: BOARD_BG[board], overflow: "hidden" }}>
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: "absolute", inset: 0 }}>
          <defs>
            <filter id="sketch-smudge"><feGaussianBlur stdDeviation={unit * 0.03} /></filter>
            <filter id="sketch-chalk">
              <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves={2} seed={4} result="n" />
              <feDisplacementMap in="SourceGraphic" in2="n" scale="3" />
            </filter>
          </defs>
          {/* board surface */}
          {board === "whiteboard" &&
            Array.from({ length: 5 }, (_, i) => (
              <ellipse key={i} filter="url(#sketch-smudge)" fill="#9AA3AE" opacity={0.07}
                cx={random(`wb-x-${i}`) * width} cy={random(`wb-y-${i}`) * height}
                rx={unit * (0.12 + random(`wb-r-${i}`) * 0.15)} ry={unit * 0.05} />
            ))}
          {board === "notebook" && (
            <g>
              {Array.from({ length: Math.ceil(height / 56) }, (_, i) => (
                <line key={i} x1={0} x2={width} y1={110 + i * 56} y2={110 + i * 56} stroke="#9DC3E6" strokeWidth={2} opacity={0.6} />
              ))}
              <line x1={width * 0.09} x2={width * 0.09} y1={0} y2={height} stroke="#E88A8A" strokeWidth={3} opacity={0.7} />
            </g>
          )}
          {board === "chalk" &&
            Array.from({ length: 7 }, (_, i) => (
              <ellipse key={i} filter="url(#sketch-smudge)" fill="#FFFFFF" opacity={0.05}
                cx={random(`ch-x-${i}`) * width} cy={random(`ch-y-${i}`) * height}
                rx={unit * (0.15 + random(`ch-r-${i}`) * 0.2)} ry={unit * 0.06} />
            ))}
          {children}
        </svg>
        {/* soft light falloff so the board is not a flat digital white */}
        <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 40%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.12) 100%)", pointerEvents: "none" }} />
        {overlay}
      </AbsoluteFill>
    </Ctx.Provider>
  );
};

/* ------------------------------------------------------------------ */
/* Marker pen                                                         */
/* ------------------------------------------------------------------ */

/** A marker held by an invisible hand, tip at (x, y). */
export const MarkerPen: React.FC<{ x: number; y: number; color?: string; size?: number; angle?: number }> = ({
  x, y, color, size = 1, angle = 0,
}) => {
  const { ink } = useSketch();
  const cap = color ? sketchColor(color) : ink;
  // Pen leans to the lower right, wiggles slightly with the stroke direction.
  const tilt = 28 + Math.sin(angle) * 6;
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt}) scale(${size})`}>
      <ellipse cx={14} cy={150} rx={34} ry={14} fill="rgba(0,0,0,0.12)" transform="rotate(-28)" />
      <polygon points="0,0 -7,-20 7,-20" fill={cap} />
      <rect x={-13} y={-58} width={26} height={40} rx={4} fill="#ECEFF3" stroke="#2A2F38" strokeWidth={2} />
      <rect x={-15} y={-190} width={30} height={136} rx={10} fill="#F7F8FA" stroke="#2A2F38" strokeWidth={2} />
      <rect x={-15} y={-150} width={30} height={34} fill={cap} />
      <rect x={-17} y={-214} width={34} height={30} rx={8} fill={cap} />
    </g>
  );
};

/* ------------------------------------------------------------------ */
/* Strokes                                                            */
/* ------------------------------------------------------------------ */

export interface SketchStrokesProps {
  /** One or more raw polylines, drawn one after another. */
  strokes: SPt[][];
  seed: string;
  /** Start frame and how long the whole drawing takes. */
  at?: number;
  dur?: number;
  color?: string;
  width?: number;
  /** Hand wobble in px (0 = ruler-straight). */
  wobble?: number;
  /** Show a marker following the tip while drawing. */
  pen?: boolean;
  /** Fade out from this frame (wipe-off). */
  eraseAt?: number;
  opacity?: number;
}

/** Draw-on strokes in sequence; time per stroke is proportional to its length. */
export const SketchStrokes: React.FC<SketchStrokesProps> = ({
  strokes, seed, at = 0, dur = 24, color, width = 7, wobble = 2.2, pen = false, eraseAt, opacity = 1,
}) => {
  const frame = useCurrentFrame();
  const { ink, board } = useSketch();
  if (frame < at) return null;
  const c = color ? sketchColor(color) : ink;
  const rough = strokes.map((s, i) => roughen(s, `${seed}-${i}`, wobble));
  const lens = rough.map(polyLength);
  const total = lens.reduce((a, b) => a + b, 0) || 1;
  const p = interpolate(frame, [at, at + Math.max(1, dur)], [0, 1], {
    extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.quad),
  });
  const fade = eraseAt === undefined ? 1 : interpolate(frame, [eraseAt, eraseAt + 8], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  if (fade <= 0) return null;

  let acc = 0;
  let tip: { tip: SPt; angle: number } | null = null;
  const paths = rough.map((s, i) => {
    const start = acc / total;
    acc += lens[i];
    const end = acc / total;
    const local = p <= start ? 0 : p >= end ? 1 : (p - start) / (end - start);
    if (local <= 0) return null;
    const part = partial(s, local);
    if (local < 1) tip = part;
    const d = toPath(part.pts);
    return (
      <g key={i}>
        <path d={d} fill="none" stroke={c} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
        {/* marker ink pools a little darker along one edge */}
        <path d={d} fill="none" stroke={c} strokeWidth={width * 0.35} strokeLinecap="round" opacity={0.35} transform={`translate(${width * 0.18} ${width * 0.12})`} />
      </g>
    );
  });
  const t = tip as { tip: SPt; angle: number } | null;
  return (
    <g opacity={opacity * fade} filter={board === "chalk" ? "url(#sketch-chalk)" : undefined}>
      {paths}
      {pen && t && <MarkerPen x={t.tip[0]} y={t.tip[1]} color={color} angle={t.angle} />}
    </g>
  );
};

type Timed = Omit<SketchStrokesProps, "strokes" | "seed"> & { seed?: string };

export const SketchLine: React.FC<Timed & { from: SPt; to: SPt }> = ({ from, to, seed = "line", ...rest }) => (
  <SketchStrokes strokes={[[from, to]]} seed={seed} {...rest} />
);

export const SketchRect: React.FC<Timed & { x: number; y: number; w: number; h: number }> = ({ x, y, w, h, seed = "rect", ...rest }) => (
  <SketchStrokes strokes={rectStrokes(x, y, w, h)} seed={seed} dur={30} {...rest} />
);

export const SketchCircle: React.FC<Timed & { cx: number; cy: number; rx: number; ry?: number }> = ({ cx, cy, rx, ry, seed = "circle", ...rest }) => (
  <SketchStrokes strokes={[ellipseStroke(cx, cy, rx, ry ?? rx, seed)]} seed={seed} dur={22} {...rest} />
);

export const SketchArrow: React.FC<Timed & { from: SPt; to: SPt; bend?: number; head?: number }> = ({ from, to, bend = 40, head = 26, seed = "arrow", ...rest }) => (
  <SketchStrokes strokes={arrowStrokes(from, to, bend, head)} seed={seed} dur={20} {...rest} />
);

/** Quick double underline under a word. */
export const SketchUnderline: React.FC<Timed & { x: number; y: number; w: number; double?: boolean }> = ({ x, y, w, double = true, seed = "under", ...rest }) => (
  <SketchStrokes
    strokes={double ? [[[x, y], [x + w, y - 4]], [[x + w * 0.08, y + 14], [x + w * 0.95, y + 10]]] : [[[x, y], [x + w, y - 4]]]}
    seed={seed} dur={12} {...rest} />
);

export const SketchCheck: React.FC<Timed & { x: number; y: number; size?: number }> = ({ x, y, size = 80, seed = "check", color = "green", ...rest }) => (
  <SketchStrokes strokes={[[[x - size * 0.5, y], [x - size * 0.15, y + size * 0.4], [x + size * 0.55, y - size * 0.5]]]} seed={seed} dur={10} color={color} width={10} {...rest} />
);

export const SketchCross: React.FC<Timed & { x: number; y: number; size?: number }> = ({ x, y, size = 80, seed = "cross", color = "red", ...rest }) => (
  <SketchStrokes strokes={[[[x - size / 2, y - size / 2], [x + size / 2, y + size / 2]], [[x + size / 2, y - size / 2], [x - size / 2, y + size / 2]]]} seed={seed} dur={12} color={color} width={10} {...rest} />
);

/** Doodled star (burst for "penting!"). */
export const SketchStar: React.FC<Timed & { cx: number; cy: number; r?: number }> = ({ cx, cy, r = 50, seed = "star", ...rest }) => {
  const pts: SPt[] = Array.from({ length: 11 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.42 : r;
    return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr];
  });
  return <SketchStrokes strokes={[pts]} seed={seed} dur={16} {...rest} />;
};

/** Stick person doodle (head, body, arms, legs) drawn in order. y = feet. */
export const SketchPerson: React.FC<Timed & { x: number; y: number; h?: number; arms?: "down" | "up" | "point" }> = ({
  x, y, h = 220, arms = "down", seed = "person", ...rest
}) => {
  const head = h * 0.13;
  const neckY = y - h + head * 2;
  const hipY = y - h * 0.42;
  const armY = neckY + h * 0.1;
  const armL: SPt = arms === "up" ? [x - h * 0.22, neckY - h * 0.12] : [x - h * 0.2, armY + h * 0.2];
  const armR: SPt = arms === "up" ? [x + h * 0.22, neckY - h * 0.12] : arms === "point" ? [x + h * 0.32, armY - h * 0.02] : [x + h * 0.2, armY + h * 0.2];
  return (
    <SketchStrokes
      seed={seed}
      dur={30}
      strokes={[
        ellipseStroke(x, neckY - head, head * 0.9, head, `${seed}-h`, 0.08),
        [[x, neckY], [x, hipY]],
        [armL, [x, armY], armR],
        [[x - h * 0.16, y], [x, hipY], [x + h * 0.16, y]],
      ]}
      {...rest}
    />
  );
};

/* ------------------------------------------------------------------ */
/* Text + highlighter                                                 */
/* ------------------------------------------------------------------ */

export interface SketchTextProps {
  text: string;
  x: number;
  y: number;
  size?: number;
  color?: string;
  align?: "left" | "center";
  at?: number;
  /** Frames per character while writing (default 1.6). */
  speed?: number;
  pen?: boolean;
  /** Slight tilt in degrees (handwriting is never level). */
  tilt?: number;
  weight?: number;
}

/** Handwritten text that is written on left to right, with the pen riding the edge. */
export const SketchText: React.FC<SketchTextProps> = ({
  text, x, y, size = 72, color, align = "left", at = 0, speed = 1.6, pen = false, tilt = -1.2, weight = 700,
}) => {
  const frame = useCurrentFrame();
  const { ink, board } = useSketch();
  if (frame < at) return null;
  const c = color ? sketchColor(color) : ink;
  // Rough width guess (handwriting fonts run ~0.5em/char, uppercase and fallbacks wider).
  // It only drives the reveal and centering; once written, the clip is dropped so a
  // wider fallback font is never cut off.
  const estW = text.length * size * (text === text.toUpperCase() ? 0.66 : 0.52);
  const x0 = align === "center" ? x - estW / 2 : x;
  const dur = Math.max(4, text.length * speed);
  const p = interpolate(frame, [at, at + dur], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const id = `sk-clip-${Math.round(x)}-${Math.round(y)}-${text.length}`;
  const edge = x0 + estW * p;
  const bobY = y - size * 0.3 + Math.sin(frame * 1.7) * size * 0.12;
  return (
    <g transform={`rotate(${tilt} ${x0} ${y})`} filter={board === "chalk" ? "url(#sketch-chalk)" : undefined}>
      <clipPath id={id}>
        <rect x={x0 - size} y={y - size * 1.4} width={estW * p * 1.15 + size} height={size * 2} />
      </clipPath>
      <text x={x0} y={y} fontFamily={SKETCH_FONT} fontSize={size} fontWeight={weight} fill={c} clipPath={p < 1 ? `url(#${id})` : undefined}>
        {text}
      </text>
      {pen && p < 1 && <MarkerPen x={edge} y={bobY} color={color} />}
    </g>
  );
};

/** Highlighter swipe behind a word/line (draw it before the text). */
export const SketchHighlight: React.FC<{ x: number; y: number; w: number; h?: number; color?: string; at?: number; dur?: number; seed?: string }> = ({
  x, y, w, h = 56, color = "highlight", at = 0, dur = 10, seed = "hl",
}) => {
  const frame = useCurrentFrame();
  if (frame < at) return null;
  const p = interpolate(frame, [at, at + dur], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  const skew = (random(`${seed}-sk`) - 0.5) * 6;
  const ww = w * p;
  return (
    <path
      d={`M${x},${y - h / 2 + skew} L${x + ww},${y - h / 2} L${x + ww - 6},${y + h / 2} L${x + 4},${y + h / 2 + skew * 0.5} Z`}
      fill={sketchColor(color)}
      opacity={0.75}
      style={{ mixBlendMode: "multiply" }}
    />
  );
};

/* ------------------------------------------------------------------ */
/* Doodle bar chart                                                   */
/* ------------------------------------------------------------------ */

export interface SketchBarsProps {
  x: number;
  /** Baseline y. */
  y: number;
  w: number;
  h: number;
  values: number[];
  labels?: string[];
  colors?: string[];
  at?: number;
  /** Frames between bars. */
  stagger?: number;
  max?: number;
}

/** Axes are drawn, then each bar is hatched in (like shading with a marker). */
export const SketchBars: React.FC<SketchBarsProps> = ({
  x, y, w, h, values, labels = [], colors = ["blue", "orange", "green", "red"], at = 0, stagger = 10, max,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const top = max ?? Math.max(...values, 1);
  const slot = w / values.length;
  const bw = slot * 0.55;
  return (
    <g>
      <SketchStrokes seed="bars-axes" at={at} dur={16} strokes={[[[x, y - h - 20], [x, y], [x + w + 20, y]]]} />
      {values.map((v, i) => {
        const start = at + 16 + i * stagger;
        const grow = frame < start ? 0 : spring({ frame: frame - start, fps, config: { damping: 16, stiffness: 120 } });
        const bh = (v / top) * h * grow;
        const bx = x + slot * i + (slot - bw) / 2;
        const hatch: SPt[][] = [];
        for (let k = 0; k < bh; k += 14) hatch.push([[bx + 4, y - k], [bx + bw - 4, y - k - 10]]);
        return (
          <g key={i}>
            {bh > 2 && <SketchStrokes seed={`bar-${i}`} at={start} dur={1} strokes={rectStrokes(bx, y - bh, bw, bh, 4)} color={colors[i % colors.length]} width={6} wobble={1.2} />}
            {hatch.length > 0 && <SketchStrokes seed={`hatch-${i}`} at={start} dur={1} strokes={hatch} color={colors[i % colors.length]} width={4} wobble={0.8} opacity={0.55} />}
            {labels[i] && frame >= start && (
              <SketchText text={labels[i]} x={bx + bw / 2} y={y + 56} size={40} align="center" at={start} speed={0.8} tilt={0} />
            )}
          </g>
        );
      })}
    </g>
  );
};
