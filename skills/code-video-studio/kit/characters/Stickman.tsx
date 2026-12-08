/**
 * <Stickman> — expressive, IK-rigged vector character.
 *
 * Origin (0,0) = between the feet on the ground. Height ≈ 360 units at
 * scale 1 (head top at y ≈ -355). Faces right by default.
 *
 *   <Stickman x={960} y={820} scale={1.3} look="boss" pose="point" mood="smug"
 *             talking="auto" label="BUDI" at={cue("Kenalin")} enter="slideR" />
 *
 * - pose: what the arms do (two-bone IK, so poses look natural)
 * - legs: stand / walk / run / jump (animated cycles)
 * - mood: face (eyes, brows, mouth) + automatic little FX (sweat, anger...)
 * - talking: true = flap mouth; "auto" = flap only while the scene narration
 *   is speaking, one flap per syllable of the current word (lip-sync-lite)
 * - look: outfit preset ("rags", "boss", "koko", "hijab"...) or custom parts
 */
import React from "react";
import { useCurrentFrame } from "remotion";
import { pickPlace, PlaceProps, usePlacement } from "../core/Place";
import { estimateTextWidth } from "../core/text";
import { FONT, INK } from "../core/theme";
import { Easing, isBlinking, tween } from "../core/motion";
import { useSpeech } from "../core/timeline";
import { HeldItem, HeldItemName } from "./HeldItems";

export const STICKMAN_HEIGHT = 360;

export type Pose =
  | "idle"
  | "wave"
  | "point"
  | "pointUp"
  | "celebrate"
  | "cheer"
  | "offer"
  | "hold"
  | "think"
  | "shrug"
  | "facepalm"
  | "crossed"
  | "hips"
  | "present"
  | "scared";

export type Legs = "stand" | "walk" | "run" | "jump";

export type Mood =
  | "happy"
  | "neutral"
  | "smug"
  | "sad"
  | "tired"
  | "shocked"
  | "angry"
  | "nervous"
  | "excited"
  | "peaceful"
  | "love"
  | "crying"
  | "sleepy"
  | "confused"
  // aliases kept for older prompts
  | "idea"
  | "holy"
  | "sweating";

export type Fx = "sweat" | "anger" | "sparkles" | "hearts" | "question" | "exclaim" | "zzz" | "idea" | "dizzy";

export interface Look {
  shirt: string;
  detail: "plain" | "rags" | "suit" | "koko" | "dress" | "hoodie" | "uniform";
  tie?: string;
  skirt?: string;
  hair: "none" | "short" | "messy" | "slick" | "long" | "spiky" | "bun" | "hijab";
  hairColor?: string;
  hat?: "none" | "peci" | "cap" | "hardhat" | "crown" | "tophat";
  hatColor?: string;
  eyewear?: "none" | "shades" | "glasses";
  mustache?: boolean;
  blush?: boolean;
  halo?: boolean;
  /** Head fill (default white, classic stickman). */
  skin?: string;
}

export const LOOKS = {
  casual: { shirt: "#3B82F6", detail: "plain", hair: "short" },
  rags: { shirt: "#9E8B76", detail: "rags", hair: "messy" },
  office: { shirt: "#475569", detail: "suit", tie: "#3B82F6", hair: "short" },
  boss: { shirt: "#1E293B", detail: "suit", tie: "#EF4444", hair: "slick", hairColor: "#18181B", eyewear: "shades" },
  banker: { shirt: "#0F766E", detail: "suit", tie: "#FACC15", hair: "slick", hairColor: "#334155" },
  koko: { shirt: "#F8FAFC", detail: "koko", hair: "none", hat: "peci" },
  hijab: { shirt: "#EC4899", detail: "dress", skirt: "#BE185D", hair: "hijab", hairColor: "#F472B6" },
  student: { shirt: "#FFFFFF", detail: "uniform", hair: "short" },
  worker: { shirt: "#F97316", detail: "uniform", hair: "short", hat: "hardhat", hatColor: "#FACC15" },
  hoodie: { shirt: "#A855F7", detail: "hoodie", hair: "spiky" },
  elder: { shirt: "#64748B", detail: "plain", hair: "short", hairColor: "#E5E7EB", eyewear: "glasses", mustache: true },
  king: { shirt: "#7C3AED", detail: "plain", hair: "short", hat: "crown", mustache: true },
  // Budi Si Stickman recurring cast: an Actor whose id is the cast name gets the same look every episode
  budi: { shirt: "#F97316", detail: "uniform", hair: "short", hat: "hardhat", hatColor: "#FACC15" },
  rina: { shirt: "#EC4899", detail: "dress", skirt: "#BE185D", hair: "hijab", hairColor: "#F472B6" },
  dedi: { shirt: "#A855F7", detail: "hoodie", hair: "spiky" },
  ujang: { shirt: "#16A34A", detail: "plain", hair: "short", hat: "peci", hatColor: "#1E293B", mustache: true },
  andi: { shirt: "#38BDF8", detail: "plain", hair: "messy", hairColor: "#1E3A8A" },
  lilis: { shirt: "#0D9488", detail: "dress", skirt: "#115E59", hair: "hijab", hairColor: "#5EEAD4" },
  haris: { shirt: "#EA580C", detail: "plain", hair: "short", hat: "cap", hatColor: "#7C2D12", mustache: true },
} satisfies Record<string, Look>;

export type LookPreset = keyof typeof LOOKS;

export interface StickmanProps extends PlaceProps {
  pose?: Pose;
  legs?: Legs;
  mood?: Mood;
  look?: LookPreset | (Partial<Look> & { base?: LookPreset });
  /** Shortcut to override the shirt color. */
  color?: string;
  /**
   * true = always flapping; "auto" = while any narration speaks;
   * { speaker: "budi", narrator?: true } = only words said by that speaker
   * (narrator: also untagged single-voice narration).
   */
  talking?: boolean | "auto" | { speaker: string; narrator?: boolean };
  facing?: "right" | "left";
  /** Item in the right hand (or any SVG node drawn at the hand). */
  hold?: HeldItemName | React.ReactNode;
  holdLeft?: HeldItemName | React.ReactNode;
  /** Text for sign / flag / moneybag items. */
  holdText?: string;
  fx?: Fx | Fx[];
  /** Disable the mood's automatic FX (e.g. sweat for nervous). */
  autoFx?: boolean;
  label?: string;
  labelColor?: string;
  /** Lean in degrees (+ = forward). */
  lean?: number;
  /** Custom hand targets in body coords (override pose). */
  handR?: { x: number; y: number };
  handL?: { x: number; y: number };
  shadow?: boolean;
  /** Previous pose + frame the current pose started: arms blend instead of snapping. */
  poseFrom?: Pose;
  poseAt?: number;
  /** Frame of a state change: squash & stretch "reaction". */
  reactAt?: number;
  /** Frame of a hop. */
  hopAt?: number;
  /** Where the eyes look (screen space). Default: occasional idle glances. */
  lookAt?: "left" | "right" | "up" | "down" | "viewer" | { x: number; y: number };
  /** Beat gestures with the hands while talking (default true). */
  gestures?: boolean;
  /** Idle life: glances, micro head sway, weight shift (default true). */
  idle?: boolean;
}

