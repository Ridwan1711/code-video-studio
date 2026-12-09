import React from "react";
import { useCurrentFrame } from "remotion";
import { PlaceProps, usePlacement } from "../core/Place";
import { useSceneOptional } from "../core/timeline";

export interface AudioWaveformProps extends PlaceProps {
  w?: number;
  h?: number;
  /** Number of bars (default 41). */
  bars?: number;
  color?: string;
  /** Frames of the envelope each bar covers (default 1). */
  step?: number;
  /** Mirror around the center line (default true). */
  mirror?: boolean;
  /** Level array 0..100 per frame; default = the scene's analyzed envelope. */
  envelope?: number[];
}

/** Scrolling waveform from the voice envelope (centered "now" bar is brightest). Deterministic. */
export const AudioWaveform: React.FC<AudioWaveformProps> = (props) => {
  const { w = 640, h = 120, bars = 41, color = "#fff", step = 1, mirror = true } = props;
  const frame = useCurrentFrame();
  const pl = usePlacement(props);
  const ctx = useSceneOptional();
  if (!pl.visible) return null;
  const env = props.envelope ?? ctx?.scene.envelope ?? [];
  const bw = w / bars;
  const half = (bars - 1) / 2;
  return (
    <g transform={pl.transform} opacity={pl.opacity}>
      <g transform={`translate(${-w / 2} 0)`}>
        {Array.from({ length: bars }, (_, i) => {
          const f = frame + Math.round((i - half) * step);
          const v = env.length ? (env[Math.max(0, Math.min(env.length - 1, f))] ?? 0) / 100 : 0.08 + 0.1 * Math.abs(Math.sin(f * 0.3));
          const bh = Math.max(6, v * h);
          const near = 1 - Math.abs(i - half) / half;
          return <rect key={i} x={i * bw + bw * 0.18} y={mirror ? -bh / 2 : -bh} width={bw * 0.64} height={bh} rx={bw * 0.3} fill={color} opacity={0.35 + 0.65 * near} />;
        })}
      </g>
    </g>
  );
};
