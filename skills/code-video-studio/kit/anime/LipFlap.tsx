/**
 * Lip flap: a mouth that follows the REAL word timings of the scene.
 *
 *   const lip = useLipFlap({ speaker: "budi" });   // { shape: "closed"|"a"|"i"|"u"|"e"|"o", open, speaking }
 *   <AnimeMouth shape={lip.shape} open={lip.open} />
 *
 * Shapes (anime uses few): closed, a (wide open), i (thin wide), u (pucker), e (half), o (round).
 * The mouth is held on twos (`hold` frames), and closes between syllables, so it reads as drawn.
 * With `envelope` (analyze_audio.py) the opening follows the voice loudness, else a syllable estimate.
 */
import React from "react";
import { useCurrentFrame } from "remotion";
import { clamp01 } from "../core/motion";
import { useSceneOptional, vowelAt, wordAt } from "../core/timeline";
import { ANIME, MouthShape, shapeForVowel } from "./anime";

export type LipTalking = boolean | "auto" | { speaker: string; narrator?: boolean };

export interface LipState {
  shape: MouthShape;
  /** Openness 0..1. */
  open: number;
  speaking: boolean;
}

const SILENT: LipState = { shape: "closed", open: 0, speaking: false };

export function useLipFlap(talking: LipTalking = "auto", hold = 2): LipState {
  const frame = useCurrentFrame();
  const ctx = useSceneOptional();
  if (talking === false) return SILENT;
  const qf = frame - (frame % hold);
  if (talking === true) {
    // free-running chatter (no timeline): cycle shapes deterministically
    const seq: MouthShape[] = ["a", "e", "o", "i", "a", "u"];
    const k = Math.floor(frame / (hold * 2));
    return { shape: seq[k % seq.length], open: 0.55 + 0.45 * Math.abs(Math.sin(k * 1.7)), speaking: true };
  }
  if (!ctx) return SILENT;
  const { words, envelope } = ctx.scene;
  const idx = wordAt(words, qf, 0);
  if (idx < 0) return SILENT;
  const w = words[idx];
  if (typeof talking === "object") {
    const mine = w.speaker ? w.speaker === talking.speaker : !!talking.narrator || talking.speaker === "narrator";
    if (!mine) return SILENT;
  }
  const groups = (w.text.toLowerCase().match(/[aiueo]+/g) ?? ["a"]).length;
  const span = Math.max(1, w.endFrame - w.startFrame + 1);
  const p = clamp01((qf - w.startFrame) / span);
  // one open/close cycle per syllable
  const syl = Math.abs(Math.sin(Math.PI * p * groups));
  let open: number;
  if (envelope && envelope.length > qf) open = clamp01((envelope[Math.max(0, qf)] ?? 0) / 70);
  else open = 0.2 + 0.8 * syl;
  if (open < 0.22) return { shape: "closed", open: 0, speaking: true };
  return { shape: shapeForVowel(vowelAt(w, qf)), open: Math.min(1, open), speaking: true };
}

/** Text of the line being spoken, if any (handy for debugging / bubbles). */
export const useSpokenWord = () => {
  const frame = useCurrentFrame();
  const ctx = useSceneOptional();
  if (!ctx) return null;
  const i = wordAt(ctx.scene.words, frame);
  return i < 0 ? null : ctx.scene.words[i];
};

const IN = ANIME.mouth;

/** Open mouth shapes, origin = mouth center. `open` 0..1 scales the height, `wide` the width. */
export const AnimeMouth: React.FC<{ shape: Exclude<MouthShape, "closed">; open?: number; wide?: number; ink?: string }> = ({
  shape,
  open = 1,
  wide = 1,
  ink = ANIME.ink,
}) => {
  const o = Math.max(0.2, Math.min(1, open));
  let d: string;
  let teeth = 0;
  let tongue = 0;
  switch (shape) {
    case "a": {
      const h = 14 + 30 * o;
      d = `M -21 -2 Q 0 -6 21 -2 C 23 ${h * 0.75} 11 ${h} 0 ${h} C -11 ${h} -23 ${h * 0.75} -21 -2 Z`;
      teeth = 7;
      tongue = h;
      break;
    }
    case "i": {
      const h = 8 + 9 * o;
      d = `M -24 0 Q 0 -5 24 0 Q 21 ${h} 0 ${h + 2} Q -21 ${h} -24 0 Z`;
      teeth = h * 0.62;
      break;
    }
    case "u": {
      const rx = 8 + 4 * o;
      const ry = 8 + 7 * o;
      d = `M ${-rx} 6 A ${rx} ${ry} 0 1 0 ${rx} 6 A ${rx} ${ry} 0 1 0 ${-rx} 6 Z`;
      break;
    }
    case "o": {
      const rx = 12 + 5 * o;
      const ry = 14 + 12 * o;
      d = `M ${-rx} 8 A ${rx} ${ry} 0 1 0 ${rx} 8 A ${rx} ${ry} 0 1 0 ${-rx} 8 Z`;
      tongue = 8 + ry * 0.8;
      break;
    }
    default: {
      const h = 10 + 16 * o;
      d = `M -18 -1 Q 0 -5 18 -1 C 20 ${h * 0.7} 9 ${h} 0 ${h} C -9 ${h} -20 ${h * 0.7} -18 -1 Z`;
      teeth = 5;
      tongue = h;
    }
  }
  const id = `m${shape}`;
  return (
    <g transform={`scale(${wide} 1)`}>
      <defs>
        <clipPath id={`${id}-c`}>
          <path d={d} />
        </clipPath>
      </defs>
      <path d={d} fill={IN} />
      <g clipPath={`url(#${id}-c)`}>
        {tongue ? <ellipse cx={0} cy={tongue * 0.92} rx={12} ry={Math.max(5, tongue * 0.32)} fill={ANIME.tongue} /> : null}
        {teeth ? <rect x={-30} y={-6} width={60} height={teeth + 6} fill="#fff" /> : null}
      </g>
      <path d={d} fill="none" stroke={ink} strokeWidth={3.4} strokeLinejoin="round" />
    </g>
  );
};

