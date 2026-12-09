import React from "react";
import { FONT } from "../core/theme";
import { formatID } from "../core/format";
import type { PlaceProps } from "../core/Place";
import { estimateTextWidth } from "../core/text";
import { dataTheme, type DataTheme } from "./theme";
import { useReveal } from "./reveal";

export interface DonutSlice {
  label: string;
  value: number;
  color?: string;
}

export interface PieDonutProps extends PlaceProps {
  slices: DonutSlice[];
  /** Outer diameter of the ring. */
  size?: number;
  /** 0..1 of the radius that is hole (default 0.62). 0 = full pie. */
  hole?: number;
  /** Big text in the hole (e.g. "100%" or "Rp3,1 jt"), and a small line under it. */
  center?: string;
  centerSub?: string;
  /** Legend below the ring (default true). Values shown as percent of the total. */
  legend?: boolean;
  /** Text at the right of each legend row (default: percent of the total, "63,2%"). */
  legendFormat?: (slice: DonutSlice, percent: number) => string;
  dur?: number;
  fontSize?: number;
  theme?: string | DataTheme;
}

/**
 * Donut / pie. Slices sweep in clockwise from 12 o'clock. Keep to 5 slices or fewer: group the rest
 * as "Lainnya". Legend lists percent so tiny slices are still readable.
 */
export const PieDonut: React.FC<PieDonutProps> = (props) => {
  const { slices, size = 520, hole = 0.62, center, centerSub, legend = true, legendFormat = (_s, pct) => `${formatID(pct, 1)}%`, dur = 60, fontSize = 34 } = props;
  const t = dataTheme(props.theme);
  const { pl, p } = useReveal(props, dur, 4);
  if (!pl.visible) return null;

  const total = slices.reduce((a, s) => a + s.value, 0) || 1;
  const R = size / 2;
  const sw = R * (1 - hole);
  const r = R - sw / 2;
  const C = 2 * Math.PI * r;
  const sweep = p * total;
  let acc = 0;
  const arcs = slices.map((s, i) => {
    const start = acc;
    acc += s.value;
    const vis = Math.max(0, Math.min(s.value, sweep - start));
    const gapPx = slices.length > 1 ? 4 : 0;
    const len = Math.max(0, (vis / total) * C - (vis >= s.value ? gapPx : 0));
    return { s, i, start, len, color: s.color ?? t.series[i % t.series.length] };
  });
  const rowH = fontSize * 1.5;
  const rowText = (s: DonutSlice) => legendFormat(s, (s.value / total) * 100);
  const legendW =
    fontSize * 1.3 +
    Math.max(...slices.map((s) => estimateTextWidth(s.label, fontSize, 700))) +
    fontSize * 1.2 +
    Math.max(...slices.map((s) => estimateTextWidth(rowText(s), fontSize, 900)));

  return (
    <g transform={pl.transform} opacity={pl.opacity}>
      <g transform={`translate(0 ${-(legend ? (slices.length * rowH) / 2 : 0)})`}>
        <circle r={r} fill="none" stroke={t.grid} strokeWidth={sw} opacity={0.6} />
        <g transform="rotate(-90)">
          {arcs.map((a) => (
            <circle key={a.i} r={r} fill="none" stroke={a.color} strokeWidth={sw} strokeDasharray={`${a.len} ${C}`} strokeDashoffset={-(a.start / total) * C} />
          ))}
        </g>
        {center ? (
          <g opacity={Math.min(1, p * 2)}>
            <text y={centerSub ? 8 : fontSize * 0.5} textAnchor="middle" fontFamily={FONT.display} fontWeight={900} fontSize={fontSize * 1.9} fill={t.ink} style={{ fontVariantNumeric: "tabular-nums" }}>
              {center}
            </text>
            {centerSub ? (
              <text y={fontSize * 1.2} textAnchor="middle" fontFamily={FONT.display} fontWeight={700} fontSize={fontSize * 0.85} fill={t.muted}>
                {centerSub}
              </text>
            ) : null}
          </g>
        ) : null}
        {legend ? (
          <g transform={`translate(${-legendW / 2} ${R + 46})`} opacity={Math.min(1, Math.max(0, (p - 0.4) * 2.5))}>
            {slices.map((s, i) => (
              <g key={s.label} transform={`translate(0 ${i * rowH})`}>
                <rect y={-fontSize * 0.78} width={fontSize * 0.9} height={fontSize * 0.9} rx={6} fill={s.color ?? t.series[i % t.series.length]} />
                <text x={fontSize * 1.3} fontFamily={FONT.display} fontWeight={700} fontSize={fontSize} fill={t.ink}>
                  {s.label}
                </text>
                <text x={legendW} textAnchor="end" fontFamily={FONT.display} fontWeight={900} fontSize={fontSize} fill={t.ink} style={{ fontVariantNumeric: "tabular-nums" }}>
                  {rowText(s)}
                </text>
              </g>
            ))}
          </g>
        ) : null}
      </g>
    </g>
  );
};
