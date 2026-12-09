import React from "react";
import { FONT } from "../core/theme";
import { formatID, formatRupiah } from "../core/format";
import type { PlaceProps } from "../core/Place";
import { dataTheme, type DataTheme } from "./theme";
import { useReveal } from "./reveal";

export interface CountProps extends PlaceProps {
  value: number;
  /** Start value of the count-up (default 0). */
  from?: number;
  /** Frames the count takes (default 36). */
  dur?: number;
}

/** Count-up value at a progress 0..1 (deterministic). */
export const countAt = (from: number, to: number, p: number) => from + (to - from) * p;

export interface RupiahTextProps extends CountProps {
  /** "short" = Rp5,4 jt, "full" = Rp5.396.760 (default full: viewers can read exact wages). */
  format?: "short" | "full";
  decimals?: number;
  fontSize?: number;
  color?: string;
  weight?: number;
  anchor?: "start" | "middle" | "end";
  theme?: string | DataTheme;
  /** Text before / after the number, e.g. suffix "/bulan". */
  prefix?: string;
  suffix?: string;
  suffixSize?: number;
}

/** Animated Rupiah amount, Indonesian separators (1.234.567), counted up deterministically. */
export const RupiahText: React.FC<RupiahTextProps> = (props) => {
  const { value, from = 0, dur = 36, format = "full", decimals = 1, fontSize = 96, color, weight = 900, anchor = "middle", prefix = "", suffix, suffixSize } = props;
  const t = dataTheme(props.theme);
  const { pl, p } = useReveal(props, dur);
  if (!pl.visible) return null;
  const v = countAt(from, value, p);
  const txt = format === "short" ? formatRupiah(v, { decimals }) : `Rp${formatID(Math.round(v))}`;
  return (
    <g transform={pl.transform} opacity={pl.opacity}>
      <text textAnchor={anchor} fontFamily={FONT.display} fontWeight={weight} fontSize={fontSize} fill={color ?? t.ink} style={{ fontVariantNumeric: "tabular-nums" }}>
        {prefix}
        {txt}
        {suffix ? (
          <tspan fontSize={suffixSize ?? Math.round(fontSize * 0.42)} fontWeight={700} fill={t.muted} dx={10}>
            {suffix}
          </tspan>
        ) : null}
      </text>
    </g>
  );
};
