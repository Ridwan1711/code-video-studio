import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from "remotion";
import { EASE, map, onTwos, prog } from "./anim";
import { AvoidTags, CommentCTA, FocusFrame, FrameStrip, LoopRing, Scrubber, SmearBox, StatCard, Swatches, TagCloud } from "./diagrams";
import type { HeroDef, HeroProps } from "./hero";
import { FONT, LAYOUT, PALETTE } from "./theme";
import { CAPS, Em, ITALIC, Kicker, Pill, Rise, SideWord, Strike, TITLE, TypeOn, Words } from "./type";

/* ------------------------------------------------------------------ script types */

export type Diagram = "palette" | "moment" | "phases" | "smear" | "focus" | "loop" | "avoid" | "none";

export type Chapter = {
  title: string;
  sub?: string;
  diagram: Diagram;
  /** "smear": second sub shown when the clip switches to playing on twos */
  sub2?: string;
  /** "avoid": the struck-through tags */
  avoid?: string[];
  /** "phases": legend words */
  phases?: { anticipation: string; release: string; settle: string };
  /** frames (default script.chapterDur) */
  dur?: number;
};

export type BreakdownScript = {
  hero: HeroDef;
  fps?: number;
  hook: { topTag: string; bottomTag: string; topWord: string; bottomWord: string; line: string; lineEm?: string[]; dur: number };
  claim: { pre: string; strike: string; post: string; yesPre: string; yesEm: string; dur: number };
  chapters: { eyebrow: string; items: Chapter[]; chapterDur: number; introDur: number };
  stat?: {
    label: string;
    badge: string;
    points: number[];
    axis: [string, string];
    value: number;
    decimals?: number;
    suffix?: string;
    unit: string;
    sub: string;
    dur: number;
  };
  studio: {
    line: string; // "Now our studio does it"
    lineEm?: string[];
    directorTag: string; // THE DIRECTOR
    ideaTag: string; // ONE IDEA
    prompt: string; // "a drop of water falling"
    recap: string; // "the full direction"
    crewTag: string; // THE CREW
    crewPre: string; // "builds the"
    crewEm: string; // "film."
    dur: number;
  };
  cta: { ask: string; verb: string; keyword: string; promise: string; promiseBold?: string; dur: number };
  audio?: { music?: string; musicVolume?: number; sfx?: boolean; sfxVolume?: number };
};

/* ------------------------------------------------------------------ layout helpers */

type Sec = { id: string; from: number; dur: number };

export function sections(s: BreakdownScript): Sec[] {
  const out: Sec[] = [];
  let at = 0;
  const push = (id: string, dur: number) => {
    out.push({ id, from: at, dur });
    at += dur;
  };
  push("hook", s.hook.dur);
  push("claim", s.claim.dur);
  push("chapters", s.chapters.introDur + s.chapters.items.reduce((a, c) => a + (c.dur ?? s.chapters.chapterDur), 0));
  if (s.stat) push("stat", s.stat.dur);
  push("studio", s.studio.dur);
  push("cta", s.cta.dur);
  return out;
}

export const breakdownFrames = (s: BreakdownScript) => {
  const all = sections(s);
  const last = all[all.length - 1];
  return last.from + last.dur;
};

/** Places a hero (600 x 900 local box) so that local (0, centerY) lands on (cx, cy). */
const HeroAt: React.FC<{ hero: HeroDef; cx: number; cy: number; scale?: number; opacity?: number } & HeroProps> = ({
  hero,
  cx,
  cy,
  scale = 1,
  opacity = 1,
  ...p
}) => {
  const C = hero.Component;
  return (
    <div
      style={{
        position: "absolute",
        left: cx - 300 * scale,
        top: cy - hero.centerY * scale,
        width: 600 * scale,
        height: 900 * scale,
        opacity,
      }}
    >
      <C {...p} />
    </div>
  );
};

/** global hero clock: the hero never restarts, so hits are predictable for SFX. */
const heroTime = (globalFrame: number, fps: number) => globalFrame / fps;

/* ------------------------------------------------------------------ sections */

