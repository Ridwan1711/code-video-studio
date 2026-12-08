/**
 * Full-stage backgrounds & set pieces (SVG, inside <Stage>).
 */
import React from "react";
import { useCurrentFrame } from "remotion";
import { pickPlace, Place, PlaceProps } from "../core/Place";
import { rand, tween } from "../core/motion";
import { INK } from "../core/theme";
import { useStage, useSvgId } from "../stage/Stage";

/** Rotating radial rays (hook cards, chapter cards, totals, CTA). */
export const Sunburst: React.FC<{
  colorA: string;
  colorB: string;
  rays?: number;
  /** Degrees per frame. */
  speed?: number;
  cx?: number;
  cy?: number;
}> = ({ colorA, colorB, rays = 24, speed = 0.28, cx, cy }) => {
  const frame = useCurrentFrame();
  const { W, H } = useStage();
  const x0 = cx ?? W / 2;
  const y0 = cy ?? H / 2;
  const r = Math.hypot(W, H);
  const wedges: React.ReactNode[] = [];
  for (let i = 0; i < rays; i++) {
    const a1 = (i / rays) * Math.PI * 2;
    const a2 = ((i + 0.5) / rays) * Math.PI * 2;
    wedges.push(
      <polygon
        key={i}
        points={`${x0},${y0} ${x0 + Math.cos(a1) * r},${y0 + Math.sin(a1) * r} ${x0 + Math.cos(a2) * r},${y0 + Math.sin(a2) * r}`}
        fill={colorB}
      />
    );
  }
  return (
    <g>
      <rect x={0} y={0} width={W} height={H} fill={colorA} />
      <g transform={`rotate(${frame * speed} ${x0} ${y0})`}>{wedges}</g>
    </g>
  );
};

/** Floor band from y to the bottom of the stage. */
export const Ground: React.FC<{ y: number; color?: string; line?: boolean }> = ({ y, color = "#D6B98C", line = true }) => {
  const { W, H } = useStage();
  return (
    <rect
      x={-10}
      y={y}
      width={W + 20}
      height={H - y + 10}
      fill={color}
      stroke={line ? INK : "none"}
      strokeWidth={6}
    />
  );
};

/** Sidewalk + asphalt road with lane dashes. `y` = top of the sidewalk. */
export const Street: React.FC<{ y: number; sidewalk?: string; road?: string; dashes?: boolean; scroll?: number }> = ({
  y,
  sidewalk = "#E2E8F0",
  road = "#475569",
  dashes = true,
  scroll = 0,
}) => {
  const frame = useCurrentFrame();
  const { W, H } = useStage();
  const roadY = y + 110;
  const laneY = roadY + (H - roadY) * 0.48;
  return (
    <g>
      <rect x={-10} y={y} width={W + 20} height={110} fill={sidewalk} stroke={INK} strokeWidth={6} />
      <rect x={-10} y={roadY} width={W + 20} height={H - roadY + 10} fill={road} stroke={INK} strokeWidth={6} />
      {dashes ? (
        <line
          x1={-200}
          y1={laneY}
          x2={W + 200}
          y2={laneY}
          stroke="#FACC15"
          strokeWidth={14}
          strokeDasharray="160 120"
          strokeDashoffset={-frame * scroll}
        />
      ) : null}
    </g>
  );
};

/** Deterministic city skyline standing on baseY. */
export const Skyline: React.FC<{
  baseY: number;
  colors?: string[];
  seed?: number;
  count?: number;
  minH?: number;
  maxH?: number;
  windows?: boolean;
}> = ({ baseY, colors = ["#CBD5E1", "#94A3B8", "#E2E8F0"], seed = 1, count = 9, minH = 180, maxH = 420, windows = true }) => {
  const { W } = useStage();
  const slot = W / count;
  return (
    <g>
      {Array.from({ length: count }).map((_, i) => {
        const w = slot * rand(`sw${seed}-${i}`, 0.62, 0.92);
        const h = rand(`sh${seed}-${i}`, minH, maxH);
        const x = i * slot + (slot - w) / 2;
        const fill = colors[i % colors.length];
        const cols = Math.max(2, Math.floor(w / 46));
        const rows = Math.max(2, Math.floor(h / 70));
        return (
          <g key={i}>
            <rect x={x} y={baseY - h} width={w} height={h} fill={fill} stroke={INK} strokeWidth={5} />
            {windows
              ? Array.from({ length: rows * cols }).map((__, k) => {
                  const cx = k % cols;
                  const cy = Math.floor(k / cols);
                  const lit = rand(`lit${seed}-${i}-${k}`) > 0.45;
                  return (
                    <rect
                      key={k}
                      x={x + 14 + cx * ((w - 28) / cols)}
                      y={baseY - h + 20 + cy * 64}
                      width={Math.max(10, (w - 28) / cols - 14)}
                      height={30}
                      rx={4}
                      fill={lit ? "#FEF9C3" : "#F1F5F9"}
                      opacity={0.85}
                    />
                  );
                })
              : null}
          </g>
        );
      })}
    </g>
  );
};

