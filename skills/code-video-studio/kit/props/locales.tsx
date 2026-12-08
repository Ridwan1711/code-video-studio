/**
 * Everyday Indonesian locations for story sets: warung, gang komplek, teras rumah, pasar, kamar kos.
 *
 * Each set is drawn in two parts so the parallax camera can split it:
 *   part="back"  -> sky / walls / storefronts (put it at <Depth z≈0.82>)
 *   part="front" -> ground and the small props on it (at <Depth z={1}>, same plane as the actors)
 *   part="all"   -> both (default, for TSX scenes without parallax)
 *
 * Layout rules (any aspect ratio): everything hangs off `floorY` (where the actors' feet are) and the
 * stage width. Tall pieces stay in the band floorY-700..floorY, so cards in the upper half of a 9:16
 * frame keep a calm background, and the middle of the floor is left free for actors.
 *
 * In storyboard JSON: "set": "warung" or { "type": "warung", "sign": "WARUNG MANG UJANG", "floorY": 1400 }.
 */
import React from "react";
import { useCurrentFrame } from "remotion";
import { rand } from "../core/motion";
import { estimateTextWidth } from "../core/text";
import { FONT, INK } from "../core/theme";
import { useStage } from "../stage/Stage";

export type SetPart = "all" | "back" | "front";

interface SetProps {
  floorY: number;
  part?: SetPart;
}

const SW = 6; // outline width

/** Sign text that shrinks to fit its board. */
const SignText: React.FC<{ x: number; y: number; text: string; maxWidth: number; size: number; color?: string }> = ({
  x,
  y,
  text,
  maxWidth,
  size,
  color = INK,
}) => {
  const fs = Math.min(size, (size * maxWidth) / Math.max(1, estimateTextWidth(text, size)));
  return (
    <text
      x={x}
      y={y}
      textAnchor="middle"
      dominantBaseline="central"
      fontFamily={FONT.display}
      fontWeight={900}
      fontSize={fs}
      fill={color}
    >
      {text}
    </text>
  );
};

/** Striped awning with a scalloped edge, spanning x0..x1, top at y, `h` deep. */
const Awning: React.FC<{ x0: number; x1: number; y: number; h: number; colors: [string, string]; stripes?: number }> = ({
  x0,
  x1,
  y,
  h,
  colors,
  stripes = 8,
}) => {
  const w = (x1 - x0) / stripes;
  const lip = h * 0.28;
  return (
    <g>
      {Array.from({ length: stripes }).map((_, i) => (
        <polygon
          key={i}
          points={`${x0 + i * w + w * 0.12},${y} ${x0 + (i + 1) * w - w * 0.12 + 0.5},${y} ${x0 + (i + 1) * w},${y + h} ${x0 + i * w},${y + h}`}
          fill={colors[i % 2]}
        />
      ))}
      <polygon
        points={`${x0 + w * 0.12},${y} ${x1 - w * 0.12},${y} ${x1},${y + h} ${x0},${y + h}`}
        fill="none"
        stroke={INK}
        strokeWidth={SW}
        strokeLinejoin="round"
      />
      {Array.from({ length: stripes }).map((_, i) => (
        <path
          key={i}
          d={`M ${x0 + i * w} ${y + h} q ${w / 2} ${lip * 2} ${w} 0`}
          fill={colors[i % 2]}
          stroke={INK}
          strokeWidth={SW - 1}
        />
      ))}
    </g>
  );
};

/** Small potted plant standing on (x, y). */
const PottedPlant: React.FC<{ x: number; y: number; s?: number; leaf?: string; pot?: string }> = ({
  x,
  y,
  s = 1,
  leaf = "#22C55E",
  pot = "#C2410C",
}) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    {[-38, -14, 12, 36].map((dx, i) => (
      <ellipse
        key={i}
        cx={dx * 0.8}
        cy={-120 - (i % 2) * 24}
        rx={22}
        ry={46}
        transform={`rotate(${dx * 0.7} ${dx * 0.8} ${-120 - (i % 2) * 24})`}
        fill={leaf}
        stroke={INK}
        strokeWidth={4}
      />
    ))}
    <path d="M -46 -76 L 46 -76 L 36 0 L -36 0 Z" fill={pot} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
    <rect x={-52} y={-88} width={104} height={16} rx={4} fill={pot} stroke={INK} strokeWidth={5} />
  </g>
);

