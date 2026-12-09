/**
 * AnimeCharacter: a full-figure, cel-shaded anime-style character (big head, small body), pure SVG.
 *
 *   <AnimeCharacter look="budi" x={300} y={1500} expression="smug" pose="point" talking={{ speaker: "budi" }} />
 *
 * Feet are at (x, y). Scale 1 is about 630 px tall (head ~290 px wide), so two characters fit side by
 * side in 1080x1920. The face lip-flaps on the REAL word timings (see LipFlap) and blinks on its own.
 * Original designs only: hair, outfits and the recurring cast (budi, rina, dedi...) come from `anime.ts`.
 */
import React from "react";
import { useCurrentFrame } from "remotion";
import { estimateTextWidth } from "../core/text";
import { usePlacement, type PlaceProps } from "../core/Place";
import { FONT } from "../core/theme";
import { ANIME, ANIME_CAST, AnimeCastName, AnimeExpression, AnimeFx, AnimeLook, AnimePose, DEFAULT_LOOK, EXPRESSIONS, animeMood, lightOf, mix, shadeOf, toExpression } from "./anime";
import { CelShape, LIGHT_LEFT, LightDir } from "./Cel";
import { AnimeFace, FACE_PATH, FaceFx, blinkAmount } from "./AnimeFace";
import { HairBack, HairFront, Hat } from "./AnimeHair";
import { LipTalking, useLipFlap } from "./LipFlap";

/* ------------------------------------------------------------------ */
/* Pose table: [outward shoulder angle, elbow angle] per screen side    */
/* ------------------------------------------------------------------ */

type Arm = [number, number];
/** 0 = hanging down; positive shoulder = arm swings outward/up; elbow adds to the same direction (negative folds inward). */
const POSES: Record<AnimePose, { l: Arm; r: Arm }> = {
  idle: { l: [8, 6], r: [8, 6] },
  wave: { l: [8, 6], r: [118, 42] },
  point: { l: [8, 6], r: [92, 0] },
  pointUp: { l: [8, 6], r: [168, 0] },
  celebrate: { l: [158, 14], r: [158, 14] },
  cheer: { l: [158, 14], r: [158, 14] },
  offer: { l: [10, 6], r: [74, -18] },
  present: { l: [66, -26], r: [66, -26] },
  hold: { l: [10, 6], r: [34, -72] },
  think: { l: [10, 6], r: [32, -150] },
  shrug: { l: [16, 100], r: [16, 100] },
  facepalm: { l: [10, 6], r: [28, -165] },
  crossed: { l: [24, -138], r: [24, -138] },
  hips: { l: [46, -86], r: [46, -86] },
  scared: { l: [40, -118], r: [40, -118] },
};

const rotVec = (v: LightDir, deg: number): LightDir => {
  const a = (deg * Math.PI) / 180;
  return [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)];
};

const capsule = (len: number, w: number) =>
  `M ${-w / 2} 0 L ${-w / 2} ${len} A ${w / 2} ${w / 2} 0 0 0 ${w / 2} ${len} L ${w / 2} 0 A ${w / 2} ${w / 2} 0 0 0 ${-w / 2} 0 Z`;

/* ------------------------------------------------------------------ */

