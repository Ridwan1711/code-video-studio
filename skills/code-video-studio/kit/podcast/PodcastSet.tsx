import React from "react";
import { useCurrentFrame } from "remotion";
import { FONT } from "../core/theme";
import { useStage, useSvgId } from "../stage/Stage";
import { podcastTheme, type PodcastTheme } from "./theme";

export interface PodcastSetProps {
  theme?: string | PodcastTheme;
  /** Neon sign text on the wall (the show name). */
  title?: string;
  /** Where the desk top starts, as a fraction of the height. Default vertical 0.74 / horizontal 0.8. */
  deskY?: number;
}

/** Studio wall: gradient, shelf with books + plant, soft light, neon show sign. Draw first. */
export const PodcastSet: React.FC<PodcastSetProps> = ({ theme, title, deskY }) => {
  const t = podcastTheme(theme);
  const frame = useCurrentFrame();
  const { W, H, vertical } = useStage();
  const id = useSvgId("ps");
  const flicker = 0.92 + Math.sin(frame * 0.05) * 0.04;
  const books = ["#E4572E", "#2E86AB", "#F4C95D", "#7A9E3B", "#B565A7", "#F2F2F2"];
  const shelfY = vertical ? H * 0.2 : H * 0.3;
  const sw = vertical ? W * 0.9 : W * 0.34;
  const sx = vertical ? W * 0.05 : W * 0.06;
  return (
    <g>
      <defs>
        <linearGradient id={`${id}w`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={t.wall[0]} />
          <stop offset="1" stopColor={t.wall[1]} />
        </linearGradient>
        <radialGradient id={`${id}l`} cx="0.5" cy="0.2" r="0.7">
          <stop offset="0" stopColor="#fff" stopOpacity="0.28" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}w)`} />
      <rect width={W} height={H} fill={`url(#${id}l)`} />
      {/* shelf */}
      <g transform={`translate(${sx} ${shelfY})`}>
        {books.map((c, i) => {
          const bw = (sw * 0.5) / books.length;
          const bh = 90 + ((i * 37) % 50);
          return <rect key={i} x={i * bw * 1.02} y={-bh} width={bw} height={bh} rx={4} fill={c} stroke={t.ink} strokeWidth={3} opacity={0.95} />;
        })}
        <g transform={`translate(${sw * 0.62} 0)`}>
          <path d="M -26 0 L -20 -52 H 20 L 26 0 Z" fill="#C26B3A" stroke={t.ink} strokeWidth={3} />
          {[-1, 0, 1].map((k) => (
            <ellipse key={k} cx={k * 20} cy={-84 - Math.abs(k) * -8} rx={14} ry={36} fill="#4FA05B" stroke={t.ink} strokeWidth={3} transform={`rotate(${k * 28} ${k * 20} -60)`} />
          ))}
        </g>
        <rect x={-10} y={0} width={sw} height={16} rx={6} fill={t.shelf} stroke={t.ink} strokeWidth={3} />
      </g>
      {title ? (
        <g transform={`translate(${W / 2} ${vertical ? H * 0.1 : H * 0.14})`} opacity={flicker}>
          <text textAnchor="middle" fontFamily={FONT.display} fontWeight={900} fontSize={vertical ? 76 : 80} fill="none" stroke={t.sign} strokeWidth={14} opacity={0.35}>
            {title}
          </text>
          <text textAnchor="middle" fontFamily={FONT.display} fontWeight={900} fontSize={vertical ? 76 : 80} fill="#fff" stroke={t.sign} strokeWidth={4}>
            {title}
          </text>
        </g>
      ) : null}
      {void deskY}
    </g>
  );
};

/** Desk front: draw AFTER the heads so it hides the torsos. */
export const PodcastDesk: React.FC<{ theme?: string | PodcastTheme; y?: number }> = ({ theme, y }) => {
  const t = podcastTheme(theme);
  const { W, H, vertical } = useStage();
  const top = y ?? (vertical ? H * 0.66 : H * 0.8);
  return (
    <g>
      <rect x={-W} y={top} width={W * 3} height={H * 2} fill={t.desk} />
      <rect x={-W} y={top} width={W * 3} height={26} fill={t.deskTop} />
      <rect x={-W} y={top + 26} width={W * 3} height={6} fill="#000" opacity={0.18} />
    </g>
  );
};
