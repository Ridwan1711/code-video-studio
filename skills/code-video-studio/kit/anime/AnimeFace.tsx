/**
 * The anime face: layered eyes (sclera, iris with two-tone shade, pupil, two highlights, lash line),
 * brows, nose, blush and a mouth that is either a resting shape (carries the expression) or an
 * open lip-flap shape. Everything is in head space: origin = center of the head, face ~256 wide.
 */
import React from "react";
import { FONT } from "../core/theme";
import { useSvgId } from "../stage/Stage";
import { ANIME, AnimeExpression, AnimeFx, EXPRESSIONS, hash01, lightOf, shadeOf } from "./anime";
import { heartPath, starPath } from "./Cel";
import { AnimeMouth, LipState, RestMouth } from "./LipFlap";

/** Face silhouette (head space). */
export const FACE_PATH =
  "M -128 -30 C -128 -118 -76 -162 0 -162 C 76 -162 128 -118 128 -30 C 128 40 96 100 40 140 Q 0 166 -40 140 C -96 100 -128 40 -128 -30 Z";

/** 0 = open ... 1 = closed. A quick 5-frame blink every ~3 s, different per seed. */
export function blinkAmount(frame: number, seed = 0, every = 92): number {
  const period = every + Math.floor(hash01(seed + 3) * 40);
  const t = (frame + Math.floor(hash01(seed + 9) * period)) % period;
  const k = t - (period - 5);
  if (k < 0) return 0;
  return [0.45, 0.95, 1, 0.7, 0.3][k] ?? 0;
}

interface EyeProps {
  side: -1 | 1;
  mode: string;
  lid: number;
  lidTilt: number;
  gaze: [number, number];
  iris: string;
  skin: string;
  blink: number;
  frame: number;
  seed: number;
  lashes?: number;
}

const EW = 33;
const EH = 45;

