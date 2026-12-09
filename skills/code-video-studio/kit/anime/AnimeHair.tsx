/**
 * Anime hair: clumped blade-shaped locks with secondary motion (idle sway + drag behind head moves),
 * a sheen band, cel shadow and rim light. Also hijab and hats. Head space: origin = head center.
 */
import React from "react";
import { ANIME, HairStyle, HatKind, hash01, lightOf, mix, shadeOf } from "./anime";
import { bladePath, CelShape, LightDir, LIGHT_LEFT } from "./Cel";

export interface HairProps {
  style: HairStyle;
  color: string;
  frame: number;
  seed: number;
  /** Head motion lag (px): how far the head moved over the last few frames (hair trails behind). */
  drag: [number, number];
  turn: number;
  rim?: string | false;
  light?: LightDir;
  /** Extra sway multiplier (excited / shocked reactions). */
  energy?: number;
}

type P = [number, number];
interface LockDef {
  a: P;
  b: P;
  tip: P;
  /** How freely the tip swings (0 = stiff at the root). */
  free?: number;
  bulge?: number;
}

const sway = (p: HairProps, i: number, free: number): P => {
  const e = p.energy ?? 1;
  const idle = Math.sin(p.frame * 0.085 + i * 1.7 + p.seed * 2.1) * 2.6 * free * e;
  return [idle + p.drag[0] * free * 0.9, p.drag[1] * free * 0.6 + Math.abs(Math.sin(p.frame * 0.05 + i)) * 0.6 * free];
};

const Locks: React.FC<{ p: HairProps; locks: LockDef[]; base?: number; sheen?: boolean }> = ({ p, locks, base = 0, sheen = true }) => {
  const light = p.light ?? LIGHT_LEFT;
  const shade = shadeOf(p.color, 0.42);
  const hi = lightOf(p.color, 0.34);
  return (
    <>
      {locks.map((l, i) => {
        const [dx, dy] = sway(p, base + i, l.free ?? 1);
        const tx = l.tip[0] + dx;
        const ty = l.tip[1] + dy;
        const d = bladePath(l.a[0], l.a[1], l.b[0], l.b[1], tx, ty, l.bulge ?? 0.16);
        const mx = (l.a[0] + l.b[0]) / 2;
        const my = (l.a[1] + l.b[1]) / 2;
        return (
          <CelShape key={i} d={d} fill={p.color} shade={shade} shadeDepth={9} rim={p.rim} light={light} outline={3.6}>
            {sheen ? <path d={`M ${mx * 0.8 + tx * 0.2} ${my * 0.8 + ty * 0.2} L ${mx * 0.42 + tx * 0.58} ${my * 0.42 + ty * 0.58}`} stroke={hi} strokeWidth={5} strokeLinecap="round" opacity={0.65} /> : null}
          </CelShape>
        );
      })}
    </>
  );
};

/** Dome that covers the skull (above the hairline). */
export const CAP = "M -142 -4 C -154 -122 -92 -196 0 -196 C 92 -196 154 -122 142 -4 L 122 -58 Q 0 -134 -122 -58 Z";

const SHORT_FRINGE: LockDef[] = [
  { a: [-136, -56], b: [-96, -112], tip: [-124, 14], free: 0.8 },
  { a: [-100, -112], b: [-46, -128], tip: [-82, -50] },
  { a: [-50, -128], b: [6, -136], tip: [-20, -40], bulge: 0.2 },
  { a: [2, -136], b: [54, -128], tip: [38, -52] },
  { a: [50, -128], b: [102, -112], tip: [90, -42] },
  { a: [96, -112], b: [136, -56], tip: [126, 16], free: 0.8 },
];

const SPIKE_FRINGE: LockDef[] = [
  { a: [-138, -50], b: [-98, -112], tip: [-132, 22], free: 0.8 },
  { a: [-104, -112], b: [-52, -130], tip: [-96, -40] },
  { a: [-56, -130], b: [-4, -138], tip: [-44, -30], bulge: 0.22 },
  { a: [-8, -138], b: [46, -132], tip: [12, -52] },
  { a: [42, -132], b: [96, -116], tip: [70, -30] },
  { a: [92, -116], b: [138, -50], tip: [134, 22], free: 0.8 },
];

const SPIKES: LockDef[] = [
  { a: [-130, -120], b: [-70, -176], tip: [-168, -232], free: 1.3 },
  { a: [-80, -170], b: [-20, -194], tip: [-84, -276], free: 1.5 },
  { a: [-30, -194], b: [34, -194], tip: [-2, -292], free: 1.6 },
  { a: [30, -194], b: [88, -170], tip: [84, -270], free: 1.5 },
  { a: [74, -176], b: [134, -118], tip: [170, -226], free: 1.3 },
];

const BOB_FRINGE: LockDef[] = [
  { a: [-130, -62], b: [-86, -112], tip: [-104, -38], free: 0.7 },
  { a: [-90, -112], b: [-32, -130], tip: [-60, -40], free: 0.7 },
  { a: [-36, -130], b: [26, -134], tip: [-4, -34], free: 0.7 },
  { a: [20, -134], b: [78, -122], tip: [52, -38], free: 0.7 },
  { a: [72, -122], b: [132, -64], tip: [104, -44], free: 0.7 },
];