/* ------------------------------------------------------------------ rig -- */

const SHOULDER_Y = -195;
const SHOULDER_X = 34;
const HIP_Y = -95;
const HIP_X = 16;
const ARM = 54;
const LEG = 50;
const HEAD_Y = -295;
const HEAD_R = 58;

type Pt = { x: number; y: number };
type Bend = "out" | "down" | "up";
type ArmTarget = Pt & { bend?: Bend };

function solve2(s: Pt, t: Pt, l1: number, l2: number, bend: Bend, side: number) {
  let dx = t.x - s.x;
  let dy = t.y - s.y;
  let d = Math.hypot(dx, dy);
  const max = l1 + l2 - 0.01;
  if (d > max) {
    dx *= max / d;
    dy *= max / d;
    d = max;
  }
  if (d < 1) {
    dx = 0;
    dy = 1;
    d = 1;
  }
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const mx = s.x + (dx * a) / d;
  const my = s.y + (dy * a) / d;
  const px = -dy / d;
  const py = dx / d;
  const e1 = { x: mx + px * h, y: my + py * h };
  const e2 = { x: mx - px * h, y: my - py * h };
  const score = (e: Pt) => (bend === "down" ? e.y : bend === "up" ? -e.y : side * e.x);
  return { joint: score(e1) >= score(e2) ? e1 : e2, end: { x: s.x + dx, y: s.y + dy } };
}

function poseArms(
  pose: Pose,
  f: number,
  seed: number
): { L: ArmTarget; R: ArmTarget; tilt?: number; front?: "R" | "both"; palms?: "R" | "both" } {
  const sway = Math.sin(f * 0.07 + seed) * 2.5;
  const idleL: ArmTarget = { x: -60 - sway, y: -108 };
  const idleR: ArmTarget = { x: 60 + sway, y: -108 };
  switch (pose) {
    case "wave":
      return { L: idleL, R: { x: 84 + Math.sin(f * 0.35 + seed) * 20, y: -290, bend: "out" }, tilt: 4 };
    case "point":
      return { L: idleL, R: { x: 150, y: -208 } };
    case "pointUp":
      return { L: idleL, R: { x: 56, y: -302 } };
    case "celebrate": {
      const b = Math.sin(f * 0.3 + seed) * 8;
      return { L: { x: -84, y: -292 + b }, R: { x: 84, y: -292 - b }, tilt: -3 };
    }
    case "cheer": {
      const b = Math.abs(Math.sin(f * 0.25 + seed)) * 16;
      return { L: idleL, R: { x: 66, y: -300 + b, bend: "out" } };
    }
    case "offer":
      return { L: idleL, R: { x: 122, y: -168, bend: "down" } };
    case "hold":
      return { L: idleL, R: { x: 98, y: -180, bend: "down" } };
    case "think":
      return { L: { x: 30, y: -148, bend: "down" }, R: { x: 30, y: -242, bend: "out" }, tilt: -6, front: "both", palms: "R" };
    case "shrug":
      return { L: { x: -102, y: -224, bend: "down" }, R: { x: 102, y: -224, bend: "down" }, tilt: 7 };
    case "facepalm":
      return { L: idleL, R: { x: -4, y: -304, bend: "out" }, tilt: -10, front: "R", palms: "R" };
    case "crossed":
      return { L: { x: 30, y: -150, bend: "down" }, R: { x: -30, y: -162, bend: "down" }, front: "both" };
    case "hips":
      return { L: { x: -40, y: -118, bend: "out" }, R: { x: 40, y: -118, bend: "out" } };
    case "present":
      return { L: { x: -126, y: -212 }, R: { x: 126, y: -212 } };
    case "scared":
      return { L: { x: -34, y: -268, bend: "out" }, R: { x: 34, y: -268, bend: "out" }, front: "both", palms: "both", tilt: 5 };
    default:
      return { L: idleL, R: idleR };
  }
}

function legCycle(legs: Legs, f: number, seed: number) {
  if (legs === "jump") {
    const air = Math.abs(Math.sin(f * 0.16 + seed));
    return { L: { x: -26, y: -20 * air }, R: { x: 26, y: -20 * air }, bodyY: -air * 80, lean: 0, air, phase: 0 };
  }
  if (legs === "walk" || legs === "run") {
    const run = legs === "run";
    const ph = f * (run ? 0.36 : 0.22) + seed;
    const amp = run ? 34 : 24;
    const lift = run ? 34 : 16;
    const bodyY = -Math.abs(Math.sin(ph)) * (run ? 9 : 4);
    const foot = (side: number) => {
      const p = ph + (side > 0 ? 0 : Math.PI);
      return { x: side * 20 + Math.sin(p) * amp, y: -bodyY - Math.max(0, Math.cos(p)) * lift };
    };
    return { L: foot(-1), R: foot(1), bodyY, lean: run ? 9 : 3, air: 0, phase: ph };
  }
  return { L: { x: -28, y: 0 }, R: { x: 28, y: 0 }, bodyY: 0, lean: 0, air: 0, phase: 0 };
}

/* ---------------------------------------------------------------- looks -- */

function resolveLook(look: StickmanProps["look"], color?: string): Look {
  let l: Look;
  if (!look) l = { ...LOOKS.casual } as Look;
  else if (typeof look === "string") l = { ...(LOOKS[look] as Look) };
  else l = { ...(LOOKS[look.base ?? "casual"] as Look), ...look } as Look;
  if (color) l.shirt = color;
  return l;
}

const shade = (hex: string, amt: number) => {
  const n = parseInt(hex.replace("#", "").slice(0, 6), 16);
  if (Number.isNaN(n)) return hex;
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * (1 + amt))));
  const r = c((n >> 16) & 255);
  const g = c((n >> 8) & 255);
  const b = c(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
};

