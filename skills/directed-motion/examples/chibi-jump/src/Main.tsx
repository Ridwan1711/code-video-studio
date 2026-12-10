import React from 'react';
import {AbsoluteFill, Easing, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {DISPLAY, MONO, loadFonts} from './fonts';
import {CYCLE} from './motion';
import {Panel} from './Panel';
import {ASAL, SENJA, SWATCHES} from './palette';
import {IDLE_POSE, Wawan} from './Wawan';

loadFonts();

const TITLE = 75;
const CHAPTERS = [
	{
		title: 'Palet',
		bad: 'warna default: merah, kuning, hijau, abu',
		good: '5 warna senja, kuning cuma buat bintang',
		range: [0, 120],
	},
	{
		title: 'Antisipasi',
		bad: 'langsung melayang, nggak ada ancang-ancang',
		good: 'jongkok dulu, tenaganya kebaca',
		range: [18, 38],
	},
	{
		title: 'Squash & stretch',
		bad: 'kaku kayak kardus',
		good: 'melar pas loncat, gepeng pas mendarat',
		range: [30, 112],
	},
	{
		title: 'Smear, on twos',
		bad: 'tween licin, nggak ada tekanan',
		good: 'pose ganti tiap 2 frame + jejak smear',
		range: [34, 90],
	},
	{
		title: 'Satu momen kunci',
		bad: 'puncak lompatan lewat gitu aja',
		good: 'puncak ditahan: flash, mata bintang',
		range: [54, 80],
	},
	{
		title: 'Kamera & loop',
		bad: 'kamera diem, bintangnya nongol tiba-tiba',
		good: 'kamera dorong ke momen, loop nyambung',
		range: [0, 120],
	},
];
const COMPARE = CHAPTERS.length * CYCLE;
const FINALE = 2 * CYCLE;
const XFADE = 15;
const OVER = 10; // title fades over the first frames of the comparison
const FIN_AT = TITLE - OVER + COMPARE - XFADE;
export const TOTAL = FIN_AT + FINALE;

const NIGHT = '#14122A';
const PANEL_H = 880;
const BAND_H = 160;

const Pill: React.FC<{text: string; bg: string; fg: string}> = ({text, bg, fg}) => (
	<div
		style={{
			display: 'inline-block',
			background: bg,
			color: fg,
			fontFamily: MONO,
			fontWeight: 700,
			fontSize: 30,
			letterSpacing: 3,
			padding: '10px 20px',
			borderRadius: 999,
		}}
	>
		{text}
	</div>
);

/* ---------- title ---------- */
const Title: React.FC = () => {
	const f = useCurrentFrame();
	const {fps} = useVideoConfig();
	const pop = spring({frame: f - 6, fps, config: {damping: 9, stiffness: 140}});
	const squash = 1 + (1 - pop) * 0.4;
	const pose = {
		...IDLE_POSE,
		sx: 1 / Math.sqrt(squash),
		sy: squash > 1 ? pop : 1,
		armR: 14 + 120 * interpolate(f, [24, 34, 60, 70], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}) + 18 * Math.sin(f / 2.5) * (f > 34 && f < 60 ? 1 : 0),
		eyes: f > 40 && f < 44 ? ('blink' as const) : ('open' as const),
		mouth: f > 24 ? ('grin' as const) : ('smile' as const),
	};
	const txt = (d: number) => ({
		opacity: interpolate(f, [d, d + 10], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}),
		transform: `translateY(${interpolate(f, [d, d + 14], [30, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)})}px)`,
	});
	return (
		<AbsoluteFill style={{background: `linear-gradient(${SENJA.skyTop}, ${SENJA.skyMid} 70%, ${SENJA.skyLow})`}}>
			<div style={{position: 'absolute', top: 260, width: '100%', textAlign: 'center'}}>
				<div style={{...txt(10), fontFamily: MONO, fontSize: 32, letterSpacing: 6, color: SENJA.star}}>REMOTION × DIRECTED</div>
				<div style={{...txt(16), fontFamily: DISPLAY, fontWeight: 900, fontSize: 200, color: SENJA.light, lineHeight: 1.05, marginTop: 20}}>
					Si Wawan
				</div>
				<div style={{...txt(24), fontFamily: DISPLAY, fontWeight: 600, fontSize: 52, color: SENJA.light, opacity: 0.85}}>
					digerakin doang vs <span style={{color: SENJA.star}}>diarahkan</span>
				</div>
			</div>
			<svg width={1080} height={1920} style={{position: 'absolute'}}>
				<ellipse cx={540} cy={1420} rx={170 * pop} ry={24} fill="#0B0920" opacity={0.35} />
				<g transform={`translate(540 1420) scale(${1.9 * Math.min(1, pop * 1.2)})`}>
					<Wawan pose={pose} p={SENJA} />
				</g>
			</svg>
		</AbsoluteFill>
	);
};

