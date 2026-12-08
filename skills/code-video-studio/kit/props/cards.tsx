/**
 * Text cards, stickers, bubbles, charts (SVG, inside <Stage>).
 * Widths auto-size from the text (never wider than the stage); with a fixed `width`, text shrinks to fit it.
 */
import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { pickPlace, Place, PlaceProps } from "../core/Place";
import { Easing, springAt, tween } from "../core/motion";
import { estimateTextWidth, fitFontSize, wrapText } from "../core/text";
import { useStage } from "../stage/Stage";
import { COLORS, FONT, INK } from "../core/theme";

const T = (size: number, fill: string, weight = 900, anchor: "middle" | "start" | "end" = "middle") => ({
  textAnchor: anchor,
  fontFamily: FONT.display,
  fontWeight: weight,
  fontSize: size,
  fill,
});

/** Rounded label. Origin = center. */
export const Pill: React.FC<
  PlaceProps & { text: string; bg?: string; color?: string; fontSize?: number; width?: number; border?: boolean }
> = (p) => {
  const { W } = useStage();
  const fs0 = p.fontSize ?? 34;
  const maxW = p.width ?? W - 80;
  const fs = fitFontSize(p.text, fs0, maxW - fs0 * 1.6);
  const w = p.width ?? Math.min(maxW, estimateTextWidth(p.text, fs) + fs0 * 1.6);
  const h = fs0 * 1.9;
  return (
    <Place {...pickPlace(p)}>
      <rect x={-w / 2} y={-h / 2 + 7} width={w} height={h} rx={h / 2} fill={INK} />
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={h / 2} fill={p.bg ?? COLORS.yellowLight} stroke={p.border === false ? "none" : INK} strokeWidth={5} />
      <text {...T(fs, p.color ?? INK)} y={fs * 0.36}>{p.text}</text>
    </Place>
  );
};

/**
 * Tilted "sticker" / stamp: "TERKUMPUL! / Rp20 JUTA", "APPROVED ✓".
 * Default entrance is "stamp" when `at` is set. Origin = center.
 */
export const Sticker: React.FC<
  PlaceProps & { text: string; top?: string; bg?: string; color?: string; topColor?: string; fontSize?: number; width?: number }
> = (p) => {
  const { W } = useStage();
  const fs0 = p.fontSize ?? 54;
  const maxW = p.width ?? W - 100; // the sticker is tilted 8 degrees, keep some room
  const fs = fitFontSize(p.text, fs0, maxW - fs0 * 1.3);
  const topFs = fitFontSize(p.top ?? "", Math.round(fs0 * 0.6), maxW - fs0 * 1.3);
  const w = p.width ?? Math.min(maxW, Math.max(estimateTextWidth(p.text, fs), p.top ? estimateTextWidth(p.top, topFs) : 0) + fs0 * 1.3);
  const h = p.top ? fs0 * 2.5 : fs0 * 1.9;
  return (
    <Place {...pickPlace({ rotate: 8, ...p, enter: p.enter ?? (p.at !== undefined || p.beat ? "stamp" : "none") })}>
      <rect x={-w / 2 + 6} y={-h / 2 + 10} width={w} height={h} rx={fs * 0.5} fill={INK} />
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={fs * 0.5} fill={p.bg ?? COLORS.yellow} stroke={INK} strokeWidth={8} />
      {p.top ? (
        <>
          <text {...T(topFs, p.topColor ?? INK)} y={-h / 2 + topFs * 1.55}>{p.top}</text>
          <text {...T(fs, p.color ?? COLORS.greenDark)} y={h / 2 - fs * 0.45}>{p.text}</text>
        </>
      ) : (
        <text {...T(fs, p.color ?? INK)} y={fs * 0.36}>{p.text}</text>
      )}
    </Place>
  );
};

/** Big hook / title card: kicker + huge title + subline. Origin = center. */
export const TitleCard: React.FC<
  PlaceProps & { title: string; kicker?: string; sub?: string; titleColor?: string; bg?: string; width?: number; titleSize?: number }
