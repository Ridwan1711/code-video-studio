import React from "react";
import { useCurrentFrame } from "remotion";
import { PlaceProps, usePlacement } from "../core/Place";
import { isBlinking } from "../core/motion";
import { useSpeech } from "../core/timeline";
import { KIDS } from "./theme";

export type CritterKind = "bunny" | "turtle" | "duck" | "cat";
export type CritterMood = "happy" | "sad" | "surprised" | "sleepy";
export type CritterPose = "idle" | "hop" | "dance" | "wave" | "walk";

export interface CritterProps extends PlaceProps {
  kind?: CritterKind;
  /** Main body color (each kind has a friendly default). */
  color?: string;
  mood?: CritterMood;
  pose?: CritterPose;
  /** Mouth follows this speaker's words; true = chatter; false = closed; "auto" = narrator / untagged. */
  talking?: boolean | "auto" | { speaker: string };
  flip?: boolean;
  /** Little name tag under the feet. */
  label?: string;
}

const DEFAULTS: Record<CritterKind, { body: string; belly: string; accent: string }> = {
  bunny: { body: "#FFFFFF", belly: "#FFE3EC", accent: "#FFB3C7" },
  turtle: { body: "#7ED08A", belly: "#E9F8C8", accent: "#B97A3B" },
  duck: { body: "#FFD84D", belly: "#FFF0A8", accent: "#FF9F43" },
  cat: { body: "#FFB066", belly: "#FFE8CF", accent: "#E57C2B" },
};

const OUT = KIDS.ink;
const SW = 5;

/**
 * Original round, friendly animal characters (bunny Kiki, turtle Tuti, duck Dudu, cat Mimi are just default names).
 * Origin = feet center, about 280 px tall at scale 1. Big eyes, cheeks, soft brown outline, no sharp teeth, no scary poses.
 * The mouth follows the scene's word timings (useSpeech), so it works for narration and for chanted lyrics.
 */
