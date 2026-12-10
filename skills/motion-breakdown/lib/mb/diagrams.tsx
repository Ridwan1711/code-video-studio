import React from "react";
import { useCurrentFrame } from "remotion";
import { EASE, clamp01, map, prog, rand } from "./anim";
import type { HeroDef } from "./hero";
import { FONT, PALETTE } from "./theme";
import { CAPS, ITALIC, TITLE, TypeOn } from "./type";

/**
 * Chapter diagrams. Each one explains ONE principle with a small UI overlay on top of the
 * running hero. They are absolutely positioned in the 1080 x 1920 frame.
 */

const abs = (style: React.CSSProperties): React.CSSProperties => ({ position: "absolute", ...style });

/** Palette dots that pop in beside the hero. */
export const Swatches: React.FC<{ colors: string[]; at: number; x?: number; y?: number; size?: number }> = ({
  colors,
  at,
  x = 850,
  y = 760,
  size = 58,
}) => {
  const f = useCurrentFrame();
  return (
    <div style={abs({ left: x, top: y, display: "flex", flexDirection: "column", gap: 22 })}>
      {colors.map((c, i) => {
        const p = prog(f, at + i * 4, 10, EASE.back);
        return (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 16, opacity: clamp01(p * 2) }}>
            <div style={{ width: size, height: size, borderRadius: 99, background: c, transform: `scale(${p})`, boxShadow: `0 0 30px ${c}66` }} />
            <span style={{ ...CAPS, fontSize: 16, color: PALETTE.dim, letterSpacing: "0.12em" }}>{c.replace("#", "")}</span>
          </div>
        );
      })}
    </div>
  );
};

/**
 * Timeline scrubber under the hero. The playhead follows the hero's loop time, the diamond marks
 * "the one moment". mode "phases" paints anticipation / release / settle as coloured bars.
 */
export const Scrubber: React.FC<{
  hero: HeroDef;
  heroT: number;
  at: number;
  mode?: "moment" | "phases";
  y?: number;
  labels?: { anticipation: string; release: string; settle: string };
}> = ({ hero, heroT, at, mode = "moment", y = 1480, labels }) => {
  const f = useCurrentFrame();
  const appear = prog(f, at, 12);
  const x0 = 64;
  const w = 952;
  const T = hero.period;
  const tx = (s: number) => x0 + (s / T) * w;
  const t = ((heroT % T) + T) % T;
  const hit = Math.abs(t - hero.moment) < 0.12;
  const ticks = Math.round(T / 0.1);
  const bar = (range: [number, number], color: string) => {
    const end = Math.min(range[1], Math.max(range[0], t));
    return <div style={abs({ left: tx(range[0]), top: y - 9, width: Math.max(0, tx(end) - tx(range[0])), height: 18, background: color, borderRadius: 3 })} />;
  };
  return (
    <div style={abs({ left: 0, top: 0, width: 1080, height: 1920, opacity: appear })}>
      <div style={abs({ left: x0, top: y, width: w * appear, height: 2, background: PALETTE.faint })} />
      {Array.from({ length: ticks + 1 }).map((_, i) => (
        <div key={i} style={abs({ left: x0 + (i / ticks) * w, top: y - (i % 5 === 0 ? 14 : 7), width: 2, height: i % 5 === 0 ? 14 : 7, background: "#3a3845" })} />
      ))}
      <span style={{ ...CAPS, ...abs({ left: x0, top: y + 22, fontSize: 18, color: PALETTE.dim }) }}>0 S</span>
      <span style={{ ...CAPS, ...abs({ left: x0 + w - 60, top: y + 22, fontSize: 18, color: PALETTE.dim, width: 60, textAlign: "right" }) }}>
        {T.toFixed(1)} S
      </span>
      {mode === "phases" && (
        <>
          {bar(hero.anticipation, PALETTE.accent2)}
          {bar(hero.release, PALETTE.accent)}
          {bar(hero.settle, "#E9E6F0")}
          {labels && (
            <div style={abs({ left: x0, top: y + 70, display: "flex", gap: 34, ...CAPS, fontSize: 19 })}>
              <span style={{ color: PALETTE.accent2 }}>■ {labels.anticipation}</span>
              <span style={{ color: PALETTE.accent }}>■ {labels.release}</span>
              <span style={{ color: "#E9E6F0" }}>■ {labels.settle}</span>
            </div>
          )}
        </>
      )}
      {/* keyframe diamond on the one moment */}
      <div
        style={abs({
          left: tx(hero.moment) - 13,
          top: y - 46,
          width: 26,
          height: 26,
          background: PALETTE.accent,
          transform: `rotate(45deg) scale(${hit ? 1.35 : 1})`,
          boxShadow: hit ? `0 0 24px ${PALETTE.accent}` : "none",
        })}
      />
      {hit && (
        <div
          style={abs({
            left: tx(hero.moment) - 52,
            top: y - 85,
            width: 104,
            height: 104,
            borderRadius: 99,
            border: `3px solid ${PALETTE.accent}`,
            opacity: 0.9,
          })}
        />
      )}
      <span style={{ ...CAPS, ...abs({ left: tx(hero.moment) - 50, top: y + 22, width: 100, textAlign: "center", fontSize: 18, color: PALETTE.accent }) }}>
        {hero.moment.toFixed(1)} S
      </span>
      {/* playhead */}
      <div style={abs({ left: tx(t) - 2, top: y - 30, width: 4, height: 44, background: PALETTE.ink, borderRadius: 2 })} />
    </div>
  );
};

