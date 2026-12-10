import {Easing} from 'remotion';
import {Key, TAU, clamp, linear, track} from './anim';
import {Pose, PoseKey, Rig, mixPose, poseTrack, solve} from './Stickman';

/** One action cycle = 4 s at 30 fps. Frame 120 === frame 0, so it loops. */
export const CYCLE = 120;
export const HIT = 56; // the frame the foot meets the bag

type P = {x: number; y: number};
export type Frame = {
	rig: Rig;
	band: P[][] | null;
	smear: P[] | null;
	bag: {angle: number; dent: number};
	cam: {cx: number; cy: number; zoom: number; sx: number; sy: number};
	impact: number; // frames since the hit (-1 = none)
	invert: boolean; // impact frame
	moment: number; // 0..1
	dust: {t: number; x: number; size: number} | null;
	speed: number; // 0..1 speed lines
};

const outCubic = Easing.out(Easing.cubic);
const inQuad = Easing.in(Easing.quad);
const inCubic = Easing.in(Easing.cubic);
const outQuad = Easing.out(Easing.quad);

/* ---------- poses ---------- */

const STANCE: Pose = {x: -70, y: 0, ground: 1, torso: 10, head: -6, aF: [32, 108], aB: [14, 122], lF: [28, 22], lB: [-22, 10]};
const CROUCH: Pose = {x: -86, y: 0, ground: 1, torso: 34, head: -22, aF: [-55, 40], aB: [-78, 30], lF: [52, 92], lB: [-8, 74]};
const LAUNCH: Pose = {x: -48, y: 0, ground: 1, torso: 14, head: -4, aF: [150, 20], aB: [-40, 14], lF: [74, 110], lB: [-28, 0]};
const CHAMBER: Pose = {x: 0, y: -150, ground: 0, torso: -8, head: 4, aF: [70, 96], aB: [-70, 60], lF: [104, 118], lB: [24, 110]};
const KICK: Pose = {x: 40, y: -175, ground: 0, torso: -40, head: 22, aF: [-10, 70], aB: [-115, 18], lF: [100, 0], lB: [14, 96]};
const KICK_DRIFT: Pose = {...KICK, x: 44, y: -180, torso: -43, head: 24, aB: [-120, 14]};
const FALL: Pose = {x: 40, y: -95, ground: 0, torso: 2, head: 6, aF: [70, 60], aB: [-60, 50], lF: [40, 46], lB: [-12, 34]};
const LAND: Pose = {x: 38, y: 0, ground: 1, torso: 30, head: -16, aF: [44, 84], aB: [-44, 60], lF: [56, 98], lB: [-30, 84]};
const RECOVER: Pose = {...STANCE, x: 26, torso: 12, lF: [30, 30], lB: [-24, 16]};
const HOP: Pose = {...STANCE, x: -24, y: -128, ground: 0, torso: 4, lF: [36, 40], lB: [-14, 36]};

/* ---------- DIRECTED ---------- */

const KEYS: PoseKey[] = [
	[0, STANCE],
	[24, STANCE],
	[36, CROUCH], // anticipation: sink, pull both arms back
	[41, CROUCH],
	[45, LAUNCH, outQuad], // push off
	[51, CHAMBER, outCubic], // knee chambered
	[HIT, KICK, inCubic], // the snap accelerates INTO the hit
	[62, KICK], // hit-stop: nothing moves for 6 frames
	[70, KICK_DRIFT, linear], // floating: the key moment
	[79, FALL, inQuad],
	[83, LAND, inQuad], // gravity
	[92, RECOVER, outCubic],
	[99, HOP, outQuad],
	[105, STANCE, inQuad],
	[120, STANCE],
];

/** Fighter's bounce in the idle parts. 12-frame period, 120 is a multiple, so it loops. */
const idleWeight = (f: number) => track(f, [[0, 1], [22, 1], [30, 0], [104, 0], [110, 1], [120, 1]]);
const bounce = (pose: Pose, f: number, w: number): Pose => {
	const b = (0.5 - 0.5 * Math.cos((TAU * f) / 12)) * w;
	return {
		...pose,
		lF: [pose.lF[0] + 3 * b, pose.lF[1] + 16 * b],
		lB: [pose.lB[0] - 2 * b, pose.lB[1] + 14 * b],
		aF: [pose.aF[0] + 4 * b, pose.aF[1] - 6 * b],
		aB: [pose.aB[0] + 4 * b, pose.aB[1] - 6 * b],
		head: pose.head + 3 * b,
	};
};

const onTwos = (f: number) => f - (f % 2);
const rawPose = (f: number) => bounce(poseTrack(f, KEYS), f, idleWeight(f));
const rigAt = (f: number) => solve(rawPose(onTwos(((f % CYCLE) + CYCLE) % CYCLE)));

