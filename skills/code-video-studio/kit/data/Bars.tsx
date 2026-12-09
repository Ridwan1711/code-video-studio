import React from "react";
import { FONT } from "../core/theme";
import { formatID } from "../core/format";
import type { PlaceProps } from "../core/Place";
import { estimateTextWidth } from "../core/text";
import { dataTheme, mixColor, type DataTheme } from "./theme";
import { countAt } from "./RupiahText";
import { itemProgress, useReveal } from "./reveal";

export interface BarItem {
  label: string;
  value: number;
  /** Override color (rarely needed: use `highlight`). */
  color?: string;
}

export interface ComparisonBarsProps extends PlaceProps {
  items: BarItem[];
  w?: number;
  h?: number;
  /** "desc" | "asc" sorts by value, "none" keeps the given order (default "desc"). */
  sort?: "desc" | "asc" | "none";
  /** Labels (or indexes after sorting) drawn in the accent color; all others are muted. */
  highlight?: Array<string | number>;
  format?: (n: number) => string;
  /** Frames each bar takes to grow, and the gap between bars starting. */
  dur?: number;
  gap?: number;
  /** Fixed max for the scale (bars always start at 0). Share it between charts you compare. */
  max?: number;
  /** Fixed label column width (px). Share it between stacked charts so their bars line up. */
  labelW?: number;
  fontSize?: number;
  theme?: string | DataTheme;
}

/**
 * Horizontal comparison bars. Always starts at zero (a bar that does not start at zero lies).
 * Highlighted bars get the accent color, the rest are a quiet neutral, so one thing is read first.
 */
export const ComparisonBars: React.FC<ComparisonBarsProps> = (props) => {
  const { items, w = 940, h = 640, sort = "desc", highlight = [], format = (n) => formatID(Math.round(n)), dur = 30, gap = 6, fontSize = 34 } = props;
  const t = dataTheme(props.theme);
  const { pl, local } = useReveal(props, dur);
  if (!pl.visible) return null;

  const rows = sort === "none" ? items : [...items].sort((a, b) => (sort === "desc" ? b.value - a.value : a.value - b.value));
  const n = rows.length;
  const labelW = props.labelW ?? Math.min(w * 0.36, Math.max(...rows.map((r) => estimateTextWidth(r.label, fontSize, 700))) + 18);
  const valueW = Math.max(...rows.map((r) => estimateTextWidth(format(r.value), fontSize, 900))) + 18;
  const trackW = w - labelW - valueW;
  const max = props.max ?? Math.max(...rows.map((r) => r.value));
  const rowH = h / n;
  const barH = Math.min(rowH * 0.7, 64);
  const hot = (r: BarItem, i: number) => highlight.includes(r.label) || highlight.includes(i);

  return (
    <g transform={pl.transform} opacity={pl.opacity}>
      <g transform={`translate(${-w / 2} ${-h / 2})`}>
        <line x1={labelW} x2={labelW} y1={0} y2={h} stroke={t.ink} strokeWidth={3} />
        {rows.map((r, i) => {
          const p = itemProgress(local, i, gap, dur);
          const isHot = hot(r, i);
          const fill = r.color ?? (isHot || highlight.length === 0 ? t.accent : mixColor(t.bg, t.muted, 0.6));
          const bw = Math.max(2, (r.value / max) * trackW * p);
          const cy = i * rowH + rowH / 2;
          return (
            <g key={r.label + i} opacity={Math.min(1, p * 3)}>
              <text x={labelW - 14} y={cy + fontSize * 0.34} textAnchor="end" fontFamily={FONT.display} fontWeight={isHot ? 900 : 700} fontSize={fontSize} fill={isHot ? t.ink : t.muted}>
                {r.label}
              </text>
              <rect x={labelW} y={cy - barH / 2} width={bw} height={barH} rx={8} fill={fill} />
              <text x={labelW + bw + 12} y={cy + fontSize * 0.34} fontFamily={FONT.display} fontWeight={900} fontSize={fontSize} fill={isHot ? t.ink : t.muted} style={{ fontVariantNumeric: "tabular-nums" }}>
                {format(countAt(0, r.value, p))}
              </text>
            </g>
          );
        })}
      </g>
    </g>
  );
};
