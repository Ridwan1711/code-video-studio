import {Easing} from 'remotion';

export type Ease = (t: number) => number;
export type Key = [frame: number, value: number, ease?: Ease];

export const smooth: Ease = Easing.inOut(Easing.sin);
export const linear: Ease = (t) => t;

/**
 * Keyframe track. Each key's easing describes how we ARRIVE at that key
 * (the segment from the previous key to this one). Default: smooth in/out.
 */
export const track = (f: number, keys: Key[], fallback: Ease = smooth) => {
	if (f <= keys[0][0]) return keys[0][1];
	for (let i = 1; i < keys.length; i++) {
		const [f1, v1, e] = keys[i];
		if (f <= f1) {
			const [f0, v0] = keys[i - 1];
			const t = f1 === f0 ? 1 : (f - f0) / (f1 - f0);
			return v0 + (v1 - v0) * (e ?? fallback)(t);
		}
	}
	return keys[keys.length - 1][1];
};

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const TAU = Math.PI * 2;

/** Deterministic pseudo-random for scenery. */
export const rand = (seed: number) => {
	const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
	return x - Math.floor(x);
};