/** Bag swing: nothing during hit-stop, then a damped swing that is fully at rest by 120. */
const bagAngle = (f: number) => {
	const t = f - 62;
	if (t <= 0) return 0;
	const env = 1 - clamp((f - 96) / 24, 0, 1);
	const e = env * env * (3 - 2 * env);
	return 24 * Math.sin((TAU * t) / 44) * Math.exp(-t / 26) * e;
};

const SHAKE: Key[] = [
	[0, 0],
	[HIT - 1, 0],
	[HIT, 1, linear],
	[64, 0.55],
	[72, 0],
	[83, 0],
	[84, 0.35, linear],
	[90, 0],
	[120, 0],
];

export const directed = (frame: number): Frame => {
	const f = ((frame % CYCLE) + CYCLE) % CYCLE;
	const g = onTwos(f);
	const rig = rigAt(f);

	// headband tails drag behind where the head WAS: follow-through for free
	const band = [0, 1].map((k) => {
		const out: P[] = [];
		let prev = {x: rig.head.x - 20, y: rig.head.y - 4};
		for (let i = 1; i <= 4; i++) {
			const past = rigAt(f - 2 * i);
			const flutter = 3 * Math.sin(g * 0.55 + i * 1.3 + k * 2);
			const target = {x: past.head.x - 18 - 15 * i - k * 4, y: past.head.y - 6 + 6 * i + k * 7 + flutter};
			// cloth can't stretch: each piece is at most 16 long
			const dx = target.x - prev.x;
			const dy = target.y - prev.y;
			const len = Math.hypot(dx, dy) || 1;
			prev = {x: prev.x + (dx / len) * 16, y: prev.y + (dy / len) * 16};
			out.push(prev);
		}
		return out;
	});

	// smear: the shape the kicking leg sweeps between the last poses and this one
	let smear: P[] | null = null;
	if (g === 52 || g === 54) {
		const feet: P[] = [];
		const knees: P[] = [];
		for (let s = g - 5; s <= g; s++) {
			const r = solve(rawPose(s));
			feet.push(r.footF);
			knees.push(r.kneeF);
		}
		const tail = feet.map((q, i) => ({x: q.x, y: q.y + (i % 2 ? 4 : -4)}));
		smear = [...tail, rig.footF, rig.kneeF, ...knees.reverse()];
	}

	const impact = f >= HIT && f < 80 ? f - HIT : -1;
	const dent = f >= HIT && f < 62 ? 1 : f >= 62 && f < 70 ? 1 - (f - 62) / 8 : 0;

	const moment = track(f, [[0, 0], [46, 0], [HIT, 1, inQuad], [70, 1], [90, 0], [120, 0]]);
	const shake = track(f, SHAKE);
	const cam = {
		cx: track(f, [[0, 40], [34, 30], [42, 30], [HIT, 80, inCubic], [70, 84], [94, 48, outQuad], [120, 40]]),
		cy: track(f, [[0, -150], [34, -140], [42, -140], [HIT, -175, inCubic], [70, -178], [94, -152], [120, -150]]),
		zoom: track(f, [[0, 1], [30, 1], [40, 0.95], [HIT, 1.18, inCubic], [70, 1.22], [94, 1.03], [120, 1]]),
		sx: 22 * shake * Math.sin(f * 2.7),
		sy: 16 * shake * Math.cos(f * 3.9),
	};

	let dust: Frame['dust'] = null;
	if (f >= 83 && f < 101) dust = {t: (f - 83) / 18, x: 38, size: 1};
	else if (f >= 43 && f < 55) dust = {t: (f - 43) / 12, x: -60, size: 0.6};
	else if (f >= 105 && f < 117) dust = {t: (f - 105) / 12, x: -70, size: 0.4};

	return {
		rig,
		band,
		smear,
		bag: {angle: bagAngle(f), dent},
		cam,
		impact,
		invert: f === HIT || f === HIT + 1,
		moment,
		dust,
		speed: track(f, [[0, 0], [46, 0], [50, 1], [HIT, 1], [57, 0, linear], [120, 0]]),
	};
};

/* ---------- DESCRIBED ---------- */
// "stickman nendang samsak": start pose, end pose, tween straight between them.

const D_KEYS: PoseKey[] = [
	[0, STANCE],
	[40, STANCE],
	[HIT, KICK],
	[76, mixPose(LAND, STANCE, 0.6)],
	[100, {...STANCE, x: 38}],
	[120, STANCE], // slides back to the start, moonwalk-style
];

export const described = (frame: number): Frame => {
	const f = ((frame % CYCLE) + CYCLE) % CYCLE;
	const rig = solve(poseTrack(f, D_KEYS, linear));
	return {
		rig,
		band: null,
		smear: null,
		bag: {angle: track(f, [[0, 0], [HIT, 0], [68, 20], [80, 0], [120, 0]], linear), dent: 0},
		cam: {cx: 40, cy: -150, zoom: 1, sx: 0, sy: 0},
		impact: -1,
		invert: false,
		moment: 0,
		dust: null,
		speed: 0,
	};
};

/** Where the foot lands at the hit: the bag is placed so it is touched exactly. */
export const CONTACT = solve(KICK).footF;