const MOOD_ALIAS: Partial<Record<Mood, { mood: Mood; fx?: Fx; halo?: boolean }>> = {
  idea: { mood: "excited", fx: "idea" },
  holy: { mood: "peaceful", halo: true },
  sweating: { mood: "nervous" },
};

const AUTO_FX: Partial<Record<Mood, Fx>> = {
  nervous: "sweat",
  angry: "anger",
  love: "hearts",
  sleepy: "zzz",
  confused: "question",
  shocked: "exclaim",
};

/* ----------------------------------------------------------------- face -- */

const S = { stroke: INK, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" };

function Eyes({ mood, blink, dx = 0, dy = 0 }: { mood: Mood; blink: boolean; dx?: number; dy?: number }) {
  const dots = (rL = 6.5, rR = 6.5) =>
    blink ? (
      <>
        <path d="M -27 -6 L -13 -6" {...S} strokeWidth={5} />
        <path d="M 13 -6 L 27 -6" {...S} strokeWidth={5} />
      </>
    ) : (
      <>
        <circle cx={-20 + dx} cy={-7 + dy} r={rL} fill={INK} />
        <circle cx={20 + dx} cy={-7 + dy} r={rR} fill={INK} />
      </>
    );
  switch (mood) {
    case "happy":
      return (
        <>
          <path d="M -30 -7 Q -20 -21 -10 -7" {...S} strokeWidth={5.5} />
          <path d="M 10 -7 Q 20 -21 30 -7" {...S} strokeWidth={5.5} />
        </>
      );
    case "peaceful":
      return (
        <>
          <path d="M -30 -10 Q -20 0 -10 -10" {...S} strokeWidth={5.5} />
          <path d="M 10 -10 Q 20 0 30 -10" {...S} strokeWidth={5.5} />
        </>
      );
    case "sleepy":
      return (
        <>
          <path d="M -30 -6 L -10 -6" {...S} strokeWidth={5} />
          <path d="M 10 -6 L 30 -6" {...S} strokeWidth={5} />
        </>
      );
    case "excited":
      return blink ? (
        dots()
      ) : (
        <>
          {[-20, 20].map((x) => (
            <g key={x}>
              <circle cx={x} cy={-8} r={12} fill="#FFF" stroke={INK} strokeWidth={4} />
              <circle cx={x + 1 + dx * 0.9} cy={-7 + dy * 0.9} r={6} fill={INK} />
              <circle cx={x + 3.5 + dx * 0.9} cy={-10 + dy * 0.9} r={2.4} fill="#FFF" />
            </g>
          ))}
        </>
      );
    case "shocked":
      return (
        <>
          {[-20, 20].map((x) => (
            <g key={x}>
              <circle cx={x} cy={-8} r={13} fill="#FFF" stroke={INK} strokeWidth={4} />
              <circle cx={x + dx * 1.2} cy={-8 + dy * 1.2} r={3.5} fill={INK} />
            </g>
          ))}
        </>
      );
    case "tired":
      return (
        <>
          {[-20, 20].map((x) => (
            <g key={x}>
              <circle cx={x} cy={-5} r={9} fill="#FFF" stroke={INK} strokeWidth={4} />
              <circle cx={x + dx * 0.6} cy={-3} r={3.5} fill={INK} />
            </g>
          ))}
          <path d="M -32 -12 L -8 -9" {...S} strokeWidth={5} />
          <path d="M 8 -9 L 32 -12" {...S} strokeWidth={5} />
        </>
      );
    case "smug":
      return (
        <>
          <path d="M -32 -8 L -8 -8" {...S} strokeWidth={5} />
          <path d="M 8 -8 L 32 -8" {...S} strokeWidth={5} />
          <path d={`M ${-24 + dx} -7 A 5 5 0 0 0 ${-14 + dx} -7 Z`} fill={INK} />
          <path d={`M ${16 + dx} -7 A 5 5 0 0 0 ${26 + dx} -7 Z`} fill={INK} />
        </>
      );
    case "love":
      return (
        <>
          {[-20, 20].map((x) => (
            <path
              key={x}
              d={`M ${x} 1 C ${x - 13} -8 ${x - 7} -20 ${x} -12 C ${x + 7} -20 ${x + 13} -8 ${x} 1 Z`}
              fill="#EF4444"
              stroke={INK}
              strokeWidth={2.5}
            />
          ))}
        </>
      );
    case "crying":
      return (
        <>
          <path d="M -30 -13 L -16 -6 L -30 1" {...S} strokeWidth={5} />
          <path d="M 30 -13 L 16 -6 L 30 1" {...S} strokeWidth={5} />
        </>
      );
    case "confused":
      return dots(6.5, 4.5);
    default:
      return dots();
  }
}

function Brows({ mood }: { mood: Mood }) {
  const p = (d: string) => <path d={d} {...S} strokeWidth={5} />;
  switch (mood) {
    case "angry":
      return (
        <>
          {p("M -34 -27 L -10 -17")}
          {p("M 10 -17 L 34 -27")}
        </>
      );
    case "sad":
    case "nervous":
    case "crying":
      return (
        <>
          {p("M -32 -19 L -12 -26")}
          {p("M 12 -26 L 32 -19")}
        </>
      );
    case "smug":
      return (
        <>
          {p("M -32 -21 L -10 -21")}
          {p("M 10 -25 Q 22 -34 34 -25")}
        </>
      );
    case "confused":
      return p("M 10 -27 Q 22 -36 34 -27");
    case "shocked":
      return (
        <>
          {p("M -32 -30 Q -20 -38 -8 -30")}
          {p("M 8 -30 Q 20 -38 32 -30")}
        </>
      );
    default:
      return null;
  }
}

function Mouth({ mood, open, vowel = "" }: { mood: Mood; open: number; vowel?: string }) {
  const o = Math.max(0, Math.min(1, open));
  // Vowel-shaped mouths while talking: round for o/u, flat-wide for i/e.
  if (o > 0.08 && vowel && mood !== "shocked" && mood !== "angry" && mood !== "sleepy") {
    if (vowel === "o" || vowel === "u") {
      return <ellipse cx={0} cy={29} rx={7 + o * 4} ry={5 + o * 12} fill={INK} />;
    }
    if (vowel === "i" || vowel === "e") {
      return (
        <g>
          <ellipse cx={0} cy={27} rx={15 + o * 3} ry={2.5 + o * 7} fill={INK} />
          {o > 0.5 ? <rect x={-9} y={22} width={18} height={4} rx={2} fill="#FFFFFF" /> : null}
        </g>
      );
    }
  }
  const positive = mood === "happy" || mood === "excited" || mood === "peaceful" || mood === "love";
  if (mood === "shocked") return <ellipse cx={0} cy={31} rx={12} ry={15 + o * 4} fill={INK} />;
  if (mood === "sleepy") return <circle cx={0} cy={28} r={5} fill="none" stroke={INK} strokeWidth={4} />;
  if (mood === "angry") {
    const h = 16 + o * 8;
    return (
      <g>
        <rect x={-20} y={18} width={40} height={h} rx={4} fill="#FFF" stroke={INK} strokeWidth={4} />
        <line x1={-7} y1={18} x2={-7} y2={18 + h} stroke={INK} strokeWidth={3} />
        <line x1={7} y1={18} x2={7} y2={18 + h} stroke={INK} strokeWidth={3} />
      </g>
    );
  }
  const grin = mood === "excited" ? Math.max(o, 0.55) : o;
  if (positive && grin > 0.05) {
    return (
      <g>
        <path d={`M -22 20 L 22 20 Q 0 ${22 + 30 * grin} -22 20 Z`} fill={INK} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
        {grin > 0.4 ? <ellipse cx={0} cy={20 + 18 * grin} rx={8} ry={4 * grin} fill="#F87171" /> : null}
      </g>
    );
  }
  if (!positive && mood !== "smug" && o > 0.05) {
    return <ellipse cx={0} cy={28} rx={11 + o * 3} ry={3 + o * 10} fill={INK} />;
  }
  switch (mood) {
    case "happy":
    case "love":
      return <path d="M -22 21 Q 0 41 22 21" {...S} strokeWidth={5.5} />;
    case "peaceful":
      return <path d="M -16 24 Q 0 36 16 24" {...S} strokeWidth={5} />;
    case "smug":
      return o > 0.05 ? (
        <path d={`M -14 22 L 24 18 Q 8 ${26 + 18 * o} -14 22 Z`} fill={INK} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
      ) : (
        <path d="M -16 23 Q 6 37 26 17" {...S} strokeWidth={5.5} />
      );
    case "sad":
    case "crying":
    case "tired":
      return <path d="M -18 31 Q 0 19 18 31" {...S} strokeWidth={5} />;
    case "nervous":
      return <path d="M -20 27 q 5 -6 10 0 t 10 0 t 10 0 t 10 0" {...S} strokeWidth={4.5} />;
    case "confused":
      return <path d="M -14 30 L 14 23" {...S} strokeWidth={5} />;
    default:
      return <path d="M -14 27 L 14 27" {...S} strokeWidth={5} />;
  }
}

/**
 * Mustache that rides the upper lip: two halves pivot at the philtrum, so the
 * ends lift and the whole thing rises as the mouth opens (and twitches a bit
 * while talking). Hook-free.
 */
function Mustache({ color, open = 0, mood, f = 0 }: { color: string; open?: number; mood: Mood; f?: number }) {
  const o = Math.max(0, Math.min(1, mood === "shocked" ? Math.max(open, 0.7) : open));
  const twitch = o > 0.08 ? Math.sin(f * 0.9) * 2 * o : 0;
  const droop = mood === "sad" || mood === "crying" || mood === "tired" ? -6 : mood === "happy" || mood === "excited" ? 4 : 0;
  // small moves: the ends must stay below eyewear (glasses bottom is y = 7)
  const tilt = o * 10 + droop + twitch;
  const lift = -o * 1.5;
  const side = (d: string, sign: number) => (
    <path d={d} transform={`rotate(${sign * tilt} 0 15)`} fill={color} stroke={INK} strokeWidth={2} strokeLinejoin="round" />
  );
  return (
    <g transform={`translate(0 ${lift}) translate(0 15) scale(${1 + o * 0.12} 1) translate(0 -15)`}>
      {side("M 0.5 14 Q -10 8 -20 16 Q -10 20 0.5 17 Z", 1)}
      {side("M -0.5 14 Q 10 8 20 16 Q 10 20 -0.5 17 Z", -1)}
    </g>
  );
}

/* ----------------------------------------------------------------- head -- */

function HairBack({ look }: { look: Look }) {
  const c = look.hairColor ?? "#27272A";
  if (look.hair === "long")
    return <path d="M -62 44 Q -72 -64 0 -66 Q 72 -64 62 44 L 42 44 Q 50 -16 0 -26 Q -50 -16 -42 44 Z" fill={c} stroke={INK} strokeWidth={4} />;
  return null;
}

function HairFront({ look }: { look: Look }) {
  const c = look.hairColor ?? (look.hair === "hijab" ? "#F472B6" : "#27272A");
  const p = (d: string) => <path d={d} fill={c} stroke={INK} strokeWidth={4} strokeLinejoin="round" />;
  switch (look.hair) {
    case "short":
    case "long":
      return p("M -52 -25 Q 0 -71 52 -25 Q 0 -40 -52 -25 Z");
    case "messy":
      return p("M -52 -30 Q -25 -73 0 -55 Q 25 -77 52 -30 Q 18 -47 0 -41 Q -22 -49 -52 -30 Z");
    case "slick":
      return p("M -54 -21 Q -10 -75 54 -23 Q 10 -41 -54 -21 Z");
    case "spiky":
      return p("M -50 -26 L -46 -64 L -28 -50 L -14 -78 L 2 -56 L 18 -78 L 28 -54 L 48 -64 L 52 -26 Q 0 -42 -50 -26 Z");
    case "bun":
      return (
        <>
          <circle cx={0} cy={-66} r={17} fill={c} stroke={INK} strokeWidth={4} />
          {p("M -52 -25 Q 0 -71 52 -25 Q 0 -40 -52 -25 Z")}
        </>
      );
    case "hijab":
      return p("M -58 -14 Q 0 -80 58 -14 Q 0 -50 -58 -14 Z");
    default:
      return null;
  }
}

function Hat({ look }: { look: Look }) {
  const c = look.hatColor;
  switch (look.hat) {
    case "peci":
      return <rect x={-46} y={-77} width={92} height={42} rx={10} fill={c ?? "#18181B"} stroke={INK} strokeWidth={5} />;
    case "cap":
      return (
        <g>
          <path d="M -54 -22 Q -54 -74 0 -74 Q 54 -74 54 -22 Z" fill={c ?? "#EF4444"} stroke={INK} strokeWidth={5} />
          <path d="M 30 -26 Q 84 -30 96 -16 L 40 -14 Z" fill={c ?? "#EF4444"} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
        </g>
      );
    case "hardhat":
      return (
        <g>
          <path d="M -58 -22 Q -58 -80 0 -80 Q 58 -80 58 -22 Z" fill={c ?? "#FACC15"} stroke={INK} strokeWidth={5} />
          <rect x={-70} y={-26} width={140} height={12} rx={6} fill={c ?? "#FACC15"} stroke={INK} strokeWidth={4} />
          <line x1={0} y1={-80} x2={0} y2={-26} stroke={INK} strokeWidth={3} />
        </g>
      );
    case "crown":
      return (
        <g>
          <path d="M -40 -48 L -40 -90 L -20 -68 L 0 -98 L 20 -68 L 40 -90 L 40 -48 Z" fill={c ?? "#FACC15"} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
          <circle cx={0} cy={-62} r={6} fill="#EF4444" stroke={INK} strokeWidth={2.5} />
        </g>
      );
    case "tophat":
      return (
        <g>
          <rect x={-36} y={-134} width={72} height={80} rx={4} fill={c ?? "#18181B"} stroke={INK} strokeWidth={5} />
          <rect x={-58} y={-62} width={116} height={14} rx={6} fill={c ?? "#18181B"} stroke={INK} strokeWidth={5} />
          <rect x={-36} y={-80} width={72} height={10} fill="#EF4444" />
        </g>
      );
    default:
      return null;
  }
}

function Eyewear({ look }: { look: Look }) {
  if (look.eyewear === "shades")
    return (
      <g>
        <rect x={-38} y={-19} width={32} height={22} rx={5} fill="rgba(15,23,42,0.92)" stroke={INK} strokeWidth={4} />
        <rect x={6} y={-19} width={32} height={22} rx={5} fill="rgba(15,23,42,0.92)" stroke={INK} strokeWidth={4} />
        <line x1={-6} y1={-9} x2={6} y2={-9} stroke={INK} strokeWidth={4} />
        <line x1={-32} y1={-14} x2={-24} y2={-14} stroke="#7DD3FC" strokeWidth={3} strokeLinecap="round" />
        <line x1={12} y1={-14} x2={20} y2={-14} stroke="#7DD3FC" strokeWidth={3} strokeLinecap="round" />
      </g>
    );
  if (look.eyewear === "glasses")
    return (
      <g>
        <circle cx={-20} cy={-7} r={14} fill="rgba(255,255,255,0.15)" stroke={INK} strokeWidth={4} />
        <circle cx={20} cy={-7} r={14} fill="rgba(255,255,255,0.15)" stroke={INK} strokeWidth={4} />
        <line x1={-6} y1={-8} x2={6} y2={-8} stroke={INK} strokeWidth={4} />
      </g>
    );
  return null;
}

/* ------------------------------------------------------------------- fx -- */

function FxLayer({ fx, hx, hy, f, seed }: { fx: Fx[]; hx: number; hy: number; f: number; seed: number }) {
  return (
    <g transform={`translate(${hx} ${hy})`}>
      {fx.map((k) => {
        switch (k) {
          case "sweat": {
            const t = (f * 2 + seed * 7) % 44;
            return (
              <path
                key={k}
                transform={`translate(56 ${-46 + t})`}
                d="M 0 -12 Q 10 5 0 11 Q -10 5 0 -12 Z"
                fill="#38BDF8"
                stroke={INK}
                strokeWidth={3}
                opacity={t > 36 ? (44 - t) / 8 : 1}
              />
            );
          }
          case "anger": {
            const s = 1 + Math.sin(f * 0.5) * 0.15;
            return (
              <g key={k} transform={`translate(48 -50) scale(${s})`} stroke="#EF4444" strokeWidth={5} fill="none" strokeLinecap="round">
                <path d="M -12 -4 Q -4 -4 -4 -12" />
                <path d="M 4 -12 Q 4 -4 12 -4" />
                <path d="M 12 4 Q 4 4 4 12" />
                <path d="M -4 12 Q -4 4 -12 4" />
              </g>
            );
          }
          case "sparkles":
            return (
              <g key={k}>
                {[
                  [-84, -50],
                  [80, -36],
                  [58, -94],
                ].map(([x, y], i) => {
                  const sc = 0.6 + 0.5 * Math.abs(Math.sin(f * 0.18 + i * 1.7));
                  return (
                    <path
                      key={i}
                      transform={`translate(${x} ${y}) scale(${sc})`}
                      d="M 0 -18 Q 3 -3 18 0 Q 3 3 0 18 Q -3 3 -18 0 Q -3 -3 0 -18 Z"
                      fill="#FACC15"
                      stroke={INK}
                      strokeWidth={2.5}
                    />
                  );
                })}
              </g>
            );
          case "hearts":
            return (
              <g key={k}>
                {[0, 1].map((i) => {
                  const t = ((f + i * 30 + seed * 5) % 60) / 60;
                  return (
                    <path
                      key={i}
                      transform={`translate(${44 + i * 26} ${-50 - t * 70}) scale(${0.8 + t * 0.4})`}
                      d="M 0 8 C -16 -4 -9 -18 0 -9 C 9 -18 16 -4 0 8 Z"
                      fill="#EF4444"
                      stroke={INK}
                      strokeWidth={2.5}
                      opacity={1 - t}
                    />
                  );
                })}
              </g>
            );
          case "question":
          case "exclaim": {
            const bob = Math.sin(f * 0.2) * 4;
            const q = k === "question";
            return (
              <text
                key={k}
                x={70}
                y={-62 + bob}
                textAnchor="middle"
                fontFamily={FONT.display}
                fontWeight={900}
                fontSize={q ? 66 : 76}
                fill={q ? "#3B82F6" : "#EF4444"}
                stroke={INK}
                strokeWidth={4}
                paintOrder="stroke fill"
              >
                {q ? "?" : "!"}
              </text>
            );
          }
          case "zzz":
            return (
              <g key={k}>
                {[0, 1, 2].map((i) => {
                  const t = ((f + i * 20) % 60) / 60;
                  return (
                    <text
                      key={i}
                      x={50 + t * 40}
                      y={-50 - t * 70}
                      fontFamily={FONT.display}
                      fontWeight={900}
                      fontSize={24 + t * 18}
                      fill="#6366F1"
                      opacity={1 - t}
                    >
                      z
                    </text>
                  );
                })}
              </g>
            );
          case "idea": {
            const glow = 0.5 + 0.5 * Math.sin(f * 0.3);
            return (
              <g key={k} transform="translate(0 -118)">
                {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
                  <line
                    key={a}
                    x1={0}
                    y1={-34}
                    x2={0}
                    y2={-44 - glow * 6}
                    transform={`rotate(${a})`}
                    stroke="#F59E0B"
                    strokeWidth={4}
                    strokeLinecap="round"
                  />
                ))}
                <circle cx={0} cy={0} r={24} fill="#FEF08A" stroke={INK} strokeWidth={4} />
                <rect x={-9} y={20} width={18} height={11} rx={3} fill="#94A3B8" stroke={INK} strokeWidth={3} />
              </g>
            );
          }
          case "dizzy":
            return (
              <g key={k}>
                {[0, 1, 2].map((i) => {
                  const a = f * 0.18 + (i * Math.PI * 2) / 3;
                  return (
                    <path
                      key={i}
                      transform={`translate(${Math.cos(a) * 62} ${-66 + Math.sin(a) * 14}) scale(0.7)`}
                      d="M 0 -18 Q 3 -3 18 0 Q 3 3 0 18 Q -3 3 -18 0 Q -3 -3 0 -18 Z"
                      fill="#FACC15"
                      stroke={INK}
                      strokeWidth={3}
                    />
                  );
                })}
              </g>
            );
          default:
            return null;
        }
      })}
    </g>
  );
}

