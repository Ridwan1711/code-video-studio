import React from "react";
import { FONT } from "../core/theme";
import { PlaceProps } from "../core/Place";
import { wrapText } from "../core/text";
import { useReveal } from "../data/reveal";
import { KIDS } from "./theme";

export interface MoralCardProps extends PlaceProps {
  /** The lesson, one short sentence in kid words ("Sabar itu bikin kita sampai juga."). */
  text: string;
  title?: string;
  w?: number;
  fontSize?: number;
}

const Star: React.FC<{ r: number }> = ({ r }) => {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.48;
    return `${Math.cos(a) * rr},${Math.sin(a) * rr}`;
  }).join(" ");
  return <polygon points={pts} fill={KIDS.sunny} stroke={KIDS.ink} strokeWidth={5} strokeLinejoin="round" />;
};

/** End-of-story "pesan hari ini" card: big words, a star that sways gently (no blinking). */
export const MoralCard: React.FC<MoralCardProps> = (props) => {
  const { text, title = "PESAN HARI INI", w = 900, fontSize = 64 } = props;
  const { pl, local } = useReveal(props, 14);
  if (!pl.visible) return null;
  const lines = wrapText(text, fontSize, w - 120, 900);
  const h = 190 + lines.length * fontSize * 1.25;
  const sway = Math.sin(local * 0.08) * 6;
  return (
    <g transform={pl.transform} opacity={pl.opacity}>
      <g transform={`translate(${-w / 2} ${-h / 2})`}>
        <rect width={w} height={h} rx={56} fill={KIDS.cream} stroke={KIDS.ink} strokeWidth={7} />
        <rect x={20} y={20} width={w - 40} height={h - 40} rx={40} fill="none" stroke={KIDS.sunny} strokeWidth={6} strokeDasharray="4 18" strokeLinecap="round" />
        <g transform={`translate(${w / 2} 20) rotate(${sway})`}>
          <Star r={50} />
        </g>
        <text x={w / 2} y={128} textAnchor="middle" fontFamily={FONT.display} fontWeight={900} fontSize={36} fill={KIDS.coral} letterSpacing={3}>
          {title}
        </text>
        {lines.map((l, i) => (
          <text key={i} x={w / 2} y={200 + i * fontSize * 1.25} textAnchor="middle" fontFamily={FONT.display} fontWeight={900} fontSize={fontSize} fill={KIDS.ink}>
            {l}
          </text>
        ))}
      </g>
    </g>
  );
};
