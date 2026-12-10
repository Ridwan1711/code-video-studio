import React from 'react';
import {Palette} from './palette';

export type Eyes = 'open' | 'blink' | 'star' | 'happy';
export type Mouth = 'smile' | 'o' | 'grin' | 'flat';

export type WawanPose = {
	sx: number; // squash & stretch, scaled around the feet
	sy: number;
	armL: number; // degrees, 0 = hanging down, 90 = straight out, 180 = straight up
	armR: number;
	tilt: number; // whole body lean, degrees
	tuft: number; // ahoge (hair tuft) rotation, degrees: follow-through lives here
	eyes: Eyes;
	look: {x: number; y: number}; // -1..1, where the pupils point
	mouth: Mouth;
	smear: number; // 0..1, ghost trail strength
	smearDir: number; // +1 = moving up (trail below), -1 = moving down (trail above)
};

export const IDLE_POSE: WawanPose = {
	sx: 1,
	sy: 1,
	armL: 14,
	armR: 14,
	tilt: 0,
	tuft: 0,
	eyes: 'open',
	look: {x: 0, y: 0},
	mouth: 'smile',
	smear: 0,
	smearDir: 1,
};

/** Point on top of the hair tuft, in Wawan's local coords (feet = 0,0). */
export const TUFT_TOP = {x: 14, y: -338};

const HAIR =
	'M -107 -186 C -114 -262 -44 -292 0 -290 C 44 -292 114 -262 107 -186 ' +
	'C 94 -212 74 -220 54 -208 C 40 -228 14 -232 -6 -212 C -26 -232 -58 -228 -70 -206 ' +
	'C -86 -220 -102 -210 -107 -186 Z';
const TUFT = 'M 0 -286 C -10 -318 18 -346 40 -330 C 26 -332 14 -320 12 -286 Z';
const BODY =
	'M -50 -112 C -60 -82 -62 -52 -56 -34 Q 0 -24 56 -34 C 62 -52 60 -82 50 -112 Q 0 -124 -50 -112 Z';
const HEAD_RX = 104;
const HEAD_RY = 90;
const HEAD_CY = -188;

const starPath = (r: number, ri: number, cx = 0, cy = 0) => {
	let d = '';
	for (let i = 0; i < 10; i++) {
		const a = -Math.PI / 2 + (i * Math.PI) / 5;
		const rr = i % 2 === 0 ? r : ri;
		d += `${i === 0 ? 'M' : 'L'} ${cx + Math.cos(a) * rr} ${cy + Math.sin(a) * rr} `;
	}
	return d + 'Z';
};
export const STAR = starPath;

const Arm: React.FC<{side: 1 | -1; angle: number; p: Palette}> = ({side, angle, p}) => {
	const a = (angle * Math.PI) / 180;
	const sx = side * 46;
	const sy = -100;
	const ex = sx + side * Math.sin(a) * 46;
	const ey = sy + Math.cos(a) * 46;
	return (
		<g>
			<line x1={sx} y1={sy} x2={ex} y2={ey} stroke={p.ink} strokeWidth={30} strokeLinecap="round" />
			<line x1={sx} y1={sy} x2={ex} y2={ey} stroke={p.hoodie} strokeWidth={22} strokeLinecap="round" />
			<circle cx={ex} cy={ey} r={13} fill={p.skin} stroke={p.ink} strokeWidth={4} />
		</g>
	);
};

const Eye: React.FC<{cx: number; pose: WawanPose; p: Palette}> = ({cx, pose, p}) => {
	const lx = cx + pose.look.x * 7;
	const ly = -176 + pose.look.y * 6;
	if (pose.eyes === 'blink')
		return <line x1={cx - 14} y1={-174} x2={cx + 14} y2={-174} stroke={p.ink} strokeWidth={5} strokeLinecap="round" />;
	if (pose.eyes === 'happy')
		return (
			<path d={`M ${cx - 15} ${-170} Q ${cx} ${-192} ${cx + 15} ${-170}`} fill="none" stroke={p.ink} strokeWidth={6} strokeLinecap="round" />
		);
	if (pose.eyes === 'star')
		return (
			<g>
				<path d={starPath(24, 11, lx, ly)} fill={p.star} stroke={p.ink} strokeWidth={4} strokeLinejoin="round" />
				<circle cx={lx - 5} cy={ly - 6} r={4} fill={p.light} />
			</g>
		);
	return (
		<g>
			<ellipse cx={lx} cy={ly} rx={15} ry={21} fill={p.ink} />
			<circle cx={lx + 5} cy={ly - 8} r={6.5} fill="#fff" />
			<circle cx={lx - 5} cy={ly + 8} r={3} fill="#fff" opacity={0.8} />
		</g>
	);
};