const AnimeEye: React.FC<EyeProps> = ({ side, mode, lid, lidTilt, gaze, iris, skin, blink, frame, seed, lashes = 1 }) => {
  const id = useSvgId("eye");
  const ink = ANIME.ink;
  const [gx, gy] = gaze;

  if (mode === "joy") {
    return <path d={`M ${-EW} 8 Q 0 -30 ${EW} 8`} fill="none" stroke={ink} strokeWidth={8.5} strokeLinecap="round" />;
  }
  if (mode === "squeeze") {
    const pts = side === -1 ? `${-EW} -16 ${EW * 0.75} 4 ${-EW} 24` : `${EW} -16 ${-EW * 0.75} 4 ${EW} 24`;
    return <polyline points={pts} fill="none" stroke={ink} strokeWidth={8.5} strokeLinecap="round" strokeLinejoin="round" />;
  }
  if (mode === "dot") {
    const closed = blink > 0.6;
    if (closed) return <path d={`M ${-14} 4 L 14 4`} stroke={ink} strokeWidth={6} strokeLinecap="round" />;
    return (
      <g>
        <ellipse cx={gx * 0.5} cy={4 + gy * 0.4} rx={10} ry={12 * (1 - 0.5 * blink)} fill={ink} />
        <circle cx={gx * 0.5 - 3} cy={-1 + gy * 0.4} r={3} fill="#fff" opacity={0.9} />
      </g>
    );
  }
  if (mode === "chibi") {
    const j = (hash01(Math.floor(frame / 2) + seed) - 0.5) * 3;
    return (
      <g>
        <ellipse cx={0} cy={0} rx={EW * 0.95} ry={EH * 0.9} fill="#fff" stroke={ink} strokeWidth={5} />
        <circle cx={j} cy={4 - j} r={5.5} fill={ink} />
      </g>
    );
  }
  if (blink > 0.88 && mode !== "shock") {
    return (
      <g>
        <path d={`M ${-EW} 2 Q 0 14 ${EW} 2`} fill="none" stroke={ink} strokeWidth={7.5} strokeLinecap="round" />
        {lashes ? <path d={`M ${side * EW} 2 l ${side * 12} -8`} stroke={ink} strokeWidth={5.5} strokeLinecap="round" /> : null}
      </g>
    );
  }

  const sp = mode === "sparkle";
  const sh = mode === "shock";
  const scale = sp ? 1.1 : sh ? 1.14 : 1;
  const L = Math.max(lid, blink * 0.92);
  // lid edge heights: outer corner (x = side*EW) and inner corner
  const yOuter = -EH + 2 * EH * Math.max(0, Math.min(0.95, L - lidTilt));
  const yInner = -EH + 2 * EH * Math.max(0, Math.min(0.95, L + lidTilt));
  const yL = side === -1 ? yOuter : yInner;
  const yR = side === -1 ? yInner : yOuter;
  const irisDark = shadeOf(iris, 0.55);
  const irisLight = lightOf(iris, 0.5);
  const showIris = mode !== "shock";

  return (
    <g transform={`scale(${scale})`}>
      <defs>
        <clipPath id={`${id}c`}>
          <ellipse cx={0} cy={0} rx={EW} ry={EH} />
        </clipPath>
      </defs>
      <ellipse cx={0} cy={0} rx={EW} ry={EH} fill="#fff" />
      <path d={`M ${-EW} ${-EH} L ${EW} ${-EH} L ${EW} -10 Q 0 -2 ${-EW} -12 Z`} fill="#E7E3F2" clipPath={`url(#${id}c)`} />
      {showIris ? (
        <g clipPath={`url(#${id}c)`}>
          <g transform={`translate(${gx} ${gy})`}>
            <ellipse cx={0} cy={2} rx={sp ? 28 : 25} ry={sp ? 41 : 38} fill={iris} />
            <path d={`M -30 -44 L 30 -44 L 30 -8 Q 15 -2 0 -10 Q -15 -16 -30 -6 Z`} fill={irisDark} />
            <ellipse cx={0} cy={26} rx={18} ry={11} fill={irisLight} />
            <ellipse cx={0} cy={3} rx={sp ? 9 : 12} ry={sp ? 13 : 19} fill={ANIME.ink} />
            {sp ? (
              <g>
                <path d={starPath(15)} transform="translate(-8 -15)" fill="#fff" />
                <path d={starPath(8)} transform="translate(11 18)" fill="#fff" />
                <circle cx={12} cy={-22} r={3.4} fill="#fff" />
              </g>
            ) : mode === "heart" ? null : (
              <g>
                <circle cx={-9} cy={-17} r={10} fill="#fff" />
                <circle cx={11} cy={17} r={5} fill="#fff" />
                <circle cx={12} cy={-6} r={2.2} fill="#fff" opacity={0.85} />
              </g>
            )}
          </g>
        </g>
      ) : (
        <g>
          <circle cx={gx * 0.5} cy={gy * 0.4} r={6.5} fill={ink} />
          <ellipse cx={0} cy={0} rx={EW} ry={EH} fill="none" stroke={ink} strokeWidth={5.5} />
        </g>
      )}
      {mode === "heart" ? (
        <g transform={`translate(${gx * 0.5} ${gy * 0.5 + 2})`}>
          <path d={heartPath(54)} fill="#FF4F86" stroke={shadeOf("#FF4F86", 0.5)} strokeWidth={3} strokeLinejoin="round" />
          <circle cx={-9} cy={-10} r={5} fill="#fff" />
        </g>
      ) : null}
      {/* lower lid hint */}
      <path d={`M ${-EW + 6} ${EH - 7} Q 0 ${EH + 3} ${EW - 6} ${EH - 7}`} fill="none" stroke={ink} strokeWidth={2.2} opacity={0.35} />
      {/* eyelid cover */}
      {L > 0.02 ? <path d={`M ${-EW - 8} ${-EH - 14} L ${EW + 8} ${-EH - 14} L ${EW + 8} ${yR} Q 0 ${(yL + yR) / 2 + 2} ${-EW - 8} ${yL} Z`} fill={skin} /> : null}
      {/* upper lash line */}
      <path
        d={
          L > 0.02
            ? `M ${-EW - 3} ${yL} Q 0 ${(yL + yR) / 2 + 4} ${EW + 3} ${yR}`
            : `M ${-EW - 2} -6 C ${-EW - 2} ${-EH * 1.12} ${EW + 2} ${-EH * 1.12} ${EW + 2} -6`
        }
        fill="none"
        stroke={ink}
        strokeWidth={sh ? 0 : 8.5}
        strokeLinecap="round"
      />
      {lashes && !sh ? (
        <path d={`M ${side * (EW + 3)} ${side === -1 ? yL : yR} q ${side * 8} -2 ${side * 13} -11`} fill="none" stroke={ink} strokeWidth={6} strokeLinecap="round" />
      ) : null}
    </g>
  );
};

