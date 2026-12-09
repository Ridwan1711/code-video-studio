import React from "react";
import { FONT } from "../core/theme";
import { formatID } from "../core/format";
import type { PlaceProps } from "../core/Place";
import { springAt } from "../core/motion";
import { useVideoConfig } from "remotion";
import { dataTheme, type DataTheme } from "./theme";
import { countAt } from "./RupiahText";
import { useReveal } from "./reveal";
import { fitFontSize } from "../core/text";

export interface StatCardProps extends PlaceProps {
  value: number;
  /** Format the (counting) number. Default: Indonesian thousands separators. */
  format?: (n: number) => string;
  label: string;
  /** Small line under the number ("per bulan, rata-rata nasional"). */
  sub?: string;
  /** Change vs a baseline as a RATIO (0.065 = +6,5%). Shows an arrow + percent. */
  change?: number;
  changeLabel?: string;
  /** Is an increase good news? Colors the arrow (wages: true, prices/debt: false). */
  upIsGood?: boolean;
  w?: number;
  h?: number;
  dur?: number;
  theme?: string | DataTheme;
}

/** Big number card with a label and a change arrow. The number counts up, the arrow pops after. */
export const StatCard: React.FC<StatCardProps> = (props) => {
  const { value, format = (n) => formatID(Math.round(n)), label, sub, change, changeLabel, upIsGood = true, w = 860, h = 420, dur = 36 } = props;
  const t = dataTheme(props.theme);
  const { fps } = useVideoConfig();
  const { pl, p, local } = useReveal(props, dur, 6);
  if (!pl.visible) return null;
  const txt = format(countAt(0, value, p));
  const full = format(value);
  const u = Math.min(w / 900, h / 420); // everything scales with the card, so small cards stay inside the frame
  const fs = fitFontSize(full, 190 * u, w - 90 * u, 900, 0.2);
  const up = (change ?? 0) >= 0;
  const good = up === upIsGood;
  const col = good ? t.good : t.bad;
  const pop = springAt(local, 6 + dur, fps, "pop");
  const pct = change === undefined ? "" : `${up ? "+" : "-"}${formatID(Math.abs(change) * 100, 1)}%`;
  return (
    <g transform={pl.transform} opacity={pl.opacity}>
      <g transform={`translate(${-w / 2} ${-h / 2})`}>
        <rect width={w} height={h} rx={36 * u} fill={t.panel} stroke={t.ink} strokeWidth={6 * u} />
        <text x={46 * u} y={86 * u} fontFamily={FONT.display} fontWeight={800} fontSize={40 * u} fill={t.muted}>
          {label}
        </text>
        <text x={46 * u} y={(86 + 24) * u + fs * 0.95} fontFamily={FONT.display} fontWeight={900} fontSize={fs} fill={t.ink} style={{ fontVariantNumeric: "tabular-nums" }}>
          {txt}
        </text>
        {sub ? (
          <text x={46 * u} y={h - (change === undefined ? 40 : 112) * u} fontFamily={FONT.display} fontWeight={600} fontSize={34 * u} fill={t.muted}>
            {sub}
          </text>
        ) : null}
        {change !== undefined ? (
          <g transform={`translate(${46 * u} ${h - 58 * u}) scale(${pop * u})`} opacity={Math.min(1, pop)}>
            <path d={up ? "M 0 -4 L 24 -42 L 48 -4 Z" : "M 0 -42 L 24 -4 L 48 -42 Z"} fill={col} />
            <text x={64} y={-2} fontFamily={FONT.display} fontWeight={900} fontSize={50} fill={col} style={{ fontVariantNumeric: "tabular-nums" }}>
              {pct}
              {changeLabel ? (
                <tspan fontSize={32} fontWeight={700} fill={t.muted} dx={14}>
                  {changeLabel}
                </tspan>
              ) : null}
            </text>
          </g>
        ) : null}
      </g>
    </g>
  );
};