/** Hair layer behind the head (and hijab drape). */
export const HairBack: React.FC<HairProps> = (p) => {
  const light = p.light ?? LIGHT_LEFT;
  const shade = shadeOf(p.color, 0.42);
  switch (p.style) {
    case "short":
    case "spiky": {
      const d = "M -150 -16 C -164 -128 -96 -200 0 -200 C 96 -200 164 -128 150 -16 C 146 40 126 70 104 82 L -104 82 C -126 70 -146 40 -150 -16 Z";
      return (
        <>
          <CelShape d={d} fill={p.color} shade={shade} shadeDepth={14} rim={p.rim} light={light} />
          {p.style === "spiky" ? <Locks p={p} locks={SPIKES} base={20} /> : null}
        </>
      );
    }
    case "bob": {
      const d = "M -152 -16 C -172 -128 -96 -200 0 -200 C 96 -200 172 -128 152 -16 C 160 44 154 100 122 134 Q 0 156 -122 134 C -154 100 -160 44 -152 -16 Z";
      const sw = sway(p, 9, 0.8);
      const d2 = `M -152 -16 C -172 -128 -96 -200 0 -200 C 96 -200 172 -128 152 -16 C ${160 + sw[0]} 44 ${154 + sw[0]} 100 ${122 + sw[0]} 134 Q 0 ${156 + sw[1]} ${-122 + sw[0]} 134 C ${-154 + sw[0]} 100 ${-160 + sw[0]} 44 -152 -16 Z`;
      void d;
      return <CelShape d={d2} fill={p.color} shade={shade} shadeDepth={16} rim={p.rim} light={light} />;
    }
    case "long": {
      const sw = sway(p, 11, 1.4);
      const d = `M -154 -16 C -176 -130 -98 -202 0 -202 C 98 -202 176 -130 154 -16 C 176 90 190 230 ${170 + sw[0]} ${380 + sw[1]} Q 0 ${410 + sw[1]} ${-170 + sw[0]} ${380 + sw[1]} C -190 230 -176 90 -154 -16 Z`;
      return <CelShape d={d} fill={p.color} shade={shade} shadeDepth={20} rim={p.rim} light={light} />;
    }
    case "ponytail": {
      const sw = sway(p, 13, 1.8);
      const d = "M -150 -16 C -164 -128 -96 -200 0 -200 C 96 -200 164 -128 150 -16 C 146 40 126 70 104 82 L -104 82 C -126 70 -146 40 -150 -16 Z";
      const tail = bladePath(96, -112, 150, -60, 214 + sw[0] * 1.5, 190 + sw[1], 0.32);
      return (
        <>
          <CelShape d={tail} fill={p.color} shade={shade} shadeDepth={12} rim={p.rim} light={light} outline={4} />
          <CelShape d={d} fill={p.color} shade={shade} shadeDepth={14} rim={p.rim} light={light} />
          <circle cx={134} cy={-84} r={11} fill="#FF6B9A" stroke={ANIME.ink} strokeWidth={3.5} />
        </>
      );
    }
    case "hijab": {
      const sc = shadeOf(p.color, 0.38);
      const dome =
        "M -178 40 C -194 -124 -112 -218 0 -218 C 112 -218 194 -124 178 40 C 172 110 156 150 142 180 L -142 180 C -156 150 -172 110 -178 40 Z";
      // draped front over the chest: two lobes meeting under the chin
      const wob = sway(p, 7, 0.5)[0] * 0.5;
      const drape = `M -148 92 C -150 160 -196 214 -214 340 L 214 340 C 196 214 150 160 148 92 C 100 152 ${40 + wob} 176 0 176 C ${-40 + wob} 176 -100 152 -148 92 Z`;
      return (
        <>
          <CelShape d={dome} fill={p.color} shade={sc} shadeDepth={18} rim={p.rim} light={light} />
          <CelShape d={drape} fill={p.color} shade={sc} shadeDepth={22} rim={p.rim} light={light}>
            <path d="M -60 190 Q -80 260 -120 340 L -80 340 Q -48 270 -30 190 Z" fill={sc} opacity={0.55} />
            <path d="M 52 184 Q 74 250 98 340 L 130 340 Q 100 250 84 180 Z" fill={sc} opacity={0.4} />
            <path d="M -150 120 Q -130 200 -176 300" stroke={lightOf(p.color, 0.35)} strokeWidth={5} fill="none" strokeLinecap="round" opacity={0.6} />
          </CelShape>
        </>
      );
    }
    default:
      return null;
  }
};

/** Hairline side opening for the hijab: scarf frame wraps the face (evenodd via opposite winding). */
const HIJAB_FRAME =
  "M -178 40 C -194 -124 -112 -218 0 -218 C 112 -218 194 -124 178 40 C 176 70 168 96 152 112 L 134 96 C 150 60 124 8 124 -30 C 124 -104 76 -150 0 -150 C -76 -150 -124 -104 -124 -30 C -124 8 -150 60 -134 96 L -152 112 C -168 96 -176 70 -178 40 Z";

