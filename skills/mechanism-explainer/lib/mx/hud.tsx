/**
 * mx 2D overlays (all text uses the kit's 5x7 pixel font, drawn as SVG so it stays crisp):
 *   PixelText, TopHud, TitleBanner, ChapterCard, Callout, Pop, Gauge, CaptionBar, Vignette.
 */
import React from "react";
import { measurePixelText, pixelGlyph } from "../kit/pixel/font";
import { clamp01, easeOutBack } from "./core";

export const INK = "#1A1630";
export const CREAM = "#FFF4DC";
export const RED = "#E5484D";
export const BLUE = "#3D7BF2";
export const GOLD = "#F5B83D";
export const GREEN = "#5BE37D";

/* -------------------------------------------------------------------- PixelText -- */
function pathOf(text: string, u: number, x0 = 0, y0 = 0, spacing = 1) {
  let d = "";
  let cx = x0;
  for (const ch of Array.from(text)) {
    const g = ch === " " ? null : pixelGlyph(ch);
    if (!g) {
      cx += (3 + spacing) * u;
      continue;
    }
    for (let r = 0; r < g.length; r++)
      for (let c = 0; c < g[r].length; c++)
        if (g[r][c] === "#") d += `M${(cx + c * u).toFixed(2)} ${(y0 + r * u).toFixed(2)}h${(u + 0.4).toFixed(2)}v${(u + 0.4).toFixed(2)}h${(-u - 0.4).toFixed(2)}z`;
    cx += (g[0].length + spacing) * u;
  }
  return d;
}

export const textWidth = (text: string, u: number) => measurePixelText(text) * u;

/** Pixel text as an inline SVG. `colors` colors words by index (for a highlighted keyword). */
export const PixelText: React.FC<{
  text: string;
  unit: number;
  color?: string;
  shadow?: string | null;
  outline?: string | null;
  wordColors?: (string | undefined)[];
  style?: React.CSSProperties;
}> = ({ text, unit: u, color = INK, shadow = null, outline = null, wordColors, style }) => {
  const w = textWidth(text, u);
  const h = 7 * u;
  const pad = u * 1.2;
  const words = text.split(" ");
  const parts: { d: string; color: string }[] = [];
  let x = 0;
  words.forEach((wd, i) => {
    parts.push({ d: pathOf(wd, u, pad + x, pad), color: wordColors?.[i] ?? color });
    x += textWidth(wd, u) + (3 + 1 + (i < words.length - 1 ? 1 : 0)) * u;
  });
  const all = pathOf(text, u, pad, pad);
  return (
    <svg width={w + pad * 2} height={h + pad * 2} style={{ display: "block", overflow: "visible", ...style }}>
      {outline && <path d={all} fill="none" stroke={outline} strokeWidth={u * 1.6} strokeLinejoin="miter" />}
      {shadow && <path d={all} fill={shadow} transform={`translate(${u * 0.7} ${u * 0.9})`} />}
      {parts.map((p, i) => (
        <path key={i} d={p.d} fill={p.color} />
      ))}
    </svg>
  );
};

/* -------------------------------------------------------------------- Top HUD -- */
export type BadgeKind = "real" | "slow" | "slowing" | "fast";
const BADGE: Record<BadgeKind, string> = { real: RED, slow: BLUE, slowing: "#2BA39A", fast: GOLD };