/** Ground band with optional paving lines. */
const Floor: React.FC<{ y: number; color: string; tiles?: "none" | "paving" | "checker" | "planks"; light?: string }> = ({
  y,
  color,
  tiles = "none",
  light = "#FFFFFF",
}) => {
  const { W, H } = useStage();
  const rows: React.ReactNode[] = [];
  if (tiles === "paving" || tiles === "planks") {
    const step = tiles === "paving" ? 70 : 54;
    for (let r = 0, yy = y + step; yy < H + 40; r++, yy += step + r * 6) {
      rows.push(<line key={`r${r}`} x1={-80} y1={yy} x2={W + 80} y2={yy} stroke={INK} strokeOpacity={0.18} strokeWidth={4} />);
      if (tiles === "paving") {
        const cols = 7;
        for (let c = 0; c <= cols; c++) {
          const xx = ((c + (r % 2) * 0.5) * (W + 160)) / cols - 80;
          rows.push(
            <line key={`c${r}-${c}`} x1={xx} y1={yy - step - r * 6} x2={xx} y2={yy} stroke={INK} strokeOpacity={0.14} strokeWidth={4} />
          );
        }
      }
    }
  }
  if (tiles === "checker") {
    const size = 120;
    for (let r = 0; y + r * size < H + 40; r++)
      for (let c = -1; c * size < W + 80; c++)
        if ((r + c) % 2 === 0)
          rows.push(<rect key={`t${r}-${c}`} x={c * size + (r % 2) * 0} y={y + r * size} width={size} height={size} fill={light} opacity={0.35} />);
  }
  return (
    <g>
      <rect x={-80} y={y} width={W + 160} height={H - y + 80} fill={color} />
      {rows}
      <line x1={-80} y1={y} x2={W + 80} y2={y} stroke={INK} strokeWidth={SW} />
    </g>
  );
};

/* -------------------------------------------------------------------------------------------- */
/* Warung                                                                                         */
/* -------------------------------------------------------------------------------------------- */

export const Warung: React.FC<
  SetProps & { sign?: string; wall?: string; awning?: [string, string]; floor?: string; sky?: string }