/** Front hair: cap + fringe + side locks (or the hijab frame around the face). */
export const HairFront: React.FC<HairProps> = (p) => {
  const light = p.light ?? LIGHT_LEFT;
  const shade = shadeOf(p.color, 0.42);
  const hi = lightOf(p.color, 0.3);
  if (p.style === "none") return null;
  if (p.style === "hijab") {
    const sc = shadeOf(p.color, 0.38);
    return (
      <CelShape d={HIJAB_FRAME} fill={p.color} shade={sc} shadeDepth={16} rim={p.rim} light={light}>
        <path d="M -176 40 C -192 -118 -112 -214 0 -214" stroke={lightOf(p.color, 0.4)} strokeWidth={6} fill="none" strokeLinecap="round" opacity={0.55} />
        <path d="M 150 -40 C 140 -10 160 60 136 100" stroke={sc} strokeWidth={9} fill="none" strokeLinecap="round" opacity={0.5} />
      </CelShape>
    );
  }
  const fringe =
    p.style === "spiky" ? SPIKE_FRINGE : p.style === "bob" || p.style === "long" ? BOB_FRINGE : SHORT_FRINGE;
  return (
    <>
      <CelShape d={CAP} fill={p.color} shade={shade} shadeDepth={14} rim={p.rim} light={light}>
        {/* sheen band ("angel ring") */}
        <path d="M -104 -126 Q 0 -190 104 -126 Q 0 -160 -104 -126 Z" fill={hi} opacity={0.5} />
      </CelShape>
      <Locks p={p} locks={fringe} base={0} />
      {p.style === "bob" || p.style === "long" ? (
        <>
          <Locks p={p} base={30} locks={[{ a: [-146, -50], b: [-112, -20], tip: [-138, p.style === "long" ? 250 : 120], free: 1.2, bulge: 0.08 }]} />
          <Locks p={p} base={34} locks={[{ a: [146, -50], b: [112, -20], tip: [138, p.style === "long" ? 250 : 120], free: 1.2, bulge: 0.08 }]} />
        </>
      ) : null}
      {p.style === "short" || p.style === "spiky" ? (
        <Locks p={p} base={40} locks={[{ a: [-6, -192], b: [20, -194], tip: [26 + 30, -252], free: 2.2, bulge: 0.3 }]} sheen={false} />
      ) : null}
    </>
  );
};

/** Silhouette used to cast the fringe's shadow onto the forehead. */
export const CAP_SHADOW = CAP;

/* ------------------------------------------------------------------ */
/* Hats                                                                 */
/* ------------------------------------------------------------------ */

export const Hat: React.FC<{ kind: HatKind; color: string; rim?: string | false; light?: LightDir }> = ({ kind, color, rim, light = LIGHT_LEFT }) => {
  const shade = shadeOf(color, 0.4);
  const hi = lightOf(color, 0.5);
  if (kind === "hardhat") {
    return (
      <>
        <CelShape d="M -176 -82 Q 0 -112 176 -82 L 168 -60 Q 0 -86 -168 -60 Z" fill={shade} shade={false} outline={4} light={light} />
        <CelShape d="M -156 -84 C -160 -206 -82 -250 0 -250 C 82 -250 160 -206 156 -84 Q 0 -104 -156 -84 Z" fill={color} shade={shade} shadeDepth={20} rim={rim} light={light}>
          <path d="M -26 -250 L -22 -96 L 22 -96 L 26 -250 Z" fill={mix(color, "#fff", 0.18)} />
          <path d="M -120 -176 Q -100 -224 -52 -238" stroke={hi} strokeWidth={9} fill="none" strokeLinecap="round" opacity={0.75} />
        </CelShape>
      </>
    );
  }
  if (kind === "peci") {
    return (
      <CelShape d="M -128 -96 L -118 -214 Q 0 -232 118 -214 L 128 -96 Q 0 -78 -128 -96 Z" fill={color} shade={mix(color, "#3A2A78", 0.3)} shadeDepth={16} rim={rim} light={light}>
        <path d="M -126 -100 Q 0 -82 126 -100 L 127 -112 Q 0 -94 -127 -112 Z" fill={mix(color, "#fff", 0.12)} />
        <path d="M -96 -196 Q 0 -216 96 -196" stroke={mix(color, "#fff", 0.3)} strokeWidth={6} fill="none" strokeLinecap="round" opacity={0.6} />
      </CelShape>
    );
  }
  if (kind === "cap") {
    return (
      <>
        <CelShape d="M -150 -92 C -150 -206 150 -206 150 -92 Q 0 -108 -150 -92 Z" fill={color} shade={shade} shadeDepth={18} rim={rim} light={light}>
          <path d="M -90 -176 Q -40 -200 10 -196" stroke={hi} strokeWidth={8} fill="none" strokeLinecap="round" opacity={0.6} />
        </CelShape>
        <CelShape d="M -122 -96 Q 0 -70 122 -96 Q 150 -78 0 -52 Q -150 -78 -122 -96 Z" fill={shade} shade={false} outline={4} light={light} />
      </>
    );
  }
  return null;
};
