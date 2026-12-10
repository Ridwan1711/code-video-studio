import {Easing} from 'remotion';
import {Key, TAU, clamp, linear, track} from './anim';
import {Eyes, IDLE_POSE, Mouth, TUFT_TOP, WawanPose} from './Wawan';

/** One action cycle = 4 s at 30 fps. Frame 120 === frame 0, so it loops. */
export const CYCLE = 120;

export type Frame = {
	y: number; // Wawan's feet height (negative = up), world units
	pose: WawanPose;
	star: {x: number; y: number; rot: number; glow: number};
	cam: {cy: number; zoom: number; sx: number; sy: number};
	flash: number; // frames since the catch, -1 = none
	dust: {t: number; size: number} | null;
	moment: number; // 0..1, how deep we are in the key moment
};

const outCubic = Easing.out(Easing.cubic);
const inQuad = Easing.in(Easing.quad);
const outQuad = Easing.out(Easing.quad);

const STAR_Y = -640;
const hang = (f: number) => ({x: 0, y: STAR_Y + 6 * Math.sin((TAU * f) / 60), rot: 8 * Math.sin((TAU * f) / CYCLE)});

const lookAt = (fromX: number, fromY: number, toX: number, toY: number) => {
	const dx = toX - fromX;
	const dy = toY - fromY;
	const len = Math.hypot(dx, dy) || 1;
	const k = clamp(len / 120, 0, 1);
	return {x: (dx / len) * k, y: (dy / len) * k};
};

/* ---------------- DIRECTED ---------------- */

const Y_KEYS: Key[] = [
	[0, 0],
	[34, 0],
	[56, -300, outCubic], // take-off: fast out, slow into the apex
	[64, -310], // hang time: the key moment floats
	[72, -300],
	[86, 0, inQuad], // gravity: slow out of the apex, fast into the floor
	[98, 0],
	[103, -42, outQuad], // little head-flick hop to send the star home
	[108, 0, inQuad],
	[120, 0],
];
const yD = (f: number) => track(f, Y_KEYS);

const STRETCH: Key[] = [
	[0, 0],
	[20, 0],
	[32, -1], // anticipation: crouch
	[35, -1],
	[37, 1, linear], // stretch on take-off
	[48, 0.15],
	[56, -0.1],
	[60, 0],
	[72, 0],
	[82, 0.6], // stretch while falling
	[86, 0.6],
	[88, -1.1, linear], // squash on impact
	[93, 0.35], // overshoot
	[98, -0.55], // small anticipation for the flick
	[101, -0.55],
	[103, 0.7, linear],
	[106, 0.1],
	[108, -0.4],
	[112, 0.12],
	[116, 0],
	[120, 0],
];

const ARMS: Key[] = [
	[0, 14],
	[20, 14],
	[32, 42],
	[35, 42],
	[38, 125, outQuad],
	[56, 132],
	[72, 124],
	[84, 108],
	[88, 70],
	[94, 104],
	[98, 40],
	[101, 40],
	[103, 128, linear],
	[110, 34],
	[116, 14],
	[120, 14],
];

const onTwos = (f: number) => (f >= 20 && f <= 112 ? f - (f % 2) : f);

