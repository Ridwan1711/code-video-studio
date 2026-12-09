import React from "react";
import { random, useVideoConfig } from "remotion";
import { blobPoints, ellipsePoints, rectPoints, type Pt } from "./paper";
import { PaperShape, type PaperEnter } from "./PaperShape";
import { usePaperFrame } from "./PaperStage";

interface Placed {
  at?: number;
  enter?: PaperEnter;
  seed?: string;
}

/** Layered hill bands across the bottom of the stage (back to front). */
export const PaperHills: React.FC<Placed & { colors?: string[]; top?: number }> = ({
  colors = ["leafDark", "leaf", "mustard"],
  top,
  at = 0,
  enter = "rise",
  seed = "hills",
}) => {
  const { width, height } = useVideoConfig();
  const y0 = top ?? height * 0.62;
  const band = (height - y0) / colors.length;
  return (
    <>
      {colors.map((c, i) => {
        const y = y0 + i * band * 0.8;
        const n = 9;
        const pts: Pt[] = [[-40, height + 40]];
        for (let k = 0; k <= n; k++) {
          const x = -40 + ((width + 80) * k) / n;
          pts.push([x, y + Math.sin(k * 1.3 + i * 2.1) * band * 0.35 - random(`${seed}-${i}-${k}`) * band * 0.25]);
        }
        pts.push([width + 40, height + 40]);
        return <PaperShape key={i} seed={`${seed}-${i}`} points={pts} fill={c} depth={8 + i * 3} rough={3} at={at + i * 4} enter={enter} jitter={0.6} />;
      })}
    </>
  );
};

/** Torn sun with paper rays that tick round on twos. */
export const PaperSun: React.FC<Placed & { x: number; y: number; r?: number; color?: string; rays?: number }> = ({
  x, y, r = 90, color = "mustard", rays = 10, at = 0, enter = "pop", seed = "sun",
}) => {
  const f = usePaperFrame();
  const spin = Math.floor(f / 6) * 3; // ticks, not a smooth spin
  const ray: Pt[] = [[x - r * 0.16, y - r * 1.1], [x + r * 0.16, y - r * 1.1], [x, y - r * 1.55]];
  return (
    <PaperShape seed={`${seed}-core`} points={ellipsePoints(x, y, r, r)} fill={color} at={at} enter={enter} depth={8} edge={null}>
      <g transform={`rotate(${spin} ${x} ${y})`}>
        {Array.from({ length: rays }, (_, i) => (
          <g key={i} transform={`rotate(${(360 / rays) * i} ${x} ${y})`}>
            <PaperShape seed={`${seed}-ray-${i}`} points={ray} fill={color} enter="none" depth={4} rough={1.5} />
          </g>
        ))}
      </g>
      <PaperShape seed={`${seed}-inner`} points={ellipsePoints(x, y, r * 0.98, r * 0.98)} fill={color} enter="none" depth={0} />
    </PaperShape>
  );
};

/** Lumpy cloud that drifts sideways in held steps. */
export const PaperCloud: React.FC<Placed & { x: number; y: number; w?: number; drift?: number; color?: string }> = ({
  x, y, w = 260, drift = 0.6, color = "white", at = 0, enter = "slide-left", seed = "cloud",
}) => {
  const f = usePaperFrame();
  const dx = Math.floor((f * drift) / 3) * 3;
  return (
    <g transform={`translate(${dx} 0)`}>
      <PaperShape seed={seed} points={blobPoints(x, y, w / 2, w * 0.22, seed, 5, 0.28)} fill={color} at={at} enter={enter} depth={10} />
    </g>
  );
};