> = (p) => {
  const { W } = useStage();
  const ts0 = p.titleSize ?? 130;
  const maxW = p.width ?? W - 60;
  const ts = fitFontSize(p.title, ts0, maxW - 140);
  const ks = fitFontSize(p.kicker ?? "", 52, maxW - 100);
  const ss = fitFontSize(p.sub ?? "", 54, maxW - 100);
  const w = p.width ?? Math.min(maxW, Math.max(estimateTextWidth(p.title, ts), p.kicker ? estimateTextWidth(p.kicker, ks) : 0, p.sub ? estimateTextWidth(p.sub, ss) : 0) + 160);
  const h = ts0 + (p.kicker ? 90 : 40) + (p.sub ? 90 : 40);
  const top = -h / 2;
  return (
    <Place {...pickPlace(p)}>
      <rect x={-w / 2 + 8} y={top + 12} width={w} height={h} rx={40} fill={INK} />
      <rect x={-w / 2} y={top} width={w} height={h} rx={40} fill={p.bg ?? "#FFFFFF"} stroke={INK} strokeWidth={10} />
      {p.kicker ? <text {...T(ks, "#475569")} y={top + 82}>{p.kicker}</text> : null}
      <text
        {...T(ts, p.titleColor ?? COLORS.money)}
        y={top + (p.kicker ? 90 : 40) + ts0 * 0.82 - (ts0 - ts) * 0.4}
        stroke={INK}
        strokeWidth={6}
        paintOrder="stroke fill"
      >
        {p.title}
      </text>
      {p.sub ? <text {...T(ss, INK)} y={h / 2 - 38}>{p.sub}</text> : null}
    </Place>
  );
};

export type InfoRow =
  | string
  | {
      text: string;
      badge?: string;
      color?: string;
      /** "check" | "cross" | "dot" | a number/short string shown in the circle. */
      icon?: "check" | "cross" | "dot" | number | string;
      /** Scene-local frame this row appears (defaults to staggered after the card). */
      at?: number;
    };

const ROW_COLORS = ["#22C55E", "#3B82F6", "#F59E0B", "#A855F7", "#EC4899", "#14B8A6"];

/** Whiteboard / checklist card with rows popping in. Origin = center. */
export const InfoCard: React.FC<
  PlaceProps & { title: string; rows: InfoRow[]; width?: number; rowGap?: number; stagger?: number; rowStart?: number; fontSize?: number; bg?: string }
> = (p) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fs = p.fontSize ?? 36;
  const gap = p.rowGap ?? 100;
  const rows = p.rows.map((r, i) => (typeof r === "string" ? { text: r } : r)).map((r, i) => ({ ...r, color: r.color ?? ROW_COLORS[i % ROW_COLORS.length] }));
  const { W } = useStage();
  const longest = Math.max(...rows.map((r) => estimateTextWidth(r.text, fs, 800) + (r.badge ? estimateTextWidth(r.badge, 24) + 90 : 0)));
  const w = p.width ?? Math.min(W - 60, Math.max(estimateTextWidth(p.title, 44) + 120, longest + 190));
  const titleFs = fitFontSize(p.title, 44, w - 96);
  // badge pill: text shrinks past 260px; row text gets what is left between the icon and the badge
  const badgeFs = (b: string) => fitFontSize(b, 24, 260 - 52);
  const badgeW = (b: string) => estimateTextWidth(b, badgeFs(b)) + 52;
  const rowFs = (r: { text: string; badge?: string }) => fitFontSize(r.text, fs, w - 56 - 74 - 36 - (r.badge ? badgeW(r.badge) + 24 : 0), 800);
  const h = 130 + rows.length * gap;
  const base = (p.at ?? 0) + (p.rowStart ?? 12);
  return (
    <Place {...pickPlace(p)}>
      <g transform={`translate(${-w / 2} ${-h / 2})`}>
        <rect x={8} y={12} width={w} height={h} rx={32} fill={INK} />
        <rect x={0} y={0} width={w} height={h} rx={32} fill={p.bg ?? "#FFFFFF"} stroke={INK} strokeWidth={8} />
        <text {...T(titleFs, INK)} x={w / 2} y={76}>{p.title}</text>
        <line x1={48} y1={104} x2={w - 48} y2={104} stroke="#CBD5E1" strokeWidth={5} />
        {rows.map((r, i) => {
          const rowAt = r.at ?? base + i * (p.stagger ?? 30);
          if (frame < rowAt) return null;
          const s = springAt(frame, rowAt, fps, "pop");
          const icon = r.icon ?? "check";
          const glyph = icon === "check" ? "✓" : icon === "cross" ? "✕" : icon === "dot" ? "" : String(icon);
          return (
            <g key={i} transform={`translate(56 ${165 + i * gap}) scale(${s})`}>
              <circle cx={26} cy={-10} r={26} fill={icon === "cross" ? "#EF4444" : r.color} stroke={INK} strokeWidth={4} />
              <text {...T(28, "#FFF")} x={26} y={0}>{glyph}</text>
              <text {...T(rowFs(r), INK, 800, "start")} x={74} y={fs * 0.3 - 8}>{r.text}</text>
              {r.badge ? (
                <g transform={`translate(${w - 56 - 30 - badgeW(r.badge) / 2} -10)`}>
                  <rect x={-badgeW(r.badge) / 2} y={-26} width={badgeW(r.badge)} height={52} rx={26} fill={r.color} stroke={INK} strokeWidth={4} />
                  <text {...T(badgeFs(r.badge), "#FFF")} y={9}>{r.badge}</text>
                </g>
              ) : null}
            </g>
          );
        })}
      </g>
    </Place>
  );
};