const AnimeBrow: React.FC<{ side: -1 | 1; raise: number; tilt: number; color: string; x: number; scale: number }> = ({ side, raise, tilt, color, x, scale }) => (
  <g transform={`translate(${x} ${-56 + raise}) rotate(${-side * tilt}) scale(${scale} 1)`}>
    <path d="M -24 3 Q 0 -9 24 -1" fill="none" stroke={color} strokeWidth={8.5} strokeLinecap="round" />
  </g>
);

export interface AnimeFaceProps {
  expression: AnimeExpression;
  lip: LipState;
  frame: number;
  /** Head turn -1 (looks left) .. 1 (looks right). */
  turn: number;
  gaze: [number, number];
  eyeColor: string;
  skin: string;
  browColor: string;
  blink: number;
  seed: number;
  /** Extra blush 0..1 (adds to the expression). */
  blush?: number;
  /** Frames since the expression started (for tear / fx motion). */
  since?: number;
  mustache?: boolean;
}

export const AnimeFace: React.FC<AnimeFaceProps> = ({
  expression,
  lip,
  frame,
  turn,
  gaze,
  eyeColor,
  skin,
  browColor,
  blink,
  seed,
  blush = 0,
  mustache,
}) => {
  const ex = EXPRESSIONS[expression];
  const tx = turn * 26;
  const farL = turn > 0 ? 0.88 : 1.04;
  const farR = turn < 0 ? 0.88 : 1.04;
  const b = Math.min(1.2, (ex.blush ?? 0) + blush);
  const g: [number, number] = [(ex.gaze?.[0] ?? 0) * 7 + gaze[0], (ex.gaze?.[1] ?? 0) * 6 + gaze[1]];
  const asym = ex.brow.asym ?? 0;
  const skinDark = shadeOf(skin, 0.5);
  const lashes = 1;
  const talkingOpen = lip.speaking && lip.shape !== "closed";
  const mouthY = 92;

  return (
    <g>
      {/* blush: soft hard-edged ovals + hatch marks */}
      {b > 0.05 ? (
        <g transform={`translate(${tx} 0)`}>
          {([-1, 1] as const).map((s) => (
            <g key={s}>
              <ellipse cx={s * 82} cy={58} rx={27} ry={13} fill={ANIME.blush} opacity={Math.min(0.75, 0.16 + 0.42 * b)} />
              {b > 0.55 ? (
                <g stroke="#FF5C7C" strokeWidth={3.2} strokeLinecap="round" opacity={0.85}>
                  {[-14, 0, 14].map((o) => (
                    <path key={o} d={`M ${s * 82 + o - 5} 66 l 8 -16`} />
                  ))}
                </g>
              ) : null}
            </g>
          ))}
        </g>
      ) : null}
      {/* eyes */}
      <g transform={`translate(${tx} 12)`}>
        <g transform={`translate(-60 0) scale(${farL} 1)`}>
          <AnimeEye side={-1} mode={ex.eyes} lid={ex.lid ?? 0} lidTilt={ex.lidTilt ?? 0} gaze={g} iris={eyeColor} skin={skin} blink={blink} frame={frame} seed={seed} lashes={lashes} />
        </g>
        <g transform={`translate(60 0) scale(${farR} 1)`}>
          <AnimeEye side={1} mode={ex.eyes} lid={ex.lid ?? 0} lidTilt={ex.lidTilt ?? 0} gaze={g} iris={eyeColor} skin={skin} blink={blink} frame={frame} seed={seed} lashes={lashes} />
        </g>
      </g>
      {/* brows */}
      <g transform={`translate(${tx} 0)`}>
        <AnimeBrow side={-1} x={-62} scale={farL} color={browColor} raise={ex.brow.raise + (asym < 0 ? asym : 0)} tilt={ex.brow.tilt} />
        <AnimeBrow side={1} x={62} scale={farR} color={browColor} raise={ex.brow.raise - (asym > 0 ? asym : 0)} tilt={ex.brow.tilt} />
      </g>
      {/* nose */}
      <path d={`M ${tx - 3} 62 Q ${tx + 3} 68 ${tx + 9} 63`} fill="none" stroke={skinDark} strokeWidth={3.4} strokeLinecap="round" />
      {mustache ? (
        <path d={`M ${tx - 34} 80 Q ${tx - 14} 66 ${tx} 76 Q ${tx + 14} 66 ${tx + 34} 80 Q ${tx + 14} 86 ${tx} 80 Q ${tx - 14} 86 ${tx - 34} 80 Z`} fill={browColor} />
      ) : null}
      {/* mouth */}
      <g transform={`translate(${tx * 0.7} ${mouthY})`}>
        {talkingOpen ? (
          <AnimeMouth shape={lip.shape as Exclude<typeof lip.shape, "closed">} open={Math.min(1, lip.open * (ex.talk ?? 1))} wide={expression === "angry" ? 1.15 : 1} />
        ) : (
          <RestMouth kind={ex.mouth} />
        )}
      </g>
      {/* tear streams */}
      {ex.fx?.includes("tears") ? <TearStreams frame={frame} tx={tx} /> : null}
    </g>
  );
};