export interface AnimeCharacterProps extends PlaceProps {
  /** A cast name ("budi", "rina"...) or a custom look. */
  look?: AnimeCastName | AnimeLook;
  /** Anime expression, or a stickman mood name ("happy", "excited"...). */
  expression?: AnimeExpression | string;
  /** Frame the current expression started (drives pop-in of fx like anger veins). */
  expressionAt?: number;
  pose?: AnimePose;
  /** Previous pose + frame the pose changed: arms blend instead of snapping. */
  poseFrom?: AnimePose;
  poseAt?: number;
  /** Who moves the mouth. "auto" = any spoken word; { speaker } = only that speaker's words; false = silent. */
  talking?: LipTalking;
  /** Head turn -1 (looks left) .. 1 (looks right). */
  turn?: number;
  /** Mirror the whole figure to face left. */
  facing?: "left" | "right";
  /** Name tag under the feet (true = look label, string = custom, false = none). */
  label?: string | boolean;
  /** Extra effects on top of the expression's own. */
  fx?: AnimeFx[];
  /** Scene mood (storyboard `mood`) for the rim light color. */
  mood?: string;
  rim?: string | false;
  shadow?: boolean;
  /** Squash-and-stretch reaction frame (e.g. when the pose or expression changed). */
  reactAt?: number;
  /** Eye gaze offset in px. */
  gaze?: [number, number];
  /** Hop frame: a little jump. */
  hopAt?: number;
}

const resolveLook = (look?: AnimeCastName | AnimeLook): AnimeLook =>
  typeof look === "string" ? { ...DEFAULT_LOOK, ...(ANIME_CAST[look] ?? {}) } : { ...DEFAULT_LOOK, ...(look ?? {}) };

const mixPose = (from: Arm, to: Arm, k: number): Arm => [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k];