/**
 * Comic speech / thought bubble. Origin = bubble center.
 * tail points toward the speaker: "left" | "right" | "bottomLeft" | "bottomRight" | "none".
 */
export const SpeechBubble: React.FC<
  PlaceProps & {
    text: string;
    tail?: "left" | "right" | "bottomLeft" | "bottomRight" | "none";
    thought?: boolean;
    maxWidth?: number;
    fontSize?: number;
    bg?: string;
    color?: string;
  }
> = (p) => {
  const fs = p.fontSize ?? 34;
  const lines = wrapText(p.text, fs, p.maxWidth ?? 520);
  const w = Math.max(...lines.map((l) => estimateTextWidth(l, fs))) + fs * 1.6;
  const h = lines.length * fs * 1.25 + fs * 1.2;
  const bg = p.bg ?? "#FFFFFF";
  const tail = p.tail ?? "bottomLeft";
  let tailPath = "";
  if (tail === "bottomLeft") tailPath = `M ${-w * 0.25} ${h / 2 - 4} L ${-w * 0.38} ${h / 2 + 46} L ${-w * 0.08} ${h / 2 - 4} Z`;
  if (tail === "bottomRight") tailPath = `M ${w * 0.25} ${h / 2 - 4} L ${w * 0.38} ${h / 2 + 46} L ${w * 0.08} ${h / 2 - 4} Z`;
  if (tail === "left") tailPath = `M ${-w / 2 + 4} ${-12} L ${-w / 2 - 46} ${18} L ${-w / 2 + 4} ${16} Z`;
  if (tail === "right") tailPath = `M ${w / 2 - 4} ${-12} L ${w / 2 + 46} ${18} L ${w / 2 - 4} ${16} Z`;
  const dirX = tail === "left" || tail === "bottomLeft" ? -1 : 1;
  // Fill-only patch that opens the bubble outline where the tail joins it.
  let patch: React.ReactNode = null;
  if (tail === "bottomLeft") patch = <rect x={-w * 0.25 + 5} y={h / 2 - 8} width={w * 0.17 - 10} height={10} fill={bg} />;
  if (tail === "bottomRight") patch = <rect x={w * 0.08 + 5} y={h / 2 - 8} width={w * 0.17 - 10} height={10} fill={bg} />;
  if (tail === "left") patch = <rect x={-w / 2 - 2} y={-7} width={10} height={18} fill={bg} />;
  if (tail === "right") patch = <rect x={w / 2 - 8} y={-7} width={10} height={18} fill={bg} />;
  return (
    <Place {...pickPlace(p)}>
      {p.thought ? (
        <>
          <circle cx={dirX * w * 0.34} cy={h / 2 + 30} r={16} fill={bg} stroke={INK} strokeWidth={5} />
          <circle cx={dirX * w * 0.44} cy={h / 2 + 62} r={9} fill={bg} stroke={INK} strokeWidth={4} />
        </>
      ) : tail !== "none" ? (
        <path d={tailPath} fill={bg} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
      ) : null}
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={p.thought ? h / 2 : 28} fill={bg} stroke={INK} strokeWidth={6} />
      {!p.thought ? patch : null}
      {lines.map((l, i) => (
        <text key={i} {...T(fs, p.color ?? INK, 800)} y={-h / 2 + fs * 0.6 + fs * 1.25 * (i + 0.8)}>
          {l}
        </text>
      ))}
    </Place>
  );
};

