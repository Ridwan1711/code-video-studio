/**
 * Kinetic text primitives. All of them are pure functions of the scene frame (`at` = scene-local
 * frame, usually `cue("word", { offset: -3 })`), take their colors / font from <KineticStage>, and
 * render in normal flow so a layout can place them by center.
 *
 *   Emphasis      one word with an entrance + a treatment (punch, color, highlight, underline, strike, shake, outline)
 *   WordSlam      a giant word that lands with an impact (scale-down slam, ring, decaying shake)
 *   MaskReveal    anything revealed from behind a clip edge (rise / drop / slide)
 *   KineticLetters  per-letter stagger
 *   RollingNumber   odometer / count-up number
 */
import React from "react";
import { Easing, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { clamp01, SPRINGS } from "../core/motion";
import { useKinetic } from "./Stage";

export type EmphasisKind = "none" | "punch" | "color" | "highlight" | "underline" | "strike" | "shake" | "outline";
export type EnterKind = "pop" | "slam" | "mask" | "slide-left" | "slide-right" | "drop" | "fade" | "stagger" | "none";

const easeOut = Easing.out(Easing.cubic);
const easeOutExpo = Easing.out(Easing.exp);

/* --------------------------------------------------------------- MaskReveal */

export interface MaskRevealProps {
  at: number;
  /** Frames the reveal takes. Default 9. */
  dur?: number;
  /** Where the content comes FROM. "up" = rises out of the bottom edge. Default "up". */
  dir?: "up" | "down" | "left" | "right";
  /** Breathing room around the content inside the clip, in em (so accents are not cut). Default 0.1. */
  pad?: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
}

/** Content slides in from behind an invisible edge (the classic kinetic "line rises out of nowhere"). */
export const MaskReveal: React.FC<MaskRevealProps> = ({ at, dur = 9, dir = "up", pad = 0.1, children, style }) => {
  const frame = useCurrentFrame();
  const p = easeOutExpo(clamp01((frame - at) / Math.max(1, dur)));
  const off = (1 - p) * 112;
  const t =
    dir === "up" ? `translateY(${off}%)` : dir === "down" ? `translateY(${-off}%)` : dir === "left" ? `translateX(${off}%)` : `translateX(${-off}%)`;
  return (
    <span style={{ display: "inline-block", overflow: "hidden", padding: `${pad}em`, margin: `${-pad}em`, verticalAlign: "top", ...style }}>
      <span style={{ display: "inline-block", transform: t, willChange: "transform" }}>{children}</span>
    </span>
  );
};

/* ----------------------------------------------------------- KineticLetters */

export interface KineticLettersProps {
  text: string;
  at: number;
  /** Frames between letters. Default 1.4. */
  stagger?: number;
  from?: "rise" | "scale" | "drop" | "spin";
  color?: string;
  style?: React.CSSProperties;
}

/** Per-letter stagger: every letter springs in a hair after the one before. */
export const KineticLetters: React.FC<KineticLettersProps> = ({ text, at, stagger = 1.4, from = "rise", color, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const chars = Array.from(text);
  return (
    <span style={{ display: "inline-block", whiteSpace: "pre", color, ...style }}>
      {chars.map((ch, i) => {
        const f = frame - at - i * stagger;
        const p = f < 0 ? 0 : spring({ frame: f, fps, config: SPRINGS.snappy });
        const op = clamp01(p * 1.6);
        const tf =
          from === "rise"
            ? `translateY(${(1 - p) * 0.55}em)`
            : from === "scale"
              ? `scale(${p})`
              : from === "drop"
                ? `translateY(${-(1 - p) * 0.9}em) rotate(${(1 - p) * -14}deg)`
                : `rotate(${(1 - p) * -80}deg) scale(${0.4 + 0.6 * p})`;
        return ch === " " ? (
          <span key={i} style={{ display: "inline-block", width: "0.26em" }} />
        ) : (
          <span key={i} style={{ display: "inline-block", opacity: op, transform: tf }}>
            {ch}
          </span>
        );
      })}
    </span>
  );
};

/* ----------------------------------------------------------------- Emphasis */

export interface EmphasisProps {
  text: string;
  kind?: EmphasisKind;
  /** Scene-local frame the word lands. */
  at?: number;
  /** Font size px. */
  size: number;
  /** Entrance. Default: "slam" for punch, "pop" otherwise. */
  enter?: EnterKind;
  /** Override the text color (else scheme ink / the treatment's color). */
  color?: string;
  /** Start scale of a slam (default 2.4; punch uses 1.7). */
  slamFrom?: number;
  /** Expanding impact ring behind the word. */
  ring?: boolean;
  /** Decaying shake after landing (always on for kind "shake"). */
  landShake?: boolean;
  style?: React.CSSProperties;
}

export const Emphasis: React.FC<EmphasisProps> = ({
  text,
  kind = "none",
  at = 0,
  size,
  enter,
  color,
  slamFrom,
  ring = false,
  landShake = false,
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const k = useKinetic();
  const s = k.scheme;
  const f = frame - at;
  if (f < 0) return null;

  const en: EnterKind = enter ?? (kind === "punch" ? "slam" : "pop");
  const em = (n: number) => `${n}em`;

  // entrance
  let scale = 1;
  let tx = 0;
  let ty = 0;
  let opacity = 1;
  switch (en) {
    case "pop": {
      const p = spring({ frame: f, fps, config: SPRINGS.pop });
      scale = 0.55 + 0.45 * p;
      opacity = clamp01((f + 1) / 2);
      break;
    }
    case "slam": {
      const from = slamFrom ?? (kind === "punch" ? 1.75 : 2.4);
      const p = easeOutExpo(clamp01(f / 5));
      scale = 1 + (from - 1) * (1 - p);
      opacity = clamp01((f + 1) / 2);
      break;
    }
    case "slide-left":
    case "slide-right": {
      const p = easeOut(clamp01(f / 9));
      tx = (en === "slide-left" ? -1 : 1) * (1 - p) * size * 1.4;
      opacity = clamp01(f / 4);
      break;
    }
    case "drop": {
      const p = spring({ frame: f, fps, config: SPRINGS.bouncy });
      ty = -(1 - p) * size * 1.3;
      opacity = clamp01((f + 1) / 2);
      break;
    }
    case "fade":
      opacity = clamp01(f / 6);
      break;
    default:
      break;
  }

  // landing / shake treatment
  let rot = 0;
  const shaking = kind === "shake" || landShake;
  if (shaking) {
    const t0 = kind === "shake" ? 0 : 4;
    const g = f >= t0 ? Math.exp(-(f - t0) / (kind === "shake" ? 8 : 5)) : 0;
    const amp = size * (kind === "shake" ? 0.05 : 0.025);
    tx += amp * Math.sin(f * 2.4) * g;
    ty += amp * 0.6 * Math.cos(f * 3.1) * g;
    rot += (kind === "shake" ? 3 : 1.2) * Math.sin(f * 1.9) * g;
  }

  // colors per treatment
  let fill = color ?? s.ink;
  if (!color) {
    if (kind === "punch") fill = s.accent;
    else if (kind === "shake") fill = s.accent2;
    else if (kind === "color") fill = f >= 6 ? s.accent : s.ink;
    else if (kind === "highlight") fill = f >= 1 ? s.onHi : s.ink;
  }
  if (kind === "color" && f >= 6 && f < 12) scale *= 1 + 0.1 * Math.sin(((f - 6) / 6) * Math.PI);

  const textStyle: React.CSSProperties = {
    position: "relative",
    display: "inline-block",
    fontFamily: k.font,
    fontWeight: k.weight,
    letterSpacing: em(k.tracking),
    lineHeight: 1,
    whiteSpace: "nowrap",
    color: fill,
  };

  const content =
    en === "stagger" ? (
      <KineticLetters text={text} at={at} from="rise" />
    ) : en === "mask" ? (
      <MaskReveal at={at} dur={9}>
        {text}
      </MaskReveal>
    ) : (
      text
    );

  const bar = (p: number, top: number, h: number, c: string, extra?: React.CSSProperties) => (
    <span
      style={{
        position: "absolute",
        left: em(-0.07),
        right: em(-0.07),
        top: em(top),
        height: em(h),
        background: c,
        transform: `scaleX(${p})${extra?.transform ? " " + extra.transform : ""}`,
        transformOrigin: "left center",
        borderRadius: em(0.03),
      }}
    />
  );

  let decor: React.ReactNode = null;
  let behind: React.ReactNode = null;
  if (kind === "highlight") behind = bar(easeOut(clamp01((f + 2) / 8)), 0.1, 0.8, s.hi, { transform: "skewX(-7deg)" });
  if (kind === "underline") decor = bar(easeOut(clamp01((f - 3) / 10)), 0.93, 0.095, s.accent);
  if (kind === "strike") {
    decor = bar(easeOut(clamp01((f - 5) / 8)), 0.455, 0.1, s.accent);
    opacity *= 1 - 0.45 * clamp01((f - 9) / 6);
  }

  const outline =
    kind === "outline" ? (
      <>
        <span style={{ ...textStyle, color: "transparent", WebkitTextStroke: `${(size * 0.035).toFixed(2)}px ${color ?? s.ink}` }}>{text}</span>
        <span
          style={{
            ...textStyle,
            position: "absolute",
            left: 0,
            top: 0,
            color: s.accent,
            clipPath: `inset(0 ${(1 - easeOut(clamp01((f - 5) / 12))) * 100}% 0 0)`,
          }}
        >
          {text}
        </span>
      </>
    ) : null;

  return (
    <span
      style={{
        position: "relative",
        display: "inline-block",
        fontSize: size,
        lineHeight: 1,
        whiteSpace: "nowrap",
        opacity,
        transform: `translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px) rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(4)})`,
        ...style,
      }}
    >
      {ring ? (
        <span
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            width: "1.6em",
            height: "1.6em",
            marginLeft: "-0.8em",
            marginTop: "-0.8em",
            borderRadius: "50%",
            border: `${(size * 0.035).toFixed(1)}px solid ${s.accent}`,
            opacity: f >= 3 ? 0.9 * (1 - clamp01((f - 3) / 11)) : 0,
            transform: `scale(${(0.4 + 1.6 * easeOut(clamp01((f - 3) / 11))).toFixed(3)})`,
          }}
        />
      ) : null}
      {behind}
      {outline ?? <span style={textStyle}>{content}</span>}
      {decor}
    </span>
  );
};

/* ----------------------------------------------------------------- WordSlam */

export interface WordSlamProps {
  text: string;
  at: number;
  size: number;
  /** Treatment on top of the slam (default "none"). */
  kind?: EmphasisKind;
  color?: string;
  /** Impact ring (default true). */
  ring?: boolean;
  /** Starting scale (default 2.4). */
  from?: number;
  style?: React.CSSProperties;
}

/**
 * One word that LANDS: starts too big, hits in 5 frames, rings and shakes a moment. Pair with a
 * "hit" / "thud" sfx at the same `at`. Position it with a wrapper (Place / absolute).
 */
export const WordSlam: React.FC<WordSlamProps> = ({ text, at, size, kind = "none", color, ring = true, from = 2.4, style }) => (
  <Emphasis text={text} at={at} size={size} kind={kind} color={color} enter="slam" slamFrom={from} ring={ring} landShake style={style} />
);

/* ------------------------------------------------------------- RollingNumber */

export interface RollingNumberProps {
  to: number;
  from?: number;
  at: number;
  /** Frames the roll takes. Default 40. */
  dur?: number;
  size: number;
  prefix?: string;
  suffix?: string;
  /** Size of prefix / suffix relative to the digits. Default 1. */
  affixScale?: number;
  decimals?: number;
  /** "id": 1.500,5  "en": 1,500.5 */
  locale?: "id" | "en";
  /** "odometer": digit columns roll. "count": plain count-up. Default "odometer". */
  mode?: "odometer" | "count";
  color?: string;
  /** Shrink the font so the finished number fits this width (px). */
  maxWidth?: number;
  style?: React.CSSProperties;
}

/** Number as shown in Indonesian (1.500) or English (1,500) style. */
export function formatNumber(n: number, decimals = 0, locale: "id" | "en" = "id"): string {
  const [int, dec] = Math.abs(n).toFixed(decimals).split(".");
  const sep = locale === "id" ? "." : ",";
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, sep);
  const out = dec ? grouped + (locale === "id" ? "," : ".") + dec : grouped;
  return n < 0 ? `-${out}` : out;
}

