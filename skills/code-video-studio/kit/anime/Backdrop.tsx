/**
 * Anime backgrounds: soft gradient sky / room / street with cel-shaded light (hard-edged two-tone
 * shapes, light shafts, a drifting highlight), colored by the scene `mood` (see ANIME_MOODS).
 * Draw first inside the Stage <svg>. Characters stand on y = floor (H * 0.78 by default).
 */
import React from "react";
import { useCurrentFrame } from "remotion";
import { useStage, useSvgId } from "../stage/Stage";
import { ANIME, animeMood, hash01, lightOf, mix, shadeOf } from "./anime";

export type BackdropKind = "sky" | "room" | "street";

export interface AnimeBackdropProps {
  kind?: BackdropKind;
  mood?: string;
  /** Floor line as a fraction of the height (default 0.78). */
  floor?: number;
  /** Tint override for the wall / sky top. */
  tint?: string;
  /** Light shafts strength 0..1. */
  light?: number;
}

const Cloud: React.FC<{ x: number; y: number; s: number; color: string; shade: string }> = ({ x, y, s, color, shade }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M -120 40 C -150 40 -150 -4 -112 -6 C -108 -50 -50 -58 -34 -24 C -8 -64 60 -52 62 -4 C 112 -10 132 40 96 40 Z" fill={color} stroke={ANIME.ink} strokeWidth={3 / s} opacity={0.96} />
    <path d="M -120 40 C -150 40 -150 -4 -112 -6 C -108 -50 -50 -58 -34 -24 L -40 10 C -70 18 -90 34 -96 40 Z" fill="none" />
    <path d="M -112 40 L 96 40 C 120 40 132 22 124 8 C 108 26 40 28 -30 30 C -70 30 -100 36 -112 40 Z" fill={shade} opacity={0.9} />
  </g>
);

const Shafts: React.FC<{ x: number; y: number; len: number; color: string; strength: number; frame: number }> = ({ x, y, len, color, strength, frame }) => (
  <g opacity={0.2 * strength} style={{ mixBlendMode: "screen" }}>
    {[0, 1, 2, 3].map((i) => {
      const a = 0.9 + i * 0.16 + Math.sin(frame * 0.02 + i) * 0.015;
      const w = 70 + hash01(i * 7) * 60;
      const x2 = x + Math.cos(a) * len;
      const y2 = y + Math.sin(a) * len;
      const nx = -Math.sin(a) * w;
      const ny = Math.cos(a) * w;
      return <polygon key={i} points={`${x - nx * 0.3},${y - ny * 0.3} ${x + nx * 0.3},${y + ny * 0.3} ${x2 + nx},${y2 + ny} ${x2 - nx},${y2 - ny}`} fill={color} />;
    })}
  </g>
);

