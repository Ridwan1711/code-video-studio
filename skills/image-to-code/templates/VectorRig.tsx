import React from "react";
import { Img, staticFile } from "remotion";

/**
 * VectorRig: plays a rig made by image-to-code/scripts/split_parts.py.
 *
 * One SVG per body part, all on the same canvas as the source image, stacked 1:1. Each part moves about
 * its pivot; children follow their parent (ears ride the head, head/arm/tail ride the breathing body).
 * Blink = a skin-coloured lid + lash line drawn over the eye, inside the head's transform.
 *
 * Usage (copy this file into your project's src/):
 *   public/rig_cat/{tail,body,ear_l,ear_r,head,arm_r}.svg + rig.json   <- split_parts.py --out-dir public/rig_cat
 *   import rig from "../public/rig_cat/rig.json";                       // or copy rig.json next to the scene
 *   const t = useCurrentFrame();
 *   <div style={{ transform: "scale(1.9)", transformOrigin: "0 0" }}>
 *     <VectorRig rig={rig as Rig} base="rig_cat" t={t} />
 *   </div>
 *
 * Deterministic: every value is a function of `t` (the frame), no randomness.
 */
export type Motion = {
  type: "swing" | "wave" | "tilt" | "breathe" | "twitch";
  /** degrees for swing / wave / tilt / twitch, scale fraction for breathe (0.01 = 1 %) */
  amp: number;
  /** frames per cycle (twitch: frames between twitches) */
  period: number;
  phase?: number;
};
export type RigPart = { name: string; svg: string; parent?: string | null; pivot: number[]; motion?: Motion | null };
export type RigBlink = { part: string; eyes: { cx: number; cy: number; rx: number; ry: number }[]; period: number; skin: string; ink: string };
export type Rig = { size: number[]; ink: string; parts: RigPart[]; blink?: RigBlink };

const wave = (t: number, m: Motion) => Math.sin(((t + (m.phase ?? 0)) / m.period) * Math.PI * 2);

/** CSS transform for one part at frame t (applied about the part's pivot). Override per scene if needed. */
export const motionCss = (m: Motion | null | undefined, t: number): string => {
  if (!m) return "none";
  const w = wave(t, m);
  switch (m.type) {
    case "swing":
    case "wave":
      return `rotate(${m.amp * w}deg)`;
    case "tilt":
      return `translateY(${-1.6 * Math.abs(w)}px) rotate(${m.amp * w}deg)`;
    case "breathe":
      return `scale(${1 - m.amp * 0.35 * w}, ${1 + m.amp * w})`;
    case "twitch": {
      const p = (t + (m.phase ?? 0)) % m.period;
      const k = p < 9 ? Math.sin((p / 9) * Math.PI) * (p < 4.5 ? 1 : 0.6) : 0;
      return `rotate(${m.amp * k}deg)`;
    }
  }
  return "none";
};

const blinkAmount = (t: number, period: number) => {
  const p = t % period;
  return p >= period - 6 ? Math.sin(((p - (period - 6)) / 6) * Math.PI) : 0;
};

export const VectorRig: React.FC<{
  rig: Rig;
  /** folder under public/ that holds the part SVGs */
  base: string;
  t: number;
  /** optional per-part override, e.g. a scene beat that makes the arm point: { arm_r: "rotate(-20deg)" } */
  overrides?: Record<string, string>;
}> = ({ rig, base, t, overrides = {} }) => {
  const [W, H] = rig.size;
  const byName = Object.fromEntries(rig.parts.map((p) => [p.name, p]));
  const chain = (p: RigPart): RigPart[] => (p.parent && byName[p.parent] ? [...chain(byName[p.parent]), p] : [p]);
  const wrap = (parts: RigPart[], inner: React.ReactNode): React.ReactNode =>
    parts.reduceRight<React.ReactNode>(
      (child, q) => (
        <div
          style={{
            position: "absolute",
            inset: 0,
            transformOrigin: `${q.pivot[0]}px ${q.pivot[1]}px`,
            transform: overrides[q.name] ?? motionCss(q.motion, t),
          }}
        >
          {child}
        </div>
      ),
      inner
    );
  const blink = rig.blink;
  const k = blink ? blinkAmount(t, blink.period) : 0;
  return (
    <div style={{ position: "relative", width: W, height: H }}>
      {rig.parts.map((p) => (
        <React.Fragment key={p.name}>
          {wrap(
            chain(p),
            <>
              <Img src={staticFile(`${base}/${p.svg}`)} style={{ position: "absolute", left: 0, top: 0, width: W, height: H }} />
              {blink && blink.part === p.name && k > 0.05 && (
                <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0 }}>
                  {blink.eyes.map((e, i) => {
                    const lidY = e.cy - e.ry + 2 * e.ry * Math.min(1, k * 1.15);
                    const id = `vr-lid-${base.replace(/[^a-zA-Z0-9]/g, "")}-${i}`;
                    return (
                      <g key={i}>
                        <clipPath id={id}>
                          <rect x={e.cx - e.rx - 2} y={e.cy - e.ry - 2} width={2 * e.rx + 4} height={lidY - (e.cy - e.ry) + 2} />
                        </clipPath>
                        <ellipse cx={e.cx} cy={e.cy} rx={e.rx} ry={e.ry} fill={blink.skin} clipPath={`url(#${id})`} />
                        <path
                          d={`M ${e.cx - e.rx * 0.85} ${lidY - 2} Q ${e.cx} ${lidY + e.ry * 0.28 * k} ${e.cx + e.rx * 0.85} ${lidY - 2}`}
                          stroke={blink.ink}
                          strokeWidth={3.6}
                          fill="none"
                          strokeLinecap="round"
                        />
                      </g>
                    );
                  })}
                </svg>
              )}
            </>
          )}
        </React.Fragment>
      ))}
    </div>
  );
};