export const RollingNumber: React.FC<RollingNumberProps> = ({
  to,
  from = 0,
  at,
  dur = 40,
  size,
  prefix = "",
  suffix = "",
  affixScale = 1,
  decimals = 0,
  locale = "id",
  mode = "odometer",
  color,
  maxWidth,
  style,
}) => {
  const frame = useCurrentFrame();
  const k = useKinetic();
  const f = frame - at;
  if (f < 0) return null;

  const dec = Math.max(0, decimals);
  const scaleBy = Math.pow(10, dec);
  const target = Math.round(Math.abs(to) * scaleBy);
  const places = Math.max(dec + 1, String(target).length);
  const groupSep = locale === "id" ? "." : ",";
  const decSep = locale === "id" ? "," : ".";

  const widthAt = (px: number) => {
    let colW = 0;
    for (let d = 0; d <= 9; d++) colW = Math.max(colW, k.measure(String(d), px));
    let w = colW * places;
    w += k.measure(groupSep, px) * Math.floor((places - dec - 1) / 3);
    if (dec) w += k.measure(decSep, px);
    w += k.measure(prefix, px * affixScale) + k.measure(suffix, px * affixScale);
    return { w, colW };
  };
  let px = size;
  const w0 = widthAt(px).w;
  if (maxWidth && w0 > maxWidth) px = Math.floor((size * maxWidth) / w0);
  const { colW } = widthAt(px);

  const p = easeOut(clamp01(f / Math.max(1, dur)));
  const v = from + (to - from) * p;
  const sv = Math.abs(v) * scaleBy;
  const done = f >= dur;
  const pulse = done && f < dur + 9 ? 1 + 0.1 * Math.sin(((f - dur) / 9) * Math.PI) : 1;
  const fill = color ?? (done ? k.scheme.accent : k.scheme.ink);

  const parts: React.ReactNode[] = [];
  for (let place = places - 1; place >= 0; place--) {
    const lead = place > dec && sv < Math.pow(10, place); // leading zero: hold the space, hide it
    const pos = mode === "odometer" ? (sv / Math.pow(10, place)) % 10 : Math.floor(sv / Math.pow(10, place)) % 10;
    parts.push(
      <span key={`d${place}`} style={{ position: "relative", display: "inline-block", width: colW, height: px, overflow: "hidden", opacity: lead ? 0 : 1 }}>
        <span style={{ position: "absolute", left: 0, right: 0, top: 0, transform: `translateY(${(-pos * px).toFixed(2)}px)` }}>
          {Array.from({ length: 11 }, (_, d) => (
            <span key={d} style={{ display: "block", height: px, textAlign: "center" }}>
              {d % 10}
            </span>
          ))}
        </span>
      </span>
    );
    const intPlace = place - dec;
    // grouping separator after every digit whose integer place is a multiple of 3 (1.234: after the "1")
    if (intPlace > 0 && intPlace % 3 === 0) {
      parts.push(
        <span key={`s${place}`} style={{ opacity: sv >= Math.pow(10, place) ? 1 : 0 }}>
          {groupSep}
        </span>
      );
    }
    if (place === dec && dec > 0) parts.push(<span key="dec">{decSep}</span>);
  }

  const affix = (t: string) =>
    t ? <span style={{ fontSize: px * affixScale, lineHeight: 1, height: px, display: "inline-flex", alignItems: "center" }}>{t}</span> : null;

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        whiteSpace: "nowrap",
        fontSize: px,
        lineHeight: 1,
        fontFamily: k.font,
        fontWeight: k.weight,
        letterSpacing: `${k.tracking}em`,
        color: fill,
        transform: `scale(${pulse.toFixed(4)})`,
        ...style,
      }}
    >
      {affix(prefix)}
      {parts}
      {affix(suffix)}
    </span>
  );
};