export const AnimeCharacter: React.FC<AnimeCharacterProps> = (props) => {
  const frame = useCurrentFrame();
  const pl = usePlacement(props);
  const lookCfg = resolveLook(props.look);
  const talkingProp = props.talking ?? "auto";
  const lip = useLipFlap(talkingProp);
  if (!pl.visible) return null;

  const seed = props.seed ?? 0;
  const expr: AnimeExpression = props.expression && props.expression in EXPRESSIONS ? (props.expression as AnimeExpression) : toExpression(props.expression);
  const exDef = EXPRESSIONS[expr];
  const since = frame - (props.expressionAt ?? 0);
  const palette = animeMood(props.mood);
  const rim = props.rim === undefined ? palette.rim : props.rim;
  const light: LightDir = LIGHT_LEFT;

  // Arms: blend from the previous pose.
  const pose = props.pose ?? "idle";
  const target = POSES[pose] ?? POSES.idle;
  const fromP = POSES[props.poseFrom ?? pose] ?? target;
  const k = props.poseAt === undefined ? 1 : Math.max(0, Math.min(1, (frame - props.poseAt) / 7));
  const ease = 1 - Math.pow(1 - k, 3);
  let armL = mixPose(fromP.l, target.l, ease);
  let armR = mixPose(fromP.r, target.r, ease);
  const wiggle = pose === "wave" ? Math.sin(frame * 0.42) * 16 : pose === "celebrate" ? Math.sin(frame * 0.5) * 8 : 0;
  armR = [armR[0], armR[1] + (pose === "wave" ? wiggle : 0)];
  if (pose === "celebrate") armL = [armL[0], armL[1] - wiggle];
  // idle breathing
  const breathe = Math.sin(frame * 0.07 + seed * 1.9);
  armL = [armL[0] + breathe * 1.2, armL[1]];
  armR = [armR[0] - breathe * 1.2, armR[1]];

  // Head motion: tiny bob + a lag vector for the hair.
  const headMotion = (f: number): [number, number] => [Math.sin(f * 0.045 + seed) * 3 + (lip.speaking ? Math.sin(f * 0.6) * 1.4 : 0), Math.sin(f * 0.07 + seed * 2) * 2.4 + (lip.speaking ? Math.abs(Math.sin(f * 0.5)) * -2 : 0)];
  const [hx, hy] = headMotion(frame);
  const [px, py] = headMotion(frame - 4);
  const drag: [number, number] = [(px - hx) * 2.2, (py - hy) * 2.2];
  const tilt = Math.sin(frame * 0.03 + seed * 3) * 1.4 + (expr === "sad" || expr === "tired" ? 4 : expr === "smug" ? -3 : 0);

  // Reaction squash + hop.
  const rf = props.reactAt === undefined ? 99 : frame - props.reactAt;
  const sq = rf >= 0 && rf < 12 ? Math.sin((rf / 12) * Math.PI) * Math.exp(-rf / 8) : 0;
  const hf = props.hopAt === undefined ? 99 : frame - props.hopAt;
  const hop = hf >= 0 && hf < 16 ? -Math.sin((hf / 16) * Math.PI) * 38 : 0;

  const flip = props.facing === "left" ? -1 : 1;
  const bodyColor = lookCfg.outfitColor;
  const bodyShade = shadeOf(bodyColor, 0.4);
  const pants = lookCfg.outfit === "blouse" ? mix(bodyColor, "#2A2540", 0.55) : "#2D3250";
  const longTop = lookCfg.outfit === "blouse";
  const blink = blinkAmount(frame, seed);
  const gaze: [number, number] = [(props.gaze?.[0] ?? 0) + Math.sin(frame * 0.03 + seed) * 1.5, props.gaze?.[1] ?? 0];
  const fx = Array.from(new Set<AnimeFx>([...(exDef.fx ?? []), ...(props.fx ?? [])]));
  const extraBlush = fx.includes("blush") ? 0.8 : 0;
  const label = props.label === true ? lookCfg.label : typeof props.label === "string" ? props.label : props.label === false ? undefined : lookCfg.label;
  const labelW = label ? Math.max(120, estimateTextWidth(label, 24) + 44) : 0;

  const torso = longTop
    ? "M -72 -214 Q 0 -230 72 -214 L 78 -150 L 92 -40 Q 0 -26 -92 -40 L -78 -150 Z"
    : "M -72 -214 Q 0 -230 72 -214 L 64 -96 Q 0 -84 -64 -96 Z";

  const limb = (side: 1 | -1, [sh, el]: Arm) => {
    const shoulder: [number, number] = [side * 70, -204];
    const rot1 = -side * sh;
    const rot2 = -side * el;
    const l1 = rotVec(light, -rot1);
    const l2 = rotVec(light, -(rot1 + rot2));
    const sleeveForearm = lookCfg.outfit === "hoodie" || lookCfg.outfit === "blazer" || lookCfg.outfit === "workshirt";
    return (
      <g transform={`translate(${shoulder[0]} ${shoulder[1]}) rotate(${rot1})`}>
        <g transform={`translate(0 58) rotate(${rot2}) translate(0 -58)`}>
          <CelShape d={capsule(58, 22)} fill={sleeveForearm ? bodyColor : lookCfg.skin} shade={sleeveForearm ? bodyShade : undefined} shadeDepth={7} rim={rim} outline={3.6} light={l2} transform="translate(0 58)" />
          <CelShape d="M -14 0 a 14 15 0 1 0 28 0 a 14 15 0 1 0 -28 0 Z" fill={lookCfg.skin} shadeDepth={6} outline={3.4} light={l2} transform="translate(0 130)" />
        </g>
        <CelShape d={capsule(66, 28)} fill={bodyColor} shade={bodyShade} shadeDepth={8} rim={rim} outline={3.8} light={l1} transform="translate(0 -2)" />
        {lookCfg.outfit === "blazer" || lookCfg.outfit === "workshirt" ? <rect x={-14} y={52} width={28} height={9} fill={lookCfg.accent} opacity={0.9} /> : null}
      </g>
    );
  };

  // Bob the whole body a touch with the breathing.
  const bodyBob = breathe * 1.4;

  return (
    <g transform={pl.transform} opacity={pl.opacity}>
      {props.shadow === false ? null : <ellipse cx={0} cy={6} rx={104 * (1 + hop / 400)} ry={17} fill="#1B1426" opacity={0.18 * palette.shadow} />}
      <g transform={`translate(0 ${hop}) scale(${flip * (1 + sq * 0.05)} ${1 - sq * 0.06})`}>
        <g transform={`translate(0 ${bodyBob})`}>
          {/* hood bunch behind the neck */}
          {lookCfg.outfit === "hoodie" ? (
            <CelShape d="M -84 -226 Q 0 -274 84 -226 L 70 -196 Q 0 -216 -70 -196 Z" fill={shadeOf(bodyColor, 0.15)} shade={bodyShade} outline={4} rim={rim} />
          ) : null}
          {/* legs */}
          {(["l", "r"] as const).map((s) => {
            const sx = s === "l" ? -30 : 30;
            return (
              <g key={s}>
                {!longTop ? <CelShape d={capsule(84, 40)} fill={pants} shadeDepth={10} rim={rim} outline={4} light={light} transform={`translate(${sx} -102)`} /> : null}
                <CelShape d="M -26 0 Q -30 -22 -10 -26 L 24 -26 Q 34 -8 30 0 Z" fill={mix(pants, "#FFFFFF", 0.78)} shade={mix(pants, "#FFFFFF", 0.55)} shadeDepth={8} outline={4} light={light} transform={`translate(${sx} 0)`} />
              </g>
            );
          })}
          {/* back arm first so the torso can overlap */}
          {limb(-1, armL)}
          {limb(1, armR)}
          {/* torso + outfit */}
          <CelShape d={torso} fill={bodyColor} shade={bodyShade} shadeDepth={16} rim={rim} outline={4.2} light={light}>
            <Outfit kind={lookCfg.outfit} color={bodyColor} accent={lookCfg.accent} long={longTop} />
          </CelShape>
          {/* neck */}
          <CelShape d="M -20 -246 L 20 -246 L 22 -214 Q 0 -200 -22 -214 Z" fill={lookCfg.skin} shadeDepth={10} outline={3.6} light={light} />
          {/* head */}
          <g transform={`translate(${hx} ${-392 + hy}) rotate(${tilt}) scale(0.95)`}>
            <HairBack style={lookCfg.hair} color={lookCfg.hairColor} frame={frame} seed={seed} drag={drag} turn={props.turn ?? 0} rim={rim} light={light} energy={exDef.eyes === "shock" || expr === "angry" ? 1.8 : 1} />
            {([-1, 1] as const).map((s) => (
              <ellipse key={s} cx={s * 126} cy={22} rx={17} ry={24} fill={lookCfg.skin} stroke={ANIME.ink} strokeWidth={4} />
            ))}
            <CelShape d={FACE_PATH} fill={lookCfg.skin} shadeDepth={26} rim={rim} outline={4.6} light={light} />
            <AnimeFace
              expression={expr}
              lip={lip}
              frame={frame}
              turn={props.turn ?? 0}
              gaze={gaze}
              eyeColor={lookCfg.eyeColor}
              skin={lookCfg.skin}
              browColor={lookCfg.hair === "hijab" || lookCfg.hair === "none" ? mix(lookCfg.hairColor, "#000000", 0.35) : mix(lookCfg.hairColor, "#000000", 0.2)}
              blink={blink}
              seed={seed}
              blush={extraBlush}
              since={since}
              mustache={lookCfg.mustache}
            />
            <HairFront style={lookCfg.hair} color={lookCfg.hairColor} frame={frame} seed={seed} drag={drag} turn={props.turn ?? 0} rim={rim} light={light} energy={exDef.eyes === "shock" || expr === "angry" ? 1.8 : 1} />
            {lookCfg.hat && lookCfg.hat !== "none" ? <Hat kind={lookCfg.hat} color={lookCfg.hatColor ?? lookCfg.accent} rim={rim} light={light} /> : null}
            <FaceFx fx={fx} frame={frame} since={since} seed={seed} turn={props.turn ?? 0} />
          </g>
        </g>
      </g>
      {label ? (
        <g transform="translate(0 52)">
          <rect x={-labelW / 2} y={-22} width={labelW} height={44} rx={22} fill="#FFFDF8" stroke={ANIME.ink} strokeWidth={4} />
          <text textAnchor="middle" y={9} fontFamily={FONT.display} fontWeight={900} fontSize={24} fill={ANIME.ink}>
            {label}
          </text>
        </g>
      ) : null}
    </g>
  );
};

