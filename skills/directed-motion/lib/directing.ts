/**
 * directing.ts: the "directed" toolbox.
 *
 * Pure functions of the frame number (no Math.random, no CSS transitions), so every
 * render is identical. No Remotion import: drop this file into any project
 * (Remotion, canvas, Three.js) and it works the same.
 *
 * The idea in one line: a described animation tweens from start pose to end pose.
 * A directed one decides WHEN things happen (anticipation, hold, hit-stop),
 * HOW they arrive (per-key easing), and WHERE the eye goes (camera, accent, impact frame).
 */

export type Ease = (t: number) => number;
export type Key = [frame: number, value: number, ease?: Ease];
export type P = {x: number; y: number};

export const TAU = Math.PI * 2;
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/* ------------------------------------------------------------------ easing */

export const linear: Ease = (t) => t;
export const smooth: Ease = (t) => -(Math.cos(Math.PI * t) - 1) / 2; // in-out sine
export const inQuad: Ease = (t) => t * t;
export const outQuad: Ease = (t) => 1 - (1 - t) * (1 - t);
export const inCubic: Ease = (t) => t * t * t;
export const outCubic: Ease = (t) => 1 - Math.pow(1 - t, 3);
export const inOutCubic: Ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
/** Overshoots then settles: pop-ins, settling after a squash. */
export const outBack: Ease = (t, c = 1.9) => 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
/** Rubbery settle after an impact. */
export const outElastic: Ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : Math.pow(2, -9 * t) * Math.sin((t * 10 - 0.75) * 2.1) + 1);

/* ------------------------------------------------------------------ time */

/** Wrap any frame into [0, cycle). Works for negative frames (used by follow-through). */
export const wrap = (f: number, cycle: number) => ((f % cycle) + cycle) % cycle;

/**
 * Keyframe track. Each key's easing describes how we ARRIVE at that key
 * (the segment from the previous key to this one). Default: smooth in/out.
 *
 *   track(f, [[0, 0], [34, 0], [56, -300, outCubic], [64, -310], [86, 0, inQuad]])
 *     take-off: fast out of the floor, slow into the apex; gravity: slow out, fast in.
 *
 * Two keys with the same value = a HOLD. That is how anticipation, hang time
 * and hit-stop are written.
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

/**
 * Animate "on twos": the pose changes every 2 frames (12 drawings per second at 24/30 fps)
 * while camera and FX stay on ones. Pass a range to keep idle breathing smooth.
 */
export const onTwos = (f: number, from = -Infinity, to = Infinity) => (f >= from && f <= to ? f - (f % 2) : f);

/** Like onTwos but any step: onN(f, 3) for a choppier, more graphic feel. */
export const onN = (f: number, n: number) => f - (((f % n) + n) % n);

/**
 * Time warp with freezes. Each hold [at, len] stops the clock at `at` for `len` frames;
 * the timeline gets `len` frames longer. Use it to add a hit-stop to an existing animation
 * without re-timing every key:
 *
 *   const g = freeze(f, [[HIT, 6]]);   // 6-frame hit-stop at the hit
 *   const pose = poseAt(g);
 */
export const freeze = (f: number, holds: [at: number, len: number][]) => {
	let shift = 0;
	for (const [at, len] of [...holds].sort((a, b) => a[0] - b[0])) {
		const s = at + shift;
		if (f < s) break;
		if (f < s + len) return at;
		shift += len;
	}
	return f - shift;
};

/** True for the `len` frames starting at `at`: the impact frame (inverted colours, flash). */
export const isImpactFrame = (f: number, at: number, len = 2) => f >= at && f < at + len;

/** Frames since `at`, or -1 before it (or after `max`). Handy for FX that start on a hit. */
export const since = (f: number, at: number, max = Infinity) => (f >= at && f - at < max ? f - at : -1);

/* ------------------------------------------------------------------ body */

/**
 * Squash & stretch from one signed amount: -1 = full squash, +1 = full stretch.
 * Volume roughly kept: wider when squashed, thinner when stretched.
 * Scale around the feet (transform-origin at the contact point), never the centre.
 */
export const squashStretch = (st: number, strength = {stretch: 0.32, squash: 0.28, thin: 0.18, wide: 0.24}) => ({
	sy: st >= 0 ? 1 + strength.stretch * st : 1 + strength.squash * st,
	sx: st >= 0 ? 1 - strength.thin * st : 1 - strength.wide * st,
});

/** Breathing for idle parts: a 1-2% scale wave. Pick a period that divides the cycle. */
export const breath = (f: number, period = 40, amp = 0.012) => 1 + amp * Math.sin((TAU * f) / period);

/**
 * Follow-through / drag: a secondary part (hair, tail, cloth, ears) reads the main body's
 * value from `lag` frames ago. Combine with `velocity` for a lean against motion.
 */
