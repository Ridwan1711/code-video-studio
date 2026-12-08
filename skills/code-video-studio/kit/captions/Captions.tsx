/**
 * Karaoke captions synced to timeline word frames.
 * Chunks break on punctuation, on pauses, and on length — so a caption never
 * glues the end of one sentence to the start of the next.
 */
import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import { FONT, PIXEL_INK } from "../core/theme";
import { normalizeWord, useSceneOptional, WordTiming } from "../core/timeline";
import { PixelText } from "../pixel/PixelText";

/** "box": active word sits in a rounded box (yellow / blue alternating, like folktale channels). */
export type CaptionStyle = "bold" | "pixel" | "clean" | "box";

export function chunkWords(
  words: WordTiming[],
  maxWords = 3,
  maxChars = 22,
  pauseFrames = 8
): WordTiming[][] {
  const chunks: WordTiming[][] = [];
  let cur: WordTiming[] = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    cur.push(w);
    const next = words[i + 1];
    const chars = cur.map((x) => x.text).join(" ").length;
    const endsClause = /[.,!?;:…—]["')]?$/.test(w.text);
    const pause = next ? next.startFrame - w.endFrame : 0;
    const tooLong = next ? chars + 1 + next.text.length > maxChars : false;
    if (!next || cur.length >= maxWords || endsClause || pause > pauseFrames || tooLong) {
      chunks.push(cur);
      cur = [];
    }
  }
  return chunks;
}

export interface CaptionsProps {
  /** Defaults to the current scene's words. */
  words?: WordTiming[];
  maxWords?: number;
  maxChars?: number;
  style?: CaptionStyle;
  fontSize?: number;
  /** Distance from the bottom edge in px (auto by aspect ratio). */
  bottom?: number;
  color?: string;
  highlightColor?: string;
  /** Words (or "prefix*") always drawn in emphasisColor, e.g. ["juta", "Rp*"]. */
  emphasis?: string[];
  emphasisColor?: string;
  uppercase?: boolean;
  /** Keep trailing punctuation visible (default false: cleaner look). */
  keepPunctuation?: boolean;
  /** Dialogue: active-word color per speaker, e.g. { budi: "#60A5FA" }. Defaults to storyboard speakerColors. */
  speakerColors?: Record<string, string>;
}

