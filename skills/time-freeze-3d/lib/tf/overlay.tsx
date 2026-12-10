import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { COLORS, FONT } from "./theme";
import type { Clock, TimeMode } from "./time";

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const pop = (f: number, at: number, dur = 8) => {
  const t = clamp01((f - at) / dur);
  return 1 + 0.35 * Math.sin(t * Math.PI) * (1 - t);
};

/* ------------------------------------------------------------------ time HUD */

export const HUD_LABELS: Record<TimeMode, string> = { run: "JALAN", stop: "BERHENTI", rewind: "MUNDUR", slip: "MELAMBAT" };

/** "❚❚ BERHENTI 0.42s": the pill that tells the viewer what time is doing. */
export const TimeHud: React.FC<{ clock: Clock; labels?: Record<TimeMode, string>; hideBefore?: number; top?: number }> = ({
  clock,
  labels = HUD_LABELS,
  hideBefore = 0,
  top = 210,
}) => {
  const f = useCurrentFrame();
  if (f < hideBefore) return null;
  const mode = clock.mode(f);
  let changed = 0;
  for (let k = f; k > f - 12 && k >= 0; k--) if (clock.mode(k) !== mode) { changed = k + 1; break; }
  const s = changed ? pop(f, changed, 10) : 1;
  const t = Math.max(0, clock.t(f));
  const icon =
    mode === "run" ? (
      <svg width={26} height={28} viewBox="0 0 26 28"><path d="M3 2 L24 14 L3 26 Z" fill={COLORS.caption} /></svg>
    ) : mode === "rewind" ? (
      <svg width={40} height={28} viewBox="0 0 40 28"><path d="M19 2 L2 14 L19 26 Z M38 2 L21 14 L38 26 Z" fill={COLORS.hud} /></svg>
    ) : (
      <svg width={24} height={28} viewBox="0 0 24 28"><rect x={2} y={2} width={7} height={24} fill={COLORS.hud} /><rect x={15} y={2} width={7} height={24} fill={COLORS.hud} /></svg>
    );
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top, display: "flex", justifyContent: "center" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 18,
          padding: "16px 34px",
          borderRadius: 999,
          background: "rgba(14,21,48,0.88)",
          border: `3px solid ${mode === "run" ? "rgba(255,255,255,0.35)" : COLORS.hud}`,
          boxShadow: mode === "run" ? "none" : `0 0 30px ${COLORS.hud}55`,
          transform: `scale(${s})`,
          fontFamily: FONT.mono,
          fontWeight: 800,
          fontSize: 38,
          letterSpacing: "0.06em",
          color: mode === "run" ? COLORS.caption : COLORS.hud,
        }}
      >
        {icon}
        <span>{labels[mode]}</span>
        <span style={{ marginLeft: 12, color: COLORS.caption }}>{t.toFixed(2)}s</span>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ captions */

export type Line = { at: number; text: string; hl?: string[]; dur?: number };
export type Word = { text: string; from: number; to: number; hl: boolean };

/** Spread each line's words over time (or pass real TTS word timings instead). */
export function wordTrack(lines: Line[], fps = 30): Word[] {
  const out: Word[] = [];
  lines.forEach((l, li) => {
    const words = l.text.split(/\s+/).filter(Boolean);
    const weights = words.map((w) => 0.14 + 0.055 * w.replace(/[^\p{L}\p{N}]/gu, "").length + (/[.,!?]$/.test(w) ? 0.12 : 0));
    const total = weights.reduce((a, b) => a + b, 0);
    const span = l.dur ?? Math.round(total * fps);
    const next = lines[li + 1]?.at ?? Infinity;
    let at = l.at;
    words.forEach((w, i) => {
      const d = Math.max(4, Math.round((weights[i] / total) * span));
      const clean = w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
      out.push({ text: w, from: at, to: Math.min(at + d, next), hl: !!l.hl?.some((h) => h.toLowerCase() === clean) });
      at += d;
    });
  });
  return out;
}

export const isTalking = (words: Word[], f: number) => words.some((w) => f >= w.from && f < w.to - 1);