const Hook: React.FC<{ s: BreakdownScript; g0: number }> = ({ s, g0 }) => {
  const f = useCurrentFrame();
  const fps = s.fps ?? 30;
  const t = heroTime(g0 + f, fps);
  const h = s.hook;
  const lineAt = Math.round(h.dur * 0.55);
  const exit = prog(f, h.dur - 10, 10, EASE.in);
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 960, transform: `translateY(${-exit * 40}px)` }}>
        <div style={{ position: "absolute", left: 64, top: 120 }}>
          <Kicker text={h.topTag} at={0} />
        </div>
        <div style={{ position: "absolute", left: 40, top: 900 }}>
          <SideWord text={h.topWord} at={6} />
        </div>
        <HeroAt hero={s.hero} cx={600} cy={470} scale={0.78} t={t} />
      </div>
      <div style={{ position: "absolute", left: 64, top: 960, width: 952, height: 2, background: PALETTE.faint, transform: `scaleX(${prog(f, 0, 14)})` }} />
      <div style={{ position: "absolute", left: 0, top: 962, width: 1080, height: 958, transform: `translateY(${exit * 200}px)`, opacity: 1 - exit }}>
        <div style={{ position: "absolute", left: 64, top: 70 }}>
          <Kicker text={h.bottomTag} at={4} dot="#8C8A99" color="#C9C6D6" />
        </div>
        <div style={{ position: "absolute", left: 40, top: 860 }}>
          <SideWord text={h.bottomWord} at={12} color="#8C8A99" />
        </div>
        <HeroAt hero={s.hero} cx={600} cy={430} scale={0.78} t={t} quality="described" />
      </div>
      <div style={{ position: "absolute", left: 200, top: 868, width: 840, opacity: 1 - exit }}>
        <Words text={h.line} at={lineAt} gap={5} emph={h.lineEm} style={{ ...TITLE, fontSize: 78 }} />
      </div>
    </AbsoluteFill>
  );
};

const Claim: React.FC<{ s: BreakdownScript; g0: number }> = ({ s, g0 }) => {
  const f = useCurrentFrame();
  const fps = s.fps ?? 30;
  const c = s.claim;
  const swap = Math.round(c.dur * 0.5);
  const enter = prog(f, 0, 14, EASE.outStrong);
  return (
    <AbsoluteFill>
      <HeroAt hero={s.hero} cx={540} cy={1120 - (1 - enter) * 400} scale={1.05} t={heroTime(g0 + f, fps)} />
      <div style={{ position: "absolute", left: 64, top: LAYOUT.headerTop, width: 960 }}>
        <Rise at={4} out={swap - 4}>
          <div style={{ ...TITLE, fontSize: 104 }}>
            {c.pre} <Strike at={Math.round(swap * 0.55)}>{c.strike}</Strike>
            {c.post}
          </div>
        </Rise>
      </div>
      <div style={{ position: "absolute", left: 64, top: LAYOUT.headerTop, width: 960 }}>
        <Rise at={swap + 2}>
          <div style={{ ...TITLE, fontSize: 104 }}>
            {c.yesPre} <Em>{c.yesEm}</Em>
          </div>
        </Rise>
      </div>
    </AbsoluteFill>
  );
};