export const directed = (frame: number): Frame => {
	const f = ((frame % CYCLE) + CYCLE) % CYCLE;
	const g = onTwos(f); // character poses on twos, camera & fx on ones

	const y = yD(g);
	const st = track(g, STRETCH);
	const breath = 1 + 0.012 * Math.sin((TAU * g) / 40);
	const sy = (st >= 0 ? 1 + 0.32 * st : 1 + 0.28 * st) * breath;
	const sx = st >= 0 ? 1 - 0.18 * st : 1 - 0.24 * st;

	// follow-through on the hair tuft: it drags behind the body's velocity
	const v = yD(g) - yD(g - 3);
	let tuft = clamp(-v * 0.7, -35, 35);
	if (g >= 88) tuft += 24 * Math.exp(-(g - 88) / 7) * Math.sin((g - 88) * 0.9);
	const onHead = f >= 56 && f < 104;
	if (onHead) tuft += 8;

	// star
	let star = {...hang(f), glow: 1};
	const headStar = (ff: number) => {
		const yy = yD(onTwos(ff));
		const s = track(onTwos(ff), STRETCH);
		const ssy = s >= 0 ? 1 + 0.32 * s : 1 + 0.28 * s;
		return {x: TUFT_TOP.x, y: yy + TUFT_TOP.y * ssy - 8};
	};
	if (onHead) {
		const p = headStar(f);
		const bounce = f >= 88 ? -34 * Math.exp(-(f - 88) / 5) * Math.abs(Math.sin((f - 88) * 0.5)) : 0;
		star = {x: p.x, y: p.y + bounce, rot: tuft * 0.6, glow: 1.4};
	} else if (f >= 104) {
		const p = headStar(104);
		const t = outCubic((f - 104) / 16);
		const h = hang(f);
		star = {x: p.x + (h.x - p.x) * t, y: p.y + (h.y - p.y) * t, rot: h.rot + 360 * t, glow: 1};
	}

	let eyes: Eyes = 'open';
	if (g >= 8 && g < 12) eyes = 'blink';
	else if (g >= 58 && g < 86) eyes = 'star';
	else if (g >= 88 && g < 98) eyes = 'happy';
	let mouth: Mouth = 'smile';
	if (g >= 22 && g < 36) mouth = 'o';
	else if (g >= 36 && g < 100) mouth = 'grin';

	const smearUp = track(g, [[34, 0], [36, 1, linear], [40, 0.25], [42, 0]]);
	const smearDown = track(g, [[80, 0], [83, 0.8], [87, 0.8], [88, 0, linear]]);
	const smearFlick = track(g, [[102, 0], [103, 0.5, linear], [105, 0]]);
	const smear = Math.max(smearUp, smearDown, smearFlick);

	const arm = track(g, ARMS);
	const pose: WawanPose = {
		...IDLE_POSE,
		sx,
		sy,
		armL: arm,
		armR: arm + (g < 20 || g > 112 ? 4 * Math.sin((TAU * g) / 60) : 0),
		tilt: track(g, [[56, 0], [64, -4], [72, 0], [88, 0], [91, 3], [96, 0]]),
		tuft,
		eyes,
		look: lookAt(0, y - 176, star.x, star.y),
		mouth,
		smear,
		smearDir: smearDown > 0 ? -1 : 1,
	};

	const moment = track(f, [[0, 0], [44, 0], [58, 1, outCubic], [74, 1], [92, 0], [120, 0]]);
	const shakeAmp =
		(f >= 88 ? 16 * Math.exp(-(f - 88) / 4) : 0) + (f >= 108 ? 6 * Math.exp(-(f - 108) / 3) : 0);
	const cam = {
		cy: track(f, [[0, 0], [30, 0], [34, 0.06], [58, 1, outCubic], [76, 1], [92, 0.1], [120, 0]]),
		zoom: track(f, [[0, 1], [28, 1], [34, 0.98], [58, 1.22, outCubic], [76, 1.24], [92, 1.04], [120, 1]]),
		sx: shakeAmp * Math.sin(f * 2.9),
		sy: shakeAmp * Math.cos(f * 3.7),
	};

	let dust: Frame['dust'] = null;
	if (f >= 88 && f < 108) dust = {t: (f - 88) / 20, size: 1};
	else if (f >= 35 && f < 49) dust = {t: (f - 35) / 14, size: 0.6};
	else if (f >= 108 && f < 120) dust = {t: (f - 108) / 12, size: 0.4};

	return {y, pose, star, cam, flash: f >= 56 && f < 76 ? f - 56 : -1, dust, moment};
};

/* ---------------- UNDIRECTED ---------------- */

export const undirected = (frame: number): Frame => {
	const f = ((frame % CYCLE) + CYCLE) % CYCLE;
	// straight linear tweens between "start" and "end": no anticipation, no ease, no hold
	const y = track(f, [[0, 0], [20, 0], [56, -300], [90, 0], [120, 0]], linear);
	const arm = track(f, [[0, 14], [56, 125], [90, 125], [120, 14]], linear);
	const onHead = f >= 56 && f < 100;
	const star = onHead
		? {x: TUFT_TOP.x, y: y + TUFT_TOP.y - 8, rot: 0, glow: 0}
		: {x: 0, y: STAR_Y, rot: 0, glow: 0}; // pops back: the loop breaks
	return {
		y,
		pose: {...IDLE_POSE, armL: arm, armR: arm},
		star,
		cam: {cy: 0, zoom: 1, sx: 0, sy: 0},
		flash: -1,
		dust: null,
		moment: 0,
	};
};
