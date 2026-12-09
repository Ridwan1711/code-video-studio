import React from "react";
import { useCurrentFrame } from "remotion";
import { FONT } from "../core/theme";
import { clamp01 } from "../core/motion";
import { estimateTextWidth } from "../core/text";
import { useStage, useSvgId } from "../stage/Stage";
import { KIDS } from "./theme";
import type { LyricLine } from "./syllables";

export interface BouncingBallLyricsProps {
  lines: LyricLine[];
  /** Baseline of the current line (default 62% of the height). */
  y?: number;
  /** Max font size (shrinks to fit the width). Default 96. */
  fontSize?: number;
  /** Show the next line, dim, below the current one (default true). */
  next?: boolean;
  /** Width the lyric may use (default 92% of the stage). */
  maxWidth?: number;
  ballColor?: string;
}

const W_TXT = 900;
const widthOf = (t: string, fs: number) => estimateTextWidth(t, fs, W_TXT);

/** Layout of one line: x of every syllable (left edge) and the total width, at font size fs. */
function layout(line: LyricLine, fs: number) {
  const space = fs * 0.28;
  let x = 0;
  const xs = line.syllables.map((s) => {
    const x0 = x;
    x += widthOf(s.text, fs) + (s.space ? space : 0);
    return x0;
  });
  const total = x - (line.syllables[line.syllables.length - 1]?.space ? space : 0);
  return { xs, total };
}

/**
 * Sing-along lyrics: the line that is being sung fills syllable by syllable, a ball hops over every syllable
 * and lands exactly on its start frame. Times are LOCAL frames of the scene (use melody_to_wav.py timings).
 * Slow, soft motion only: no flashing, text always readable.
 */
export const BouncingBallLyrics: React.FC<BouncingBallLyricsProps> = ({ lines, y, fontSize = 96, next = true, maxWidth, ballColor = KIDS.coral }) => {
  const frame = useCurrentFrame();
  const { W, H } = useStage();
  const id = useSvgId("bb");
  const mw = maxWidth ?? W * 0.92;
  const baseY = y ?? H * 0.62;

  // current line = last line that started, else the first
  let ci = 0;
  for (let i = 0; i < lines.length; i++) if (frame >= lines[i].startFrame - 12) ci = i;
  const line = lines[ci];
  if (!line) return null;
  const fs = Math.min(fontSize, (fontSize * mw) / Math.max(1, layout(line, fontSize).total));
  const L = layout(line, fs);
  const x0 = (W - L.total) / 2;
  const nextLine = next ? lines[ci + 1] : undefined;
  const gone = frame > line.endFrame + 20 && !nextLine;
  const fadeIn = clamp01((frame - (line.startFrame - 12)) / 8);

  // ball: lands on syllable i at its startFrame, arcs to i+1
  const cx = (i: number) => x0 + L.xs[i] + widthOf(line.syllables[i].text, fs) / 2;
  const top = baseY - fs * 1.25;
  let bx = cx(0);
  let by = top - fs * 0.22;
  let sq = 1;
  const syl = line.syllables;
  const first = syl[0].startFrame;
  if (frame >= first) {
    let k = 0;
    for (let i = 0; i < syl.length; i++) if (frame >= syl[i].startFrame) k = i;
    const a = syl[k];
    const nxt = syl[k + 1];
    if (nxt) {
      const u = clamp01((frame - a.startFrame) / Math.max(1, nxt.startFrame - a.startFrame));
      bx = cx(k) + (cx(k + 1) - cx(k)) * u;
      const h = Math.min(fs * 0.9, 40 + Math.abs(cx(k + 1) - cx(k)) * 0.25);
      by = top - fs * 0.22 - 4 * h * u * (1 - u);
      sq = u < 0.12 ? 0.8 + (u / 0.12) * 0.2 : 1;
    } else {
      bx = cx(k);
      by = top - fs * 0.22 - Math.max(0, 1 - (frame - a.startFrame) / 6) * 0;
      sq = 1;
    }
  }
  const r = fs * 0.24;

  const renderLine = (ln: LyricLine, base: number, size: number, xl: number, sung: boolean, dim: number) => (
    <g opacity={dim}>
      {ln.syllables.map((s, i) => {
        const p = sung ? clamp01((frame - s.startFrame) / Math.max(1, s.endFrame - s.startFrame)) : 0;
        const w = widthOf(s.text, size);
        const x = xl + layout(ln, size).xs[i];
        return (
          <g key={i}>
            <clipPath id={`${id}${ci}${i}`}>
              <rect x={x - 6} y={base - size * 1.1} width={(w + 12) * p} height={size * 1.4} />
            </clipPath>
            <text x={x} y={base} fontFamily={FONT.display} fontWeight={W_TXT} fontSize={size} fill={KIDS.lyricIdle} stroke={KIDS.cream} strokeWidth={size * 0.12} paintOrder="stroke" strokeLinejoin="round">
              {s.text}
            </text>
            {sung ? (
              <text x={x} y={base} clipPath={`url(#${id}${ci}${i})`} fontFamily={FONT.display} fontWeight={W_TXT} fontSize={size} fill={KIDS.lyricSung} stroke={KIDS.cream} strokeWidth={size * 0.12} paintOrder="stroke" strokeLinejoin="round">
                {s.text}
              </text>
            ) : null}
          </g>
        );
      })}
    </g>
  );

  const nfs = nextLine ? Math.min(fs * 0.62, (fs * 0.62 * mw) / Math.max(1, layout(nextLine, fs * 0.62).total)) : 0;
  const nL = nextLine ? layout(nextLine, nfs) : null;
  return (
    <g opacity={gone ? 0 : fadeIn}>
      {renderLine(line, baseY, fs, x0, true, 1)}
      {nextLine && nL ? renderLine(nextLine, baseY + fs * 1.25, nfs, (W - nL.total) / 2, false, 0.75) : null}
      {frame >= first - 10 && frame <= line.endFrame + 6 ? (
        <g transform={`translate(${bx} ${by}) scale(${1 / sq} ${sq})`}>
          <ellipse cy={r * 2.1 + (top - by) * 0} rx={r * 0.9} ry={r * 0.25} fill="#000" opacity={0.0} />
          <circle r={r} fill={ballColor} stroke={KIDS.ink} strokeWidth={4} />
          <circle cx={-r * 0.3} cy={-r * 0.3} r={r * 0.28} fill="#fff" opacity={0.85} />
        </g>
      ) : null}
    </g>
  );
};