export const Sun: React.FC<PlaceProps & { r?: number; color?: string; rays?: boolean }> = (p) => {
  const frame = useCurrentFrame();
  const r = p.r ?? 85;
  return (
    <Place {...pickPlace(p)}>
      {p.rays !== false ? (
        <g transform={`rotate(${frame * 0.4})`}>
          {Array.from({ length: 12 }).map((_, i) => (
            <line
              key={i}
              x1={0}
              y1={-r - 16}
              x2={0}
              y2={-r - 44}
              transform={`rotate(${i * 30})`}
              stroke={p.color ?? "#FACC15"}
              strokeWidth={10}
              strokeLinecap="round"
            />
          ))}
        </g>
      ) : null}
      <circle cx={0} cy={0} r={r} fill={p.color ?? "#FACC15"} stroke={INK} strokeWidth={7} />
    </Place>
  );
};

/** Puffy cloud; `drift` = px per frame horizontal movement. */
export const Cloud: React.FC<PlaceProps & { drift?: number; color?: string }> = (p) => {
  const frame = useCurrentFrame();
  const dx = (p.drift ?? 0) * frame;
  return (
    <Place {...pickPlace(p)}>
      <g transform={`translate(${dx} 0)`} fill={p.color ?? "#FFFFFF"} stroke={INK} strokeWidth={5}>
        <path d="M -110 30 Q -130 -10 -80 -20 Q -70 -70 -10 -60 Q 30 -95 70 -50 Q 125 -50 115 0 Q 140 30 100 34 Z" />
      </g>
    </Place>
  );
};

/** Heavenly / spotlight beam: trapezoid from the top of the stage to bottomY. */
export const LightBeam: React.FC<{
  x: number;
  bottomY: number;
  topWidth?: number;
  bottomWidth?: number;
  color?: string;
  opacity?: number;
  at?: number;
}> = ({ x, bottomY, topWidth = 440, bottomWidth = 840, color = "#FDE047", opacity = 0.4, at = 0 }) => {
  const frame = useCurrentFrame();
  const o = tween(frame, [at, at + 30], [0, opacity]);
  return (
    <polygon
      points={`${x - topWidth / 2},0 ${x + topWidth / 2},0 ${x + bottomWidth / 2},${bottomY} ${x - bottomWidth / 2},${bottomY}`}
      fill={color}
      opacity={o}
    />
  );
};

/** Interior: wall + baseboard + floor, optional window and wall frame. */
export const Room: React.FC<{
  floorY: number;
  wall?: string;
  floor?: string;
  window?: boolean | { x: number; y: number };
  picture?: boolean | { x: number; y: number };
  /** For parallax: draw only the back wall ("back") or only the floor ("floor"). */
  part?: "all" | "back" | "floor";
}> = ({ floorY, wall = "#F6EFE2", floor = "#D6B98C", window = true, picture = false, part = "all" }) => {
  const { W, H } = useStage();
  const skyId = useSvgId("win");
  const win = window === true ? { x: W * 0.72, y: floorY * 0.32 } : window || null;
  const pic = picture === true ? { x: W * 0.28, y: floorY * 0.35 } : picture || null;
  const back = part !== "floor";
  const front = part !== "back";
  return (
    <g>
      {back ? <rect x={-40} y={-40} width={W + 80} height={(part === "back" ? H : floorY) + 40} fill={wall} /> : null}
      {front ? (
        <>
          <rect x={-60} y={floorY - 18} width={W + 120} height={18} fill="#FFFFFF" stroke={INK} strokeWidth={4} />
          <rect x={-60} y={floorY} width={W + 120} height={H - floorY + 60} fill={floor} stroke={INK} strokeWidth={6} />
        </>
      ) : null}
      {back && win ? (
        <g transform={`translate(${win.x} ${win.y})`}>
          <defs>
            <linearGradient id={skyId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7DD3FC" />
              <stop offset="100%" stopColor="#E0F2FE" />
            </linearGradient>
          </defs>
          <rect x={-150} y={-110} width={300} height={220} rx={10} fill={`url(#${skyId})`} stroke={INK} strokeWidth={7} />
          <line x1={0} y1={-110} x2={0} y2={110} stroke={INK} strokeWidth={6} />
          <line x1={-150} y1={0} x2={150} y2={0} stroke={INK} strokeWidth={6} />
        </g>
      ) : null}
      {back && pic ? (
        <g transform={`translate(${pic.x} ${pic.y})`}>
          <rect x={-90} y={-65} width={180} height={130} rx={6} fill="#FDE68A" stroke={INK} strokeWidth={6} />
          <path d="M -70 45 L -20 -10 L 10 20 L 35 0 L 70 45 Z" fill="#86EFAC" stroke={INK} strokeWidth={4} strokeLinejoin="round" />
          <circle cx={40} cy={-30} r={14} fill="#F97316" />
        </g>
      ) : null}
    </g>
  );
};