export const Captions: React.FC<CaptionsProps> = (props) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const ctx = useSceneOptional();
  const words = props.words ?? ctx?.scene.words ?? [];
  if (!words.length) return null;

  const vertical = height > width;
  const style = props.style ?? "bold";
  const fontSize = props.fontSize ?? Math.round(vertical ? width * 0.06 : height * 0.048);
  const bottom = props.bottom ?? Math.round(vertical ? height * 0.16 : height * 0.11);
  const highlight = props.highlightColor ?? "#FFD43B";
  const base = props.color ?? "#FFFFFF";
  const emphasisColor = props.emphasisColor ?? "#4ADE80";
  const speakerColors = props.speakerColors ?? (ctx?.story?.speakerColors as Record<string, string> | undefined) ?? {};
  const emph = (props.emphasis ?? []).map((e) => ({ wild: e.endsWith("*"), norm: normalizeWord(e) }));
  const isEmph = (t: string) => {
    const n = normalizeWord(t);
    return emph.some((e) => (e.wild ? n.startsWith(e.norm) : n === e.norm));
  };

  const chunks = chunkWords(words, props.maxWords ?? 3, props.maxChars ?? 22);
  let active: WordTiming[] | null = null;
  for (let i = 0; i < chunks.length; i++) {
    const c = chunks[i];
    const start = c[0].startFrame - 2;
    const lastEnd = c[c.length - 1].endFrame;
    const next = chunks[i + 1];
    const until = next ? (next[0].startFrame - lastEnd <= 12 ? next[0].startFrame - 2 : lastEnd + 8) : lastEnd + 10;
    if (frame >= start && frame < until) {
      active = c;
      break;
    }
  }
  if (!active) return null;

  const chunkIn = spring({ frame: frame - (active[0].startFrame - 2), fps, config: { damping: 15, stiffness: 300 } });

  const wordStyle = (w: WordTiming): React.CSSProperties => {
    const isActive = frame >= w.startFrame && frame <= w.endFrame;
    const pop = isActive ? spring({ frame: frame - w.startFrame, fps, config: { damping: 14, stiffness: 260 } }) : 0;
    const activeColor = (w.speaker && speakerColors[w.speaker]) || highlight;
    const color = isEmph(w.text) ? emphasisColor : isActive ? activeColor : base;
    const common: React.CSSProperties = {
      display: "inline-block",
      fontSize,
      lineHeight: 1.15,
      color,
      transform: `scale(${1 + pop * 0.08})`,
    };
    if (style === "clean") {
      return { ...common, fontFamily: FONT.display, fontWeight: 800, textShadow: "0 4px 16px rgba(0,0,0,0.55)" };
    }
    if (style === "box") {
      // end-exclusive, so two touching words never light up on the same frame
      const on = frame >= w.startFrame && frame < Math.max(w.startFrame + 1, w.endFrame);
      const n = words.indexOf(w);
      const boxColor = (w.speaker && speakerColors[w.speaker]) || (n % 2 ? "#3B82F6" : highlight);
      return {
        ...common,
        color: isEmph(w.text) ? emphasisColor : base,
        fontFamily: FONT.display,
        fontWeight: 900,
        WebkitTextStroke: `${Math.max(2, Math.round(fontSize / 14))}px #141418`,
        paintOrder: "stroke fill",
        textShadow: "0 5px 12px rgba(0,0,0,0.4)",
        padding: `0 ${Math.round(fontSize * 0.2)}px`,
        borderRadius: Math.round(fontSize * 0.24),
        background: on ? boxColor : "transparent",
        border: `${Math.max(2, Math.round(fontSize / 18))}px solid ${on ? "#141418" : "transparent"}`,
        transform: `scale(${on ? 1 + pop * 0.08 : 1})`,
      };
    }
    return {
      ...common,
      fontFamily: FONT.display,
      fontWeight: 900,
      WebkitTextStroke: `${Math.max(2, Math.round(fontSize / 16))}px #141418`,
      paintOrder: "stroke fill",
      textShadow: "0 6px 14px rgba(0,0,0,0.45)",
    };
  };

  const display = (t: string) => {
    const s = props.keepPunctuation ? t : t.replace(/[.,;:]+$/, "");
    return props.uppercase || style === "pixel" ? s.toUpperCase() : s;
  };

  if (style === "pixel") {
    // Bitmap font on the pixel grid (no web font), inside an RPG-style window.
    const u = Math.max(2, Math.round(width / (vertical ? 180 : 320)));
    return (
      <div
        style={{
          position: "absolute",
          left: Math.round(width * 0.05),
          right: Math.round(width * 0.05),
          bottom,
          display: "flex",
          justifyContent: "center",
          pointerEvents: "none",
        }}
      >
        <div
          style={{
            display: "flex",
            gap: 4 * u,
            flexWrap: "wrap",
            justifyContent: "center",
            background: "#1E1B2E",
            border: `${u}px solid ${PIXEL_INK}`,
            boxShadow: `inset 0 0 0 ${u}px #FFF3C4, ${u}px ${u}px 0 ${PIXEL_INK}`,
            padding: `${3 * u}px ${4 * u}px`,
          }}
        >
          {active.map((w, i) => {
            const isActive = frame >= w.startFrame && frame <= w.endFrame;
            const activeColor = (w.speaker && speakerColors[w.speaker]) || highlight;
            const color = isEmph(w.text) ? emphasisColor : isActive ? activeColor : base;
            return <PixelText key={`${w.startFrame}-${i}`} text={display(w.text)} unit={u} color={color} shadow={PIXEL_INK} />;
          })}
        </div>
      </div>
    );
  }

  const row = (
    <div
      style={{
        display: "flex",
        justifyContent: "center",
        flexWrap: "wrap",
        gap: Math.round(fontSize * 0.27),
        transform: `scale(${0.92 + 0.08 * chunkIn})`,
      }}
    >
      {active.map((w, i) => (
        <span key={`${w.startFrame}-${i}`} style={wordStyle(w)}>
          {display(w.text)}
        </span>
      ))}
    </div>
  );

  return (
    <div
      style={{
        position: "absolute",
        left: Math.round(width * 0.05),
        right: Math.round(width * 0.05),
        bottom,
        display: "flex",
        justifyContent: "center",
        pointerEvents: "none",
      }}
    >
      {row}
    </div>
  );
};

/** Back-compat alias for older projects/prompts. */
export const KaraokeCaptions = Captions;