/** Outline box + "❚❚ 1 FRAME" tag around the smear drawing. */
export const SmearBox: React.FC<{ at: number; x: number; y: number; w: number; h: number; label?: string }> = ({ at, x, y, w, h, label = "1 FRAME" }) => {
  const f = useCurrentFrame();
  const p = prog(f, at, 10, EASE.back);
  return (
    <>
      <div
        style={abs({
          left: x,
          top: y,
          width: w,
          height: h,
          border: `4px solid ${PALETTE.accent}`,
          borderRadius: 22,
          transform: `scale(${0.85 + 0.15 * p})`,
          opacity: clamp01(p * 2),
          boxShadow: `0 0 40px ${PALETTE.accent}55, inset 0 0 40px ${PALETTE.accent}33`,
        })}
      />
      <div style={abs({ left: x + w + 22, top: y + 10, opacity: clamp01(p * 2), display: "flex", flexDirection: "column", gap: 10 })}>
        <div style={{ display: "flex", gap: 8 }}>
          <div style={{ width: 9, height: 38, background: PALETTE.ink }} />
          <div style={{ width: 9, height: 38, background: PALETTE.ink }} />
        </div>
        <span style={{ ...CAPS, fontSize: 21 }}>{label}</span>
      </div>
    </>
  );
};

/** Frame strip "1 1 2 2 3 3": shows animation held on twos; the cell under the playhead lights up. */
export const FrameStrip: React.FC<{ at: number; y?: number; cells?: number; hold?: number }> = ({ at, y = 1480, cells = 12, hold = 2 }) => {
  const f = useCurrentFrame();
  const p = prog(f, at, 10);
  const cur = Math.floor((f - at) / 1) % cells;
  const size = 62;
  const gap = 12;
  const x0 = (1080 - (cells * size + (cells - 1) * gap)) / 2;
  return (
    <div style={abs({ left: x0, top: y, display: "flex", gap, opacity: p })}>
      {Array.from({ length: cells }).map((_, i) => {
        const on = Math.floor(cur / hold) === Math.floor(i / hold);
        return (
          <div
            key={i}
            style={{
              width: size,
              height: size,
              borderRadius: 8,
              border: `3px solid ${PALETTE.accent}`,
              background: on ? PALETTE.accent : "transparent",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              ...CAPS,
              letterSpacing: 0,
              fontSize: 22,
              color: on ? PALETTE.ink : PALETTE.accent,
            }}
          >
            {Math.floor(i / hold) + 1}
          </div>
        );
      })}
    </div>
  );
};