export const drag = (valueAt: (f: number) => number, f: number, lag = 3) => valueAt(f - lag);
export const velocity = (valueAt: (f: number) => number, f: number, span = 3) => valueAt(f) - valueAt(f - span);

/**
 * Damped swing that starts at `start` and is EXACTLY zero by `end`, so a loop can close
 * (punching bag, antenna, hanging sign). amp in degrees or px, period in frames.
 */
export const settle = (f: number, start: number, end: number, amp: number, period = 44, decay = 26) => {
	const t = f - start;
	if (t <= 0 || f >= end) return 0;
	const env = 1 - clamp((f - (end - 24)) / 23); // 0 from end-1 on: the wrap is clean
	const e = env * env * (3 - 2 * env);
	return amp * Math.sin((TAU * t) / period) * Math.exp(-t / decay) * e;
};

/** Soft spring-like bounce on landing: sum it onto a y offset. */
export const landingBounce = (f: number, at: number, amp = 34, decay = 5, freq = 0.5) =>
	f < at ? 0 : -amp * Math.exp(-(f - at) / decay) * Math.abs(Math.sin((f - at) * freq));

/* ------------------------------------------------------------------ camera */

export type Shake = {x: number; y: number};

/**
 * Camera shake that decays from each hit. Deterministic. Several hits add up.
 *   shake(f, [{at: 88, amp: 16}, {at: 108, amp: 6, decay: 3}])
 */
export const shake = (f: number, hits: {at: number; amp: number; decay?: number}[]): Shake => {
	let a = 0;
	for (const h of hits) if (f >= h.at) a += h.amp * Math.exp(-(f - h.at) / (h.decay ?? 4));
	return {x: a * Math.sin(f * 2.9), y: a * Math.cos(f * 3.7)};
};

/**
 * Camera push: zoom out a hair on the anticipation, push IN to the key moment, ease back out.
 * Returns a zoom value for `scale()` around the moment's position.
 */
export const pushIn = (f: number, k: {wind: number; hit: number; hold: number; out: number; end: number}, peak = 1.22) =>
	track(f, [
		[0, 1],
		[k.wind - 6, 1],
		[k.wind, 0.97], // pull back a touch: the camera's own anticipation
		[k.hit, peak, inCubic], // accelerate into the moment
		[k.hold, peak + 0.02],
		[k.out, 1.03, outQuad],
		[k.end, 1],
	]);

/* ------------------------------------------------------------------ shapes */

/**
 * Smear frame: the shape a fast limb sweeps between two drawings. Pass the outer edge
 * samples (e.g. foot positions over the last 5 frames) and the inner edge (knee positions).
 * Draw it as one filled polygon, same colour as the limb, for 1-2 frames only.
 */
export const smearPolygon = (outer: P[], inner: P[], jitter = 4): P[] => [
	...outer.map((q, i) => ({x: q.x, y: q.y + (i % 2 ? jitter : -jitter)})),
	...[...inner].reverse(),
];

export const toPath = (pts: P[], close = true) =>
	pts.length ? `M ${pts.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' L ')}${close ? ' Z' : ''}` : '';

/** Deterministic pseudo-random in [0, 1). Same seed, same number, every render. */
export const rand = (seed: number) => {
	const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
	return x - Math.floor(x);
};

/* ------------------------------------------------------------------ checks */

/**
 * Seamless-loop check for a set of tracks: the first and last key of every track must hold the
 * same value, and the last key must sit on the cycle length. Returns problems (empty = loops).
 *   checkLoop({Y_KEYS, STRETCH, ARMS}, 120)
 */
export const checkLoop = (tracks: Record<string, Key[]>, cycle: number) => {
	const out: string[] = [];
	for (const [name, keys] of Object.entries(tracks)) {
		const first = keys[0];
		const last = keys[keys.length - 1];
		if (last[0] !== cycle) out.push(`${name}: last key at ${last[0]}, expected ${cycle}`);
		if (Math.abs(first[1] - last[1]) > 1e-6) out.push(`${name}: starts at ${first[1]} but ends at ${last[1]}`);
		for (let i = 1; i < keys.length; i++) if (keys[i][0] < keys[i - 1][0]) out.push(`${name}: key ${i} is out of order`);
	}
	return out;
};

/**
 * Samples a numeric function across the cycle and reports the biggest per-frame jump,
 * including the wrap from cycle-1 to 0. A loop that pops shows a spike at the wrap.
 */
export const loopJump = (valueAt: (f: number) => number, cycle: number) => {
	let worst = 0;
	let at = 0;
	for (let f = 0; f < cycle; f++) {
		const d = Math.abs(valueAt(wrap(f + 1, cycle)) - valueAt(f));
		if (d > worst) [worst, at] = [d, f];
	}
	return {worst, at, wrapJump: Math.abs(valueAt(0) - valueAt(cycle - 1))};
};
