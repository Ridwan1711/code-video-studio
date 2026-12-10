import React from 'react';
import {TAU, rand} from './anim';
import {Frame, directed, undirected} from './motion';
import {ASAL, Palette, SENJA} from './palette';
import {STAR, Wawan} from './Wawan';

type Props = {
	mode: 'asal' | 'senja';
	frame: number;
	w: number;
	h: number;
	k: number; // world scale
	gy: number; // where the ground sits on screen when the camera is at rest
	id: string;
};

const HILL =
	'M -1600 40 L -1600 -110 Q -1100 -270 -560 -150 Q -120 -50 380 -180 Q 900 -300 1600 -120 L 1600 40 Z';
const HILL2 = 'M -1600 40 L -1600 -60 Q -900 -150 -200 -70 Q 500 10 1000 -90 Q 1300 -140 1600 -80 L 1600 40 Z';

const Sky: React.FC<{p: Palette; w: number; h: number; id: string; fr: Frame; frame: number; directedMode: boolean}> = ({
	p,
	w,
	h,
	id,
	fr,
	frame,
	directedMode,
}) => {
	if (!directedMode) return <rect width={w} height={h} fill={p.skyTop} />;
	return (
		<g>
			<defs>
				<linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stopColor={p.skyTop} />
					<stop offset="0.55" stopColor={p.skyMid} />
					<stop offset="1" stopColor={p.skyLow} />
				</linearGradient>
			</defs>
			<rect width={w} height={h} fill={`url(#${id}-sky)`} />
			{Array.from({length: 46}).map((_, i) => {
				const x = rand(i) * w;
				const y = rand(i + 99) * h * 0.62 + fr.cam.cy * 30;
				const tw = 0.35 + 0.65 * Math.abs(Math.sin((TAU * frame) / 120 * (1 + (i % 3)) + i));
				return <circle key={i} cx={x} cy={y} r={1.5 + rand(i + 7) * 2.6} fill={p.light} opacity={0.55 * tw} />;
			})}
		</g>
	);
};