/* ------------------------------------------------------------ component -- */

export const Stickman: React.FC<StickmanProps> = (props) => {
  const {
    pose = "idle",
    legs = "stand",
    talking = false,
    facing = "right",
    hold,
    holdLeft,
    holdText,
    autoFx = true,
    label,
    labelColor = "#FFFFFF",
    shadow = true,
    seed = 0,
  } = props;
  const frame = useCurrentFrame();
  const speech = useSpeech(
    typeof talking === "object" ? talking.speaker : undefined,
    typeof talking === "object" ? !!talking.narrator : true
  );
  const pl = usePlacement(pickPlace(props));
  if (!pl.visible) return null;

  const f = frame;
  const alias = props.mood ? MOOD_ALIAS[props.mood] : undefined;
  const mood: Mood = alias?.mood ?? props.mood ?? "happy";
  const look = resolveLook(props.look, props.color);
  const halo = look.halo || alias?.halo;
  const flip = facing === "left" ? -1 : 1;

  // Mouth openness (lip-sync-lite).
  let open = 0;
  let energy = 0;
  let vowel = "";
  if (talking === true) {
    open = 0.3 + 0.7 * Math.abs(Math.sin(f * 0.85 + seed));
    energy = 0.6;
  } else if (talking && speech.speaking) {
    open = speech.level;
    energy = speech.energy;
    vowel = speech.vowel;
  }
  const isTalking = talking === true || (!!talking && speech.speaking);
  const idle = props.idle !== false;

  const leg = legCycle(legs, f, seed);
  const lean = (props.lean ?? 0) + leg.lean;
  const arms = poseArms(legs !== "stand" && pose === "idle" ? "idle" : pose, f, seed);
  // Blend from the previous pose so arms swing into place instead of snapping.
  if (props.poseFrom && props.poseAt !== undefined && f < props.poseAt + 10 && props.poseFrom !== pose) {
    const prev = poseArms(props.poseFrom, f, seed);
    const t = tween(f, [props.poseAt, props.poseAt + 9], [0, 1], Easing.out(Easing.back(1.6)));
    const mix = (a: ArmTarget, b: ArmTarget): ArmTarget => ({
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      bend: t < 0.5 ? a.bend : b.bend,
    });
    arms.L = mix(prev.L, arms.L);
    arms.R = mix(prev.R, arms.R);
    if (t < 0.5) {
      arms.front = prev.front;
      arms.palms = prev.palms;
    }
  }
  // Beat gestures: the free hand lifts on loud syllables while talking.
  if (isTalking && props.gestures !== false && pose === "idle" && legs === "stand") {
    arms.R = { x: arms.R.x + energy * 22, y: arms.R.y - energy * 52, bend: "out" };
    arms.L = { x: arms.L.x - energy * 8, y: arms.L.y - energy * 14, bend: arms.L.bend };
  }
  if (legs === "walk" || legs === "run") {
    if (pose === "idle") {
      const k = legs === "run" ? 1.5 : 1;
      const swing = (side: number) => {
        const p = leg.phase + (side > 0 ? Math.PI : 0);
        return { x: side * (58 + Math.sin(p) * 10 * k), y: -112 - Math.sin(p) * 20 * k };
      };
      arms.L = swing(-1);
      arms.R = swing(1);
    }
  }
  if (props.handR) arms.R = { ...props.handR };
  if (props.handL) arms.L = { ...props.handL };

  const breathe = legs === "stand" ? 1 + Math.sin((f + seed * 17) * 0.14) * 0.015 : 1;
  const tilt =
    (arms.tilt ?? 0) +
    (isTalking ? Math.sin(f * 0.5 + seed) * (1.5 + energy * 3.5) : 0) +
    (idle ? Math.sin(f * 0.045 + seed * 2) * 1.6 : 0) +
    (mood === "sad" ? 5 : 0);
  const blink = isBlinking(f, seed) && !["happy", "peaceful", "sleepy", "love", "crying"].includes(mood);

  // Eye direction (screen space -> local, since the face is inside the flip group).
  let eyeX = 0;
  let eyeY = 0;
  const la = props.lookAt;
  if (la === "left") eyeX = -4;
  else if (la === "right") eyeX = 4;
  else if (la === "up") eyeY = -4;
  else if (la === "down") eyeY = 3;
  else if (la && typeof la === "object") {
    const hx = props.x ?? 0;
    const hy = (props.y ?? 0) - 295 * (props.scale ?? 1);
    const d = Math.hypot(la.x - hx, la.y - hy) || 1;
    eyeX = ((la.x - hx) / d) * 4;
    eyeY = ((la.y - hy) / d) * 3;
  } else if (!la && idle && !isTalking) {
    const period = 150 + ((seed * 37) % 60);
    const t = (f + seed * 53) % period;
    if (t > period - 30) {
      const dir = (Math.floor((f + seed * 53) / period) + seed) % 2 ? 1 : -1;
      const ramp = Math.min(1, (t - (period - 30)) / 4, (period - t) / 4);
      eyeX = 4 * dir * ramp;
    }
  }
  eyeX *= flip;

  // Squash & stretch reaction after a state change, and hops.
  let squash = 1;
  if (props.reactAt !== undefined && f >= props.reactAt && f < props.reactAt + 18) {
    const k = f - props.reactAt;
    squash = 1 - 0.13 * Math.exp(-k / 4) * Math.cos(k * 0.75);
  }
  let hopY = 0;
  if (props.hopAt !== undefined && f >= props.hopAt && f < props.hopAt + 16) {
    hopY = -70 * Math.sin((Math.PI * (f - props.hopAt)) / 16);
  }
  const sway = idle && legs === "stand" ? Math.sin(f * 0.03 + seed) * 1.5 : 0;

  const armR = solve2({ x: SHOULDER_X, y: SHOULDER_Y }, arms.R, ARM, ARM, arms.R.bend ?? "out", 1);
  const armL = solve2({ x: -SHOULDER_X, y: SHOULDER_Y }, arms.L, ARM, ARM, arms.L.bend ?? "out", -1);
  const legR = solve2({ x: HIP_X, y: HIP_Y }, leg.R, LEG, LEG, "out", 1);
  const legL = solve2({ x: -HIP_X, y: HIP_Y }, leg.L, LEG, LEG, "out", -1);

  const limb = (a: Pt, j: Pt, e: Pt, w = 8) => (
    <path d={`M ${a.x} ${a.y} L ${j.x} ${j.y} L ${e.x} ${e.y}`} fill="none" stroke={INK} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
  );
  const foot = (e: Pt, side: number) => (
    <line x1={e.x} y1={e.y} x2={e.x + side * 16} y2={e.y} stroke={INK} strokeWidth={8} strokeLinecap="round" />
  );
  const held = (item: StickmanProps["hold"], at: Pt) =>
    item === undefined || item === null ? null : (
      <g transform={`translate(${at.x} ${at.y})`}>
        {typeof item === "string" ? <HeldItem item={item as HeldItemName} text={holdText} flipped={flip < 0} /> : item}
      </g>
    );
  const palm = (at: Pt) =>
    pose === "facepalm" ? (
      // flat hand covering the eyes, with finger creases
      <g transform={`translate(${at.x} ${at.y}) rotate(-10)`}>
        <ellipse cx={0} cy={0} rx={36} ry={19} fill={look.skin ?? "#FFFFFF"} stroke={INK} strokeWidth={5} />
        <path d="M -16 -17 L -17 -4 M -3 -19 L -3 -6 M 10 -18 L 11 -5" stroke={INK} strokeWidth={3} strokeLinecap="round" />
      </g>
    ) : (
      <circle cx={at.x} cy={at.y} r={15} fill={look.skin ?? "#FFFFFF"} stroke={INK} strokeWidth={5} />
    );
  const palmR = arms.palms === "R" || arms.palms === "both";
  const palmL = arms.palms === "both";
  const armRNode = (
    <>
      {limb({ x: SHOULDER_X, y: SHOULDER_Y }, armR.joint, armR.end)}
      {palmR ? palm(armR.end) : null}
      {held(hold, armR.end)}
    </>
  );
  const armLNode = (
    <>
      {limb({ x: -SHOULDER_X, y: SHOULDER_Y }, armL.joint, armL.end)}
      {palmL ? palm(armL.end) : null}
      {held(holdLeft, armL.end)}
    </>
  );
  const frontR = arms.front === "R" || arms.front === "both";
  const frontL = arms.front === "both";

  const shirtShade = shade(look.shirt, -0.25);
  const skin = look.skin ?? "#FFFFFF";

  // FX list
  const fxList: Fx[] = [];
  if (autoFx && AUTO_FX[mood]) fxList.push(AUTO_FX[mood]!);
  if (alias?.fx) fxList.push(alias.fx);
  if (props.fx) fxList.push(...(Array.isArray(props.fx) ? props.fx : [props.fx]));
  if (props.mood === "sweating" && !fxList.includes("sweat")) fxList.push("sweat");

  // Head center in un-flipped, un-scaled body space (for FX placement).
  const leanRad = (lean * Math.PI) / 180;
  const headX = Math.sin(leanRad) * (HIP_Y - HEAD_Y) * flip;
  const headY = leg.bodyY + hopY + HIP_Y - Math.cos(leanRad) * (HIP_Y - HEAD_Y);
  const labelW = label ? Math.max(110, estimateTextWidth(label, 20) + 40) : 0;

  return (
    <g transform={pl.transform} opacity={pl.opacity}>
      {shadow ? (
        <ellipse
          cx={0}
          cy={4}
          rx={52 * (1 - leg.air * 0.4 + hopY / 300)}
          ry={12 * (1 - leg.air * 0.4 + hopY / 300)}
          fill="rgba(0,0,0,0.16)"
        />
      ) : null}

      <g transform={`translate(${sway} ${hopY}) scale(${flip / Math.sqrt(squash)} ${breathe * squash}) translate(0 ${leg.bodyY})`}>
        {/* legs */}
        {limb({ x: -HIP_X, y: HIP_Y }, legL.joint, legL.end)}
        {limb({ x: HIP_X, y: HIP_Y }, legR.joint, legR.end)}
        {foot(legL.end, -1)}
        {foot(legR.end, 1)}

        <g transform={`rotate(${lean} 0 ${HIP_Y})`}>
          {look.detail === "dress" ? (
            <path d="M -36 -112 L 36 -112 L 54 -14 L -54 -14 Z" fill={look.skirt ?? shirtShade} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
          ) : null}

          {/* back hair behind body */}
          <g transform={`rotate(${tilt} 0 -237) translate(0 ${HEAD_Y})`}>
            <HairBack look={look} />
          </g>

          {!frontL ? armLNode : null}

          {/* torso */}
          <rect x={-36} y={-230} width={72} height={145} rx={34} fill={look.shirt} stroke={INK} strokeWidth={7} />
          {look.detail === "rags" ? (
            <>
              <rect x={-20} y={-195} width={22} height={22} rx={3} fill="#C4A484" stroke={INK} strokeWidth={3} />
              <rect x={4} y={-145} width={18} height={18} rx={3} fill="#7C6A58" stroke={INK} strokeWidth={3} />
            </>
          ) : null}
          {look.detail === "suit" ? (
            <>
              <polygon points="-16,-228 16,-228 0,-182" fill="#FFFFFF" stroke={INK} strokeWidth={3} />
              <polygon points="-6,-222 6,-222 9,-150 0,-136 -9,-150" fill={look.tie ?? "#EF4444"} stroke={INK} strokeWidth={3} />
            </>
          ) : null}
          {look.detail === "koko" ? (
            <>
              <line x1={0} y1={-228} x2={0} y2={-145} stroke="#94A3B8" strokeWidth={4} />
              {[-206, -184, -162].map((y) => (
                <circle key={y} cx={0} cy={y} r={3.5} fill="#475569" />
              ))}
            </>
          ) : null}
          {look.detail === "hoodie" ? (
            <>
              <path d="M -32 -226 Q 0 -196 32 -226" fill="none" stroke={shirtShade} strokeWidth={10} strokeLinecap="round" />
              <line x1={-8} y1={-214} x2={-10} y2={-184} stroke="#FFF" strokeWidth={3} strokeLinecap="round" />
              <line x1={8} y1={-214} x2={10} y2={-184} stroke="#FFF" strokeWidth={3} strokeLinecap="round" />
              <rect x={-24} y={-142} width={48} height={26} rx={8} fill={shirtShade} stroke={INK} strokeWidth={3} />
            </>
          ) : null}
          {look.detail === "uniform" ? (
            <>
              <path d="M -20 -228 L 0 -208 L 20 -228" fill="none" stroke={look.shirt === "#FFFFFF" ? "#94A3B8" : "#FFFFFF"} strokeWidth={6} strokeLinejoin="round" />
              <rect x={8} y={-200} width={18} height={16} rx={2} fill="none" stroke={INK} strokeWidth={3} />
              <circle cx={-16} cy={-188} r={6} fill="#FACC15" stroke={INK} strokeWidth={2.5} />
            </>
          ) : null}

          {!frontR ? armRNode : null}

          {/* hijab drape over shoulders */}
          {look.hair === "hijab" ? (
            <g transform={`rotate(${tilt} 0 -237) translate(0 ${HEAD_Y})`}>
              <path d="M -66 -10 C -68 -75 68 -75 66 -10 L 70 75 Q 0 100 -70 75 Z" fill={look.hairColor ?? "#F472B6"} stroke={INK} strokeWidth={6} />
            </g>
          ) : null}

          {/* head */}
          <g transform={`rotate(${tilt} 0 -237) translate(0 ${HEAD_Y})`}>
            <circle cx={0} cy={0} r={HEAD_R} fill={skin} stroke={INK} strokeWidth={7} />
            <HairFront look={look} />
            {look.eyewear === "shades" ? null : <Eyes mood={mood} blink={blink} dx={eyeX} dy={eyeY} />}
            {look.blush || mood === "love" || mood === "peaceful" ? (
              <>
                <ellipse cx={-34} cy={12} rx={9} ry={5} fill="#FDA4AF" opacity={0.85} />
                <ellipse cx={34} cy={12} rx={9} ry={5} fill="#FDA4AF" opacity={0.85} />
              </>
            ) : null}
            {mood === "crying" ? (
              <g stroke="#38BDF8" strokeWidth={7} strokeLinecap="round" fill="none" opacity={0.9}>
                <path d={`M -24 0 Q ${-30 + Math.sin(f * 0.6) * 3} 24 -27 50`} />
                <path d={`M 24 0 Q ${30 + Math.sin(f * 0.6 + 1) * 3} 24 27 50`} />
              </g>
            ) : null}
            {look.mustache ? <Mustache color={look.hairColor ?? INK} open={open} mood={mood} f={f} /> : null}
            <Mouth mood={mood} open={open} vowel={vowel} />
            <Hat look={look} />
            <Eyewear look={look} />
            <Brows mood={mood} />
            {halo ? (
              <ellipse cx={0} cy={-100 + Math.sin(f * 0.15) * 4} rx={48} ry={11} fill="none" stroke="#FACC15" strokeWidth={7} />
            ) : null}
          </g>

          {frontL ? armLNode : null}
          {frontR ? armRNode : null}
        </g>
      </g>

      {fxList.length ? <FxLayer fx={fxList} hx={headX} hy={headY} f={f} seed={seed} /> : null}

      {label ? (
        <g transform="translate(0 38)">
          <rect x={-labelW / 2} y={-19} width={labelW} height={38} rx={19} fill={labelColor} stroke={INK} strokeWidth={4} />
          <text textAnchor="middle" y={7} fontFamily={FONT.display} fontWeight={800} fontSize={20} fill={INK}>
            {label}
          </text>
        </g>
      ) : null}
    </g>
  );
};