> = ({ floorY, part = "all", sign = "WARUNG", wall = "#D69E5E", awning = ["#EF4444", "#FFF7ED"], floor = "#E7D3B0" }) => {
  const frame = useCurrentFrame();
  const { W } = useStage();
  const x0 = W * 0.06;
  const x1 = W * 0.94;
  const top = floorY - 640;
  const openTop = floorY - 450;
  const openBot = floorY - 190;
  const ox0 = x0 + 50;
  const ox1 = x1 - 50;
  const back = part !== "front";
  const front = part !== "back";
  const jarColors = ["#F59E0B", "#EF4444", "#22C55E", "#3B82F6", "#EC4899", "#A855F7"];
  return (
    <g>
      {back ? (
        <g>
          {/* building */}
          <rect x={x0} y={top} width={x1 - x0} height={floorY - top} fill={wall} stroke={INK} strokeWidth={SW} />
          {Array.from({ length: 7 }).map((_, i) => (
            <line key={i} x1={x0} y1={top + 70 + i * 82} x2={x1} y2={top + 70 + i * 82} stroke={INK} strokeOpacity={0.15} strokeWidth={4} />
          ))}
          {/* sign board on the roof */}
          <rect x={W * 0.18} y={top - 96} width={W * 0.64} height={112} rx={14} fill="#FEF08A" stroke={INK} strokeWidth={SW} />
          <SignText x={W / 2} y={top - 40} text={sign} maxWidth={W * 0.58} size={64} />
          {/* shop opening with shelves */}
          <rect x={ox0} y={openTop} width={ox1 - ox0} height={openBot - openTop} fill="#6B3F1D" stroke={INK} strokeWidth={SW} />
          {[openTop + 95, openTop + 190].map((sy, r) => (
            <g key={r}>
              <rect x={ox0 + 10} y={sy} width={ox1 - ox0 - 20} height={12} fill="#A16207" stroke={INK} strokeWidth={4} />
              {Array.from({ length: 11 }).map((_, i) => {
                const jx = ox0 + 40 + i * ((ox1 - ox0 - 80) / 10);
                const h = 46 + rand(`jar${r}-${i}`, 0, 22);
                return (
                  <g key={i}>
                    <rect x={jx - 16} y={sy - h} width={32} height={h} rx={8} fill="#E0F2FE" fillOpacity={0.85} stroke={INK} strokeWidth={4} />
                    <rect x={jx - 13} y={sy - h * 0.62} width={26} height={h * 0.58} rx={6} fill={jarColors[(i + r * 3) % jarColors.length]} />
                    <rect x={jx - 18} y={sy - h - 10} width={36} height={12} rx={4} fill="#DC2626" stroke={INK} strokeWidth={3} />
                  </g>
                );
              })}
            </g>
          ))}
          {/* renceng sachets hanging from the opening */}
          {Array.from({ length: 6 }).map((_, i) => {
            const sx = ox0 + 70 + i * ((ox1 - ox0 - 140) / 5);
            const swing = Math.sin(frame / 22 + i) * 2.5;
            return (
              <g key={i} transform={`rotate(${swing} ${sx} ${openTop})`}>
                <line x1={sx} y1={openTop} x2={sx} y2={openTop + 150} stroke={INK} strokeWidth={3} />
                {Array.from({ length: 4 }).map((__, k) => (
                  <rect
                    key={k}
                    x={sx - 20}
                    y={openTop + 12 + k * 34}
                    width={40}
                    height={30}
                    rx={4}
                    fill={jarColors[(i * 2 + k) % jarColors.length]}
                    stroke={INK}
                    strokeWidth={3}
                  />
                ))}
              </g>
            );
          })}
          {/* counter / glass etalase */}
          <rect x={ox0 - 20} y={openBot - 12} width={ox1 - ox0 + 40} height={26} fill="#92400E" stroke={INK} strokeWidth={SW} />
          <rect x={ox0} y={openBot + 14} width={ox1 - ox0} height={floorY - openBot - 14} fill="#BAE6FD" fillOpacity={0.75} stroke={INK} strokeWidth={SW} />
          {[0.22, 0.5, 0.78].map((t, i) => (
            <line
              key={i}
              x1={ox0 + (ox1 - ox0) * t}
              y1={openBot + 14}
              x2={ox0 + (ox1 - ox0) * t}
              y2={floorY}
              stroke={INK}
              strokeWidth={4}
            />
          ))}
          <Awning x0={x0 - 30} x1={x1 + 30} y={openTop - 150} h={110} colors={awning} />
        </g>
      ) : null}
      {front ? (
        <g>
          <Floor y={floorY} color={floor} tiles="paving" />
          {/* LPG "melon" tank at the right edge, a crate at the left */}
          <g transform={`translate(${W * 0.93} ${floorY + 40})`}>
            <rect x={-38} y={-118} width={76} height={110} rx={30} fill="#4ADE80" stroke={INK} strokeWidth={SW} />
            <rect x={-16} y={-136} width={32} height={22} rx={6} fill="#94A3B8" stroke={INK} strokeWidth={4} />
          </g>
          <g transform={`translate(${W * 0.07} ${floorY + 46})`}>
            <rect x={-60} y={-90} width={120} height={90} fill="#D97706" stroke={INK} strokeWidth={SW} />
            <line x1={-60} y1={-45} x2={60} y2={-45} stroke={INK} strokeWidth={4} />
          </g>
        </g>
      ) : null}
    </g>
  );
};

/* -------------------------------------------------------------------------------------------- */
/* Gang komplek                                                                                   */
/* -------------------------------------------------------------------------------------------- */