/* ---------- side by side ---------- */
const Compare: React.FC = () => {
	const f = useCurrentFrame();
	const ch = Math.min(CHAPTERS.length - 1, Math.floor(f / CYCLE));
	const cf = f % CYCLE;
	const c = CHAPTERS[ch];
	const active = cf >= c.range[0] && cf < c.range[1];
	const inT = Easing.out(Easing.cubic)(Math.min(1, cf / 12));
	const hi = (on: boolean) => ({
		opacity: on ? 1 : 0.5,
		transform: `scale(${on ? 1 : 0.96})`,
		transformOrigin: 'left center',
	});

	const note = (txt: string, ok: boolean) => (
		<div
			style={{
				position: 'absolute',
				left: 40,
				right: 40,
				bottom: 34,
				...hi(active),
				fontFamily: DISPLAY,
				fontWeight: 700,
				fontSize: 40,
				color: ok ? SENJA.light : '#111',
				background: ok ? 'rgba(20,18,42,0.72)' : 'rgba(255,255,255,0.82)',
				borderLeft: `10px solid ${ok ? SENJA.star : '#FF0000'}`,
				padding: '14px 22px',
				borderRadius: 14,
			}}
		>
			<span style={{fontFamily: MONO, marginRight: 14}}>{ok ? '✓' : '✕'}</span>
			{txt}
		</div>
	);

	const swatch = (cols: string[]) => (
		<div style={{position: 'absolute', right: 36, top: 36, display: 'flex', gap: 10, opacity: inT}}>
			{cols.map((col) => (
				<div key={col} style={{width: 52, height: 52, borderRadius: 12, background: col, border: '3px solid rgba(255,255,255,0.55)'}} />
			))}
		</div>
	);

	const counter = (txt: string, light: boolean) => (
		<div style={{position: 'absolute', right: 36, top: 40, fontFamily: MONO, fontWeight: 700, fontSize: 30, color: light ? SENJA.light : '#222', opacity: inT}}>
			{txt}
		</div>
	);
	const poseFrame = cf >= 20 && cf <= 112 ? cf - (cf % 2) : cf;

	return (
		<AbsoluteFill style={{background: NIGHT}}>
			<div style={{position: 'absolute', top: 0, height: PANEL_H, width: 1080, overflow: 'hidden'}}>
				<Panel mode="asal" frame={cf} w={1080} h={PANEL_H} k={1} gy={690} id="a" />
				<div style={{position: 'absolute', left: 36, top: 36}}>
					<Pill text="TANPA DIRECTED" bg="#FFFFFF" fg="#111" />
				</div>
				{ch === 0 && swatch([ASAL.hoodie, ASAL.star, ASAL.ground, ASAL.skyTop, ASAL.hair])}
				{ch === 3 && counter(`frame ${String(cf).padStart(3, '0')} · tiap frame`, false)}
				{note(c.bad, false)}
			</div>

			<div style={{position: 'absolute', top: PANEL_H, height: BAND_H, width: 1080, display: 'flex', alignItems: 'center', padding: '0 44px', boxSizing: 'border-box', gap: 30}}>
				<div style={{fontFamily: MONO, fontWeight: 700, fontSize: 72, color: SENJA.star}}>{String(ch + 1).padStart(2, '0')}</div>
				<div style={{flex: 1, opacity: inT, transform: `translateX(${(1 - inT) * 30}px)`}}>
					<div style={{fontFamily: DISPLAY, fontWeight: 900, fontSize: 62, color: SENJA.light, lineHeight: 1}}>{c.title}</div>
					<div style={{display: 'flex', gap: 10, marginTop: 16}}>
						{CHAPTERS.map((_, i) => (
							<div key={i} style={{width: i === ch ? 56 : 20, height: 8, borderRadius: 4, background: i <= ch ? SENJA.star : 'rgba(255,241,220,0.25)'}} />
						))}
					</div>
				</div>
				<div style={{fontFamily: MONO, fontSize: 24, color: SENJA.light, opacity: 0.55, textAlign: 'right', lineHeight: 1.4}}>
					aksi sama
					<br />
					timing sama
				</div>
			</div>

			<div style={{position: 'absolute', top: PANEL_H + BAND_H, height: PANEL_H, width: 1080, overflow: 'hidden'}}>
				<Panel mode="senja" frame={cf} w={1080} h={PANEL_H} k={1} gy={690} id="b" />
				<div style={{position: 'absolute', left: 36, top: 36}}>
					<Pill text="DIRECTED" bg={SENJA.star} fg={SENJA.skyTop} />
				</div>
				{ch === 0 && swatch(SWATCHES)}
				{ch === 3 && counter(`pose ${String(poseFrame).padStart(3, '0')} · on twos`, true)}
				{note(c.good, true)}
			</div>
		</AbsoluteFill>
	);
};