export const Critter: React.FC<CritterProps> = (props) => {
  const { kind = "bunny", mood = "happy", pose = "idle", talking = "auto", flip = false, label } = props;
  const frame = useCurrentFrame();
  const pl = usePlacement({ ...props, seed: props.seed ?? 0 });
  const speech = useSpeech(typeof talking === "object" ? talking.speaker : undefined, true);
  if (!pl.visible) return null;

  const pal = DEFAULTS[kind];
  const body = props.color ?? pal.body;
  const seed = props.seed ?? 0;
  const f = frame + seed * 17;

  // --- motion ---
  const breathe = 1 + Math.sin(f * 0.08) * 0.015;
  let dy = 0;
  let rot = 0;
  let squash = 1;
  if (pose === "hop") {
    const u = Math.abs(Math.sin(f * 0.12));
    dy = -u * 46;
    squash = 1 + (1 - u) * -0.06 + u * 0.05;
  } else if (pose === "dance") {
    rot = Math.sin(f * 0.14) * 7;
    dy = -Math.abs(Math.sin(f * 0.14)) * 16;
  } else if (pose === "walk") {
    dy = -Math.abs(Math.sin(f * 0.2)) * 8;
    rot = Math.sin(f * 0.2) * 2.5;
  }
  const wave = pose === "wave" ? Math.sin(f * 0.3) * 18 : 0;

  // --- face ---
  const talkingNow = talking === true ? Math.abs(Math.sin(f * 0.6)) > 0.35 : talking === false ? false : speech.speaking;
  const open = talking === true ? 0.6 + 0.4 * Math.abs(Math.sin(f * 0.5)) : talking === false ? 0 : speech.level;
  const blink = isBlinking(frame, seed + 3) || mood === "sleepy";
  const eyeR = mood === "surprised" ? 17 : 14;

  const ear = (side: 1 | -1) =>
    kind === "bunny" ? (
      <g transform={`translate(${side * 34} -250) rotate(${side * (10 + Math.sin(f * 0.07) * 2)})`}>
        <ellipse cy={-36} rx={20} ry={64} fill={body} stroke={OUT} strokeWidth={SW} />
        <ellipse cy={-30} rx={10} ry={46} fill={pal.accent} />
      </g>
    ) : kind === "cat" ? (
      <g transform={`translate(${side * 52} -244) rotate(${side * 18})`}>
        <path d="M -26 10 L 0 -48 L 26 10 Z" fill={body} stroke={OUT} strokeWidth={SW} strokeLinejoin="round" />
        <path d="M -12 4 L 0 -28 L 12 4 Z" fill={pal.accent} opacity={0.6} />
      </g>
    ) : null;

  return (
    <g transform={pl.transform} opacity={pl.opacity}>
      <g transform={`scale(${flip ? -1 : 1} 1)`}>
      <ellipse cx={0} cy={4} rx={86} ry={14} fill="#000" opacity={0.12} />
      <g transform={`translate(0 ${dy}) rotate(${rot}) scale(${1 / squash} ${squash * breathe})`}>
        {/* behind the body */}
        {kind === "turtle" ? (
          <g>
            <ellipse cx={0} cy={-92} rx={104} ry={84} fill={pal.accent} stroke={OUT} strokeWidth={SW} />
            {[[-46, -108], [0, -128], [46, -108], [-24, -72], [24, -72]].map(([x, y], i) => (
              <path key={i} d={`M ${x - 20} ${y} l 10 -17 h 20 l 10 17 l -10 17 h -20 z`} fill="#D99B5A" opacity={0.75} />
            ))}
          </g>
        ) : null}
        {kind === "cat" ? <path d={`M 52 -60 C 120 -70 128 -140 92 -150`} fill="none" stroke={OUT} strokeWidth={SW + 22} strokeLinecap="round" /> : null}
        {kind === "cat" ? <path d={`M 52 -60 C 120 -70 128 -140 92 -150`} fill="none" stroke={body} strokeWidth={22} strokeLinecap="round" /> : null}
        {ear(-1)}
        {ear(1)}

        {/* body */}
        <ellipse cx={0} cy={-64} rx={66} ry={64} fill={kind === "turtle" ? pal.belly : body} stroke={OUT} strokeWidth={SW} />
        <ellipse cx={0} cy={-56} rx={40} ry={42} fill={pal.belly} opacity={0.9} />
        {/* feet */}
        <ellipse cx={-34} cy={-4} rx={26} ry={13} fill={kind === "duck" ? pal.accent : body} stroke={OUT} strokeWidth={SW} />
        <ellipse cx={34} cy={-4} rx={26} ry={13} fill={kind === "duck" ? pal.accent : body} stroke={OUT} strokeWidth={SW} />
        {/* arms */}
        <g transform={`translate(-62 -78) rotate(${mood === "sad" ? 8 : 24})`}>
          <ellipse cy={20} rx={14} ry={28} fill={body} stroke={OUT} strokeWidth={SW} />
        </g>
        <g transform={`translate(62 -78) rotate(${pose === "wave" ? -150 + wave : -24})`}>
          <ellipse cy={20} rx={14} ry={28} fill={body} stroke={OUT} strokeWidth={SW} />
        </g>
        {kind === "duck" ? <ellipse cx={-70} cy={-70} rx={14} ry={26} fill={body} opacity={0} /> : null}

        {/* head */}
        <ellipse cx={0} cy={-182} rx={88} ry={78} fill={body} stroke={OUT} strokeWidth={SW} />
        {kind === "duck" ? <path d="M -8 -258 q 8 -26 24 -12 q -10 4 -10 14" fill={body} stroke={OUT} strokeWidth={SW - 1} strokeLinejoin="round" /> : null}
        {/* cheeks */}
        <circle cx={-56} cy={-158} r={14} fill={KIDS.pink} opacity={0.7} />
        <circle cx={56} cy={-158} r={14} fill={KIDS.pink} opacity={0.7} />
        {/* eyes */}
        {[-30, 30].map((x) =>
          blink ? (
            <path key={x} d={`M ${x - 13} -186 q 13 ${mood === "sleepy" ? 10 : 8} 26 0`} fill="none" stroke={OUT} strokeWidth={SW} strokeLinecap="round" />
          ) : (
            <g key={x}>
              <ellipse cx={x} cy={-186} rx={eyeR} ry={eyeR + 3} fill="#fff" stroke={OUT} strokeWidth={3} />
              <circle cx={x + 2} cy={-184} r={eyeR * 0.62} fill={OUT} />
              <circle cx={x + 6} cy={-190} r={4.5} fill="#fff" />
            </g>
          )
        )}
        {mood === "sad" ? (
          <>
            <path d="M -50 -203 L -14 -214" stroke={OUT} strokeWidth={SW} strokeLinecap="round" />
            <path d="M 50 -203 L 14 -214" stroke={OUT} strokeWidth={SW} strokeLinecap="round" />
          </>
        ) : null}
        {/* nose / beak + mouth */}
        {kind === "duck" ? (
          <g>
            <ellipse cx={0} cy={-156} rx={36} ry={17} fill={pal.accent} stroke={OUT} strokeWidth={SW} />
            {talkingNow ? <ellipse cx={0} cy={-148 + open * 3} rx={26} ry={4 + open * 9} fill="#8B3A2E" /> : null}
          </g>
        ) : (
          <g>
            <ellipse cx={0} cy={-166} rx={9} ry={6} fill={kind === "cat" ? KIDS.coral : OUT} />
            {talkingNow || mood === "surprised" ? (
              <ellipse cx={0} cy={-146} rx={14 + open * 5} ry={4 + (mood === "surprised" ? 12 : open * 14)} fill="#8B3A2E" stroke={OUT} strokeWidth={3} />
            ) : (
              <path d={mood === "sad" ? "M -16 -140 q 16 -14 32 0" : "M -18 -150 q 18 18 36 0"} fill="none" stroke={OUT} strokeWidth={SW} strokeLinecap="round" />
            )}
          </g>
        )}
        {kind === "cat"
          ? [-1, 1].map((s) => [-6, 8].map((d) => <path key={`${s}${d}`} d={`M ${s * 56} ${-160 + d} l ${s * 40} ${d * 1.4}`} stroke={OUT} strokeWidth={3} strokeLinecap="round" />))
          : null}
        {kind === "turtle" ? <path d="M -20 -122 q 20 12 40 0" fill="none" stroke="none" /> : null}
      </g>
      </g>
      {label ? (
        <text y={50} textAnchor="middle" fontFamily="'Segoe UI', 'Plus Jakarta Sans', system-ui, sans-serif" fontWeight={900} fontSize={38} fill={KIDS.ink}>
          {label}
        </text>
      ) : null}
    </g>
  );
};