const Chapters: React.FC<{ s: BreakdownScript; g0: number }> = ({ s, g0 }) => {
  const f = useCurrentFrame();
  const fps = s.fps ?? 30;
  const H = s.hero;
  const { items, chapterDur, introDur, eyebrow } = s.chapters;
  // which chapter are we in?
  let start = introDur;
  let idx = -1;
  let local = f;
  const starts: number[] = [];
  items.forEach((c, i) => {
    starts.push(start);
    const d = c.dur ?? chapterDur;
    if (f >= start && f < start + d) {
      idx = i;
      local = f - start;
    }
    start += d;
  });
  const ch = idx >= 0 ? items[idx] : undefined;
  const d = ch ? ch.dur ?? chapterDur : introDur;
  const gl = g0 + f;
  let t = heroTime(gl, fps);
  let cx = 540;
  let cy = 1080;
  let scale = 1.12;
  let forceSmear = false;
  const half = Math.round(d * 0.45);
  const ease = prog(local, 0, 12, EASE.inOut);
  if (ch?.diagram === "palette") cx = 540 - 90 * ease;
  if (ch?.diagram === "avoid") cx = 540 - 170 * ease;
  if (ch?.diagram === "focus") scale = 1.12 - 0.2 * ease;
  if (ch?.diagram === "smear") {
    scale = 1.12 + 0.18 * ease;
    if (local < half) forceSmear = true;
    else t = heroTime(g0 + starts[idx] + onTwos(local), fps);
  }
  const cyHero = cy;
  const heroCenter = cyHero; // centerY of hero lands at cyHero
  const total = items.length;
  const counter = idx >= 0 ? `${String(idx + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}` : "";
  // eyebrow: big on the intro, then it shrinks into the corner
  const eb = prog(f, introDur - 8, 12, EASE.inOut);
  return (
    <AbsoluteFill>
      <HeroAt hero={H} cx={cx} cy={cyHero} scale={scale} t={t} forceSmear={forceSmear} />
      {/* header */}
      <div
        style={{
          position: "absolute",
          left: 64,
          top: LAYOUT.headerTop - 70 + (1 - eb) * 40,
          ...ITALIC,
          fontSize: 92 - 42 * eb,
          transformOrigin: "left top",
        }}
      >
        <Rise at={0}>{eyebrow}</Rise>
      </div>
      {idx >= 0 && (
        <div style={{ position: "absolute", right: 64, top: LAYOUT.headerTop - 58, ...CAPS, fontSize: 24, letterSpacing: "0.14em" }}>
          <b>{counter.slice(0, 2)}</b>
          <span style={{ color: PALETTE.dim }}>{counter.slice(2)}</span>
        </div>
      )}
      {items.map((c, i) => {
        const st = starts[i];
        const dd = c.dur ?? chapterDur;
        return (
          <div key={i} style={{ position: "absolute", left: 64, top: LAYOUT.headerTop, width: 960 }}>
            <Rise at={st} out={i < items.length - 1 ? st + dd - 5 : undefined} dur={9}>
              <div style={{ ...TITLE, fontSize: 112 }}>{c.title}</div>
            </Rise>
            {c.sub && (
              <Rise at={st + 12} out={c.sub2 ? st + Math.round(dd * 0.45) : st + dd - 5} dur={9}>
                <div style={{ ...ITALIC, fontSize: 64, marginTop: 8 }}>{c.sub}</div>
              </Rise>
            )}
            {c.sub2 && (
              <div style={{ position: "absolute", left: 0, top: 112 }}>
                <Rise at={st + Math.round(dd * 0.45) + 9} out={st + dd - 5} dur={9}>
                  <div style={{ ...ITALIC, fontSize: 64, marginTop: 8 }}>{c.sub2}</div>
                </Rise>
              </div>
            )}
          </div>
        );
      })}
      {/* diagram for the current chapter, local time */}
      {ch && (
        <Sequence from={starts[idx]} durationInFrames={d} layout="none">
          <ChapterDiagram ch={ch} hero={H} heroT={t} cx={cx} cy={heroCenter} scale={scale} d={d} half={half} />
        </Sequence>
      )}
    </AbsoluteFill>
  );
};

const ChapterDiagram: React.FC<{ ch: Chapter; hero: HeroDef; heroT: number; cx: number; cy: number; scale: number; d: number; half: number }> = ({
  ch,
  hero,
  heroT,
  cx,
  cy,
  scale,
  d,
  half,
}) => {
  const f = useCurrentFrame();
  const out = 1 - prog(f, d - 7, 7, EASE.in);
  const wrap = (el: React.ReactNode) => <div style={{ position: "absolute", inset: 0, opacity: out }}>{el}</div>;
  switch (ch.diagram) {
    case "palette":
      return wrap(<Swatches colors={hero.swatches} at={10} />);
    case "moment":
      return wrap(<Scrubber hero={hero} heroT={heroT} at={6} y={1610} />);
    case "phases":
      return wrap(<Scrubber hero={hero} heroT={heroT} at={6} mode="phases" labels={ch.phases} y={1610} />);
    case "smear": {
      const [bx, by, bw, bh] = hero.smearBox;
      const left = cx - 300 * scale + (bx + 300) * scale;
      const top = cy - hero.centerY * scale + by * scale;
      return wrap(
        <>
          {f < half && <SmearBox at={6} x={left} y={top} w={bw * scale} h={bh * scale} />}
          {f >= half && <FrameStrip at={half + 2} y={1640} />}
        </>,
      );
    }
    case "focus":
      return wrap(<FocusFrame at={4} cx={cx} cy={cy} w={620} h={900} />);
    case "loop":
      return wrap(<LoopRing at={4} cx={cx} cy={cy} r={430} period={hero.period} />);
    case "avoid":
      return wrap(<AvoidTags items={ch.avoid ?? []} at={10} x={600} y={940} from={[cx + 80, cy - 40]} />);
    default:
      return null;
  }
};