export const AnimeBackdrop: React.FC<AnimeBackdropProps> = ({ kind = "sky", mood, floor = 0.78, tint, light = 1 }) => {
  const frame = useCurrentFrame();
  const { W, H } = useStage();
  const id = useSvgId("ab");
  const pal = animeMood(mood);
  const fy = H * floor;
  const top = tint ?? pal.sky[0];
  const bot = pal.sky[1];
  const drift = Math.sin(frame * 0.012) * 16;

  const sky = (
    <>
      <defs>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={top} />
          <stop offset="100%" stopColor={bot} />
        </linearGradient>
        <radialGradient id={`${id}g`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={pal.glow} stopOpacity={0.9} />
          <stop offset="100%" stopColor={pal.glow} stopOpacity={0} />
        </radialGradient>
      </defs>
      <rect x={0} y={0} width={W} height={H} fill={`url(#${id}s)`} />
      <circle cx={W * 0.78} cy={H * 0.14} r={Math.min(W, H) * 0.34} fill={`url(#${id}g)`} />
    </>
  );

  if (kind === "sky") {
    const cs = lightOf(bot, 0.7);
    const ch = mix(top, "#6E5BB8", 0.35);
    return (
      <g>
        {sky}
        <Cloud x={W * 0.2 + drift} y={H * 0.18} s={Math.min(W, H) / 560} color={cs} shade={ch} />
        <Cloud x={W * 0.7 - drift} y={H * 0.3} s={Math.min(W, H) / 780} color={cs} shade={ch} />
        <Cloud x={W * 0.5 + drift * 0.5} y={H * 0.08} s={Math.min(W, H) / 1000} color={cs} shade={ch} />
        <rect x={0} y={fy} width={W} height={H - fy} fill={pal.floor} />
        <rect x={0} y={fy} width={W} height={Math.max(8, H * 0.012)} fill={shadeOf(pal.floor, 0.5)} />
        <Shafts x={W * 0.78} y={H * 0.1} len={H * 0.9} color={pal.glow} strength={light} frame={frame} />
      </g>
    );
  }

  if (kind === "street") {
    const bw = W / 4.5;
    const buildings = [0, 1, 2, 3, 4, 5].map((i) => {
      const h = H * (0.3 + hash01(i * 3 + 2) * 0.22);
      const x = -bw * 0.4 + i * bw * 0.98;
      const c = mix(pal.wall, i % 2 ? "#FFFFFF" : "#8A7BC8", 0.18 + hash01(i + 5) * 0.12);
      return (
        <g key={i}>
          <rect x={x} y={fy - h} width={bw} height={h} fill={c} stroke={ANIME.ink} strokeWidth={4} />
          <rect x={x + bw * 0.62} y={fy - h} width={bw * 0.38} height={h} fill={shadeOf(c, 0.3)} />
          {Array.from({ length: 4 }).map((_, r) =>
            [0, 1].map((cx) => (
              <rect key={`${r}${cx}`} x={x + bw * (0.12 + cx * 0.3)} y={fy - h + 30 + r * (h / 4.6)} width={bw * 0.18} height={h / 8} fill={hash01(i * 9 + r * 2 + cx) > 0.55 ? pal.glow : mix(pal.sky[0], "#FFFFFF", 0.3)} stroke={ANIME.ink} strokeWidth={2.5} />
            ))
          )}
        </g>
      );
    });
    return (
      <g>
        {sky}
        {buildings}
        <rect x={0} y={fy} width={W} height={H - fy} fill={pal.floor} />
        <rect x={0} y={fy} width={W} height={Math.max(10, H * 0.016)} fill={lightOf(pal.floor, 0.35)} />
        <rect x={0} y={fy + Math.max(10, H * 0.016)} width={W} height={H * 0.012} fill={shadeOf(pal.floor, 0.5)} />
        {Array.from({ length: 6 }).map((_, i) => (
          <rect key={i} x={i * (W / 5) - 40 + drift * 0} y={fy + H * 0.09} width={W / 10} height={10} fill={lightOf(pal.floor, 0.6)} opacity={0.7} />
        ))}
        <Shafts x={W * 0.78} y={H * 0.1} len={H * 0.9} color={pal.glow} strength={light} frame={frame} />
      </g>
    );
  }

  // room
  const wall = tint ?? pal.wall;
  const wx = W * 0.62;
  const ww = W * 0.3;
  const wy = H * 0.12;
  const wh = H * 0.3;
  return (
    <g>
      <rect x={0} y={0} width={W} height={fy} fill={wall} />
      <rect x={0} y={0} width={W} height={fy * 0.5} fill={lightOf(wall, 0.18)} opacity={0.7} />
      <rect x={0} y={fy * 0.74} width={W} height={fy * 0.26} fill={shadeOf(wall, 0.18)} />
      <rect x={0} y={fy * 0.74} width={W} height={6} fill={ANIME.ink} opacity={0.5} />
      {/* window with sky */}
      <defs>
        <linearGradient id={`${id}w`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={pal.sky[0]} />
          <stop offset="100%" stopColor={pal.sky[1]} />
        </linearGradient>
        <clipPath id={`${id}wc`}>
          <rect x={wx} y={wy} width={ww} height={wh} />
        </clipPath>
      </defs>
      <rect x={wx - 14} y={wy - 14} width={ww + 28} height={wh + 28} fill="#FFFDF8" stroke={ANIME.ink} strokeWidth={5} />
      <rect x={wx} y={wy} width={ww} height={wh} fill={`url(#${id}w)`} />
      <g clipPath={`url(#${id}wc)`}>
        <Cloud x={wx + ww * 0.3 + drift * 0.6} y={wy + wh * 0.35} s={Math.min(W, H) / 1400} color={lightOf(pal.sky[1], 0.7)} shade={mix(pal.sky[0], "#6E5BB8", 0.3)} />
      </g>
      <path d={`M ${wx + ww / 2} ${wy} L ${wx + ww / 2} ${wy + wh} M ${wx} ${wy + wh / 2} L ${wx + ww} ${wy + wh / 2}`} stroke={ANIME.ink} strokeWidth={5} />
      <Shafts x={wx + ww / 2} y={wy + wh} len={H * 0.62} color={pal.glow} strength={light * 1.4} frame={frame} />
      {/* floor planks */}
      <rect x={0} y={fy} width={W} height={H - fy} fill={pal.floor} />
      <rect x={0} y={fy} width={W} height={H * 0.014} fill={lightOf(pal.floor, 0.4)} />
      {[0.5, 0.64, 0.8].map((k, i) => (
        <path key={i} d={`M 0 ${fy + (H - fy) * k} L ${W} ${fy + (H - fy) * k}`} stroke={shadeOf(pal.floor, 0.5)} strokeWidth={3} opacity={0.5} />
      ))}
      <ellipse cx={wx + ww * 0.1} cy={fy + (H - fy) * 0.35} rx={ww * 0.7} ry={(H - fy) * 0.09} fill={pal.glow} opacity={0.22 * light} />
    </g>
  );
};
