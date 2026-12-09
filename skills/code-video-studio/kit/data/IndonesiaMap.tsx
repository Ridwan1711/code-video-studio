import React from "react";
import { FONT } from "../core/theme";
import type { PlaceProps } from "../core/Place";
import { estimateTextWidth } from "../core/text";
import { useSvgId } from "../stage/Stage";
import { dataTheme, mixColor, type DataTheme } from "./theme";
import { GEO_H, GEO_W, INDONESIA_GEO } from "./indonesiaGeo";
import { compactID } from "./scale";
import { itemProgress, useReveal } from "./reveal";

/**
 * The bundled outlines are Natural Earth 5.1.1 (33 provinces). Newer provinces are drawn inside their
 * parent shape, and take the parent's value only when the parent has none of its own.
 */
export const GEO_ALIAS: Record<string, string> = {
  "ID-KU": "ID-KI", // Kalimantan Utara -> Kalimantan Timur
  "ID-PT": "ID-PA", // Papua Tengah
  "ID-PE": "ID-PA", // Papua Pegunungan
  "ID-PS": "ID-PA", // Papua Selatan
  "ID-PD": "ID-PB", // Papua Barat Daya -> Papua Barat
};

/** Short display names for labels. */
export const PROVINCE_SHORT: Record<string, string> = {
  "ID-JK": "DKI Jakarta",
  "ID-BB": "Babel",
  "ID-KR": "Kep. Riau",
  "ID-YO": "DIY",
  "ID-SU": "Sumut",
  "ID-SB": "Sumbar",
  "ID-SS": "Sumsel",
  "ID-KI": "Kaltim",
  "ID-KB": "Kalbar",
  "ID-KS": "Kalsel",
  "ID-KT": "Kalteng",
  "ID-JB": "Jabar",
  "ID-JT": "Jateng",
  "ID-JI": "Jatim",
  "ID-NB": "NTB",
  "ID-NT": "NTT",
  "ID-SA": "Sulut",
  "ID-ST": "Sulteng",
  "ID-SN": "Sulsel",
  "ID-SG": "Sultra",
  "ID-SR": "Sulbar",
  "ID-MU": "Malut",
  "ID-PA": "Papua",
  "ID-PB": "Papua Barat",
};

export interface IndonesiaMapProps extends PlaceProps {
  /** Value per ISO 3166-2 province code ("ID-JK"). Missing provinces are drawn in the no-data color. */
  values: Record<string, number>;
  /** Rendered width in stage px (height follows the aspect ratio). */
  w?: number;
  /** Color domain; default = min/max of the values. */
  domain?: [number, number];
  /** Provinces to outline + label (ISO codes). */
  highlight?: string[];
  /** "highlight" labels only the highlighted ones (default), "none", or "all". */
  labels?: "highlight" | "all" | "none";
  format?: (n: number) => string;
  /** Show the gradient legend with min / max (default true). */
  legend?: boolean;
  legendLabel?: string;
  /** Frames for the whole reveal (provinces fade in west -> east). */
  dur?: number;
  fontSize?: number;
  theme?: string | DataTheme;
}

const resolve = (values: Record<string, number>, code: string): number | undefined => {
  if (code in values) return values[code];
  for (const [alias, parent] of Object.entries(GEO_ALIAS)) {
    if (parent === code && alias in values) return values[alias];
  }
  return undefined;
};

/**
 * Indonesia choropleth: one sequential single-hue ramp, no-data in a neutral grey, highlighted
 * provinces outlined and labelled with their value. Geometry: Natural Earth (public domain).
 */