const HouseFront: React.FC<{ x: number; w: number; floorY: number; wall: string; roof: string; door: string; seed: number }> = ({
  x,
  w,
  floorY,
  wall,
  roof,
  door,
  seed,
}) => {
  const h = 360 + rand(`hh${seed}`, 0, 60);
  const top = floorY - h;
  const winX = x + w * (seed % 2 ? 0.2 : 0.58);
  const doorX = x + w * (seed % 2 ? 0.62 : 0.2);
  return (
    <g>
      <rect x={x} y={top} width={w} height={h} fill={wall} stroke={INK} strokeWidth={SW} />
      <polygon points={`${x - 30},${top + 4} ${x + w / 2},${top - 150} ${x + w + 30},${top + 4}`} fill={roof} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
      {[0.25, 0.5, 0.75].map((t, i) => (
        <line key={i} x1={x - 30 + (w + 60) * t * 0.5} y1={top + 4 - 150 * t} x2={x + w + 30 - (w + 60) * t * 0.5} y2={top + 4 - 150 * t} stroke={INK} strokeOpacity={0.25} strokeWidth={4} />
      ))}
      <rect x={doorX} y={floorY - 230} width={w * 0.2} height={230} fill={door} stroke={INK} strokeWidth={SW} />
      <circle cx={doorX + w * 0.16} cy={floorY - 115} r={7} fill="#FACC15" stroke={INK} strokeWidth={3} />
      <rect x={winX} y={top + 70} width={w * 0.24} height={130} fill="#BAE6FD" stroke={INK} strokeWidth={SW} />
      <line x1={winX + w * 0.12} y1={top + 70} x2={winX + w * 0.12} y2={top + 200} stroke={INK} strokeWidth={4} />
    </g>
  );
};

const Fence: React.FC<{ x0: number; x1: number; floorY: number; color: string; gap?: [number, number] }> = ({ x0, x1, floorY, color, gap }) => {
  const bars: React.ReactNode[] = [];
  for (let bx = x0 + 10; bx < x1; bx += 34) {
    if (gap && bx > gap[0] && bx < gap[1]) continue;
    bars.push(<rect key={bx} x={bx} y={floorY - 150} width={14} height={150} rx={4} fill={color} stroke={INK} strokeWidth={3} />);
  }
  const rail = (y: number) =>
    gap ? (
      <>
        <rect x={x0} y={y} width={gap[0] - x0} height={14} fill={color} stroke={INK} strokeWidth={4} />
        <rect x={gap[1]} y={y} width={x1 - gap[1]} height={14} fill={color} stroke={INK} strokeWidth={4} />
      </>
    ) : (
      <rect x={x0} y={y} width={x1 - x0} height={14} fill={color} stroke={INK} strokeWidth={4} />
    );
  return (
    <g>
      {bars}
      {rail(floorY - 130)}
      {rail(floorY - 50)}
    </g>
  );
};