/** Coconut palm: segmented trunk + fronds that sway on twos. */
export const PaperPalm: React.FC<Placed & { x: number; y: number; h?: number; lean?: number }> = ({
  x, y, h = 420, lean = 8, at = 0, enter = "rise", seed = "palm",
}) => {
  const f = usePaperFrame();
  const sway = Math.sin(f / 18) * 4;
  const segs = 7;
  const top: Pt = [x + Math.sin((lean * Math.PI) / 180) * h, y - h];
  return (
    <PaperShape seed={`${seed}-base`} points={rectPoints(x - 2, y - 4, 4, 4)} fill="transparent" depth={0} at={at} enter={enter} edge={null}>
      {Array.from({ length: segs }, (_, i) => {
        const t0 = i / segs, t1 = (i + 1) / segs;
        const ax = x + (top[0] - x) * t0, ay = y + (top[1] - y) * t0;
        const bx = x + (top[0] - x) * t1, by = y + (top[1] - y) * t1;
        const w0 = 26 - i * 2, w1 = 24 - i * 2;
        return (
          <PaperShape key={i} seed={`${seed}-seg-${i}`} enter="none" depth={5} fill={i % 2 ? "kraftDark" : "cardboard"}
            points={[[ax - w0, ay], [ax + w0, ay], [bx + w1, by - 6], [bx - w1, by - 6]]} rough={1.5} />
        );
      })}
      <g transform={`rotate(${sway} ${top[0]} ${top[1]})`}>
        {[-150, -110, -70, -30, 10, 50].map((deg, i) => {
          const a = (deg * Math.PI) / 180;
          const L = 190 + (i % 2) * 30;
          const tip: Pt = [top[0] + Math.cos(a) * L, top[1] + Math.sin(a) * L * 0.55 + 60];
          const mid: Pt = [top[0] + Math.cos(a) * L * 0.5, top[1] + Math.sin(a) * L * 0.5 - 18];
          const nx = -Math.sin(a) * 26, ny = Math.cos(a) * 26;
          return (
            <PaperShape key={i} seed={`${seed}-frond-${i}`} enter="none" depth={7} fill={i % 2 ? "leaf" : "leafDark"} rough={4}
              points={[[top[0], top[1]], [mid[0] + nx, mid[1] + ny], tip, [mid[0] - nx * 0.4, mid[1] - ny * 0.4]]} />
          );
        })}
        <PaperShape seed={`${seed}-coco`} enter="none" depth={4} fill="brick" points={ellipsePoints(top[0] + 14, top[1] + 22, 18, 18, 14)} />
      </g>
    </PaperShape>
  );
};

/** Stilt house (rumah panggung) built from cut pieces. x = center, y = ground line. */
export const PaperHouse: React.FC<Placed & { x: number; y: number; w?: number; wall?: string; roof?: string; lit?: boolean }> = ({
  x, y, w = 340, wall = "terracotta", roof = "brick", lit = false, at = 0, enter = "drop", seed = "house",
}) => {
  const h = w * 0.55;
  const stilt = w * 0.22;
  const left = x - w / 2;
  const top = y - stilt - h;
  return (
    <PaperShape seed={`${seed}-wall`} points={rectPoints(left, top, w, h)} fill={wall} at={at} enter={enter} depth={10}>
      {[0.08, 0.36, 0.64, 0.9].map((k, i) => (
        <PaperShape key={i} seed={`${seed}-stilt-${i}`} enter="none" depth={4} fill="kraftDark" points={rectPoints(left + w * k - 8, y - stilt, 16, stilt)} />
      ))}
      <PaperShape seed={`${seed}-roof`} enter="none" depth={8} fill={roof} rough={3}
        points={[[left - w * 0.12, top + 6], [x, top - h * 0.75], [left + w * 1.12, top + 6]]} />
      <PaperShape seed={`${seed}-door`} enter="none" depth={2} fill="ink" points={rectPoints(x - w * 0.09, top + h * 0.35, w * 0.18, h * 0.65)} />
      {[0.12, 0.7].map((k, i) => (
        <PaperShape key={i} seed={`${seed}-win-${i}`} enter="none" depth={2} fill={lit ? "mustard" : "night"} points={rectPoints(left + w * k, top + h * 0.25, w * 0.18, h * 0.3)} />
      ))}
    </PaperShape>
  );
};

/** Band of scalloped waves that slide in held steps (sea, river, flood). */
export const PaperWaves: React.FC<Placed & { y: number; color?: string; rows?: number; amp?: number }> = ({
  y, color = "sea", rows = 3, amp = 26, at = 0, enter = "rise", seed = "waves",
}) => {
  const { width, height } = useVideoConfig();
  const f = usePaperFrame();
  return (
    <>
      {Array.from({ length: rows }, (_, r) => {
        const yy = y + r * amp * 1.6;
        const shift = (Math.floor(f / 4) * (r % 2 ? 6 : -6)) % 120;
        const pts: Pt[] = [[-200, height + 40]];
        for (let xx = -200; xx <= width + 200; xx += 60) pts.push([xx + shift, yy + ((xx / 60) % 2 === 0 ? -amp : 0)]);
        pts.push([width + 200, height + 40]);
        return (
          <PaperShape key={r} seed={`${seed}-${r}`} points={pts} at={at + r * 3} enter={enter} depth={6 + r * 2} rough={2}
            fill={color} opacity={1 - r * 0.08} />
        );
      })}
    </>
  );
};
