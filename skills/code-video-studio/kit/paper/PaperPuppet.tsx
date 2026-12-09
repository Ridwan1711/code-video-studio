import React from "react";
import { random, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { FONT } from "../core/theme";
import { useSceneOptional } from "../core/timeline";
import { ellipsePoints, paperColor, rectPoints, type Pt } from "./paper";
import { PaperShape, type PaperEnter } from "./PaperShape";
import { usePaperFrame } from "./PaperStage";

/* ------------------------------------------------------------------ */
/* PaperLabel: ransom-note style title, one paper chip per letter.     */
/* ------------------------------------------------------------------ */

export interface PaperLabelProps {
  text: string;
  /** Center of the label in stage px. */
  x: number;
  y: number;
  size?: number;
  /** Chip colors, cycled per letter (palette keys or CSS). */
  colors?: string[];
  ink?: string;
  at?: number;
  /** Frames between letters landing. */
  stagger?: number;
  seed?: string;
}

export const PaperLabel: React.FC<PaperLabelProps> = ({
  text,
  x,
  y,
  size = 96,
  colors = ["cream", "mustard", "white", "rose", "sky"],
  ink = "ink",
  at = 0,
  stagger = 2,
  seed = "label",
}) => {
  const letters = [...text];
  const cw = size * 0.78;
  const gap = size * 0.06;
  const total = letters.length * cw + (letters.length - 1) * gap;
  let k = 0;
  return (
    <>
      {letters.map((ch, i) => {
        const cx = x - total / 2 + i * (cw + gap) + cw / 2;
        if (ch === " ") return null;
        const idx = k++;
        const wob = (random(`${seed}-r-${i}`) - 0.5) * 14;
        const dy = (random(`${seed}-y-${i}`) - 0.5) * size * 0.16;
        const hh = size * (1.05 + random(`${seed}-h-${i}`) * 0.2);
        return (
          <PaperShape
            key={i}
            seed={`${seed}-${i}`}
            points={rectPoints(cx - cw / 2, y - hh / 2 + dy, cw, hh)}
            fill={colors[idx % colors.length]}
            rotate={wob}
            at={at + idx * stagger}
            enter="pop"
            depth={6}
            rough={2}
          >
            <text
              x={cx}
              y={y + dy + size * 0.34}
              textAnchor="middle"
              fontFamily={FONT.display}
              fontWeight={900}
              fontSize={size * (0.82 + random(`${seed}-s-${i}`) * 0.14)}
              fill={paperColor(ink)}
              transform={`rotate(${wob * 0.4} ${cx} ${y})`}
            >
              {ch}
            </text>
          </PaperShape>
        );
      })}
    </>
  );
};

/* ------------------------------------------------------------------ */
/* PaperPuppet: split-pin cutout character (hinged arms + legs).       */
/* ------------------------------------------------------------------ */

export type PuppetPose = "idle" | "wave" | "point" | "shrug" | "cheer" | "think";

export interface PaperPuppetProps {
  /** Feet position in stage px. */
  x: number;
  y: number;
  scale?: number;
  pose?: PuppetPose;
  /** Walk cycle (legs swing, body bobs). */
  walking?: boolean;
  /** Face left instead of right. */
  flip?: boolean;
  shirt?: string;
  pants?: string;
  skin?: string;
  hair?: string;
  /** Headwear: none, peci, caping (farmer hat), or kerudung (head scarf). */
  hat?: "none" | "peci" | "caping" | "kerudung";
  /**
   * Mouth moves while a word is spoken. true = any word in the scene,
   * a string = only words whose `speaker` matches, false = closed.
   */
  talk?: boolean | string;
  at?: number;
  enter?: PaperEnter;
  seed?: string;
  /** Name chip under the feet. */
  name?: string;
}

const ARM_POSES: Record<PuppetPose, { back: [number, number]; front: [number, number] }> = {
  // [shoulder deg, elbow deg] — 0 = hanging down, positive = forward/up
  idle: { back: [8, 6], front: [-8, -6] },
  wave: { back: [10, 4], front: [110, 45] }, // hand beside the head, never across the face
  point: { back: [6, 4], front: [95, 0] },
  shrug: { back: [55, -90], front: [55, -90] },
  cheer: { back: [160, 10], front: [160, 10] },
  think: { back: [8, 6], front: [40, 125] },
};

export const PaperPuppet: React.FC<PaperPuppetProps> = ({
  x,
  y,
  scale = 1,
  pose = "idle",
  walking = false,
  flip = false,
  shirt = "teal",
  pants = "night",
  skin = "#D9A27A",
  hair = "ink",
  hat = "none",
  talk = true,
  at = 0,
  enter = "rise",
  seed = "puppet",
  name,
}) => {
  const f = usePaperFrame();
  const realFrame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ctx = useSceneOptional();

  // Mouth: open on spoken words (held on twos like the rest).
  let open = 0;
  if (talk && ctx) {
    const w = ctx.scene.words.find(
      (wd) => realFrame >= wd.startFrame && realFrame <= wd.endFrame && (talk === true || wd.speaker === talk)
    );
    if (w) open = Math.floor(f / 4) % 2 === 0 ? 1 : 0.45;
  }

  // Arms swing up into the pose as the puppet arrives, with a short settle.
  const settle = f < at ? 0 : spring({ frame: f - at, fps, config: { damping: 12, stiffness: 160 } });
  const wave = pose === "wave" ? Math.sin(f / 4) * 14 : 0;
  const arms = ARM_POSES[pose];
  const walkA = walking ? Math.sin(f / 5) * 24 : 0;
  const bob = walking ? Math.abs(Math.sin(f / 5)) * -8 : Math.sin(f / 20) * 2;

  // Body in local units (feet at 0,0; ~300 tall), scaled + flipped by the wrapper.
  const hip: Pt = [0, -120];
  const shoulder: Pt = [0, -215];
  const neck: Pt = [0, -228];

  const limb = (key: string, len: number, w: number, fill: string, deg: number, from: Pt, child?: React.ReactNode) => (
    <g transform={`rotate(${-deg} ${from[0]} ${from[1]})`}>
      <PaperShape seed={`${seed}-${key}`} enter="none" depth={4} rough={1.2} jitter={0.5} fill={fill}
        points={rectPoints(from[0] - w / 2, from[1] - w * 0.3, w, len + w * 0.3)} />
      <circle cx={from[0]} cy={from[1]} r={3.2} fill="#8A7A5A" />
      {child}
    </g>
  );

  const arm = (side: "back" | "front") => {
    const [sDeg, eDeg] = arms[side];
    const s = sDeg * settle + (side === "front" ? wave : 0) + (walking && pose === "idle" ? (side === "front" ? walkA : -walkA) * 0.6 : 0);
    // pivot at the shoulder (not the body centre line) so a raised arm passes beside the head, never across the face
    const sh: Pt = [side === "front" ? 30 : -30, shoulder[1]];
    const elbow: Pt = [sh[0], sh[1] + 62];
    return limb(`${side}-upper`, 62, 26, shirt, s, sh,
      limb(`${side}-lower`, 58, 22, skin, eDeg * settle, elbow,
        <PaperShape seed={`${seed}-${side}-hand`} enter="none" depth={2} fill={skin} points={ellipsePoints(elbow[0], elbow[1] + 64, 14, 14, 12)} />));
  };

  const leg = (side: "back" | "front") =>
    limb(`${side}-leg`, 118, 32, pants, side === "front" ? walkA : -walkA, hip,
      <PaperShape seed={`${seed}-${side}-shoe`} enter="none" depth={2} fill="ink" points={rectPoints(hip[0] - 18, hip[1] + 112, 44, 16)} />);

  const head = (
    <g>
      <PaperShape seed={`${seed}-head`} enter="none" depth={5} fill={skin} points={ellipsePoints(neck[0] + 4, neck[1] - 52, 50, 56, 26)} />
      {hat !== "kerudung" && (
        <PaperShape seed={`${seed}-hair`} enter="none" depth={2} fill={hair} rough={3}
          points={[[-48, neck[1] - 64], [-30, neck[1] - 108], [20, neck[1] - 112], [54, neck[1] - 78], [40, neck[1] - 92], [-10, neck[1] - 84]]} />
      )}
      {hat === "peci" && <PaperShape seed={`${seed}-peci`} enter="none" depth={3} fill="ink" points={rectPoints(-36, neck[1] - 128, 80, 34)} />}
      {hat === "caping" && <PaperShape seed={`${seed}-caping`} enter="none" depth={5} fill="mustard" points={[[-86, neck[1] - 92], [4, neck[1] - 150], [94, neck[1] - 92]]} />}
      {hat === "kerudung" && (
        <PaperShape seed={`${seed}-kerudung`} enter="none" depth={4} fill={hair === "ink" ? "plum" : hair}
          points={[...ellipsePoints(neck[0] + 4, neck[1] - 60, 62, 70, 24).filter(([, py]) => py < neck[1] - 40), [60, neck[1] + 20], [-54, neck[1] + 20]]} />
      )}
      <circle cx={26} cy={neck[1] - 60} r={5} fill={paperColor("ink")} />
      <circle cx={-2} cy={neck[1] - 60} r={5} fill={paperColor("ink")} />
      <ellipse cx={14} cy={neck[1] - 30} rx={12} ry={2 + open * 9} fill={open ? "#5A1E1E" : paperColor("ink")} />
      <circle cx={36} cy={neck[1] - 40} r={7} fill={paperColor("rose")} opacity={0.6} />
    </g>
  );

  return (
    <PaperShape seed={`${seed}-anchor`} points={rectPoints(x - 1, y - 1, 2, 2)} fill="transparent" edge={null} depth={0} at={at} enter={enter}>
      <g transform={`translate(${x} ${y + bob}) scale(${flip ? -scale : scale} ${scale})`}>
        {arm("back")}
        {leg("back")}
        <PaperShape seed={`${seed}-torso`} enter="none" depth={6} fill={shirt} rough={2}
          points={[[-40, shoulder[1] - 10], [40, shoulder[1] - 10], [34, hip[1] + 8], [-34, hip[1] + 8]]} />
        {leg("front")}
        {head}
        {arm("front")}
      </g>
      {name && (
        <g>
          <PaperShape seed={`${seed}-name`} enter="none" depth={3} fill="white" points={rectPoints(x - name.length * 11 - 16, y + 16, name.length * 22 + 32, 44)} />
          <text x={x} y={y + 47} textAnchor="middle" fontFamily={FONT.display} fontWeight={900} fontSize={28} fill={paperColor("ink")}>
            {name}
          </text>
        </g>
      )}
    </PaperShape>
  );
};