/** Horizontal meter: REPUTASI ████░ 80%. Animates from→to starting at `at`. Origin = center. */
export const Meter: React.FC<
  PlaceProps & { label: string; from?: number; to: number; duration?: number; color?: string; width?: number; suffix?: string }
> = (p) => {
  const frame = useCurrentFrame();
  const at = p.at ?? 0;
  const v = tween(frame, [at + 8, at + 8 + (p.duration ?? 60)], [p.from ?? 0, p.to], Easing.out(Easing.cubic));
  const w = p.width ?? 700;
  const labelW = estimateTextWidth(p.label, 30) + 50;
  const barW = w - labelW - 140;
  return (
    <Place {...pickPlace(p)}>
      <g transform={`translate(${-w / 2} -41)`}>
        <rect x={0} y={0} width={w} height={82} rx={24} fill="#FFFFFF" stroke={INK} strokeWidth={6} />
        <text {...T(30, INK, 900, "start")} x={28} y={51}>{p.label}</text>
        <rect x={labelW} y={20} width={barW} height={42} rx={21} fill="#E2E8F0" stroke={INK} strokeWidth={4} />
        <rect x={labelW + 4} y={24} width={Math.max(0, ((barW - 8) * Math.min(100, Math.max(0, v))) / 100)} height={34} rx={17} fill={p.color ?? "#22C55E"} />
        <text {...T(32, "#15803D")} x={w - 68} y={52}>{`${Math.round(v)}${p.suffix ?? "%"}`}</text>
      </g>
    </Place>
  );
};

export interface Bar {
  label: string;
  value: number;
  /** Text above the bar (default: value). */
  display?: string;
  color?: string;
}

/** Vertical bar chart growing from a baseline. Origin = baseline center. */
export const BarChart: React.FC<
  PlaceProps & { bars: Bar[]; max?: number; height?: number; barWidth?: number; gap?: number; stagger?: number; labelColor?: string; valueColor?: string }
> = (p) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const H = p.height ?? 420;
  const bw = p.barWidth ?? 240;
  const gap = p.gap ?? 140;
  const max = p.max ?? Math.max(...p.bars.map((b) => b.value), 1);
  const total = p.bars.length * bw + (p.bars.length - 1) * gap;
  const at = p.at ?? 0;
  return (
    <Place {...pickPlace({ ...p, enter: p.enter ?? "none" })}>
      <line x1={-total / 2 - 60} y1={0} x2={total / 2 + 60} y2={0} stroke={p.labelColor ?? "#FFFFFF"} strokeWidth={10} strokeLinecap="round" />
      {p.bars.map((b, i) => {
        const k = springAt(frame, at + i * (p.stagger ?? 22), fps, "soft");
        const h = (b.value / max) * H * k;
        const x = -total / 2 + i * (bw + gap);
        return (
          <g key={i}>
            <rect x={x} y={-h} width={bw} height={h} rx={14} fill={b.color ?? ROW_COLORS[i % ROW_COLORS.length]} stroke={INK} strokeWidth={7} />
            {k > 0.05 ? (
              <text {...T(48, p.valueColor ?? "#FFFFFF")} x={x + bw / 2} y={-h - 20} stroke={INK} strokeWidth={5} paintOrder="stroke fill">
                {b.display ?? String(b.value)}
              </text>
            ) : null}
            <text {...T(32, p.labelColor ?? "#FFFFFF")} x={x + bw / 2} y={56}>{b.label}</text>
          </g>
        );
      })}
    </Place>
  );
};

/** Number that counts from→to. Origin = text baseline center. */
export const CounterText: React.FC<
  PlaceProps & { from?: number; to: number; duration?: number; format?: (n: number) => string; fontSize?: number; color?: string; stroke?: boolean }
> = (p) => {
  const frame = useCurrentFrame();
  const at = p.at ?? 0;
  const v = tween(frame, [at, at + (p.duration ?? 45)], [p.from ?? 0, p.to], Easing.out(Easing.cubic));
  const fs = p.fontSize ?? 96;
  return (
    <Place {...pickPlace(p)}>
      <text {...T(fs, p.color ?? COLORS.money)} stroke={p.stroke === false ? "none" : INK} strokeWidth={fs / 16} paintOrder="stroke fill">
        {p.format ? p.format(v) : String(Math.round(v))}
      </text>
    </Place>
  );
};
