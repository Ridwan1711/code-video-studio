import React from "react";
import { useCurrentFrame } from "remotion";
import { useStage, useSvgId } from "../stage/Stage";
import { KIDS, kidsSky, type KidsTime } from "./theme";

export interface KidsBackdropProps {
  time?: KidsTime;
  /** Floor line as a fraction of the height (characters stand here). Default 0.8. */
  floor?: number;
  /** Add a few flowers on the grass. */
  flowers?: boolean;
}

/** Soft kids scenery: gradient sky, slow sun, drifting clouds, two rolling hills, flowers. Everything moves slowly (no flashing). */
export const KidsBackdrop: React.FC<KidsBackdropProps> = ({ time = "day", floor = 0.8, flowers = true }) => {
  const frame = useCurrentFrame();
  const { W, H } = useStage();
  const id = useSvgId("kb");
  const [top, bot] = kidsSky(time);
  const fy = H * floor;
  const sunX = W * 0.82;
  const sunY = H * 0.16;
  const rot = frame * 0.12;
  const cloud = (x0: number, y: number, s: number, speed: number) => {
    const x = ((x0 + frame * speed) % (W + 500)) - 250;
    return (
      <g transform={`translate(${x} ${y}) scale(${s})`} opacity={time === "night" ? 0.35 : 0.95}>
        <ellipse cx={0} cy={0} rx={110} ry={42} fill="#fff" />
        <ellipse cx={-55} cy={-26} rx={55} ry={42} fill="#fff" />
        <ellipse cx={30} cy={-38} rx={66} ry={52} fill="#fff" />
      </g>
    );
  };
  return (
    <g>
      <defs>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={top} />
          <stop offset="1" stopColor={bot} />
        </linearGradient>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={KIDS.grass[0]} />
          <stop offset="1" stopColor={KIDS.grass[1]} />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}s)`} />
      <g transform={`translate(${sunX} ${sunY})`}>
        <g transform={`rotate(${rot})`} opacity={0.5}>
          {Array.from({ length: 12 }, (_, i) => (
            <rect key={i} x={-8} y={-118} width={16} height={36} rx={8} fill={time === "night" ? "#F4F1D0" : KIDS.sunny} transform={`rotate(${i * 30})`} />
          ))}
        </g>
        <circle r={64} fill={time === "night" ? "#F4F1D0" : KIDS.sunny} />
        {time === "night" ? <circle cx={22} cy={-8} r={56} fill={kidsSky("night")[1]} /> : null}
      </g>
      {cloud(80, H * 0.1, 1, 0.25)}
      {cloud(W * 0.55, H * 0.24, 0.8, 0.18)}
      <path d={`M 0 ${fy - 60} C ${W * 0.25} ${fy - 190} ${W * 0.5} ${fy - 20} ${W * 0.78} ${fy - 120} S ${W} ${fy - 60} ${W} ${fy - 80} L ${W} ${H} L 0 ${H} Z`} fill={KIDS.leaf} opacity={0.55} />
      <path d={`M 0 ${fy - 10} C ${W * 0.3} ${fy - 80} ${W * 0.65} ${fy + 10} ${W} ${fy - 40} L ${W} ${H} L 0 ${H} Z`} fill={`url(#${id}g)`} />
      {flowers
        ? [0.08, 0.2, 0.37, 0.58, 0.74, 0.92].map((fx, i) => {
            const x = W * fx;
            const y = fy + 40 + ((i * 53) % 90);
            const c = [KIDS.pink, KIDS.sunny, KIDS.coral][i % 3];
            const sway = Math.sin(frame * 0.05 + i) * 3;
            return (
              <g key={i} transform={`translate(${x} ${y}) rotate(${sway})`}>
                <rect x={-3} y={-34} width={6} height={34} rx={3} fill={KIDS.leaf} />
                {[0, 72, 144, 216, 288].map((a) => (
                  <circle key={a} cx={Math.cos((a * Math.PI) / 180) * 12} cy={-40 + Math.sin((a * Math.PI) / 180) * 12} r={9} fill={c} />
                ))}
                <circle cy={-40} r={7} fill="#fff" />
              </g>
            );
          })
        : null}
    </g>
  );
};
