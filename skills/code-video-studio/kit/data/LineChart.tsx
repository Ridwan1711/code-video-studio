import React from "react";
import { useVideoConfig } from "remotion";
import { FONT } from "../core/theme";
import type { PlaceProps } from "../core/Place";
import { springAt, tween } from "../core/motion";
import { useSvgId } from "../stage/Stage";
import { dataTheme, type DataTheme } from "./theme";
import { compactID, niceTicks, pointAlong, polylineLength, type ChartPt } from "./scale";
import { useReveal } from "./reveal";

export interface LineSeries {
  label?: string;
  color?: string;
  values: number[];
}

export interface LineMark {
  /** Index into `labels` the callout points at. */
  index: number;
  text: string;
  /** Which series (default 0). */
  series?: number;
}

export interface LineChartProps extends PlaceProps {
  labels: string[];
  series: LineSeries[];
  w?: number;
  h?: number;
  /** Frames to draw the line(s) on (default 70). */
  dur?: number;
  yFormat?: (n: number) => string;
  /** Force the value axis to start at 0 (default false: lines may zoom, bars may not). */
  zero?: boolean;
  yMin?: number;
  yMax?: number;
  /** Fill under the first series. */
  area?: boolean;
  /** Callouts that pop when the head passes their point. */
  marks?: LineMark[];
  /** Print the last value next to the head dot (default true). */
  endLabel?: boolean;
  fontSize?: number;
  theme?: string | DataTheme;
}

/**
 * Line chart drawn on, left to right, with a moving head dot. Deterministic (polyline length, no
 * randomness). Origin = center of the chart box. Straight segments on purpose: smoothing invents data.
 */
export const LineChart: React.FC<LineChartProps> = (props) => {
  const { labels, series, w = 900, h = 560, dur = 70, yFormat = compactID, zero = false, area = false, marks = [], endLabel = true, fontSize = 30 } = props;
  const t = dataTheme(props.theme);
  const id = useSvgId("lc");
  const { fps } = useVideoConfig();
  const { pl, p, local } = useReveal(props, dur, 8);
  if (!pl.visible) return null;

  const all = series.flatMap((s) => s.values);
  const lo = props.yMin ?? (zero ? Math.min(0, ...all) : Math.min(...all));
  const hi = props.yMax ?? Math.max(...all);
  const axis = niceTicks(lo, hi, 4);
  const padL = Math.max(84, fontSize * 3.3);
  const padR = endLabel ? Math.max(120, fontSize * 4.4) : 28;
  const padT = 26;
  const padB = fontSize * 2.2;
  const cw = w - padL - padR;
  const ch = h - padT - padB;
  const n = labels.length;
  const X = (i: number) => padL + (n === 1 ? cw / 2 : (i / (n - 1)) * cw);
  const Y = (v: number) => padT + ch - ((v - axis.min) / (axis.max - axis.min)) * ch;
  const step = Math.max(1, Math.ceil(n / 6));

  const lines = series.map((s, si) => {
    const pts: ChartPt[] = s.values.map((v, i) => [X(i), Y(v)]);
    const L = polylineLength(pts);
    const head = pointAlong(pts, L * p);
    return { s, si, pts, L, head, color: s.color ?? t.series[si % t.series.length] };
  });
  const cursorIdx = p * (n - 1);

  return (
    <g transform={pl.transform} opacity={pl.opacity}>
      <g transform={`translate(${-w / 2} ${-h / 2})`}>
        <clipPath id={`${id}c`}>
          <rect x={0} y={0} width={padL + cw * p + 2} height={h} />
        </clipPath>
        {axis.ticks.map((v) => (
          <g key={v}>
            <line x1={padL} x2={padL + cw} y1={Y(v)} y2={Y(v)} stroke={t.grid} strokeWidth={2} />
            <text x={padL - 14} y={Y(v) + fontSize * 0.34} textAnchor="end" fontFamily={FONT.display} fontWeight={700} fontSize={fontSize} fill={t.muted}>
              {yFormat(v)}
            </text>
          </g>
        ))}
        {labels.map((lb, i) =>
          i % step === 0 || i === n - 1 ? (
            <text key={i} x={X(i)} y={h - fontSize * 0.5} textAnchor="middle" fontFamily={FONT.display} fontWeight={700} fontSize={fontSize} fill={t.muted}>
              {lb}
            </text>
          ) : null
        )}
        {area && lines[0] ? (
          <path
            clipPath={`url(#${id}c)`}
            d={`M ${lines[0].pts[0][0]} ${Y(axis.min)} ${lines[0].pts.map((q) => `L ${q[0]} ${q[1]}`).join(" ")} L ${lines[0].pts[n - 1][0]} ${Y(axis.min)} Z`}
            fill={lines[0].color}
            opacity={0.14}
          />
        ) : null}
        {lines.map((ln) => (
          <g key={ln.si}>
            <polyline
              points={ln.pts.map((q) => q.join(",")).join(" ")}
              fill="none"
              stroke={ln.color}
              strokeWidth={9}
              strokeLinejoin="round"
              strokeLinecap="round"
              strokeDasharray={ln.L}
              strokeDashoffset={ln.L * (1 - p)}
            />
            {p > 0.001 ? <circle cx={ln.head[0]} cy={ln.head[1]} r={15} fill={ln.color} stroke={t.panel} strokeWidth={5} /> : null}
            {endLabel && p > 0.97 ? (
              <text
                x={ln.pts[n - 1][0] + 22}
                y={ln.pts[n - 1][1] + fontSize * 0.34}
                fontFamily={FONT.display}
                fontWeight={900}
                fontSize={fontSize * 1.1}
                fill={ln.color}
                opacity={tween(local, [8 + dur, 8 + dur + 8], [0, 1])}
              >
                {yFormat(ln.s.values[n - 1])}
              </text>
            ) : null}
          </g>
        ))}
        {marks.map((m, mi) => {
          const ln = lines[m.series ?? 0];
          if (!ln || cursorIdx < m.index - 1e-6) return null;
          const hitAt = 8 + dur * (m.index / Math.max(1, n - 1));
          const pop = springAt(local, hitAt, fps, "pop");
          const [px, py] = ln.pts[m.index];
          const bw = Math.max(120, m.text.length * fontSize * 0.56 + 36);
          const bx = Math.min(Math.max(px - bw / 2, padL + 6), w - bw - 4);
          const by = py - 28 - fontSize * 1.7 < 0 ? py + 30 : py - 30 - fontSize * 1.7;
          return (
            <g key={mi} opacity={Math.min(1, pop)} transform={`translate(0 ${(1 - Math.min(1, pop)) * 10})`}>
              <line x1={px} x2={px} y1={py} y2={by < py ? by + fontSize * 1.7 : by} stroke={t.ink} strokeWidth={3} />
              <rect x={bx} y={by} width={bw} height={fontSize * 1.7} rx={12} fill={t.ink} />
              <text x={bx + bw / 2} y={by + fontSize * 1.15} textAnchor="middle" fontFamily={FONT.display} fontWeight={800} fontSize={fontSize * 0.92} fill={t.panel}>
                {m.text}
              </text>
            </g>
          );
        })}
      </g>
    </g>
  );
};
