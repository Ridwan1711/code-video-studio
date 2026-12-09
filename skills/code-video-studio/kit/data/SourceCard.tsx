import React from "react";
import { FONT } from "../core/theme";
import type { PlaceProps } from "../core/Place";
import { estimateTextWidth, fitFontSize } from "../core/text";
import { dataTheme, type DataTheme } from "./theme";
import type { DataSource } from "./data";
import { itemProgress, useReveal } from "./reveal";

export interface SourceCardProps extends PlaceProps {
  sources: DataSource[];
  title?: string;
  /** "Data per 12 Desember 2024. Angka dibulatkan." etc. Always date a data video. */
  footnote?: string;
  w?: number;
  fontSize?: number;
  gap?: number;
  theme?: string | DataTheme;
}

const MONTH = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
/** "2024-12-12" -> "12 Des 2024" (hand-formatted: no Intl). */
export const dateID = (iso: string): string => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${Number(m[3])} ${MONTH[Number(m[2]) - 1]} ${m[1]}` : iso;
};

/** "https://www.cnnindonesia.com/ekonomi/..." -> "cnnindonesia.com/ekonomi/..." (shortened to fit). */
export const shortUrl = (url: string, maxChars: number): string => {
  const s = url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
  return s.length <= maxChars ? s : s.slice(0, Math.max(8, maxChars - 1)) + "…";
};

/** End card: where every number came from (name, link, date), staggered in. Required last scene of a data video. */
export const SourceCard: React.FC<SourceCardProps> = (props) => {
  const { sources, title = "SUMBER DATA", footnote, w = 920, fontSize = 36, gap = 10 } = props;
  const t = dataTheme(props.theme);
  const { pl, local } = useReveal(props, 14);
  if (!pl.visible) return null;
  const rowH = fontSize * 3.35;
  const headH = fontSize * 2.3;
  const footH = footnote ? fontSize * 1.9 : 0;
  const h = headH + sources.length * rowH + footH + 30;
  const inner = w - 80;
  const mono = fontSize * 0.74;
  const maxChars = Math.floor(inner / (mono * 0.62));
  return (
    <g transform={pl.transform} opacity={pl.opacity}>
      <g transform={`translate(${-w / 2} ${-h / 2})`}>
        <rect width={w} height={h} rx={32} fill={t.panel} stroke={t.ink} strokeWidth={6} />
        <text x={40} y={fontSize * 1.55} fontFamily={FONT.display} fontWeight={900} fontSize={fontSize * 0.95} fill={t.accent} letterSpacing={2}>
          {title}
        </text>
        <line x1={40} x2={w - 40} y1={headH - 14} y2={headH - 14} stroke={t.grid} strokeWidth={3} />
        {sources.map((s, i) => {
          const p = itemProgress(local, i, gap, 12);
          const y = headH + i * rowH;
          const nameFs = fitFontSize(s.name, fontSize, inner - estimateTextWidth(dateID(s.date), fontSize * 0.8, 700) - 20, 900, 0.6);
          return (
            <g key={s.url} opacity={p} transform={`translate(0 ${(1 - p) * 14})`}>
              <text x={40} y={y + fontSize * 0.95} fontFamily={FONT.display} fontWeight={900} fontSize={nameFs} fill={t.ink}>
                {s.name}
              </text>
              <text x={w - 40} y={y + fontSize * 0.95} textAnchor="end" fontFamily={FONT.display} fontWeight={700} fontSize={fontSize * 0.8} fill={t.muted}>
                {dateID(s.date)}
              </text>
              <text x={40} y={y + fontSize * 1.95} fontFamily={FONT.mono} fontWeight={600} fontSize={mono} fill={t.muted}>
                {shortUrl(s.url, maxChars)}
              </text>
              {s.license ? (
                <text x={40} y={y + fontSize * 2.75} fontFamily={FONT.display} fontWeight={600} fontSize={fontSize * 0.62} fill={t.muted}>
                  {s.license}
                </text>
              ) : null}
            </g>
          );
        })}
        {footnote ? (
          <text x={40} y={h - 28} fontFamily={FONT.display} fontWeight={700} fontSize={fontSize * 0.7} fill={t.ink}>
            {footnote}
          </text>
        ) : null}
      </g>
    </g>
  );
};