/** Dot grid + corner brackets: "where the eye goes & the empty space". */
export const FocusFrame: React.FC<{ at: number; cx?: number; cy: number; w: number; h: number }> = ({ at, cx = 540, cy, w, h }) => {
  const f = useCurrentFrame();
  const p = prog(f, at, 14, EASE.outStrong);
  const grid = prog(f, at + 6, 20);
  const L = 54;
  const b = (s: React.CSSProperties) => <div style={abs({ width: L, height: L, borderColor: PALETTE.accent, borderStyle: "solid", borderWidth: 0, ...s })} />;
  const k = 1.25 - 0.25 * p;
  const x = cx - (w * k) / 2;
  const y = cy - (h * k) / 2;
  return (
    <>
      <div
        style={abs({
          inset: 0,
          opacity: grid * 0.5,
          backgroundImage: `radial-gradient(${PALETTE.faint} 2.2px, transparent 2.6px)`,
          backgroundSize: "34px 34px",
          maskImage: `radial-gradient(circle at ${cx}px ${cy}px, transparent 0, transparent ${w * 0.45}px, black ${w * 0.6}px)`,
          WebkitMaskImage: `radial-gradient(circle at ${cx}px ${cy}px, transparent 0, transparent ${w * 0.45}px, black ${w * 0.6}px)`,
        })}
      />
      <div style={abs({ left: x, top: y, width: w * k, height: h * k, opacity: p })}>
        {b({ left: 0, top: 0, borderLeftWidth: 5, borderTopWidth: 5 })}
        {b({ right: 0, top: 0, borderRightWidth: 5, borderTopWidth: 5 })}
        {b({ left: 0, bottom: 0, borderLeftWidth: 5, borderBottomWidth: 5 })}
        {b({ right: 0, bottom: 0, borderRightWidth: 5, borderBottomWidth: 5 })}
      </div>
    </>
  );
};

/** A ring that draws around the hero with an arrowhead running round it: "a perfect loop". */
export const LoopRing: React.FC<{ at: number; cx?: number; cy: number; r: number; period: number }> = ({ at, cx = 540, cy, r, period }) => {
  const f = useCurrentFrame();
  const draw = prog(f, at, 18, EASE.inOut);
  const C = 2 * Math.PI * r;
  const ang = -90 + ((((f - at) / 30) % period) / period) * 360;
  const ax = cx + r * Math.cos((ang * Math.PI) / 180);
  const ay = cy + r * Math.sin((ang * Math.PI) / 180);
  return (
    <svg width={1080} height={1920} style={abs({ left: 0, top: 0 })}>
      <defs>
        <filter id="ringglow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation={8} />
        </filter>
      </defs>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={PALETTE.accent} strokeWidth={10} opacity={0.5} filter="url(#ringglow)" strokeDasharray={`${C * draw} ${C}`} transform={`rotate(-90 ${cx} ${cy})`} />
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={PALETTE.accent} strokeWidth={5} strokeDasharray={`${C * draw} ${C}`} transform={`rotate(-90 ${cx} ${cy})`} />
      {draw >= 1 && <polygon points="-16,-14 16,0 -16,14" fill={PALETTE.accent} transform={`translate(${ax} ${ay}) rotate(${ang + 90})`} />}
    </svg>
  );
};

/** "✗ thing to avoid" tags with a leader line from the hero. */
export const AvoidTags: React.FC<{ items: string[]; at: number; x?: number; y?: number; from?: [number, number] }> = ({
  items,
  at,
  x = 640,
  y = 900,
  from = [560, 1000],
}) => {
  const f = useCurrentFrame();
  return (
    <>
      <svg width={1080} height={1920} style={abs({ left: 0, top: 0 })}>
        {items.map((_, i) => {
          const p = prog(f, at + i * 8, 10);
          const ty = y + i * 84 + 30;
          return <line key={i} x1={from[0]} y1={from[1]} x2={from[0] + (x - from[0]) * p} y2={from[1] + (ty - from[1]) * p} stroke={PALETTE.accent} strokeWidth={2} opacity={0.6} />;
        })}
      </svg>
      {items.map((it, i) => {
        const p = prog(f, at + i * 8 + 6, 10, EASE.back);
        return (
          <div
            key={i}
            style={abs({
              left: x,
              top: y + i * 84,
              display: "flex",
              alignItems: "center",
              gap: 12,
              padding: "12px 24px",
              border: `3px solid ${PALETTE.accent}`,
              borderRadius: 999,
              background: "#16060e",
              fontFamily: FONT.ui,
              fontWeight: 600,
              fontSize: 28,
              color: PALETTE.ink,
              transform: `scale(${p})`,
              transformOrigin: "left center",
              opacity: clamp01(p * 2),
            })}
          >
            <span style={{ color: PALETTE.accent, fontWeight: 800 }}>✕</span>
            <span style={{ textDecoration: "line-through", textDecorationColor: PALETTE.accent, textDecorationThickness: 3 }}>{it}</span>
          </div>
        );
      })}
    </>
  );
};