export const Gang: React.FC<SetProps & { walls?: [string, string]; floor?: string; wires?: boolean }> = ({
  floorY,
  part = "all",
  walls = ["#FDE68A", "#BFDBFE"],
  floor = "#D4D4D8",
  wires = true,
}) => {
  const { W } = useStage();
  const back = part !== "front";
  const front = part !== "back";
  const lw = W * 0.42;
  return (
    <g>
      {back ? (
        <g>
          {/* far houses down the alley */}
          <rect x={W * 0.42} y={floorY - 330} width={W * 0.16} height={330} fill="#E2E8F0" stroke={INK} strokeWidth={5} />
          <polygon points={`${W * 0.4},${floorY - 326} ${W * 0.5},${floorY - 400} ${W * 0.6},${floorY - 326}`} fill="#FB923C" stroke={INK} strokeWidth={5} />
          <HouseFront x={-60} w={lw + 60} floorY={floorY} wall={walls[0]} roof="#C2410C" door="#92400E" seed={1} />
          <HouseFront x={W - lw} w={lw + 60} floorY={floorY} wall={walls[1]} roof="#B45309" door="#1D4ED8" seed={2} />
          {/* electricity pole and sagging wires */}
          <rect x={W * 0.47} y={floorY - 820} width={22} height={820} fill="#64748B" stroke={INK} strokeWidth={5} />
          <rect x={W * 0.47 - 60} y={floorY - 790} width={142} height={16} fill="#475569" stroke={INK} strokeWidth={4} />
          {wires
            ? [0, 1].map((k) => (
                <g key={k} fill="none" stroke={INK} strokeWidth={3}>
                  <path d={`M -60 ${floorY - 700 + k * 40} Q ${W * 0.24} ${floorY - 640 + k * 40} ${W * 0.47 - 50 + k * 100} ${floorY - 785}`} />
                  <path d={`M ${W * 0.47 + 70 - k * 100} ${floorY - 785} Q ${W * 0.76} ${floorY - 650 + k * 40} ${W + 60} ${floorY - 720 + k * 40}`} />
                </g>
              ))
            : null}
          <Fence x0={-60} x1={lw - 10} floorY={floorY} color="#F8FAFC" gap={[lw * 0.36, lw * 0.6]} />
          <Fence x0={W - lw + 10} x1={W + 60} floorY={floorY} color="#94A3B8" gap={[W - lw + lw * 0.45, W - lw + lw * 0.7]} />
        </g>
      ) : null}
      {front ? (
        <g>
          <Floor y={floorY} color={floor} tiles="paving" />
          <PottedPlant x={W * 0.06} y={floorY + 30} s={0.9} />
          <PottedPlant x={W * 0.95} y={floorY + 34} s={0.85} leaf="#16A34A" pot="#7C2D12" />
        </g>
      ) : null}
    </g>
  );
};

/* -------------------------------------------------------------------------------------------- */
/* Teras rumah                                                                                    */
/* -------------------------------------------------------------------------------------------- */