/** Resting (closed) mouths that carry the expression. */
export const RestMouth: React.FC<{ kind: string; ink?: string }> = ({ kind, ink = ANIME.ink }) => {
  const stroke = { fill: "none", stroke: ink, strokeWidth: 4.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (kind) {
    case "grin":
      return (
        <g>
          <path d="M -30 -4 Q 0 5 30 -4 Q 24 30 0 32 Q -24 30 -30 -4 Z" fill={IN} />
          <path d="M -30 -4 Q 0 5 30 -4 L 27 6 Q 0 14 -27 6 Z" fill="#fff" />
          <ellipse cx={0} cy={25} rx={12} ry={6} fill={ANIME.tongue} />
          <path d="M -30 -4 Q 0 5 30 -4 Q 24 30 0 32 Q -24 30 -30 -4 Z" fill="none" stroke={ink} strokeWidth={3.6} strokeLinejoin="round" />
        </g>
      );
    case "flat":
      return <path d="M -17 5 L 17 5" {...stroke} />;
    case "frown":
      return <path d="M -20 13 Q 0 -4 20 13" {...stroke} />;
    case "smirk":
      return (
        <g>
          <path d="M -22 8 Q 2 14 24 -5" {...stroke} />
          <path d="M 24 -5 l 6 -4" {...stroke} strokeWidth={3.2} />
        </g>
      );
    case "cat":
      return <path d="M -22 0 Q -11 15 0 3 Q 11 15 22 0" {...stroke} strokeWidth={4} />;
    case "wavy":
      return <path d="M -30 6 q 8 -11 15 0 t 15 0 t 15 0 t 15 0" {...stroke} strokeWidth={4} />;
    case "pout":
      return <path d="M -13 7 Q -5 0 0 6 Q 6 13 13 4" {...stroke} strokeWidth={4} />;
    case "gasp":
      return (
        <g>
          <ellipse cx={0} cy={14} rx={18} ry={26} fill={IN} />
          <ellipse cx={0} cy={30} rx={11} ry={8} fill={ANIME.tongue} />
          <ellipse cx={0} cy={14} rx={18} ry={26} fill="none" stroke={ink} strokeWidth={3.6} />
        </g>
      );
    case "teeth":
      return (
        <g>
          <path d="M -32 -6 Q 0 -12 32 -6 L 30 20 Q 0 26 -30 20 Z" fill="#fff" stroke={ink} strokeWidth={4} strokeLinejoin="round" />
          <path d="M -16 -9 L -16 23 M 0 -10 L 0 24 M 16 -9 L 16 23 M -31 7 L 31 7" stroke={ink} strokeWidth={2.4} fill="none" />
        </g>
      );
    case "wail":
      return (
        <g>
          <path d="M -36 -8 Q 0 -16 36 -8 Q 44 40 0 48 Q -44 40 -36 -8 Z" fill={IN} />
          <ellipse cx={0} cy={36} rx={17} ry={11} fill={ANIME.tongue} />
          <path d="M -36 -8 Q 0 -16 36 -8 L 33 3 Q 0 -5 -33 3 Z" fill="#fff" />
          <path d="M -36 -8 Q 0 -16 36 -8 Q 44 40 0 48 Q -44 40 -36 -8 Z" fill="none" stroke={ink} strokeWidth={3.8} strokeLinejoin="round" />
        </g>
      );
    case "smile":
    default:
      return <path d="M -20 0 Q 0 16 20 0" {...stroke} />;
  }
};