/** Numbered tag cloud around the hero: the recap of every chapter ("the full direction"). */
export const TagCloud: React.FC<{ items: string[]; at: number; cy?: number; gap?: number }> = ({ items, at, cy = 900, gap = 4 }) => {
  const f = useCurrentFrame();
  return (
    <>
      {items.map((it, i) => {
        const left = i % 2 === 0;
        const p = prog(f, at + i * gap, 10, EASE.back);
        const y = cy + i * 82 - 40 + (rand(i) - 0.5) * 30;
        return (
          <div
            key={i}
            style={abs({
              [left ? "left" : "right"]: 70 + rand(i + 9) * 90,
              top: y,
              display: "flex",
              gap: 10,
              alignItems: "center",
              padding: "10px 20px",
              border: `2.5px solid ${PALETTE.accent}`,
              borderRadius: 12,
              background: "#0d0309",
              fontFamily: FONT.ui,
              fontWeight: 600,
              fontSize: 26,
              color: PALETTE.ink,
              transform: `scale(${p})`,
              opacity: clamp01(p * 2),
            })}
          >
            <span style={{ ...CAPS, color: PALETTE.accent, fontSize: 18, letterSpacing: "0.06em" }}>{String(i + 1).padStart(2, "0")}</span>
            {it}
          </div>
        );
      })}
    </>
  );
};

/** Dark stat card with a self-drawing line chart, a badge and a count-up headline number. */
export const StatCard: React.FC<{
  at: number;
  label: string;
  badge: string;
  points: number[]; // 0..1, left to right
  axis: [string, string];
  value: number;
  format: (v: number) => string;
  unit: string;
  sub: string;
  dur?: number;
}> = ({ at, label, badge, points, axis, value, format, unit, sub, dur = 70 }) => {
  const f = useCurrentFrame();
  const enter = prog(f, at, 14, EASE.outStrong);
  const draw = prog(f, at + 8, dur, EASE.inOut);
  const cw = 840;
  const ch = 520;
  const n = points.length - 1;
  const upto = draw * n;
  const pts: [number, number][] = [];
  for (let i = 0; i <= Math.floor(upto); i++) pts.push([(i / n) * cw, ch - points[i] * ch]);
  const fr = upto - Math.floor(upto);
  if (Math.floor(upto) < n) {
    const i = Math.floor(upto);
    pts.push([((i + fr) / n) * cw, ch - (points[i] + (points[i + 1] - points[i]) * fr) * ch]);
  }
  const line = pts.map((p, i) => `${i ? "L" : "M"} ${p[0]} ${p[1]}`).join(" ");
  const last = pts[pts.length - 1];
  const area = `${line} L ${last[0]} ${ch} L 0 ${ch} Z`;
  const badgeP = prog(f, at + dur, 12, EASE.back);
  const shown = value * draw;
  return (
    <div
      style={abs({
        left: 40,
        top: 120,
        width: 1000,
        height: 1680,
        borderRadius: 40,
        background: `linear-gradient(180deg, ${PALETTE.card}, ${PALETTE.cardEnd})`,
        border: "2px solid #1f1c45",
        transform: `translateY(${(1 - enter) * 160}px) scale(${0.94 + 0.06 * enter})`,
        opacity: enter,
        overflow: "hidden",
      })}
    >
      <div style={{ ...CAPS, position: "absolute", left: 70, top: 120, fontSize: 24, color: "#B9B6D6" }}>{label}</div>
      <div
        style={abs({
          right: 70,
          top: 180,
          padding: "14px 28px",
          borderRadius: 999,
          background: PALETTE.ink,
          color: "#141225",
          display: "flex",
          gap: 12,
          alignItems: "center",
          fontFamily: FONT.display,
          fontWeight: 800,
          fontSize: 40,
          letterSpacing: "-0.03em",
          transform: `scale(${badgeP})`,
          opacity: clamp01(badgeP * 2),
        })}
      >
        <span style={{ color: PALETTE.accent, fontSize: 30 }}>▲</span>
        {badge}
      </div>
      <svg width={cw} height={ch + 60} style={abs({ left: 80, top: 300, overflow: "visible" })}>
        <defs>
          <linearGradient id="statfill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={PALETTE.accent} stopOpacity={0.55} />
            <stop offset="100%" stopColor={PALETTE.accent} stopOpacity={0} />
          </linearGradient>
          <filter id="statglow">
            <feGaussianBlur stdDeviation={6} />
          </filter>
        </defs>
        <line x1={0} x2={cw} y1={30} y2={30} stroke="#d8d4ff" strokeWidth={2.5} strokeDasharray="12 10" opacity={0.7} />
        {[0.25, 0.5, 0.75].map((g) => (
          <line key={g} x1={0} x2={cw} y1={ch - g * ch} y2={ch - g * ch} stroke="#ffffff" strokeOpacity={0.08} strokeWidth={2} />
        ))}
        <line x1={0} x2={cw} y1={ch} y2={ch} stroke="#ffffff" strokeOpacity={0.25} strokeWidth={2} />
        <path d={area} fill="url(#statfill)" />
        <path d={line} fill="none" stroke={PALETTE.accent} strokeWidth={12} opacity={0.6} filter="url(#statglow)" />
        <path d={line} fill="none" stroke={PALETTE.accent} strokeWidth={6} strokeLinejoin="round" />
        <circle cx={last[0]} cy={last[1]} r={13} fill={PALETTE.ink} />
        <text x={0} y={ch + 46} fill="#B9B6D6" style={{ fontFamily: FONT.ui, fontWeight: 600, fontSize: 22, letterSpacing: "0.12em" }}>
          {axis[0]}
        </text>
        <text x={cw} y={ch + 46} fill="#B9B6D6" textAnchor="end" style={{ fontFamily: FONT.ui, fontWeight: 600, fontSize: 22, letterSpacing: "0.12em" }}>
          {axis[1]}
        </text>
      </svg>
      <div style={abs({ left: 70, top: 960, display: "flex", alignItems: "baseline", gap: 20 })}>
        <span style={{ ...TITLE, fontSize: 190 }}>{format(shown)}</span>
        <span style={{ ...ITALIC, fontSize: 104 }}>{unit}</span>
      </div>
      <div style={abs({ left: 74, top: 1190, fontFamily: FONT.display, fontWeight: 700, fontSize: 46, color: "#C9C6E6", opacity: map(f, [at + dur - 10, at + dur + 4], [0, 1]) })}>
        {sub}
      </div>
    </div>
  );
};

