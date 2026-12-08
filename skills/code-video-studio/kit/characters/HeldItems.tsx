/**
 * Items a Stickman can hold. Drawn with the grip point at (0,0), upright.
 */
import React from "react";
import { estimateTextWidth } from "../core/text";
import { FONT, INK } from "../core/theme";

export type HeldItemName =
  | "cup"
  | "phone"
  | "money"
  | "moneybag"
  | "sign"
  | "briefcase"
  | "mic"
  | "mug"
  | "book"
  | "flag";

export const HeldItem: React.FC<{
  item: HeldItemName;
  /** Text for "sign" / "flag" / "moneybag". */
  text?: string;
  color?: string;
  /** Counter-flip text when the character faces left. */
  flipped?: boolean;
}> = ({ item, text, color, flipped }) => {
  const unflip = flipped ? "scale(-1 1)" : undefined;
  switch (item) {
    case "cup":
      return (
        <g>
          <rect x={-16} y={-34} width={34} height={38} rx={4} fill={color ?? "#CBD5E1"} stroke={INK} strokeWidth={4} />
          <circle cx={1} cy={-38} r={7} fill="#FACC15" stroke={INK} strokeWidth={2.5} />
        </g>
      );
    case "phone":
      return (
        <g transform="rotate(-8)">
          <rect x={-13} y={-46} width={28} height={50} rx={6} fill={INK} />
          <rect x={-9} y={-41} width={20} height={36} rx={3} fill={color ?? "#38BDF8"} />
        </g>
      );
    case "money":
      return (
        <g>
          {[-18, 0, 18].map((r, i) => (
            <g key={i} transform={`rotate(${r})`}>
              <rect x={-14} y={-58} width={28} height={56} rx={4} fill={color ?? "#4ADE80"} stroke={INK} strokeWidth={3.5} />
              <circle cx={0} cy={-30} r={7} fill="none" stroke="#166534" strokeWidth={3} />
            </g>
          ))}
        </g>
      );
    case "moneybag": {
      const label = text ?? "Rp";
      const fs = Math.min(26, (26 * 70) / Math.max(1, estimateTextWidth(label, 26)));
      return (
        <g transform="translate(0, 34)">
          <ellipse cx={0} cy={10} rx={42} ry={34} fill={color ?? "#F59E0B"} stroke={INK} strokeWidth={5} />
          <path d="M -14 -24 L 14 -24 L 8 -34 L -8 -34 Z" fill="#D97706" stroke={INK} strokeWidth={4} />
          <g transform={unflip}>
            <text textAnchor="middle" y={10 + fs * 0.36} fontFamily={FONT.display} fontWeight={900} fontSize={fs} fill="#FFFFFF" stroke={INK} strokeWidth={2} paintOrder="stroke fill">
              {label}
            </text>
          </g>
        </g>
      );
    }
    case "sign": {
      // Board extends AWAY from the body so it never covers the head.
      const label = text ?? "TOLONG";
      const w = Math.max(130, estimateTextWidth(label, 28) + 40);
      const cx = w / 2 - 24;
      return (
        <g>
          <line x1={0} y1={30} x2={0} y2={-80} stroke="#92400E" strokeWidth={8} strokeLinecap="round" />
          <rect x={cx - w / 2} y={-150} width={w} height={74} rx={8} fill={color ?? "#FFFBEB"} stroke={INK} strokeWidth={5} />
          <g transform={`translate(${cx} 0) ${unflip ?? ""}`}>
            <text textAnchor="middle" y={-102} fontFamily={FONT.display} fontWeight={900} fontSize={28} fill={INK}>
              {label}
            </text>
          </g>
        </g>
      );
    }
    case "briefcase":
      return (
        <g>
          <path d="M -10 2 L -10 -6 L 10 -6 L 10 2" fill="none" stroke={INK} strokeWidth={5} />
          <rect x={-30} y={2} width={60} height={42} rx={6} fill={color ?? "#92400E"} stroke={INK} strokeWidth={5} />
          <line x1={-30} y1={18} x2={30} y2={18} stroke={INK} strokeWidth={3} />
        </g>
      );
    case "mic":
      return (
        <g transform="rotate(-20)">
          <rect x={-5} y={-30} width={10} height={36} rx={4} fill={INK} />
          <circle cx={0} cy={-38} r={13} fill={color ?? "#94A3B8"} stroke={INK} strokeWidth={4} />
        </g>
      );
    case "mug":
      return (
        <g>
          <rect x={-16} y={-30} width={30} height={34} rx={5} fill={color ?? "#FFFFFF"} stroke={INK} strokeWidth={4} />
          <path d="M 14 -22 Q 28 -18 14 -6" fill="none" stroke={INK} strokeWidth={4} />
          <path d="M -6 -40 q 4 -8 0 -14 M 4 -40 q 4 -8 0 -14" fill="none" stroke="#94A3B8" strokeWidth={3} strokeLinecap="round" />
        </g>
      );
    case "book":
      return (
        <g transform="rotate(-6)">
          <rect x={-26} y={-40} width={52} height={40} rx={4} fill={color ?? "#3B82F6"} stroke={INK} strokeWidth={4} />
          <line x1={0} y1={-40} x2={0} y2={0} stroke={INK} strokeWidth={3} />
        </g>
      );
    case "flag":
      return (
        <g>
          <line x1={0} y1={30} x2={0} y2={-120} stroke={INK} strokeWidth={6} strokeLinecap="round" />
          <path d="M 0 -120 L 70 -105 L 0 -88 Z" fill={color ?? "#EF4444"} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
          {text ? (
            <g transform={unflip}>
              <text x={flipped ? -24 : 24} y={-100} textAnchor="middle" fontFamily={FONT.display} fontWeight={900} fontSize={14} fill="#FFF">
                {text}
              </text>
            </g>
          ) : null}
        </g>
      );
  }
};