export const Panel: React.FC<Props> = ({mode, frame, w, h, k, gy, id}) => {
	const dir = mode === 'senja';
	const p = dir ? SENJA : ASAL;
	const fr = dir ? directed(frame) : undirected(frame);

	// camera: a point in world space that sits at the centre of the panel, plus zoom
	const restCy = -(gy - h / 2) / k;
	const focusCy = -490;
	const cy = restCy + (focusCy - restCy) * fr.cam.cy;
	const z = k * fr.cam.zoom;
	const cam = (par: number) =>
		`translate(${w / 2 + fr.cam.sx * par} ${h / 2 + fr.cam.sy * par}) scale(${k * (1 + (fr.cam.zoom - 1) * par)}) translate(0 ${-(restCy + (cy - restCy) * par)})`;
	const world = `translate(${w / 2 + fr.cam.sx} ${h / 2 + fr.cam.sy}) scale(${z}) translate(0 ${-cy})`;

	const shadowS = 1 - Math.min(1, -fr.y / 420);
	const sparkle = fr.flash >= 0 ? fr.flash / 20 : -1;

	return (
		<svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{display: 'block'}}>
			<defs>
				<radialGradient id={`${id}-glow`}>
					<stop offset="0" stopColor={p.star} stopOpacity={0.55} />
					<stop offset="0.4" stopColor={p.star} stopOpacity={0.16} />
					<stop offset="1" stopColor={p.star} stopOpacity={0} />
				</radialGradient>
				<radialGradient id={`${id}-pool`}>
					<stop offset="0" stopColor={p.light} stopOpacity={0.22} />
					<stop offset="1" stopColor={p.light} stopOpacity={0} />
				</radialGradient>
				<radialGradient id={`${id}-vig`} cx="0.5" cy="0.45" r="0.75">
					<stop offset="0.55" stopColor="#0B0920" stopOpacity={0} />
					<stop offset="1" stopColor="#0B0920" stopOpacity={0.7} />
				</radialGradient>
			</defs>
			<Sky p={p} w={w} h={h} id={id} fr={fr} frame={frame} directedMode={dir} />

			{/* far hills move less than the ground: parallax = depth */}
			<g transform={dir ? cam(0.5) : world}>
				{dir && <path d={HILL} fill={p.hill} opacity={0.85} />}
			</g>

			<g transform={world}>
				{dir && <path d={HILL2} fill={p.skyMid} opacity={0.55} transform="translate(0 4)" />}
				<rect x={-3000} y={0} width={6000} height={3000} fill={p.ground} />
				{dir && (
					<>
						<ellipse cx={0} cy={4} rx={420} ry={70} fill={`url(#${id}-pool)`} />
						{[-520, -330, 260, 470, 610].map((x, i) => (
							<path
								key={x}
								d={`M ${x - 14} 2 Q ${x - 10} -22 ${x - 4} -26 Q ${x - 2} -10 ${x} 2 Q ${x + 4} -30 ${x + 12} -20 Q ${x + 8} -8 ${x + 12} 2 Z`}
								fill={p.hill}
								transform={`rotate(${3 * Math.sin(frame / 14 + i)} ${x} 2)`}
							/>
						))}
						<ellipse cx={0} cy={0} rx={92 * shadowS + 20} ry={14 * shadowS + 4} fill="#0B0920" opacity={0.35 + 0.25 * shadowS} />
					</>
				)}

				{/* the star, and the light that tells your eye where to look */}
				{dir && (
					<circle cx={fr.star.x} cy={fr.star.y} r={240 * fr.star.glow + 120 * fr.moment} fill={`url(#${id}-glow)`} />
				)}

				{fr.dust &&
					[-1, 1].flatMap((s) =>
						[0, 1, 2].map((i) => {
							const t = fr.dust!.t;
							const r = (16 + i * 7) * fr.dust!.size * (0.6 + t);
							return (
								<circle
									key={`${s}${i}`}
									cx={s * (70 + i * 46) * fr.dust!.size * (0.4 + t * 1.2)}
									cy={-12 - i * 10 - t * 24}
									r={r}
									fill={p.light}
									opacity={(1 - t) * 0.55}
								/>
							);
						}),
					)}

				{dir && <circle cx={0} cy={fr.y - 190} r={300} fill={`url(#${id}-pool)`} />}
				<g transform={`translate(0 ${fr.y})`}>
					<Wawan pose={fr.pose} p={p} />
				</g>

				<g transform={`translate(${fr.star.x} ${fr.star.y}) rotate(${fr.star.rot})`}>
					<path
						d={STAR(36, 16)}
						fill={p.star}
						stroke={dir ? '#C98A1E' : 'none'}
						strokeWidth={4}
						strokeLinejoin="round"
					/>
					{dir && <circle cx={-8} cy={-8} r={5} fill={p.light} opacity={0.9} />}
				</g>

				{/* key moment: one flash, sparks */}
				{sparkle >= 0 && (
					<g transform={`translate(${fr.star.x} ${fr.star.y})`}>
						<circle r={40 + sparkle * 260} fill="none" stroke={p.star} strokeWidth={10 * (1 - sparkle)} opacity={1 - sparkle} />
						<circle r={20 + sparkle * 150} fill="none" stroke={p.light} strokeWidth={5 * (1 - sparkle)} opacity={1 - sparkle} />
						{Array.from({length: 8}).map((_, i) => {
							const a = (i / 8) * TAU + 0.3;
							const d = 60 + sparkle * 220;
							return (
								<path
									key={i}
									d={STAR(14 * (1 - sparkle) + 2, 5 * (1 - sparkle) + 1)}
									transform={`translate(${Math.cos(a) * d} ${Math.sin(a) * d})`}
									fill={i % 2 ? p.light : p.star}
									opacity={1 - sparkle * 0.8}
								/>
							);
						})}
					</g>
				)}
			</g>

			{dir && (
				<>
					<rect width={w} height={h} fill={p.star} opacity={fr.flash >= 0 && fr.flash < 3 ? 0.18 : 0} />
					<rect width={w} height={h} fill={`url(#${id}-vig)`} opacity={0.8 + 0.2 * fr.moment} />
				</>
			)}
		</svg>
	);
};