export const Teras: React.FC<SetProps & { wall?: string; door?: string; floor?: string; number?: string }> = ({
  floorY,
  part = "all",
  wall = "#FEF3C7",
  door = "#92400E",
  floor = "#E5E7EB",
  number = "B-12",
}) => {
  const frame = useCurrentFrame();
  const { W } = useStage();
  const back = part !== "front";
  const front = part !== "back";
  const eave = floorY - 700;
  const doorX = W * 0.16;
  const winX = W * 0.58;
  return (
    <g>
      {back ? (
        <g>
          <rect x={-80} y={-80} width={W + 160} height={floorY + 80} fill={wall} />
          {/* door with frame */}
          <rect x={doorX - 16} y={floorY - 476} width={W * 0.24 + 32} height={476} fill="#FFFFFF" stroke={INK} strokeWidth={SW} />
          <rect x={doorX} y={floorY - 460} width={W * 0.24} height={460} fill={door} stroke={INK} strokeWidth={SW} />
          {[0, 1].map((i) => (
            <rect key={i} x={doorX + 26} y={floorY - 430 + i * 210} width={W * 0.24 - 52} height={170} rx={6} fill="none" stroke={INK} strokeOpacity={0.35} strokeWidth={5} />
          ))}
          <circle cx={doorX + W * 0.24 - 30} cy={floorY - 230} r={9} fill="#FACC15" stroke={INK} strokeWidth={3} />
          <rect x={doorX + W * 0.07} y={floorY - 540} width={W * 0.1} height={44} rx={6} fill="#1E293B" stroke={INK} strokeWidth={4} />
          <SignText x={doorX + W * 0.12} y={floorY - 518} text={number} maxWidth={W * 0.085} size={30} color="#FFFFFF" />
          {/* window with curtain */}
          <rect x={winX} y={floorY - 470} width={W * 0.3} height={250} fill="#BAE6FD" stroke={INK} strokeWidth={SW} />
          <path d={`M ${winX} ${floorY - 470} Q ${winX + W * 0.06} ${floorY - 360} ${winX + W * 0.025} ${floorY - 220} L ${winX} ${floorY - 220} Z`} fill="#F472B6" stroke={INK} strokeWidth={4} />
          <path d={`M ${winX + W * 0.3} ${floorY - 470} Q ${winX + W * 0.24} ${floorY - 360} ${winX + W * 0.275} ${floorY - 220} L ${winX + W * 0.3} ${floorY - 220} Z`} fill="#F472B6" stroke={INK} strokeWidth={4} />
          <line x1={winX + W * 0.15} y1={floorY - 470} x2={winX + W * 0.15} y2={floorY - 220} stroke={INK} strokeWidth={4} />
          {/* roof eave + pillars */}
          <rect x={-80} y={eave - 60} width={W + 160} height={70} fill="#B45309" stroke={INK} strokeWidth={SW} />
          {Array.from({ length: 12 }).map((_, i) => (
            <path key={i} d={`M ${-80 + i * ((W + 160) / 12)} ${eave + 10} q ${(W + 160) / 24} 26 ${(W + 160) / 12} 0`} fill="#B45309" stroke={INK} strokeWidth={4} />
          ))}
          {[W * 0.05, W * 0.95].map((px, i) => (
            <g key={i}>
              <rect x={px - 30} y={eave + 10} width={60} height={floorY - eave - 10} fill="#FFFFFF" stroke={INK} strokeWidth={SW} />
              <rect x={px - 42} y={floorY - 34} width={84} height={34} fill="#F1F5F9" stroke={INK} strokeWidth={5} />
            </g>
          ))}
          {/* hanging plant (sways a little) */}
          <g transform={`rotate(${Math.sin(frame / 30) * 2} ${W * 0.47} ${eave + 10})`}>
            <line x1={W * 0.47} y1={eave + 10} x2={W * 0.47} y2={eave + 110} stroke={INK} strokeWidth={3} />
            <PottedPlant x={W * 0.47} y={eave + 190} s={0.7} />
          </g>
        </g>
      ) : null}
      {front ? (
        <g>
          <Floor y={floorY} color={floor} tiles="checker" />
          <PottedPlant x={W * 0.1} y={floorY + 40} s={1} />
          {/* green plastic chair at the right edge */}
          <g transform={`translate(${W * 0.9} ${floorY + 60})`}>
            <rect x={-60} y={-250} width={120} height={130} rx={18} fill="#22C55E" stroke={INK} strokeWidth={SW} />
            <rect x={-70} y={-130} width={140} height={28} rx={10} fill="#16A34A" stroke={INK} strokeWidth={SW} />
            <line x1={-56} y1={-104} x2={-66} y2={0} stroke={INK} strokeWidth={14} strokeLinecap="round" />
            <line x1={56} y1={-104} x2={66} y2={0} stroke={INK} strokeWidth={14} strokeLinecap="round" />
          </g>
        </g>
      ) : null}
    </g>
  );
};

/* -------------------------------------------------------------------------------------------- */
/* Pasar                                                                                          */
/* -------------------------------------------------------------------------------------------- */

const STALLS: { awning: [string, string]; goods: string[] }[] = [
  { awning: ["#2563EB", "#FFFFFF"], goods: ["#EF4444", "#DC2626", "#F97316"] },
  { awning: ["#F97316", "#FFF7ED"], goods: ["#FACC15", "#EAB308", "#84CC16"] },
  { awning: ["#16A34A", "#F0FDF4"], goods: ["#22C55E", "#15803D", "#A3E635"] },
];