/* ------------------------------------------------------- number-word parsing */

const NUMBER_WORDS: Record<string, number> = {
  nol: 0,
  satu: 1,
  dua: 2,
  tiga: 3,
  empat: 4,
  lima: 5,
  enam: 6,
  tujuh: 7,
  delapan: 8,
  sembilan: 9,
  sepuluh: 10,
  sebelas: 11,
  seratus: 100,
  seribu: 1000,
};

export interface ParsedNumber {
  to: number;
  prefix: string;
  suffix: string;
  decimals: number;
}

/**
 * "20" "Rp20" "20%" "1.500" "3,5" "x3" and (with words=true) "tujuh" "seratus" -> a number to roll.
 * Returns null for anything else.
 */
export function parseNumberToken(raw: string, words = false): ParsedNumber | null {
  const t = raw.trim().replace(/[.,!?…;:]+$/u, "");
  if (words) {
    const n = NUMBER_WORDS[t.toLowerCase()];
    if (n !== undefined) return { to: n, prefix: "", suffix: "", decimals: 0 };
  }
  const m = /^([^\d\s]{0,3})(\d{1,3}(?:\.\d{3})+|\d+)(,\d{1,2})?([^\d\s]{0,4})$/u.exec(t);
  if (!m) return null;
  const int = parseInt(m[2].replace(/\./g, ""), 10);
  const decStr = m[3] ? m[3].slice(1) : "";
  const to = decStr ? parseFloat(`${int}.${decStr}`) : int;
  return { to, prefix: m[1], suffix: m[4], decimals: decStr.length };
}