export const TopHud: React.FC<{
  label: string;
  kind: BadgeKind;
  /** 0..1 how close to real speed (fills the meter). */
  meter: number;
  counter: string;
  counterLabel: [string, string];
  width: number;
  pulse?: number;
}> = ({ label, kind, meter, counter, counterLabel, width, pulse = 0 }) => {
  const segs = 10;
  const filled = Math.round(clamp01(meter) * segs);
  const s = 1 + pulse * 0.08;
  return (
    <div style={{ position: "absolute", left: 36, right: 36, top: 64, height: 76, display: "flex", alignItems: "center", gap: 18 }}>
      <div
        style={{
          background: BADGE[kind],
          border: `5px solid ${INK}`,
          borderRadius: 10,
          padding: "8px 16px 8px 12px",
          display: "flex",
          alignItems: "center",
          gap: 10,
          boxShadow: `0 6px 0 ${INK}`,
          transform: `scale(${s})`,
          transformOrigin: "left center",
        }}
      >
        <div style={{ width: 22, height: 26, background: CREAM, borderRadius: 4, clipPath: kind === "fast" ? "polygon(0 0,60% 50%,0 100%)" : "polygon(0 0,100% 50%,0 100%)" }} />
        <PixelText text={label} unit={4.4} color={CREAM} shadow={INK} />
      </div>
      <div style={{ flex: 1, height: 40, display: "flex", gap: 5, padding: 6, background: INK, borderRadius: 8 }}>
        {Array.from({ length: segs }).map((_, i) => (
          <div
            key={i}
            style={{
              flex: 1,
              borderRadius: 3,
              background: i < filled ? (i >= 8 ? RED : i >= 5 ? GOLD : GREEN) : "#3A3658",
            }}
          />
        ))}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 10, background: INK, border: `5px solid ${CREAM}`, borderRadius: 10, padding: "6px 12px" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
          <PixelText text={counterLabel[0]} unit={2.4} color={CREAM} />
          <PixelText text={counterLabel[1]} unit={2.4} color={CREAM} />
        </div>
        <div style={{ background: "#0E2A1A", borderRadius: 6, padding: "4px 8px", minWidth: 4 * 6 * 5 }}>
          <PixelText text={counter} unit={5} color={GREEN} />
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------- banners -- */
const hazard = (id: string) => (
  <pattern id={id} width="36" height="36" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
    <rect width="36" height="36" fill={GOLD} />
    <rect width="18" height="36" fill={INK} />
  </pattern>
);

/** Cream panel with a hazard-tape frame. */
const Panel: React.FC<{ w: number; h: number; children: React.ReactNode; id: string; band?: number }> = ({ w, h, children, id, band = 14 }) => (
  <div style={{ position: "relative", width: w, height: h }}>
    <svg width={w} height={h} style={{ position: "absolute", inset: 0 }}>
      <defs>{hazard(id)}</defs>
      <rect x={3} y={3} width={w - 6} height={h - 6} rx={12} fill={`url(#${id})`} stroke={INK} strokeWidth={6} />
      <rect x={band + 3} y={band + 3} width={w - band * 2 - 6} height={h - band * 2 - 6} rx={6} fill={CREAM} stroke={INK} strokeWidth={5} />
    </svg>
    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>{children}</div>
  </div>
);

/** Hook title: lines of pixel text, words in `highlight` turn red, and a red sub pill. */
export const TitleBanner: React.FC<{ lines: string[]; highlight?: string[]; sub?: string; appear: number; width: number }> = ({
  lines,
  highlight = [],
  sub,
  appear,
  width,
}) => {
  if (appear <= 0.001) return null;
  const u = 8.4;
  const maxW = Math.max(...lines.map((l) => textWidth(l, u)));
  const w = Math.min(width - 60, maxW + 120);
  const h = lines.length * 7 * u + (lines.length - 1) * 2.6 * u + 96;
  const sc = 0.6 + 0.4 * easeOutBack(appear);
  return (
    <div style={{ position: "absolute", top: 172, left: 0, width, display: "flex", flexDirection: "column", alignItems: "center", opacity: clamp01(appear * 2), transform: `scale(${sc})`, transformOrigin: "50% 0" }}>
      <div style={{ filter: `drop-shadow(0 10px 0 ${INK})` }}>
        <Panel w={w} h={h} id="hzTitle">
          {lines.map((l, i) => (
            <PixelText
              key={i}
              text={l}
              unit={u}
              color={INK}
              wordColors={l.split(" ").map((wd) => (highlight.includes(wd.replace(/[?!.,]/g, "")) ? RED : undefined))}
              style={{ marginTop: i ? 2.6 * u - u * 2.4 : 0 }}
            />
          ))}
        </Panel>
      </div>
      {sub && (
        <div style={{ marginTop: -6, background: RED, border: `5px solid ${INK}`, borderRadius: 8, padding: "6px 16px", boxShadow: `0 6px 0 ${INK}` }}>
          <PixelText text={sub} unit={4.2} color={CREAM} shadow={INK} />
        </div>
      )}
    </div>
  );
};

/** Numbered question card ("1 DARI MANA TENAGANYA?"). */
export const ChapterCard: React.FC<{ n?: number; text: string; appear: number; width: number }> = ({ n, text, appear, width }) => {
  if (appear <= 0.001) return null;
  const u = 6.4;
  const w = Math.min(width - 80, textWidth(text, u) + 100);
  const sc = 0.5 + 0.5 * easeOutBack(appear);
  return (
    <div style={{ position: "absolute", top: 182, left: 0, width, display: "flex", justifyContent: "center", opacity: clamp01(appear * 2) }}>
      <div style={{ position: "relative", transform: `scale(${sc})`, filter: `drop-shadow(0 8px 0 ${INK})` }}>
        <Panel w={w} h={7 * u + 74} id={`hzCh${n ?? 0}`} band={11}>
          <PixelText text={text} unit={u} color={INK} />
        </Panel>
        {n !== undefined && (
          <div
            style={{
              position: "absolute",
              left: -22,
              top: -22,
              width: 64,
              height: 64,
              borderRadius: 32,
              background: RED,
              border: `5px solid ${INK}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <PixelText text={String(n)} unit={5.4} color={CREAM} shadow={INK} />
          </div>
        )}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------- callouts -- */
export const Callout: React.FC<{
  x: number;
  y: number;
  dx: number;
  dy: number;
  text: string;
  color?: string;
  appear: number;
  /** Screen size: the label box flips side / slides to stay inside [margin, W - margin] and [top, H - bottom]. */
  bounds?: { W: number; H: number; top?: number; bottom?: number; margin?: number };
}> = ({ x, y, dx, dy, text, color = GOLD, appear, bounds }) => {
  if (appear <= 0.001) return null;
  const u = 4.6;
  const tw = textWidth(text, u) + 30 + 24;
  const th = 7 * u + 24;
  let left = dx < 0;
  let lx = x + dx;
  let ly = y + dy;
  if (bounds) {
    const m = bounds.margin ?? 24;
    if (left && lx - tw < m) {
      left = false;
      lx = x + Math.abs(dx);
    } else if (!left && lx + tw > bounds.W - m) {
      left = true;
      lx = x - Math.abs(dx);
    }
    lx = left ? Math.min(bounds.W - m, Math.max(lx, tw + m)) : Math.max(m, Math.min(lx, bounds.W - m - tw));
    ly = Math.max(bounds.top ?? 330, Math.min(bounds.H - (bounds.bottom ?? 360), ly));
  }
  const boxX = left ? lx - tw : lx;
  const grow = clamp01(appear * 1.6);
  const ex = x + (lx - x) * grow;
  const ey = y + (ly - y) * grow;
  return (
    <>
      <svg style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }} width={1} height={1}>
        <line x1={x} y1={y} x2={ex} y2={ey} stroke={INK} strokeWidth={7} strokeLinecap="round" />
        <line x1={x} y1={y} x2={ex} y2={ey} stroke={CREAM} strokeWidth={3} strokeLinecap="round" />
        <circle cx={x} cy={y} r={9 * clamp01(appear * 3)} fill={CREAM} stroke={INK} strokeWidth={4} />
      </svg>
      <div
        style={{
          position: "absolute",
          left: boxX,
          top: ly - th / 2,
          width: tw,
          height: th,
          display: "flex",
          alignItems: "center",
          background: CREAM,
          border: `4px solid ${INK}`,
          borderRadius: 6,
          boxShadow: `0 5px 0 ${INK}`,
          opacity: clamp01((appear - 0.35) * 3),
          transform: `scale(${0.7 + 0.3 * easeOutBack(clamp01((appear - 0.3) * 1.6))})`,
          transformOrigin: left ? "right center" : "left center",
        }}
      >
        <div style={{ width: 12, alignSelf: "stretch", background: color, borderRight: `4px solid ${INK}` }} />
        <div style={{ paddingLeft: 10 }}>
          <PixelText text={text} unit={u} color={INK} />
        </div>
      </div>
    </>
  );
};

/* -------------------------------------------------------------------- pops -- */
/** Sound word ("WUSSH!"): springs in, wobbles, fades. `age` = frames since its cue. */
export const Pop: React.FC<{ text: string; x: number; y: number; age: number; color?: string; rot?: number; unit?: number; life?: number }> = ({
  text,
  x,
  y,
  age,
  color = GOLD,
  rot = -8,
  unit = 10,
  life = 34,
}) => {
  if (age < 0 || age > life + 10) return null;
  const s = easeOutBack(clamp01(age / 9));
  const fade = 1 - clamp01((age - life) / 10);
  const w = textWidth(text, unit);
  return (
    <div
      style={{
        position: "absolute",
        left: x - w / 2,
        top: y - 4 * unit,
        opacity: fade,
        transform: `rotate(${rot + Math.sin(age / 3) * 2}deg) skewX(-10deg) scale(${s})`,
      }}
    >
      <PixelText text={text} unit={unit} color={color} outline={INK} shadow={INK} />
    </div>
  );
};

/* -------------------------------------------------------------------- gauge -- */
/** Semicircle speed dial. value 0..1 sweeps the needle; `number` shows under it. */
export const Gauge: React.FC<{ value: number; number: string; label: [string, string]; appear: number; marks: string[]; top?: number }> = ({
  value,
  number,
  label,
  appear,
  marks,
  top = 330,
}) => {
  if (appear <= 0.001) return null;
  const W = 250;
  const r = 96;
  const cx = W / 2;
  const cy = 120;
  const arc = (a0: number, a1: number, color: string) => {
    const p = (a: number) => [cx + Math.cos(Math.PI + a * Math.PI) * r, cy + Math.sin(Math.PI + a * Math.PI) * r];
    const [x0, y0] = p(a0);
    const [x1, y1] = p(a1);
    return <path d={`M${x0} ${y0}A${r} ${r} 0 0 1 ${x1} ${y1}`} stroke={color} strokeWidth={22} fill="none" />;
  };
  const a = Math.PI + clamp01(value) * Math.PI;
  return (
    <div style={{ position: "absolute", left: 40, top, width: W, transform: `scale(${easeOutBack(appear)})`, transformOrigin: "0 0" }}>
      <div style={{ background: CREAM, border: `5px solid ${INK}`, borderRadius: 14, padding: "10px 0 12px", boxShadow: `0 7px 0 ${INK}` }}>
        <svg width={W - 10} height={140} viewBox={`0 0 ${W} 140`}>
          {arc(0, 0.3, GREEN)}
          {arc(0.3, 0.55, GOLD)}
          {arc(0.55, 0.8, "#F28C38")}
          {arc(0.8, 1, RED)}
          {marks.map((m, i) => {
            const t = i / Math.max(1, marks.length - 1);
            const ang = Math.PI + t * Math.PI;
            const d = textWidth(m, 2.2);
            return (
              <g key={i} transform={`translate(${cx + Math.cos(ang) * (r - 34) - d / 2 - 3} ${cy + Math.sin(ang) * (r - 34) - 10})`}>
                <foreignObject width={d + 12} height={24}>
                  <PixelText text={m} unit={2.2} color={INK} />
                </foreignObject>
              </g>
            );
          })}
          <line x1={cx} y1={cy} x2={cx + Math.cos(a) * (r - 8)} y2={cy + Math.sin(a) * (r - 8)} stroke={INK} strokeWidth={8} strokeLinecap="round" />
          <circle cx={cx} cy={cy} r={12} fill={RED} stroke={INK} strokeWidth={5} />
        </svg>
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 8 }}>
          <div style={{ background: "#0E2A1A", borderRadius: 6, padding: "3px 8px" }}>
            <PixelText text={number} unit={5} color={GREEN} />
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <PixelText text={label[0]} unit={2.2} color={INK} />
            <PixelText text={label[1]} unit={2.2} color={INK} />
          </div>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------- captions -- */
export const CaptionBar: React.FC<{ words: string[]; active: number; width: number; top?: number }> = ({ words, active, width, top = 1600 }) => {
  if (!words.length) return null;
  const u = 6;
  return (
    <div style={{ position: "absolute", top, left: 0, width, display: "flex", justifyContent: "center" }}>
      <div style={{ background: "rgba(18,16,40,0.86)", border: `5px solid ${CREAM}`, borderRadius: 12, padding: "14px 22px", display: "flex", gap: 3 * u, boxShadow: `0 7px 0 ${INK}` }}>
        {words.map((w, i) => (
          <PixelText key={i} text={w.toUpperCase()} unit={u} color={i === active ? GOLD : CREAM} shadow={INK} />
        ))}
      </div>
    </div>
  );
};

export const Vignette: React.FC = () => (
  <div style={{ position: "absolute", inset: 0, pointerEvents: "none", background: "radial-gradient(ellipse at 50% 48%, rgba(0,0,0,0) 55%, rgba(8,8,28,0.55) 100%)" }} />
);