export const Pasar: React.FC<SetProps & { floor?: string; wall?: string }> = ({
  floorY,
  part = "all",
  floor = "#A8A29E",
  wall = "#E7E5E4",
}) => {
  const frame = useCurrentFrame();
  const { W } = useStage();
  const back = part !== "front";
  const front = part !== "back";
  const n = STALLS.length;
  const sw = (W + 120) / n;
  return (
    <g>
      {back ? (
        <g>
          {/* market hall wall + roof beams */}
          <rect x={-80} y={floorY - 760} width={W + 160} height={760} fill={wall} />
          <rect x={-80} y={floorY - 790} width={W + 160} height={40} fill="#78716C" stroke={INK} strokeWidth={SW} />
          {STALLS.map((s, i) => {
            const x0 = -60 + i * sw + 14;
            const x1 = x0 + sw - 28;
            const tableY = floorY - 210;
            const bulbSwing = Math.sin(frame / 25 + i * 2) * 3;
            return (
              <g key={i}>
                <rect x={x0 + 10} y={floorY - 600} width={16} height={600} fill="#78350F" stroke={INK} strokeWidth={4} />
                <rect x={x1 - 26} y={floorY - 600} width={16} height={600} fill="#78350F" stroke={INK} strokeWidth={4} />
                <Awning x0={x0} x1={x1} y={floorY - 640} h={120} colors={s.awning} stripes={5} />
                {/* hanging bulb */}
                <g transform={`rotate(${bulbSwing} ${(x0 + x1) / 2} ${floorY - 520})`}>
                  <line x1={(x0 + x1) / 2} y1={floorY - 520} x2={(x0 + x1) / 2} y2={floorY - 450} stroke={INK} strokeWidth={3} />
                  <circle cx={(x0 + x1) / 2} cy={floorY - 432} r={20} fill="#FEF08A" stroke={INK} strokeWidth={4} />
                </g>
                {/* table with piles of produce */}
                <rect x={x0} y={tableY} width={x1 - x0} height={30} fill="#A16207" stroke={INK} strokeWidth={SW} />
                <rect x={x0 + 10} y={tableY + 30} width={x1 - x0 - 20} height={floorY - tableY - 30} fill="#92400E" stroke={INK} strokeWidth={5} />
                {Array.from({ length: 3 }).map((_, k) => {
                  const cx = x0 + (x1 - x0) * (0.22 + k * 0.28);
                  return (
                    <g key={k}>
                      {Array.from({ length: 6 }).map((__, j) => {
                        const row = j < 3 ? 0 : j < 5 ? 1 : 2;
                        const col = j < 3 ? j - 1 : j < 5 ? j - 3.5 : 0;
                        return (
                          <circle
                            key={j}
                            cx={cx + col * 30}
                            cy={tableY - 18 - row * 26}
                            r={17}
                            fill={s.goods[(k + j) % s.goods.length]}
                            stroke={INK}
                            strokeWidth={3}
                          />
                        );
                      })}
                      <rect x={cx - 26} y={tableY - 116} width={52} height={30} rx={5} fill="#FFFFFF" stroke={INK} strokeWidth={3} />
                    </g>
                  );
                })}
              </g>
            );
          })}
        </g>
      ) : null}
      {front ? (
        <g>
          <Floor y={floorY} color={floor} tiles="paving" />
          {/* a puddle and two crates at the edges */}
          <ellipse cx={W * 0.5} cy={floorY + 150} rx={W * 0.12} ry={20} fill="#BAE6FD" opacity={0.55} />
          {[W * 0.06, W * 0.94].map((cx, i) => (
            <g key={i} transform={`translate(${cx} ${floorY + 50})`}>
              <rect x={-64} y={-84} width={128} height={84} fill="#FBBF24" stroke={INK} strokeWidth={SW} />
              <line x1={-64} y1={-42} x2={64} y2={-42} stroke={INK} strokeWidth={4} />
              {[-30, 0, 30].map((dx) => (
                <circle key={dx} cx={dx} cy={-98} r={16} fill={i ? "#EF4444" : "#22C55E"} stroke={INK} strokeWidth={3} />
              ))}
            </g>
          ))}
        </g>
      ) : null}
    </g>
  );
};

/* -------------------------------------------------------------------------------------------- */
/* Kamar kos                                                                                      */
/* -------------------------------------------------------------------------------------------- */