const Stat: React.FC<{ s: BreakdownScript }> = ({ s }) => {
  const st = s.stat!;
  const dec = st.decimals ?? 0;
  const fmt = (v: number) =>
    v.toLocaleString("id-ID", { minimumFractionDigits: dec, maximumFractionDigits: dec }) + (st.suffix ?? "");
  return (
    <AbsoluteFill>
      <StatCard at={0} label={st.label} badge={st.badge} points={st.points} axis={st.axis} value={st.value} format={fmt} unit={st.unit} sub={st.sub} dur={Math.round(st.dur * 0.6)} />
    </AbsoluteFill>
  );
};

const Studio: React.FC<{ s: BreakdownScript; g0: number }> = ({ s, g0 }) => {
  const f = useCurrentFrame();
  const fps = s.fps ?? 30;
  const st = s.studio;
  const q = st.dur / 4;
  const [a, b, c] = [Math.round(q), Math.round(q * 2), Math.round(q * 3)];
  const big = prog(f, c, 14, EASE.outStrong);
  return (
    <AbsoluteFill>
      <HeroAt hero={s.hero} cx={540} cy={1150 - big * 40} scale={1 + 0.35 * big} t={heroTime(g0 + f, fps)} />
      {/* 1: "now our studio does it" */}
      <div style={{ position: "absolute", left: 64, top: LAYOUT.headerTop, width: 960 }}>
        {f < a + 8 && (
          <div style={{ opacity: 1 - prog(f, a, 8) }}>
            <Words text={st.line} at={2} gap={4} emph={st.lineEm} style={{ ...TITLE, fontSize: 96 }} />
          </div>
        )}
      </div>
      {/* 2: director + one idea prompt */}
      {f >= a && f < c && (
        <div style={{ position: "absolute", left: 0, top: LAYOUT.headerTop - 60, width: 1080, display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
          <Pill text={st.directorTag} at={a} />
          {f < b && (
            <>
              <div style={{ ...CAPS, fontSize: 18, color: PALETTE.dim, opacity: prog(f, a + 8, 8) }}>{st.ideaTag}</div>
              <div
                style={{
                  ...ITALIC,
                  color: "#2a2830",
                  background: "#BDBAC6",
                  fontSize: 50,
                  padding: "6px 34px 10px",
                  borderRadius: 999,
                  opacity: prog(f, a + 10, 8),
                }}
              >
                <TypeOn text={`“${st.prompt}”`} at={a + 10} cps={30} />
              </div>
            </>
          )}
          {f >= b && (
            <div style={{ ...ITALIC, fontSize: 92, marginTop: 10 }}>
              <Rise at={b}>{st.recap}</Rise>
            </div>
          )}
        </div>
      )}
      {f >= b && f < c && <TagCloud items={s.chapters.items.map((x) => x.title)} at={b + 6} cy={640} gap={3} />}
      {/* 4: the crew builds the film */}
      {f >= c && (
        <div style={{ position: "absolute", left: 0, top: LAYOUT.headerTop - 60, width: 1080, display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
          <Pill text={st.crewTag} at={c} />
          <div style={{ ...TITLE, fontSize: 104 }}>
            <Rise at={c + 4}>
              {st.crewPre} <Em>{st.crewEm}</Em>
            </Rise>
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};

const Cta: React.FC<{ s: BreakdownScript; g0: number }> = ({ s, g0 }) => {
  const f = useCurrentFrame();
  const fps = s.fps ?? 30;
  const c = s.cta;
  const enter = prog(f, 0, 14, EASE.outStrong);
  return (
    <AbsoluteFill>
      <HeroAt hero={s.hero} cx={540} cy={1440 + (1 - enter) * -300} scale={0.82} t={heroTime(g0 + f, fps)} />
      <CommentCTA at={4} ask={c.ask} verb={c.verb} keyword={c.keyword} promise={c.promise} promiseBold={c.promiseBold} />
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ audio */

type Cue = { at: number; name: string; vol: number };

export function sfxCues(s: BreakdownScript): Cue[] {
  const fps = s.fps ?? 30;
  const secs = sections(s);
  const get = (id: string) => secs.find((x) => x.id === id);
  const cues: Cue[] = [];
  secs.forEach((x, i) => i > 0 && cues.push({ at: x.from, name: "whoosh", vol: 0.5 }));
  const chs = get("chapters")!;
  let st = chs.from + s.chapters.introDur;
  const smearRanges: [number, number][] = [];
  s.chapters.items.forEach((c) => {
    const d = c.dur ?? s.chapters.chapterDur;
    cues.push({ at: st, name: "swish", vol: 0.45 });
    if (c.diagram === "palette") s.hero.swatches.forEach((_, i) => cues.push({ at: st + 10 + i * 4, name: "pop", vol: 0.35 }));
    if (c.diagram === "avoid") (c.avoid ?? []).forEach((_, i) => cues.push({ at: st + 16 + i * 8, name: "pop", vol: 0.4 }));
    if (c.diagram === "smear") {
      smearRanges.push([st, st + Math.round(d * 0.45)]);
      cues.push({ at: st + 6, name: "stamp", vol: 0.35 });
    }
    if (c.diagram === "loop") cues.push({ at: st + 4, name: "slide_up", vol: 0.35 });
    st += d;
  });
  // hero hits on the global clock (skip frozen smear frames)
  const total = breakdownFrames(s);
  for (let k = 0; ; k++) {
    const at = Math.round((s.hero.moment + k * s.hero.period) * fps);
    if (at >= total) break;
    if (smearRanges.some(([a, b]) => at >= a && at < b)) continue;
    cues.push({ at, name: "thud", vol: 0.32 });
  }
  if (s.stat) cues.push({ at: get("stat")!.from + Math.round(s.stat.dur * 0.6), name: "ding", vol: 0.5 });
  const stu = get("studio")!;
  const q = Math.round(s.studio.dur / 4);
  s.chapters.items.forEach((_, i) => cues.push({ at: stu.from + q * 2 + 6 + i * 3, name: "pop", vol: 0.25 }));
  const cta = get("cta")!;
  cues.push({ at: cta.from + 20, name: "pop", vol: 0.5 });
  for (let i = 0; i < s.cta.keyword.length; i++) cues.push({ at: cta.from + 28 + i * 2, name: "tick", vol: 0.35 });
  return cues;
}

/* ------------------------------------------------------------------ composition */

export const Breakdown: React.FC<{ script: BreakdownScript }> = ({ script: s }) => {
  const secs = sections(s);
  const audio = s.audio ?? {};
  const total = breakdownFrames(s);
  return (
    <AbsoluteFill style={{ background: PALETTE.bg, fontFamily: FONT.ui }}>
      {secs.map((x) => (
        <Sequence key={x.id} from={x.from} durationInFrames={x.dur}>
          {x.id === "hook" && <Hook s={s} g0={x.from} />}
          {x.id === "claim" && <Claim s={s} g0={x.from} />}
          {x.id === "chapters" && <Chapters s={s} g0={x.from} />}
          {x.id === "stat" && <Stat s={s} />}
          {x.id === "studio" && <Studio s={s} g0={x.from} />}
          {x.id === "cta" && <Cta s={s} g0={x.from} />}
        </Sequence>
      ))}
      <Vignette />
      {audio.music && (
        <Audio
          src={staticFile(audio.music)}
          loop
          volume={(f) => (audio.musicVolume ?? 0.5) * map(f, [0, 10, total - 30, total], [0, 1, 1, 0])}
        />
      )}
      {audio.sfx !== false &&
        sfxCues(s).map((c, i) => (
          <Sequence key={i} from={c.at} durationInFrames={45} layout="none">
            <Audio src={staticFile(`sfx/${c.name}.wav`)} volume={c.vol * (audio.sfxVolume ?? 1)} />
          </Sequence>
        ))}
    </AbsoluteFill>
  );
};

const Vignette: React.FC = () => (
  <AbsoluteFill style={{ pointerEvents: "none", background: "radial-gradient(ellipse at 50% 45%, transparent 55%, rgba(0,0,0,0.55) 100%)" }} />
);