/* ------------------------------------------------------------- face only -- */

export interface StickFaceProps {
  mood?: Mood;
  look?: StickmanProps["look"];
  blink?: boolean;
  /** Mouth open 0..1 (talking). */
  open?: number;
  vowel?: string;
  /** Eye glance offset in head units (about -6..6). */
  dx?: number;
  dy?: number;
  /** Frame, for animated bits (tears, sweat). */
  f?: number;
  /** Draw a sweat drop sliding down the temple (inside the face, for decals). */
  sweat?: boolean;
}

/**
 * The stickman face alone (eyes, brows, mouth, blush, tears, mustache,
 * eyewear) in head coordinates: origin = head center, head radius 58.
 * No hooks and no head circle, so it can be drawn onto a 3D head texture
 * (kit/three) as well as inside any SVG.
 */
export function StickFace({ mood: m = "neutral", look, blink = false, open = 0, vowel = "", dx = 0, dy = 0, f = 0, sweat = false }: StickFaceProps) {
  const alias = MOOD_ALIAS[m];
  const mood: Mood = alias?.mood ?? m;
  const l = resolveLook(look);
  const t = (f * 1.6) % 46;
  return (
    <g>
      {l.eyewear === "shades" ? null : <Eyes mood={mood} blink={blink} dx={dx} dy={dy} />}
      {l.blush || mood === "love" || mood === "peaceful" ? (
        <>
          <ellipse cx={-34} cy={12} rx={9} ry={5} fill="#FDA4AF" opacity={0.85} />
          <ellipse cx={34} cy={12} rx={9} ry={5} fill="#FDA4AF" opacity={0.85} />
        </>
      ) : null}
      {mood === "crying" ? (
        <g stroke="#38BDF8" strokeWidth={7} strokeLinecap="round" fill="none" opacity={0.9}>
          <path d={`M -24 0 Q ${-30 + Math.sin(f * 0.6) * 3} 24 -27 50`} />
          <path d={`M 24 0 Q ${30 + Math.sin(f * 0.6 + 1) * 3} 24 27 50`} />
        </g>
      ) : null}
      {l.mustache ? <Mustache color={l.hairColor ?? INK} open={open} mood={mood} f={f} /> : null}
      <Mouth mood={mood} open={open} vowel={vowel} />
      <Eyewear look={l} />
      <Brows mood={mood} />
      {sweat || mood === "nervous" ? (
        <path
          transform={`translate(40 ${-40 + t * 0.5})`}
          d="M 0 -10 Q 8 4 0 9 Q -8 4 0 -10 Z"
          fill="#38BDF8"
          stroke={INK}
          strokeWidth={2.5}
          opacity={t > 38 ? (46 - t) / 8 : 1}
        />
      ) : null}
    </g>
  );
}