/** One big word at a time, lower third, pops on each word. */
export const WordCaption: React.FC<{ words: Word[]; top?: number; size?: number }> = ({ words, top = 1230, size = 104 }) => {
  const f = useCurrentFrame();
  const w = words.find((x) => f >= x.from && f < x.to + 4 && (words[words.indexOf(x) + 1]?.from ?? Infinity) > f);
  if (!w) return null;
  const s = interpolate(f - w.from, [0, 3, 7], [0.82, 1.1, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top, display: "flex", justifyContent: "center" }}>
      <span
        style={{
          fontFamily: FONT.caption,
          fontWeight: 900,
          fontSize: size,
          color: w.hl ? COLORS.highlight : COLORS.caption,
          WebkitTextStroke: `14px ${COLORS.ink}`,
          paintOrder: "stroke fill",
          textShadow: "0 8px 0 rgba(0,0,0,0.35)",
          transform: `scale(${s})`,
          letterSpacing: "-0.01em",
        }}
      >
        {w.text}
      </span>
    </div>
  );
};

/* ------------------------------------------------------------------ big number */

/** Huge yellow count-up that slams in ("1.080 FRAME"), with an optional small sub line. */
export const BigNumber: React.FC<{ at: number; to: number; dur?: number; value: number; label?: string; sub?: string; top?: number; prefix?: string; suffix?: string }> = ({
  at,
  to,
  dur = 24,
  value,
  label,
  sub,
  top = 380,
  prefix = "",
  suffix = "",
}) => {
  const f = useCurrentFrame();
  if (f < at || f > to) return null;
  const p = clamp01((f - at) / dur);
  const v = Math.round(value * (1 - Math.pow(1 - p, 3)));
  const slam = interpolate(f - at, [0, 5, 10], [1.8, 0.92, 1], { extrapolateRight: "clamp" });
  const out = clamp01((to - f) / 6);
  const shake = f - at < 8 ? Math.sin(f * 3) * 8 * (1 - (f - at) / 8) : 0;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top, display: "flex", flexDirection: "column", alignItems: "center", opacity: out, transform: `translateX(${shake}px)` }}>
      <div
        style={{
          fontFamily: FONT.caption,
          fontWeight: 900,
          fontSize: 230,
          lineHeight: 1,
          color: COLORS.hud,
          WebkitTextStroke: `18px ${COLORS.ink}`,
          paintOrder: "stroke fill",
          textShadow: "0 14px 0 rgba(0,0,0,0.35)",
          transform: `scale(${slam}) rotate(-3deg)`,
          letterSpacing: "-0.03em",
        }}
      >
        {prefix}
        {v.toLocaleString("id-ID")}
        {suffix}
      </div>
      {label && (
        <div
          style={{
            marginTop: 8,
            fontFamily: FONT.caption,
            fontWeight: 900,
            fontSize: 64,
            color: COLORS.caption,
            WebkitTextStroke: `10px ${COLORS.ink}`,
            paintOrder: "stroke fill",
            transform: `rotate(-3deg)`,
          }}
        >
          {label}
        </div>
      )}
      {sub && (
        <div style={{ marginTop: 14, fontFamily: FONT.caption, fontWeight: 800, fontSize: 28, color: COLORS.caption, textShadow: "0 2px 6px rgba(0,0,0,0.8)" }}>{sub}</div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ CTA comment bar */

/** Social-style comment input at the bottom; the keyword types itself in. */
export const CommentBar: React.FC<{ at: number; keyword: string; placeholder?: string; button?: string; note?: string }> = ({
  at,
  keyword,
  placeholder = "Tulis komentar...",
  button = "Kirim",
  note,
}) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const rise = interpolate(f - at, [0, 10], [140, 0], { extrapolateRight: "clamp" });
  const n = Math.max(0, Math.min(keyword.length, Math.floor((f - at - 12) / 3)));
  const typed = keyword.slice(0, n);
  const caret = Math.floor(f / 8) % 2 === 0;
  return (
    <div style={{ position: "absolute", left: 60, right: 60, top: 1560, transform: `translateY(${rise}px)` }}>
      {note && (
        <div style={{ textAlign: "center", marginBottom: 16, fontFamily: FONT.caption, fontWeight: 800, fontSize: 30, color: COLORS.caption, textShadow: "0 2px 8px rgba(0,0,0,0.9)" }}>{note}</div>
      )}
      <div style={{ display: "flex", alignItems: "center", gap: 20, padding: "16px 20px", borderRadius: 999, background: "rgba(18,18,22,0.92)", border: "2px solid rgba(255,255,255,0.15)" }}>
        <div style={{ width: 64, height: 64, borderRadius: 99, background: "#2E5BD8", border: `4px solid ${COLORS.hud}` }} />
        <div style={{ flex: 1, fontFamily: FONT.caption, fontWeight: 800, fontSize: 38, color: typed ? COLORS.caption : "rgba(255,255,255,0.45)" }}>
          {typed || placeholder}
          {typed && caret && <span style={{ color: COLORS.hud }}>|</span>}
        </div>
        <div style={{ fontFamily: FONT.caption, fontWeight: 900, fontSize: 34, color: n >= keyword.length ? "#4DA3FF" : "rgba(77,163,255,0.4)", paddingRight: 18 }}>{button}</div>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ finishing */

/** Colour grade + vignette; when time is stopped the picture cools and loses a bit of saturation. */
export const gradeFilter = (mode: TimeMode, k: number) =>
  mode === "stop" || mode === "slip"
    ? `saturate(${1 - 0.18 * k}) contrast(${1 + 0.06 * k}) hue-rotate(${-6 * k}deg)`
    : mode === "rewind"
      ? `saturate(0.75) contrast(1.1) hue-rotate(-12deg)`
      : "saturate(1.08) contrast(1.04)";

export const Vignette: React.FC<{ strength?: number }> = ({ strength = 0.45 }) => (
  <div style={{ position: "absolute", inset: 0, pointerEvents: "none", background: `radial-gradient(ellipse at 50% 45%, transparent 50%, rgba(10,8,20,${strength}) 100%)` }} />
);

/** White flash, e.g. on the freeze or a cut. */
export const Flash: React.FC<{ at: number; dur?: number; color?: string; max?: number }> = ({ at, dur = 8, color = "#FFFFFF", max = 0.8 }) => {
  const f = useCurrentFrame();
  if (f < at || f > at + dur) return null;
  return <div style={{ position: "absolute", inset: 0, background: color, opacity: max * (1 - (f - at) / dur) }} />;
};

/** Rewind look: scan lines + a jitter band, used while time runs backwards. */
export const RewindFx: React.FC<{ on: boolean }> = ({ on }) => {
  const f = useCurrentFrame();
  if (!on) return null;
  const y = (f * 47) % 1920;
  return (
    <>
      <div style={{ position: "absolute", inset: 0, background: "repeating-linear-gradient(0deg, rgba(255,255,255,0.05) 0 2px, transparent 2px 6px)" }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: y, height: 90, background: "rgba(255,255,255,0.10)", backdropFilter: "blur(2px)" }} />
    </>
  );
};

/* ------------------------------------------------------------------ real TTS timings */

type TimelineJson = { scenes: { id: string; audioFile?: string; startFrame: number; words: { text: string; startFrame: number; endFrame: number }[] }[] };

/**
 * Captions from code-video-studio's timeline.json (generate_tts.py). Word frames there are relative
 * to each scene, so they are offset by the scene start. `hl` = words to paint yellow.
 */
export function wordsFromTimeline(tl: TimelineJson, hl: string[] = [], offset = 0): Word[] {
  const set = new Set(hl.map((h) => h.toLowerCase()));
  return tl.scenes.flatMap((s) =>
    s.words.map((w) => ({
      text: w.text,
      from: offset + s.startFrame + w.startFrame,
      to: offset + s.startFrame + w.endFrame,
      hl: set.has(w.text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "")),
    })),
  );
}

/** One audio clip per TTS scene, placed at its start frame. */
export const voiceClips = (tl: TimelineJson, offset = 0) =>
  tl.scenes.filter((s) => s.audioFile).map((s) => ({ from: offset + s.startFrame, src: s.audioFile! }));