const TearStreams: React.FC<{ frame: number; tx: number }> = ({ frame, tx }) => (
  <g>
    {([-1, 1] as const).map((s) => {
      const x = tx + s * 60;
      const w = Math.sin(frame * 0.35 + s) * 3;
      return (
        <g key={s}>
          <path
            d={`M ${x - 14} 38 C ${x - 22 + w} 80 ${x - 8} 120 ${x - 16 + w} 168 L ${x + 16 - w} 168 C ${x + 8} 120 ${x + 22 - w} 80 ${x + 14} 38 Z`}
            fill={ANIME.tear}
            opacity={0.88}
            stroke="#3C97D6"
            strokeWidth={2.4}
          />
          {[0, 1, 2].map((k) => {
            const yy = 46 + ((frame * 5 + k * 44) % 130);
            return <rect key={k} x={x - 3} y={yy} width={5} height={22} rx={2.5} fill="#fff" opacity={0.8} />;
          })}
        </g>
      );
    })}
    {[0, 1, 2, 3].map((k) => {
      const t = ((frame * 3 + k * 23) % 70) / 70;
      const s = k % 2 ? 1 : -1;
      return <ellipse key={k} cx={tx + s * (52 + k * 6)} cy={170 + t * 90} rx={6} ry={9} fill={ANIME.tear} opacity={1 - t} stroke="#3C97D6" strokeWidth={1.6} />;
    })}
  </g>
);

/* ------------------------------------------------------------------ */
/* Fx that float around the head                                        */
/* ------------------------------------------------------------------ */

const hand = (frame: number, seed: number, k = 1) => Math.sin(frame * 0.2 * k + seed);

export const FaceFx: React.FC<{ fx: AnimeFx[]; frame: number; since: number; seed: number; turn: number }> = ({ fx, frame, since, seed, turn }) => {
  const pop = (d = 6) => Math.min(1, Math.max(0, since / d));
  return (
    <g>
      {fx.includes("gloom") ? <Gloom frame={frame} /> : null}
      {fx.includes("sweat") ? <SweatDrop frame={frame} x={122 - turn * 10} y={-98} /> : null}
      {fx.includes("anger") ? <AngerVein frame={frame} x={-112 + turn * 6} y={-122} k={pop()} /> : null}
      {fx.includes("sparkles") ? <Sparkles frame={frame} seed={seed} /> : null}
      {fx.includes("hearts") ? <Hearts frame={frame} seed={seed} /> : null}
      {fx.includes("question") ? <Mark text="?" frame={frame} x={150} y={-150} color="#FFFFFF" k={pop(8)} /> : null}
      {fx.includes("exclaim") ? <Mark text="!" frame={frame} x={-158} y={-146} color="#FFD23C" k={pop(5)} /> : null}
    </g>
  );
};

const Gloom: React.FC<{ frame: number }> = ({ frame }) => (
  <g>
    <path d="M -126 -60 C -126 -130 -80 -160 0 -160 C 80 -160 126 -130 126 -60 Z" fill="#4A3C8C" opacity={0.2} />
    {[-84, -56, -28, 0, 28, 56, 84].map((x, i) => {
      const len = 40 + hash01(i + 4) * 34 + Math.sin(frame * 0.25 + i) * 3;
      return <path key={x} d={`M ${x} -142 L ${x + (i % 2 ? 3 : -3)} ${-142 + len}`} stroke="#3B2F78" strokeWidth={4.5} strokeLinecap="round" opacity={0.75} />;
    })}
  </g>
);