export const KamarKos: React.FC<SetProps & { wall?: string; floor?: string; poster?: string }> = ({
  floorY,
  part = "all",
  wall = "#E0E7FF",
  floor = "#C7A27C",
  poster = "SEMANGAT!",
}) => {
  const frame = useCurrentFrame();
  const { W } = useStage();
  const back = part !== "front";
  const front = part !== "back";
  const fanX = W * 0.82;
  const fanY = floorY - 620;
  return (
    <g>
      {back ? (
        <g>
          <rect x={-80} y={-80} width={W + 160} height={floorY + 80} fill={wall} />
          {/* small barred window */}
          <rect x={W * 0.1} y={floorY - 600} width={W * 0.26} height={230} fill="#7DD3FC" stroke={INK} strokeWidth={SW} />
          {[1, 2, 3].map((i) => (
            <line key={i} x1={W * 0.1 + (W * 0.26 * i) / 4} y1={floorY - 600} x2={W * 0.1 + (W * 0.26 * i) / 4} y2={floorY - 370} stroke={INK} strokeWidth={5} />
          ))}
          {/* poster, taped */}
          <g transform={`rotate(-3 ${W * 0.52} ${floorY - 470})`}>
            <rect x={W * 0.42} y={floorY - 560} width={W * 0.2} height={190} fill="#FDE047" stroke={INK} strokeWidth={5} />
            <SignText x={W * 0.52} y={floorY - 465} text={poster} maxWidth={W * 0.17} size={34} />
            <rect x={W * 0.505} y={floorY - 572} width={34} height={20} fill="#E5E7EB" opacity={0.85} />
          </g>
          {/* wall fan, blades spinning */}
          <rect x={fanX - 8} y={fanY + 40} width={16} height={60} fill="#94A3B8" stroke={INK} strokeWidth={4} />
          <circle cx={fanX} cy={fanY} r={80} fill="#F8FAFC" stroke={INK} strokeWidth={SW} />
          <g transform={`rotate(${frame * 24} ${fanX} ${fanY})`}>
            {[0, 120, 240].map((a) => (
              <ellipse key={a} cx={fanX} cy={fanY - 40} rx={18} ry={40} fill="#60A5FA" stroke={INK} strokeWidth={3} transform={`rotate(${a} ${fanX} ${fanY})`} />
            ))}
          </g>
          <circle cx={fanX} cy={fanY} r={14} fill="#1E293B" />
          {/* t-shirt on a hook */}
          <circle cx={W * 0.72} cy={floorY - 372} r={8} fill="#64748B" stroke={INK} strokeWidth={3} />
          <path
            transform={`translate(${W * 0.72} ${floorY - 360})`}
            d="M -70 0 L -28 -6 Q 0 14 28 -6 L 70 0 L 98 48 L 62 64 L 58 150 L -58 150 L -62 64 L -98 48 Z"
            fill="#F97316"
            stroke={INK}
            strokeWidth={5}
            strokeLinejoin="round"
          />
          {/* skirting */}
          <rect x={-80} y={floorY - 18} width={W + 160} height={18} fill="#FFFFFF" stroke={INK} strokeWidth={4} />
        </g>
      ) : null}
      {front ? (
        <g>
          <Floor y={floorY} color={floor} tiles="planks" />
          {/* mattress on the floor (left edge) + pillow */}
          <g transform={`translate(${W * 0.02} ${floorY + 70})`}>
            <rect x={-80} y={-70} width={W * 0.24 + 80} height={70} rx={16} fill="#F1F5F9" stroke={INK} strokeWidth={SW} />
            <rect x={-60} y={-104} width={110} height={46} rx={18} fill="#FBCFE8" stroke={INK} strokeWidth={5} />
          </g>
          {/* folding table with a cup (right edge) */}
          <g transform={`translate(${W * 0.9} ${floorY + 64})`}>
            <rect x={-90} y={-100} width={180} height={24} rx={6} fill="#B45309" stroke={INK} strokeWidth={SW} />
            <line x1={-70} y1={-76} x2={-70} y2={0} stroke={INK} strokeWidth={10} />
            <line x1={70} y1={-76} x2={70} y2={0} stroke={INK} strokeWidth={10} />
            <rect x={-20} y={-150} width={40} height={50} rx={6} fill="#FFFFFF" stroke={INK} strokeWidth={4} />
          </g>
        </g>
      ) : null}
    </g>
  );
};