const Mouth: React.FC<{m: Mouth; p: Palette}> = ({m, p}) => {
	if (m === 'o') return <ellipse cx={0} cy={-144} rx={8} ry={10} fill={p.ink} />;
	if (m === 'grin')
		return (
			<g>
				<path d="M -18 -152 Q 0 -122 18 -152 Z" fill={p.ink} stroke={p.ink} strokeWidth={3} strokeLinejoin="round" />
				<path d="M -9 -136 Q 0 -130 9 -136 Q 0 -142 -9 -136 Z" fill={p.cheek} />
			</g>
		);
	if (m === 'flat')
		return <line x1={-9} y1={-146} x2={9} y2={-146} stroke={p.ink} strokeWidth={4.5} strokeLinecap="round" />;
	return <path d="M -11 -150 Q 0 -139 11 -150" fill="none" stroke={p.ink} strokeWidth={4.5} strokeLinecap="round" />;
};

/** Simplified silhouette used for smear ghosts. */
const Ghost: React.FC<{p: Palette; dy: number; opacity: number; stretch: number}> = ({p, dy, opacity, stretch}) => (
	<g transform={`translate(0 ${dy}) scale(${1 - 0.15 * stretch} ${1 + 0.25 * stretch})`} opacity={opacity}>
		<ellipse cx={0} cy={HEAD_CY} rx={HEAD_RX} ry={HEAD_RY} fill={p.light} />
		<path d={BODY} fill={p.hoodie} />
	</g>
);

/** Wawan, original chibi. Origin = between his feet on the ground. */
export const Wawan: React.FC<{pose: WawanPose; p: Palette}> = ({pose, p}) => {
	const trail = pose.smear > 0.01;
	return (
		<g transform={`rotate(${pose.tilt}) scale(${pose.sx} ${pose.sy})`}>
			{trail &&
				[1, 2, 3].map((i) => (
					<Ghost key={i} p={p} dy={pose.smearDir * i * 46 * pose.smear} opacity={(0.32 / i) * pose.smear} stretch={pose.smear} />
				))}
			{trail &&
				[-70, -25, 25, 70].map((x, i) => (
					<line
						key={x}
						x1={x}
						x2={x}
						y1={pose.smearDir > 0 ? -60 + i * 8 : -300 - i * 8}
						y2={pose.smearDir > 0 ? 120 * pose.smear + i * 8 : -300 - 150 * pose.smear - i * 8}
						stroke={p.light}
						strokeWidth={6}
						strokeLinecap="round"
						opacity={0.5 * pose.smear}
					/>
				))}
			{/* legs */}
			{[-1, 1].map((s) => (
				<g key={s}>
					<rect x={s * 24 - 13} y={-44} width={26} height={38} rx={11} fill={p.hair} stroke={p.ink} strokeWidth={4} />
					<ellipse cx={s * 26} cy={-6} rx={19} ry={10} fill={p.light} stroke={p.ink} strokeWidth={4} />
				</g>
			))}
			{/* body */}
			<path d={BODY} fill={p.hoodie} stroke={p.ink} strokeWidth={5} strokeLinejoin="round" />
			<path d="M -26 -64 L 26 -64 L 22 -44 L -22 -44 Z" fill={p.hoodieShade} />
			<line x1={-10} y1={-110} x2={-12} y2={-86} stroke={p.light} strokeWidth={4} strokeLinecap="round" />
			<line x1={10} y1={-110} x2={12} y2={-86} stroke={p.light} strokeWidth={4} strokeLinecap="round" />
			{/* head */}
			<ellipse cx={0} cy={HEAD_CY} rx={HEAD_RX} ry={HEAD_RY} fill={p.skin} stroke={p.ink} strokeWidth={5} />
			<g transform={`rotate(${pose.tuft} 6 -286)`}>
				<path d={TUFT} fill={p.hair} stroke={p.ink} strokeWidth={4} strokeLinejoin="round" />
			</g>
			<path d={HAIR} fill={p.hair} stroke={p.ink} strokeWidth={5} strokeLinejoin="round" />
			<ellipse cx={-64} cy={-150} rx={17} ry={9} fill={p.cheek} opacity={0.75} />
			<ellipse cx={64} cy={-150} rx={17} ry={9} fill={p.cheek} opacity={0.75} />
			<Eye cx={-38} pose={pose} p={p} />
			<Eye cx={38} pose={pose} p={p} />
			<Mouth m={pose.mouth} p={p} />
			{/* arms last so raised hands sit in front */}
			<Arm side={-1} angle={pose.armL} p={p} />
			<Arm side={1} angle={pose.armR} p={p} />
		</g>
	);
};