/** "Want it? / Comment / [KEYWORD] / and we'll send you the link" closing card. */
export const CommentCTA: React.FC<{ at: number; ask: string; verb: string; keyword: string; promise: string; promiseBold?: string }> = ({
  at,
  ask,
  verb,
  keyword,
  promise,
  promiseBold,
}) => {
  const f = useCurrentFrame();
  const a = prog(f, at, 10, EASE.outStrong);
  const b = prog(f, at + 8, 10, EASE.outStrong);
  const bubble = prog(f, at + 16, 10, EASE.back);
  const typeAt = at + 24;
  const prom = map(f, [typeAt + keyword.length * 2 + 8, typeAt + keyword.length * 2 + 20], [0, 1]);
  return (
    <div style={abs({ left: 0, top: 220, width: 1080, display: "flex", flexDirection: "column", alignItems: "center" })}>
      <div style={{ ...ITALIC, fontSize: 96, opacity: a, transform: `translateY(${(1 - a) * 40}px)` }}>{ask}</div>
      <div style={{ ...TITLE, fontSize: 150, marginTop: 6, opacity: b, transform: `translateY(${(1 - b) * 50}px)` }}>{verb}</div>
      <div
        style={{
          position: "relative",
          marginTop: 34,
          minWidth: 420,
          padding: "16px 54px 20px",
          borderRadius: 26,
          background: PALETTE.accent,
          boxShadow: `0 0 60px ${PALETTE.accent}88`,
          transform: `scale(${bubble})`,
          textAlign: "center",
          ...TITLE,
          fontSize: 120,
          lineHeight: 1.1,
          height: 150,
          boxSizing: "border-box",
          letterSpacing: "0.01em",
        }}
      >
        <TypeOn text={keyword} at={typeAt} cps={15} />
        <div
          style={abs({
            left: 46,
            bottom: -26,
            width: 0,
            height: 0,
            borderLeft: "0 solid transparent",
            borderRight: "34px solid transparent",
            borderTop: `30px solid ${PALETTE.accent}`,
          })}
        />
      </div>
      <div style={{ marginTop: 58, fontFamily: FONT.ui, fontWeight: 500, fontSize: 38, color: "#C9C6D6", opacity: prom }}>
        {promise} {promiseBold && <b style={{ color: PALETTE.ink }}>{promiseBold}</b>}
      </div>
    </div>
  );
};