/* ------------------------------------------------------------------ */
/* Outfit details (drawn inside the torso, clipped to it)               */
/* ------------------------------------------------------------------ */

const Outfit: React.FC<{ kind: AnimeLook["outfit"]; color: string; accent: string; long: boolean }> = ({ kind, color, accent, long }) => {
  const dark = shadeOf(color, 0.5);
  switch (kind) {
    case "workshirt":
      return (
        <>
          <path d="M -26 -222 L 0 -176 L 26 -222 L 38 -222 L 0 -150 L -38 -222 Z" fill={lightOf(color, 0.55)} stroke={ANIME.ink} strokeWidth={3} strokeLinejoin="round" />
          <path d="M 0 -176 L 0 -90" stroke={dark} strokeWidth={3} />
          {[-160, -134, -108].map((y) => (
            <circle key={y} cx={0} cy={y} r={3.2} fill={dark} />
          ))}
          {/* hi-vis band */}
          <path d="M -80 -128 L 80 -128 L 80 -112 L -80 -112 Z" fill={accent} opacity={0.95} />
          <path d="M -80 -118 L 80 -118" stroke={lightOf(accent, 0.7)} strokeWidth={3} />
          <rect x={22} y={-196} width={30} height={30} rx={4} fill="none" stroke={dark} strokeWidth={3} />
        </>
      );
    case "blouse":
      return (
        <>
          <path d="M -24 -224 Q 0 -186 24 -224" fill="none" stroke={accent} strokeWidth={12} strokeLinecap="round" />
          <path d="M 0 -196 L 0 -44" stroke={dark} strokeWidth={3} opacity={0.5} />
          <path d={long ? "M -88 -52 Q 0 -38 88 -52" : "M -62 -100 Q 0 -90 62 -100"} fill="none" stroke={accent} strokeWidth={9} strokeLinecap="round" opacity={0.9} />
          {[-170, -140, -110].map((y) => (
            <circle key={y} cx={0} cy={y} r={3} fill={accent} />
          ))}
        </>
      );
    case "hoodie":
      return (
        <>
          <path d="M -36 -224 Q 0 -190 36 -224" fill="none" stroke={dark} strokeWidth={5} strokeLinecap="round" />
          <path d="M -12 -208 L -14 -160 M 12 -208 L 14 -160" stroke={accent} strokeWidth={5} strokeLinecap="round" />
          <path d="M -44 -132 L 44 -132 L 54 -98 L -54 -98 Z" fill={dark} opacity={0.45} />
        </>
      );
    case "blazer":
      return (
        <>
          <path d="M -26 -224 L 0 -150 L 26 -224 Z" fill="#FFFDF8" stroke={ANIME.ink} strokeWidth={3} strokeLinejoin="round" />
          <path d="M -40 -224 L -6 -140 L -50 -112 Z" fill={accent} stroke={ANIME.ink} strokeWidth={3} strokeLinejoin="round" opacity={0.92} />
          <path d="M 40 -224 L 6 -140 L 50 -112 Z" fill={accent} stroke={ANIME.ink} strokeWidth={3} strokeLinejoin="round" opacity={0.92} />
          <circle cx={0} cy={-112} r={4} fill={ANIME.ink} />
        </>
      );
    case "tee":
    default:
      return (
        <>
          <path d="M -30 -226 Q 0 -190 30 -226" fill="none" stroke={accent} strokeWidth={9} strokeLinecap="round" />
          <path d="M -64 -104 L 64 -104" stroke={accent} strokeWidth={5} opacity={0.0} />
        </>
      );
  }
};