export const IndonesiaMap: React.FC<IndonesiaMapProps> = (props) => {
  const { values, w = 960, highlight = [], labels = "highlight", format = compactID, legend = true, legendLabel, dur = 40, fontSize = 26 } = props;
  const t = dataTheme(props.theme);
  const id = useSvgId("im");
  const { pl, local } = useReveal(props, dur);
  if (!pl.visible) return null;

  const k = w / GEO_W;
  const h = GEO_H * k;
  const codes = Object.keys(INDONESIA_GEO);
  const vals = codes.map((c) => resolve(values, c)).filter((v): v is number => v !== undefined);
  const [lo, hi] = props.domain ?? [Math.min(...vals), Math.max(...vals)];
  const colorOf = (v: number | undefined) => (v === undefined ? t.noData : mixColor(t.ramp[0], t.ramp[1], hi === lo ? 0.5 : (v - lo) / (hi - lo)));
  // reveal order: west -> east by centroid x
  const order = [...codes].sort((a, b) => INDONESIA_GEO[a].cx - INDONESIA_GEO[b].cx);
  const each = Math.max(6, dur * 0.4);
  const gap = (dur - each) / Math.max(1, order.length - 1);
  const hot = new Set(highlight);
  const strokeW = 1.1 / k;

  return (
    <g transform={pl.transform} opacity={pl.opacity}>
      <g transform={`translate(${-w / 2} ${-h / 2}) scale(${k})`}>
        {order.map((c, i) => {
          const g = INDONESIA_GEO[c];
          const p = itemProgress(local, i, gap, each);
          return <path key={c} d={g.d} fill={colorOf(resolve(values, c))} stroke={t.bg} strokeWidth={strokeW} strokeLinejoin="round" opacity={p} />;
        })}
        {highlight.map((c) => {
          const g = INDONESIA_GEO[c];
          return g ? <path key={c} d={g.d} fill="none" stroke={t.accent} strokeWidth={3.2 / k} strokeLinejoin="round" opacity={Math.min(1, Math.max(0, (local - dur) / 8))} /> : null;
        })}
        {labels !== "none" &&
          codes
            .filter((c) => labels === "all" || hot.has(c))
            .map((c) => {
              const g = INDONESIA_GEO[c];
              const v = resolve(values, c);
              const name = PROVINCE_SHORT[c] ?? g.name;
              const txt = v === undefined ? name : `${name} ${format(v)}`;
              const fs = (labels === "all" ? fontSize * 0.55 : fontSize) / k;
              const bw = estimateTextWidth(txt, fs, 800) + 18 / k;
              const bh = fs * 1.6;
              const op = labels === "all" ? Math.min(1, Math.max(0, (local - dur) / 8)) : Math.min(1, Math.max(0, (local - dur) / 8));
              return (
                <g key={c} opacity={op}>
                  <rect x={g.cx - bw / 2} y={g.cy - bh / 2} width={bw} height={bh} rx={bh / 3} fill={t.ink} opacity={0.92} />
                  <text x={g.cx} y={g.cy + fs * 0.35} textAnchor="middle" fontFamily={FONT.display} fontWeight={800} fontSize={fs} fill={t.panel}>
                    {txt}
                  </text>
                </g>
              );
            })}
      </g>
      {legend ? (
        <g transform={`translate(${-w * 0.3} ${h / 2 + 34})`} opacity={Math.min(1, Math.max(0, (local - dur * 0.5) / 12))}>
          <defs>
            <linearGradient id={`${id}g`} x1="0" x2="1">
              <stop offset="0" stopColor={t.ramp[0]} />
              <stop offset="1" stopColor={t.ramp[1]} />
            </linearGradient>
          </defs>
          <rect width={w * 0.6} height={22} rx={11} fill={`url(#${id}g)`} stroke={t.muted} strokeWidth={1.5} />
          <text y={58} fontFamily={FONT.display} fontWeight={800} fontSize={fontSize} fill={t.ink}>
            {format(lo)}
          </text>
          <text x={w * 0.6} y={58} textAnchor="end" fontFamily={FONT.display} fontWeight={800} fontSize={fontSize} fill={t.ink}>
            {format(hi)}
          </text>
          {legendLabel ? (
            <text x={w * 0.3} y={58} textAnchor="middle" fontFamily={FONT.display} fontWeight={600} fontSize={fontSize * 0.9} fill={t.muted}>
              {legendLabel}
            </text>
          ) : null}
        </g>
      ) : null}
    </g>
  );
};
