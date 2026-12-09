import React from "react";
import { useCurrentFrame } from "remotion";
import { PlaceProps, usePlacement } from "../core/Place";
import { clamp01, isBlinking } from "../core/motion";
import { useSpeech } from "../core/timeline";
import { SKIN_TONES, type HeadLook } from "./theme";

export interface TalkingHeadProps extends PlaceProps {
  /** Speaker id: the mouth moves on this speaker's words only (others = listening). */
  speaker?: string;
  look?: HeadLook;
  /** Show a table mic in front (default true). */
  mic?: boolean;
  /** Ring color while speaking (default none). */
  ring?: string;
  flip?: boolean;
}

const OUT = "#2B1B12";
const SW = 5;

/**
 * Original stylized bust for podcast scenes. Origin = bottom center of the shoulders; the head is about 330 px above.
 * Speaking: mouth follows this speaker's words (vowel + voice level), head and brows move with the energy.
 * Listening: slow nod, blinks. Hair styles: short, bun, long, hijab, cap, bald.
 */
export const TalkingHead: React.FC<TalkingHeadProps> = (props) => {
  const { speaker, look = {}, mic = true, ring, flip } = props;
  const frame = useCurrentFrame();
  const pl = usePlacement(props);
  const sp = useSpeech(speaker, false);
  if (!pl.visible) return null;
  const seed = (props.seed ?? 0) + (speaker?.length ?? 0);
  const skin = look.skin ?? SKIN_TONES[1];
  const hair = look.hair ?? "#2B1B12";
  const shirt = look.shirt ?? "#2E86AB";
  const cover = look.cover ?? hair;
  const style = look.hairStyle ?? "short";
  const speaking = sp.speaking;
  const bob = speaking ? Math.sin(frame * 0.35) * 3 * (0.4 + sp.energy) : Math.sin(frame * 0.045 + seed) * 2.2;
  const tilt = speaking ? Math.sin(frame * 0.12 + seed) * 2.2 * sp.energy : Math.sin(frame * 0.03 + seed) * 1;
  const blink = isBlinking(frame, seed, 90);
  const open = speaking ? clamp01(sp.level) : 0;
  const brow = speaking ? -6 * sp.energy : 0;
  const vowel = sp.vowel;
  const mouthW = vowel === "i" || vowel === "e" ? 30 : vowel === "u" || vowel === "o" ? 17 : 24;
  const mouthH = 3 + open * (vowel === "a" ? 26 : vowel === "i" ? 11 : 19);

  return (
    <g transform={`${pl.transform} scale(${flip ? -1 : 1} 1)`} opacity={pl.opacity}>
      {ring && speaking ? <ellipse cy={-250} rx={178} ry={196} fill="none" stroke={ring} strokeWidth={8} opacity={0.55} /> : null}
      {/* hair behind */}
      {style === "long" ? <path d="M -122 -250 C -130 -420 130 -420 122 -250 L 128 -120 L -128 -120 Z" fill={hair} stroke={OUT} strokeWidth={SW} /> : null}
      {style === "hijab" ? <path d="M -140 -240 C -150 -440 150 -440 140 -240 C 150 -150 120 -70 70 -40 L -70 -40 C -120 -70 -150 -150 -140 -240 Z" fill={cover} stroke={OUT} strokeWidth={SW} /> : null}
      {style === "bun" ? <circle cx={0} cy={-448 + bob * 0.5} r={42} fill={hair} stroke={OUT} strokeWidth={SW} /> : null}
      {/* shoulders */}
      <path d="M -190 0 C -190 -70 -120 -108 -50 -112 L 50 -112 C 120 -108 190 -70 190 0 Z" fill={shirt} stroke={OUT} strokeWidth={SW} />
      {style !== "hijab" ? <rect x={-32} y={-150} width={64} height={52} rx={22} fill={skin} stroke={OUT} strokeWidth={SW} /> : null}
      <g transform={`translate(0 ${bob}) rotate(${tilt} 0 -150)`}>
        {/* ears */}
        {style !== "hijab" ? (
          <>
            <ellipse cx={-112} cy={-246} rx={18} ry={26} fill={skin} stroke={OUT} strokeWidth={SW} />
            <ellipse cx={112} cy={-246} rx={18} ry={26} fill={skin} stroke={OUT} strokeWidth={SW} />
          </>
        ) : null}
        {/* head */}
        <ellipse cx={0} cy={-262} rx={104} ry={122} fill={skin} stroke={OUT} strokeWidth={SW} />
        {/* hair front */}
        {style === "short" ? <path d="M -106 -270 C -112 -400 112 -400 106 -270 C 80 -330 40 -340 0 -338 C -50 -340 -86 -320 -106 -270 Z" fill={hair} stroke={OUT} strokeWidth={SW} strokeLinejoin="round" /> : null}
        {style === "long" ? <path d="M -108 -262 C -116 -396 116 -396 108 -262 C 84 -330 30 -350 -10 -338 C -60 -330 -92 -312 -108 -262 Z" fill={hair} stroke={OUT} strokeWidth={SW} /> : null}
        {style === "bun" ? <path d="M -106 -266 C -112 -396 112 -396 106 -266 C 80 -332 40 -344 0 -342 C -50 -344 -86 -322 -106 -266 Z" fill={hair} stroke={OUT} strokeWidth={SW} /> : null}
        {style === "cap" ? (
          <>
            <path d="M -108 -290 C -108 -400 108 -400 108 -290 Z" fill={cover} stroke={OUT} strokeWidth={SW} />
            <path d="M -108 -292 C -40 -276 60 -276 150 -300 C 140 -320 120 -318 108 -312 Z" fill={cover} stroke={OUT} strokeWidth={SW} strokeLinejoin="round" />
          </>
        ) : null}
        {style === "hijab" ? <path d="M -104 -262 C -108 -380 108 -380 104 -262 C 86 -318 40 -332 0 -332 C -40 -332 -86 -318 -104 -262 Z" fill={cover} stroke={OUT} strokeWidth={SW} /> : null}
        {/* brows */}
        <path d={`M -62 ${-300 + brow} q 22 -10 44 0`} fill="none" stroke={OUT} strokeWidth={6} strokeLinecap="round" />
        <path d={`M 18 ${-300 + brow} q 22 -10 44 0`} fill="none" stroke={OUT} strokeWidth={6} strokeLinecap="round" />
        {/* eyes */}
        {[-40, 40].map((x) =>
          blink ? (
            <path key={x} d={`M ${x - 14} -270 q 14 8 28 0`} fill="none" stroke={OUT} strokeWidth={5} strokeLinecap="round" />
          ) : (
            <g key={x}>
              <ellipse cx={x} cy={-272} rx={15} ry={18} fill="#fff" stroke={OUT} strokeWidth={3} />
              <circle cx={x + 2} cy={-270} r={9} fill={OUT} />
              <circle cx={x + 6} cy={-275} r={3.5} fill="#fff" />
            </g>
          )
        )}
        {look.glasses ? (
          <g fill="none" stroke={OUT} strokeWidth={5}>
            <rect x={-68} y={-296} width={56} height={46} rx={16} />
            <rect x={12} y={-296} width={56} height={46} rx={16} />
            <path d="M -12 -276 h 24" />
          </g>
        ) : null}
        {/* cheeks + nose */}
        <circle cx={-66} cy={-226} r={13} fill="#FF8A8A" opacity={0.35} />
        <circle cx={66} cy={-226} r={13} fill="#FF8A8A" opacity={0.35} />
        <path d="M -5 -244 q 5 12 10 0" fill="none" stroke={OUT} strokeWidth={4} strokeLinecap="round" opacity={0.7} />
        {/* mouth */}
        {open > 0.06 ? (
          <g>
            <ellipse cx={0} cy={-204 + mouthH / 3} rx={mouthW / 2 + 6} ry={mouthH / 2 + 2} fill="#7A2B2B" stroke={OUT} strokeWidth={4} />
            {mouthH > 14 ? <ellipse cx={0} cy={-196 + mouthH / 2} rx={mouthW / 3} ry={4 + mouthH / 8} fill="#E06A6A" /> : null}
          </g>
        ) : (
          <path d="M -22 -206 q 22 14 44 0" fill="none" stroke={OUT} strokeWidth={5} strokeLinecap="round" />
        )}
        {look.headphones ? (
          <g fill="none" stroke="#1F2430" strokeWidth={11} strokeLinecap="round">
            <path d="M -112 -250 C -120 -400 120 -400 112 -250" />
            <rect x={-132} y={-282} width={32} height={62} rx={14} fill="#1F2430" stroke="none" />
            <rect x={100} y={-282} width={32} height={62} rx={14} fill="#1F2430" stroke="none" />
          </g>
        ) : null}
      </g>
      {mic ? (
        <g transform="translate(0 6)">
          <rect x={-6} y={-96} width={12} height={92} fill="#444A5A" />
          <rect x={-34} y={-168} width={68} height={92} rx={32} fill="#2B3040" stroke={OUT} strokeWidth={4} />
          <path d="M -34 -128 h 68 M -34 -108 h 68 M -34 -148 h 68" stroke="#6B7390" strokeWidth={3} />
        </g>
      ) : null}
    </g>
  );
};
