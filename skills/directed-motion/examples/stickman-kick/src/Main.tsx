import React from 'react';
import {AbsoluteFill, Easing, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {DISPLAY, MONO, loadFonts} from './fonts';
import {CYCLE, directed} from './motion';
import {Panel} from './Panel';
import {DEFAULT, SWATCHES, TINTA} from './palette';
import {Stickman} from './Stickman';

loadFonts();

const TITLE = 75;
const CHAPTERS = [
	{
		title: 'Palet',
		bad: 'warna default, semuanya teriak bareng',
		good: 'kertas + tinta, merah cuma buat benturan',
		range: [0, 120],
	},
	{
		title: 'Antisipasi',
		bad: 'langsung terbang dari posisi diem',
		good: 'jongkok, tangan ditarik ke belakang dulu',
		range: [20, 46],
	},
	{
		title: 'Smear, on twos',
		bad: 'tween licin, kakinya kayak jarum jam',
		good: 'pose tiap 2 frame + smear di kaki',
		range: [40, 58],
	},
	{
		title: 'Satu momen kunci',
		bad: 'kaki nyentuh samsak, lewat gitu aja',
		good: 'hit-stop 6 frame + impact frame kebalik',
		range: [54, 72],
	},
	{
		title: 'Kamera & mata',
		bad: 'kamera diem, mata bingung lihat mana',
		good: 'kamera nyodok ke benturan, getar dikit',
		range: [40, 96],
	},
	{
		title: 'Follow-through & loop',
		bad: 'samsak kaku, balik ke awal sambil ngesot',
		good: 'ikat kepala & samsak ngayun, loop nyambung',
		range: [56, 120],
	},
];
const COMPARE = CHAPTERS.length * CYCLE;
const FINALE = 2 * CYCLE;
const XFADE = 15;
const OVER = 10;
const FIN_AT = TITLE - OVER + COMPARE - XFADE;
export const TOTAL = FIN_AT + FINALE;

const INK = TINTA.line;
const PANEL_H = 880;
const BAND_H = 160;

const Pill: React.FC<{text: string; bg: string; fg: string}> = ({text, bg, fg}) => (
	<div style={{display: 'inline-block', background: bg, color: fg, fontFamily: MONO, fontWeight: 700, fontSize: 30, letterSpacing: 3, padding: '10px 20px', borderRadius: 999}}>
		{text}
	</div>
);

/* ---------- title ---------- */
const Title: React.FC = () => {
	const f = useCurrentFrame();
	const {fps} = useVideoConfig();
	const pop = spring({frame: f - 4, fps, config: {damping: 10, stiffness: 150}});
	const fr = directed(f % 24);
	const txt = (d: number) => ({
		opacity: interpolate(f, [d, d + 10], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}),
		transform: `translateY(${interpolate(f, [d, d + 14], [30, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)})}px)`,
	});
	return (
		<AbsoluteFill style={{background: TINTA.bg}}>
			<div style={{position: 'absolute', top: 250, width: '100%', textAlign: 'center'}}>
				<div style={{...txt(8), fontFamily: MONO, fontSize: 32, letterSpacing: 6, color: TINTA.accent}}>REMOTION × DIRECTED</div>
				<div style={{...txt(14), fontFamily: DISPLAY, fontWeight: 900, fontSize: 196, color: INK, lineHeight: 1.05, marginTop: 20}}>Stickman</div>
				<div style={{...txt(22), fontFamily: DISPLAY, fontWeight: 600, fontSize: 52, color: INK}}>
					described vs <span style={{color: TINTA.accent}}>directed</span>
				</div>
				<div style={{...txt(30), fontFamily: MONO, fontSize: 30, color: TINTA.lineBack, marginTop: 34}}>prompt: "stickman nendang samsak"</div>
			</div>
			<svg width={1080} height={1920} style={{position: 'absolute'}}>
				<rect x={0} y={1500} width={1080} height={420} fill={TINTA.bg2} />
				<rect x={0} y={1496} width={1080} height={9} fill={INK} />
				<ellipse cx={540} cy={1502} rx={150 * pop} ry={18} fill={INK} opacity={0.25} />
				<g transform={`translate(${540 + 70 * 2.6} 1500) scale(${2.6 * Math.min(1, pop)})`}>
					<Stickman r={fr.rig} p={TINTA} ex={{band: fr.band ?? undefined, weight: 13}} />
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
	const hi = (on: boolean) => ({opacity: on ? 1 : 0.5, transform: `scale(${on ? 1 : 0.96})`, transformOrigin: 'left center'});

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
				color: ok ? TINTA.paper : '#111',
				background: ok ? 'rgba(23,22,28,0.85)' : 'rgba(255,255,255,0.85)',
				borderLeft: `10px solid ${ok ? TINTA.accent : '#FF0000'}`,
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
				<div key={col} style={{width: 52, height: 52, borderRadius: 12, background: col, border: '3px solid rgba(23,22,28,0.35)'}} />
			))}
		</div>
	);
	const counter = (txt: string, dark: boolean) => (
		<div style={{position: 'absolute', right: 36, top: 36, fontFamily: MONO, fontWeight: 700, fontSize: 30, color: dark ? INK : '#222', background: dark ? 'rgba(255,248,236,0.92)' : 'rgba(255,255,255,0.92)', padding: '8px 16px', borderRadius: 10, opacity: inT}}>{txt}</div>
	);
	const poseFrame = cf - (cf % 2);

	return (
		<AbsoluteFill style={{background: INK}}>
			<div style={{position: 'absolute', top: 0, height: PANEL_H, width: 1080, overflow: 'hidden'}}>
				<Panel mode="described" frame={cf} w={1080} h={PANEL_H} k={2} id="a" />
				<div style={{position: 'absolute', left: 36, top: 36}}>
					<Pill text="DESCRIBED" bg="#FFFFFF" fg="#111" />
				</div>
				{ch === 0 && swatch([DEFAULT.bg, DEFAULT.ground, DEFAULT.line, DEFAULT.bag, DEFAULT.accent])}
				{ch === 2 && counter(`frame ${String(cf).padStart(3, '0')} · tiap frame`, false)}
				{note(c.bad, false)}
			</div>

			<div style={{position: 'absolute', top: PANEL_H, height: BAND_H, width: 1080, display: 'flex', alignItems: 'center', padding: '0 44px', boxSizing: 'border-box', gap: 30}}>
				<div style={{fontFamily: MONO, fontWeight: 700, fontSize: 72, color: TINTA.accent}}>{String(ch + 1).padStart(2, '0')}</div>
				<div style={{flex: 1, opacity: inT, transform: `translateX(${(1 - inT) * 30}px)`}}>
					<div style={{fontFamily: DISPLAY, fontWeight: 900, fontSize: 62, color: TINTA.bg, lineHeight: 1}}>{c.title}</div>
					<div style={{display: 'flex', gap: 10, marginTop: 16}}>
						{CHAPTERS.map((_, i) => (
							<div key={i} style={{width: i === ch ? 56 : 20, height: 8, borderRadius: 4, background: i <= ch ? TINTA.accent : 'rgba(239,230,212,0.25)'}} />
						))}
					</div>
				</div>
				<div style={{fontFamily: MONO, fontSize: 24, color: TINTA.bg, opacity: 0.55, textAlign: 'right', lineHeight: 1.4}}>
					aksi sama
					<br />
					timing sama
				</div>
			</div>

			<div style={{position: 'absolute', top: PANEL_H + BAND_H, height: PANEL_H, width: 1080, overflow: 'hidden'}}>
				<Panel mode="directed" frame={cf} w={1080} h={PANEL_H} k={2} id="b" />
				<div style={{position: 'absolute', left: 36, top: 36}}>
					<Pill text="DIRECTED" bg={TINTA.accent} fg={TINTA.paper} />
				</div>
				{ch === 0 && swatch(SWATCHES)}
				{ch === 2 && counter(`pose ${String(poseFrame).padStart(3, '0')} · on twos`, true)}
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
			<Panel mode="directed" frame={f} w={1080} h={1920} k={2.5} id="fin" />
			<div style={{position: 'absolute', top: 110, left: 60, padding: '34px 44px', borderRadius: 28, background: 'rgba(23,22,28,0.88)', opacity: list}}>
				<div style={{fontFamily: MONO, fontWeight: 700, fontSize: 30, letterSpacing: 5, color: TINTA.accent, marginBottom: 22}}>YANG DIHINDARI</div>
				{AVOID.map((a, i) => {
					const t = interpolate(f, [30 + i * 12, 42 + i * 12], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
					const strike = interpolate(f, [48 + i * 12, 60 + i * 12], [0, 100], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
					return (
						<div key={a} style={{position: 'relative', width: 'fit-content', whiteSpace: 'nowrap', fontFamily: DISPLAY, fontWeight: 700, fontSize: 50, color: TINTA.bg, opacity: t, marginBottom: 14}}>
							{a}
							<div style={{position: 'absolute', left: 0, top: '54%', height: 6, width: `${strike}%`, background: TINTA.accent, borderRadius: 3}} />
						</div>
					);
				})}
			</div>
			<div style={{position: 'absolute', top: 110, left: 60, right: 60, padding: '40px 0 36px', borderRadius: 28, background: 'rgba(255,248,236,0.94)', boxShadow: '0 10px 0 rgba(23,22,28,0.9)', textAlign: 'center', opacity: end, transform: `translateY(${(1 - end) * 24}px)`}}>
				<div style={{fontFamily: DISPLAY, fontWeight: 900, fontSize: 170, color: INK, lineHeight: 1}}>Stickman.</div>
				<div style={{fontFamily: DISPLAY, fontWeight: 600, fontSize: 50, color: INK, marginTop: 18}}>
					<span style={{color: TINTA.accent}}>diarahkan</span>, bukan cuma dideskripsiin.
				</div>
				<div style={{fontFamily: MONO, fontSize: 26, color: INK, opacity: 0.6, marginTop: 26, letterSpacing: 2}}>Remotion · React · SVG · 1080×1920 · 30fps</div>
			</div>
		</AbsoluteFill>
	);
};

export const Main: React.FC = () => {
	const f = useCurrentFrame();
	const titleOut = interpolate(f, [TITLE - OVER, TITLE], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
	return (
		<AbsoluteFill style={{background: INK}}>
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
