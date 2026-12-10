import React from 'react';
import {TAU, rand} from './anim';
import {DISPLAY} from './fonts';
import {CONTACT, Frame, described, directed} from './motion';
import {DEFAULT, Palette, TINTA, TINTA_BALIK} from './palette';
import {Stickman} from './Stickman';

type Props = {
	mode: 'described' | 'directed';
	frame: number;
	w: number;
	h: number;
	k: number; // world scale
	id: string;
};

const BAG_W = 70;
export const BAG_X = CONTACT.x + BAG_W / 2 - 2;
const BAG_TOP = -340;
const BAG_BOT = -112;
const PIVOT_Y = -700;

const Bag: React.FC<{fr: Frame; p: Palette; dir: boolean}> = ({fr, p, dir}) => {
	const d = fr.bag.dent;
	const hitY = CONTACT.y;
	const l = BAG_X - BAG_W / 2;
	const r = BAG_X + BAG_W / 2;
	// left side gets pushed in around the foot when dented
	const dl = l + 22 * d;
	const body = dir
		? `M ${l} ${BAG_TOP + 14} Q ${l} ${BAG_TOP} ${BAG_X} ${BAG_TOP} Q ${r} ${BAG_TOP} ${r} ${BAG_TOP + 14}
		   L ${r + 10 * d} ${hitY} L ${r} ${BAG_BOT - 14} Q ${r} ${BAG_BOT} ${BAG_X} ${BAG_BOT} Q ${l} ${BAG_BOT} ${l} ${BAG_BOT - 14}
		   Q ${l} ${hitY + 50} ${dl} ${hitY} Q ${l} ${hitY - 50} ${l} ${BAG_TOP + 14} Z`
		: `M ${l} ${BAG_TOP} L ${r} ${BAG_TOP} L ${r} ${BAG_BOT} L ${l} ${BAG_BOT} Z`;
	return (
		<g transform={`rotate(${-fr.bag.angle} ${BAG_X} ${PIVOT_Y})`}>
			<line x1={BAG_X} y1={PIVOT_Y} x2={BAG_X} y2={BAG_TOP} stroke={p.rope} strokeWidth={dir ? 6 : 3} strokeDasharray={dir ? '14 8' : undefined} />
			<path d={body} fill={p.bag} stroke={dir ? 'none' : '#000'} strokeWidth={2} />
			{dir && (
				<>
					<rect x={l} y={BAG_TOP + 30} width={BAG_W} height={8} fill={p.bagBand} opacity={0.8} />
					<rect x={l} y={BAG_BOT - 38} width={BAG_W} height={8} fill={p.bagBand} opacity={0.8} />
					<rect x={r - 18} y={BAG_TOP + 50} width={7} height={140} rx={3} fill={p.bagBand} opacity={0.18} />
				</>
			)}
		</g>
	);
};

const burst = (n: number, r1: number, r2: number, seed: number) =>
	'M ' +
	Array.from({length: n * 2})
		.map((_, i) => {
			const a = (i / (n * 2)) * TAU + seed;
			const r = i % 2 ? r1 : r2 * (0.7 + 0.3 * rand(i + seed * 10));
			return `${Math.cos(a) * r} ${Math.sin(a) * r}`;
		})
		.join(' L ') +
	' Z';