/* ---------- finale ---------- */
const AVOID = ['tween linear tanpa easing', 'gerak tanpa ancang-ancang', 'kamera diem, semua sama penting', 'warna default & loop yang patah'];

const Finale: React.FC = () => {
	const f = useCurrentFrame();
	const fadeIn = interpolate(f, [0, XFADE], [0, 1], {extrapolateRight: 'clamp'});
	const list = interpolate(f, [24, 36, 140, 152], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
	const end = interpolate(f, [156, 172], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
	return (
		<AbsoluteFill style={{opacity: fadeIn}}>
			<Panel mode="senja" frame={f} w={1080} h={1920} k={1.55} gy={1560} id="fin" />
			<div style={{position: 'absolute', top: 110, left: 60, padding: '34px 44px', borderRadius: 28, background: 'rgba(20,18,42,0.78)', opacity: list}}>
				<div style={{fontFamily: MONO, fontWeight: 700, fontSize: 30, letterSpacing: 5, color: SENJA.star, marginBottom: 22}}>YANG DIHINDARI</div>
				{AVOID.map((a, i) => {
					const t = interpolate(f, [30 + i * 12, 42 + i * 12], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
					const strike = interpolate(f, [48 + i * 12, 60 + i * 12], [0, 100], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
					return (
						<div key={a} style={{position: 'relative', width: 'fit-content', whiteSpace: 'nowrap', fontFamily: DISPLAY, fontWeight: 700, fontSize: 50, color: SENJA.light, opacity: t, marginBottom: 14}}>
							{a}
							<div style={{position: 'absolute', left: 0, top: '54%', height: 6, width: `${strike}%`, background: SENJA.hoodie, borderRadius: 3}} />
						</div>
					);
				})}
			</div>
			<div style={{position: 'absolute', top: 150, width: '100%', textAlign: 'center', opacity: end, transform: `translateY(${(1 - end) * 24}px)`}}>
				<div style={{fontFamily: DISPLAY, fontWeight: 900, fontSize: 170, color: SENJA.light, lineHeight: 1}}>Wawan.</div>
				<div style={{fontFamily: DISPLAY, fontWeight: 600, fontSize: 50, color: SENJA.light, marginTop: 18}}>
					<span style={{color: SENJA.star}}>diarahkan</span>, bukan cuma digerakin.
				</div>
				<div style={{fontFamily: MONO, fontSize: 26, color: SENJA.light, opacity: 0.6, marginTop: 26, letterSpacing: 2}}>
					Remotion · React · SVG · 1080×1920 · 30fps
				</div>
			</div>
		</AbsoluteFill>
	);
};

export const Main: React.FC = () => {
	const f = useCurrentFrame();
	const titleOut = interpolate(f, [TITLE - OVER, TITLE], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
	return (
		<AbsoluteFill style={{background: NIGHT}}>
			<Sequence from={TITLE - OVER} durationInFrames={COMPARE}>
				<Compare />
			</Sequence>
			<Sequence durationInFrames={TITLE}>
				<AbsoluteFill style={{opacity: titleOut}}>
					<Title />
				</AbsoluteFill>
			</Sequence>
			<Sequence from={FIN_AT} durationInFrames={FINALE}>
				<Finale />
			</Sequence>
		</AbsoluteFill>
	);
};

