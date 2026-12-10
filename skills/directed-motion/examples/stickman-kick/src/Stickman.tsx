import React from 'react';
import {Ease, smooth} from './anim';
import {Palette} from './palette';

/**
 * Angles in degrees. Limbs: 0 = pointing straight down, positive = swinging
 * forward (he faces right). Torso: 0 = upright, positive = leaning forward.
 * Lower limbs are relative: elbow bends forward (+), knee bends back (+).
 */
export type Pose = {
	x: number; // hip x
	y: number; // hip y when airborne
	ground: number; // 0..1: 1 = hip height solved so the lowest foot touches y=0
	torso: number;
	head: number;
	aF: [number, number];
	aB: [number, number];
	lF: [number, number];
	lB: [number, number];
};

export const L = {torso: 74, neck: 8, head: 21, ua: 42, la: 40, th: 52, sh: 52};

type P = {x: number; y: number};
export type Rig = {
	hip: P;
	neck: P;
	head: P;
	elbowF: P;
	handF: P;
	elbowB: P;
	handB: P;
	kneeF: P;
	footF: P;
	kneeB: P;
	footB: P;
	torso: number;
	headAngle: number;
};

const R = Math.PI / 180;
const down = (a: number, len: number) => ({x: Math.sin(a * R) * len, y: Math.cos(a * R) * len});
const up = (a: number, len: number) => ({x: Math.sin(a * R) * len, y: -Math.cos(a * R) * len});
const add = (a: P, b: P) => ({x: a.x + b.x, y: a.y + b.y});

export const solve = (p: Pose): Rig => {
	const hip0 = {x: p.x, y: 0};
	const neck = add(hip0, up(p.torso, L.torso));
	const head = add(neck, up(p.torso + p.head, L.neck + L.head));
	const elbowF = add(neck, down(p.aF[0], L.ua));
	const handF = add(elbowF, down(p.aF[0] + p.aF[1], L.la));
	const elbowB = add(neck, down(p.aB[0], L.ua));
	const handB = add(elbowB, down(p.aB[0] + p.aB[1], L.la));
	const kneeF = add(hip0, down(p.lF[0], L.th));
	const footF = add(kneeF, down(p.lF[0] - p.lF[1], L.sh));
	const kneeB = add(hip0, down(p.lB[0], L.th));
	const footB = add(kneeB, down(p.lB[0] - p.lB[1], L.sh));
	const grounded = -Math.max(footF.y, footB.y) - 4; // 4 = half the line width
	const hy = p.y + (grounded - p.y) * p.ground;
	const o = {x: 0, y: hy};
	return {
		hip: add(hip0, o),
		neck: add(neck, o),
		head: add(head, o),
		elbowF: add(elbowF, o),
		handF: add(handF, o),
		elbowB: add(elbowB, o),
		handB: add(handB, o),
		kneeF: add(kneeF, o),
		footF: add(footF, o),
		kneeB: add(kneeB, o),
		footB: add(footB, o),
		torso: p.torso,
		headAngle: p.torso + p.head,
	};
};

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mix2 = (a: [number, number], b: [number, number], t: number): [number, number] => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
export const mixPose = (a: Pose, b: Pose, t: number): Pose => ({
	x: mix(a.x, b.x, t),
	y: mix(a.y, b.y, t),
	ground: mix(a.ground, b.ground, t),
	torso: mix(a.torso, b.torso, t),
	head: mix(a.head, b.head, t),
	aF: mix2(a.aF, b.aF, t),
	aB: mix2(a.aB, b.aB, t),
	lF: mix2(a.lF, b.lF, t),
	lB: mix2(a.lB, b.lB, t),
});

export type PoseKey = [frame: number, pose: Pose, ease?: Ease];
/** Same rule as track(): a key's easing is how we ARRIVE at it. */
export const poseTrack = (f: number, keys: PoseKey[], fallback: Ease = smooth): Pose => {
	if (f <= keys[0][0]) return keys[0][1];
	for (let i = 1; i < keys.length; i++) {
		const [f1, p1, e] = keys[i];
		if (f <= f1) {
			const [f0, p0] = keys[i - 1];
			const t = f1 === f0 ? 1 : (f - f0) / (f1 - f0);
			return mixPose(p0, p1, (e ?? fallback)(t));
		}
	}
	return keys[keys.length - 1][1];
};

const seg = (a: P, b: P, c: P) => `M ${a.x} ${a.y} L ${b.x} ${b.y} L ${c.x} ${c.y}`;

export type Extras = {
	band?: P[][]; // headband tails, world points
	smear?: P[]; // polygon behind the kicking leg
	weight?: number; // line width
	hollowHead?: boolean;
};

export const Stickman: React.FC<{r: Rig; p: Palette; ex?: Extras}> = ({r, p, ex = {}}) => {
	const w = ex.weight ?? 13;
	const line = {fill: 'none', strokeWidth: w, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const};
	const hb = r.headAngle * R;
	// headband: a strip around the head, tied at the back
	const knot = {x: r.head.x - Math.cos(hb) * L.head * 0.95, y: r.head.y - Math.sin(hb) * L.head * 0.95 - 2};
	return (
		<g>
			{ex.smear && ex.smear.length > 2 && (
				<path d={`M ${ex.smear.map((q) => `${q.x} ${q.y}`).join(' L ')} Z`} fill={p.line} opacity={0.9} />
			)}
			<path d={seg(r.neck, r.elbowB, r.handB)} stroke={p.lineBack} {...line} />
			<path d={seg(r.hip, r.kneeB, r.footB)} stroke={p.lineBack} {...line} />
			{ex.band &&
				ex.band.map((pts, i) => (
					<path
						key={i}
						d={`M ${knot.x} ${knot.y} ${pts.map((q) => `L ${q.x} ${q.y}`).join(' ')}`}
						stroke={p.accent}
						fill="none"
						strokeWidth={i === 0 ? 7 : 5}
						strokeLinecap="round"
						strokeLinejoin="round"
					/>
				))}
			<path d={`M ${r.hip.x} ${r.hip.y} L ${r.neck.x} ${r.neck.y}`} stroke={p.line} {...line} />
			<path d={seg(r.hip, r.kneeF, r.footF)} stroke={p.line} {...line} />
			<path d={seg(r.neck, r.elbowF, r.handF)} stroke={p.line} {...line} />
			{ex.hollowHead ? (
				<circle cx={r.head.x} cy={r.head.y} r={L.head} fill="none" stroke={p.line} strokeWidth={w} />
			) : (
				<circle cx={r.head.x} cy={r.head.y} r={L.head + w / 2} fill={p.line} />
			)}
			{ex.band && (
				<g transform={`translate(${r.head.x} ${r.head.y}) rotate(${r.headAngle})`}>
					<rect x={-L.head - 6} y={-9} width={2 * L.head + 12} height={9} rx={3} fill={p.accent} />
				</g>
			)}
		</g>
	);
};