export const Panel: React.FC<Props> = ({mode, frame, w, h, k, id}) => {
	const dir = mode === 'directed';
	const fr = dir ? directed(frame) : described(frame);
	const p = dir ? (fr.invert ? TINTA_BALIK : TINTA) : DEFAULT;
	const z = k * fr.cam.zoom;
	const world = `translate(${w / 2 + fr.cam.sx} ${h / 2 + fr.cam.sy}) scale(${z}) translate(${-fr.cam.cx} ${-fr.cam.cy})`;
	const r = fr.rig;
	const lift = Math.min(1, -Math.min(r.footF.y, r.footB.y) / 200);
	const imp = fr.impact;

	return (
		<svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{display: 'block'}}>
			<defs>
				<radialGradient id={`${id}-vig`} cx="0.5" cy="0.5" r="0.75">
					<stop offset="0.5" stopColor="#17161C" stopOpacity={0} />
					<stop offset="1" stopColor="#17161C" stopOpacity={0.55} />
				</radialGradient>
			</defs>
			<rect width={w} height={h} fill={p.bg} />

			<g transform={world}>
				{dir && !fr.invert && (
					// paper grain: fixed specks, they ride with the world
					<g opacity={0.5}>
						{Array.from({length: 70}).map((_, i) => (
							<circle key={i} cx={-900 + rand(i) * 1900} cy={-900 + rand(i + 50) * 900} r={1 + rand(i + 9) * 2.2} fill={p.bg2} />
						))}
					</g>
				)}

				{/* floor */}
				<rect x={-3000} y={0} width={6000} height={3000} fill={dir ? p.bg2 : p.ground} />
				{dir && <path d="M -3000 -3 L 3000 -5 L 3000 5 L -3000 3 Z" fill={p.ground} />}
				{dir &&
					[-420, -300, 330, 520].map((x, i) => (
						<rect key={x} x={x} y={14 + i * 9} width={60 + i * 18} height={4} rx={2} fill={p.lineBack} opacity={0.5} />
					))}

				{/* red disc behind the hit: the one place the eye must go */}
				{dir && imp >= 0 && (
					<circle
						cx={CONTACT.x + 6}
						cy={CONTACT.y}
						r={Math.min(1, imp / 3) * 115 + imp * 0.8}
						fill={p.accent}
						opacity={imp < 14 ? 1 : Math.max(0, 1 - (imp - 14) / 8)}
					/>
				)}

				{/* radial speed lines on the hit */}
				{dir && imp >= 0 && imp < 10 && (
					<g transform={`translate(${CONTACT.x} ${CONTACT.y})`} opacity={1 - imp / 10}>
						{Array.from({length: 26}).map((_, i) => {
							const a = (i / 26) * TAU + rand(i) * 0.2;
							const r0 = 190 + rand(i + 3) * 60;
							const r1 = 900;
							const wd = 0.018 + rand(i + 5) * 0.02;
							return (
								<path
									key={i}
									d={`M ${Math.cos(a) * r0} ${Math.sin(a) * r0} L ${Math.cos(a - wd) * r1} ${Math.sin(a - wd) * r1} L ${Math.cos(a + wd) * r1} ${Math.sin(a + wd) * r1} Z`}
									fill={p.line}
								/>
							);
						})}
					</g>
				)}

				{/* horizontal speed lines while he flies in */}
				{dir && fr.speed > 0 &&
					[0, 1, 2, 3, 4].map((i) => {
						const y = r.hip.y - 70 + i * 32 + rand(i) * 10;
						const len = 120 + rand(i + 4) * 140;
						const x = r.hip.x - 90 - rand(i + 8) * 80 - (frame % 4) * 6;
						return <rect key={i} x={x - len} y={y} width={len} height={4} rx={2} fill={p.line} opacity={fr.speed * 0.7} />;
					})}

				<Bag fr={fr} p={p} dir={dir} />

				{/* contact shadow */}
				{dir && <ellipse cx={r.hip.x} cy={2} rx={70 * (1 - lift * 0.6)} ry={9 * (1 - lift * 0.5)} fill={p.line} opacity={0.22 + 0.2 * (1 - lift)} />}

				{fr.dust &&
					[-1, 1].flatMap((s) =>
						[0, 1, 2].map((i) => {
							const t = fr.dust!.t;
							return (
								<circle
									key={`${s}${i}`}
									cx={fr.dust!.x + s * (40 + i * 34) * fr.dust!.size * (0.4 + t * 1.2)}
									cy={-10 - i * 8 - t * 22}
									r={(12 + i * 6) * fr.dust!.size * (0.6 + t)}
									fill={p.lineBack}
									opacity={(1 - t) * 0.4}
								/>
							);
						}),
					)}

				<Stickman
					r={r}
					p={p}
					ex={dir ? {band: fr.band ?? undefined, smear: fr.smear ?? undefined, weight: 13} : {weight: 6, hollowHead: true}}
				/>

				{/* the spark at the contact */}
				{dir && imp >= 0 && imp < 12 && (
					<g transform={`translate(${CONTACT.x + 4} ${CONTACT.y}) scale(${0.6 + Math.min(1, imp / 2) * 0.6 - imp * 0.03})`}>
						<path d={burst(9, 34, 110, 0.4)} fill={fr.invert ? p.accent : p.paper} stroke={p.line} strokeWidth={5} strokeLinejoin="round" />
						<path d={burst(7, 14, 50, 1.1)} fill={p.accent} />
					</g>
				)}

				{/* onomatopoeia */}
				{dir && imp >= 1 && imp < 24 && (
					<g
						transform={`translate(${CONTACT.x + 70} ${CONTACT.y + 105}) rotate(-6) scale(${imp < 3 ? 0.6 + imp * 0.2 : 1.2 - Math.min(0.2, (imp - 3) * 0.04)})`}
						opacity={imp < 18 ? 1 : 1 - (imp - 18) / 6}
					>
						<text
							textAnchor="middle"
							fontFamily={DISPLAY}
							fontWeight={900}
							fontStyle="italic"
							fontSize={46}
							fill={p.paper}
							stroke={p.line}
							strokeWidth={14}
							paintOrder="stroke"
							strokeLinejoin="round"
						>
							BUGH!
						</text>
					</g>
				)}
			</g>

			{dir && <rect width={w} height={h} fill={`url(#${id}-vig)`} opacity={fr.invert ? 0 : 0.45 + 0.45 * fr.moment} />}
		</svg>
	);
};
