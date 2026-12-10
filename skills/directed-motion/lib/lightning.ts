/**
 * lightning.ts: thin, white-hot, branching lightning that reads as real, not as a zigzag clip-art.
 *
 * Lessons from the "Petir v2" critique: a bolt is three strokes (wide violet glow, mid lilac,
 * thin pure-white core) drawn additively, built by midpoint displacement so it forks, and it
 * FLICKERS (restrike) instead of fading. Deterministic per seed.
 */
import {P, rand} from './directing';

/** Midpoint-displacement bolt from (x0,y0) to (x1,y1). depth 6 gives 65 points. */
export const boltPoints = (seed: number, x0: number, y0: number, x1: number, y1: number, depth = 6, roughness = 0.2): P[] => {
	let pts: P[] = [
		{x: x0, y: y0},
		{x: x1, y: y1},
	];
	let d = Math.hypot(x1 - x0, y1 - y0) * roughness;
	for (let k = 0; k < depth; k++) {
		const next: P[] = [pts[0]];
		for (let i = 0; i < pts.length - 1; i++) {
			const a = pts[i];
			const b = pts[i + 1];
			next.push({
				x: (a.x + b.x) / 2 + (rand(seed * 31 + k * 97 + i * 7.3) - 0.5) * d,
				y: (a.y + b.y) / 2 + (rand(seed * 17 + k * 13 + i * 3.1) - 0.5) * d * 0.25,
			});
			next.push(b);
		}
		pts = next;
		d *= 0.55;
	}
	return pts;
};

export type Bolt = {main: P[]; branches: P[][]};

/** Main channel plus forks that leave the upper half and fall shorter and thinner. */
export const bolt = (seed: number, x0: number, y0: number, x1: number, y1: number, branches = 3): Bolt => {
	const main = boltPoints(seed, x0, y0, x1, y1);
	const out: P[][] = [];
	for (let b = 0; b < branches; b++) {
		const i = Math.floor(main.length * (0.15 + rand(seed + b * 5.7) * 0.55));
		const s = main[i];
		const len = Math.abs(y1 - y0) * (0.18 + rand(seed + b * 2.9) * 0.22);
		const dir = rand(seed + b * 9.1) > 0.5 ? 1 : -1;
		out.push(boltPoints(seed + b * 13 + 1, s.x, s.y, s.x + dir * len * 0.8, s.y + len, 4, 0.28));
	}
	return {main, branches: out};
};

/**
 * Restrike flicker. Real lightning pulses 2-4 times inside ~0.3 s, then decays.
 * `dt` in seconds since the strike (frames / fps). Returns brightness 0..1.
 * Use the same value for the bolt alpha, the cloud's inner light and a screen flash (x0.4).
 */
export const restrike = (dt: number) => {
	if (dt < 0) return 0;
	if (dt < 0.05) return 1;
	if (dt < 0.09) return 0.12;
	if (dt < 0.15) return 0.95;
	if (dt < 0.2) return 0.25;
	if (dt < 0.28) return 0.8;
	return 0.8 * Math.exp(-(dt - 0.28) * 7);
};

/** Stroke recipe for SVG or canvas: draw all three, additive (mix-blend-mode: screen / 'lighter'). */
export const BOLT_STROKES = [
	{width: 30, color: 'rgba(120,70,255,0.28)', blur: 40}, // glow
	{width: 12, color: 'rgba(196,170,255,0.65)', blur: 0}, // body
	{width: 4, color: '#FFFFFF', blur: 0}, // white-hot core
] as const;
/** Branches use this fraction of the stroke widths. */
export const BRANCH_WIDTH = 0.45;