const SweatDrop: React.FC<{ frame: number; x: number; y: number }> = ({ frame, x, y }) => {
  const t = (frame % 44) / 44;
  const dy = t * 34;
  const op = t > 0.82 ? (1 - t) / 0.18 : 1;
  return (
    <g transform={`translate(${x} ${y + dy})`} opacity={op}>
      <path d="M 0 -30 C 14 -8 20 2 20 12 A 20 20 0 0 1 -20 12 C -20 2 -14 -8 0 -30 Z" fill={ANIME.sweat} stroke={ANIME.ink} strokeWidth={4} strokeLinejoin="round" />
      <path d="M -9 6 Q -11 14 -5 19" fill="none" stroke="#fff" strokeWidth={4.5} strokeLinecap="round" />
    </g>
  );
};

const AngerVein: React.FC<{ frame: number; x: number; y: number; k: number }> = ({ frame, x, y, k }) => {
  const pulse = 1 + 0.16 * Math.max(0, Math.sin(frame * 0.55));
  return (
    <g transform={`translate(${x} ${y}) scale(${pulse * k * 1.5})`}>
      {[0, 90, 180, 270].map((r) => (
        <g key={r} transform={`rotate(${r})`}>
          <path d="M 5 -19 Q 5 -5 20 -5" fill="none" stroke={ANIME.ink} strokeWidth={11} strokeLinecap="round" />
        </g>
      ))}
      {[0, 90, 180, 270].map((r) => (
        <g key={r} transform={`rotate(${r})`}>
          <path d="M 5 -19 Q 5 -5 20 -5" fill="none" stroke={ANIME.vein} strokeWidth={6} strokeLinecap="round" />
        </g>
      ))}
    </g>
  );
};

const SPARK_POS: Array<[number, number, number]> = [
  [-170, -80, 26],
  [168, -40, 22],
  [-150, 70, 16],
  [140, 110, 20],
  [100, -190, 18],
];

const Sparkles: React.FC<{ frame: number; seed: number }> = ({ frame, seed }) => (
  <g>
    {SPARK_POS.map(([x, y, r], i) => {
      const s = 0.55 + 0.45 * Math.abs(Math.sin((frame + i * 9 + seed * 5) * 0.12));
      return (
        <g key={i} transform={`translate(${x} ${y}) scale(${s}) rotate(${Math.sin(frame * 0.05 + i) * 10})`}>
          <path d={starPath(r * 1.3)} fill="#FFE680" stroke="#fff" strokeWidth={2} />
          <path d={starPath(r * 0.55)} fill="#fff" />
        </g>
      );
    })}
  </g>
);

const Hearts: React.FC<{ frame: number; seed: number }> = ({ frame, seed }) => (
  <g>
    {[0, 1, 2].map((i) => {
      const t = ((frame + i * 20 + seed * 7) % 60) / 60;
      const x = (i - 1) * 90 + Math.sin(t * 6 + i) * 14;
      return (
        <g key={i} transform={`translate(${x} ${-170 - t * 90}) scale(${0.7 + 0.3 * Math.sin(t * Math.PI)})`} opacity={Math.sin(t * Math.PI)}>
          <path d={heartPath(48)} fill="#FF5C8A" stroke="#fff" strokeWidth={3} strokeLinejoin="round" />
        </g>
      );
    })}
  </g>
);

const Mark: React.FC<{ text: string; frame: number; x: number; y: number; color: string; k: number }> = ({ text, frame, x, y, color, k }) => (
  <g transform={`translate(${x} ${y + hand(frame, 1, 1.4) * 4}) rotate(${text === "?" ? 12 : -10}) scale(${k})`}>
    <text
      x={0}
      y={0}
      textAnchor="middle"
      fontFamily={FONT.display}
      fontWeight={900}
      fontSize={104}
      fill={color}
      stroke={ANIME.ink}
      strokeWidth={9}
      paintOrder="stroke fill"
      strokeLinejoin="round"
    >
      {text}
    </text>
  </g>
);

