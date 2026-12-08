/**
 * Everyday props. All accept PlaceProps (x, y, scale, rotate, at, enter,
 * exitAt, float...). Origin is the visual center unless noted.
 */
import React from "react";
import { useCurrentFrame } from "remotion";
import { pickPlace, Place, PlaceProps } from "../core/Place";
import { tween } from "../core/motion";
import { estimateTextWidth, fitFontSize } from "../core/text";
import { useStage } from "../stage/Stage";
import { FONT, INK } from "../core/theme";

const txt = (size: number, fill: string, extra: React.SVGProps<SVGTextElement> = {}) => ({
  textAnchor: "middle" as const,
  fontFamily: FONT.display,
  fontWeight: 900,
  fontSize: size,
  fill,
  ...extra,
});

/** Origin = bottom of the pole. */
export const TrafficLight: React.FC<PlaceProps & { state?: "red" | "yellow" | "green"; height?: number }> = (p) => {
  const h = p.height ?? 510;
  const on = p.state ?? "red";
  const lamp = (c: "red" | "yellow" | "green", y: number, color: string) => (
    <circle cx={0} cy={y} r={26} fill={on === c ? color : "#475569"} stroke={INK} strokeWidth={4} />
  );
  return (
    <Place {...pickPlace(p)}>
      <rect x={-11} y={-h} width={22} height={h} fill="#334155" stroke={INK} strokeWidth={5} />
      <rect x={-49} y={-h - 20} width={98} height={230} rx={18} fill="#1E293B" stroke={INK} strokeWidth={6} />
      {lamp("red", -h + 30, "#EF4444")}
      {lamp("yellow", -h + 95, "#FACC15")}
      {lamp("green", -h + 160, "#22C55E")}
    </Place>
  );
};

export const Lightbulb: React.FC<PlaceProps & { label?: string; on?: boolean }> = (p) => {
  const frame = useCurrentFrame();
  const glow = 0.5 + 0.5 * Math.sin(frame * 0.3);
  const on = p.on !== false;
  return (
    <Place {...pickPlace(p)}>
      {on
        ? [0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
            <line
              key={a}
              x1={0}
              y1={-82}
              x2={0}
              y2={-104 - glow * 12}
              transform={`rotate(${a})`}
              stroke="#F59E0B"
              strokeWidth={8}
              strokeLinecap="round"
            />
          ))
        : null}
      <circle cx={0} cy={0} r={62} fill={on ? "#FEF08A" : "#E2E8F0"} stroke={INK} strokeWidth={6} />
      <rect x={-22} y={54} width={44} height={26} rx={6} fill="#94A3B8" stroke={INK} strokeWidth={5} />
      {p.label !== "" ? <text {...txt(38, INK)} y={13}>{p.label ?? "AHA!"}</text> : null}
    </Place>
  );
};

export const MoneyBill: React.FC<PlaceProps & { value?: string; color?: string }> = (p) => (
  <Place {...pickPlace(p)}>
    <rect x={-70} y={-36} width={140} height={72} rx={8} fill={p.color ?? "#4ADE80"} stroke={INK} strokeWidth={5} />
    <rect x={-58} y={-25} width={116} height={50} rx={5} fill="none" stroke="#166534" strokeWidth={3} />
    <circle cx={0} cy={0} r={16} fill="none" stroke="#166534" strokeWidth={4} />
    <text {...txt(18, "#166534")} x={-38} y={7}>Rp</text>
    <text {...txt(18, "#166534")} x={40} y={7}>{p.value ?? "100"}</text>
  </Place>
);

export const MoneyBag: React.FC<PlaceProps & { label?: string; sub?: string; color?: string }> = (p) => (
  <Place {...pickPlace(p)}>
    <ellipse cx={0} cy={40} rx={135} ry={110} fill={p.color ?? "#F59E0B"} stroke={INK} strokeWidth={8} />
    <path d="M -55 -60 L 55 -60 L 35 -100 L -35 -100 Z" fill="#D97706" stroke={INK} strokeWidth={7} strokeLinejoin="round" />
    <path d="M -60 -62 Q 0 -40 60 -62" fill="none" stroke={INK} strokeWidth={7} />
    <text {...txt(44, "#FFFFFF", { stroke: INK, strokeWidth: 3, paintOrder: "stroke fill" })} y={p.sub ? 30 : 52}>
      {p.label ?? "Rp"}
    </text>
    {p.sub ? <text {...txt(26, INK)} y={78}>{p.sub}</text> : null}
  </Place>
);

/** Spinning coin (spin = squash on X). */
export const Coin: React.FC<PlaceProps & { r?: number; spin?: boolean }> = (p) => {
  const frame = useCurrentFrame();
  const r = p.r ?? 34;
  const sx = p.spin === false ? 1 : Math.max(0.15, Math.abs(Math.cos(frame * 0.12 + (p.seed ?? 0))));
  return (
    <Place {...pickPlace(p)}>
      <g transform={`scale(${sx} 1)`}>
        <circle cx={0} cy={0} r={r} fill="#FACC15" stroke={INK} strokeWidth={5} />
        <circle cx={0} cy={0} r={r * 0.68} fill="none" stroke="#CA8A04" strokeWidth={4} />
        <text {...txt(r * 0.7, "#CA8A04")} y={r * 0.25}>$</text>
      </g>
    </Place>
  );
};

export const Heart: React.FC<PlaceProps & { size?: number; color?: string; beating?: boolean }> = (p) => {
  const frame = useCurrentFrame();
  const s = (p.size ?? 60) / 40;
  const b = p.beating ? 1 + Math.max(0, Math.sin(frame * 0.4)) * 0.12 : 1;
  return (
    <Place {...pickPlace(p)}>
      <path
        transform={`scale(${s * b})`}
        d="M 0 16 C -30 -6 -18 -34 0 -16 C 18 -34 30 -6 0 16 Z"
        fill={p.color ?? "#EF4444"}
        stroke={INK}
        strokeWidth={3}
        strokeLinejoin="round"
      />
    </Place>
  );
};

/** 4-point twinkle star. */
export const Sparkle: React.FC<PlaceProps & { size?: number; color?: string; twinkle?: boolean }> = (p) => {
  const frame = useCurrentFrame();
  const tw = p.twinkle === false ? 1 : 0.65 + 0.4 * Math.abs(Math.sin(frame * 0.18 + (p.seed ?? 0) * 1.7));
  const s = ((p.size ?? 40) / 36) * tw;
  return (
    <Place {...pickPlace(p)}>
      <path
        transform={`scale(${s})`}
        d="M 0 -18 Q 3 -3 18 0 Q 3 3 0 18 Q -3 3 -18 0 Q -3 -3 0 -18 Z"
        fill={p.color ?? "#FACC15"}
        stroke={INK}
        strokeWidth={2.5}
      />
    </Place>
  );
};

export const GiftBox: React.FC<PlaceProps & { color?: string; ribbon?: string; size?: number }> = (p) => {
  const s = (p.size ?? 90) / 90;
  return (
    <Place {...pickPlace(p)}>
      <g transform={`scale(${s})`}>
        <rect x={-45} y={-40} width={90} height={80} rx={8} fill={p.color ?? "#F43F5E"} stroke={INK} strokeWidth={5} />
        <rect x={-52} y={-56} width={104} height={22} rx={6} fill={p.color ?? "#F43F5E"} stroke={INK} strokeWidth={5} />
        <rect x={-10} y={-56} width={20} height={96} fill={p.ribbon ?? "#FACC15"} />
        <path d="M 0 -56 Q -32 -86 -34 -62 Q -30 -52 0 -56 Q 30 -52 34 -62 Q 32 -86 0 -56 Z" fill={p.ribbon ?? "#FACC15"} stroke={INK} strokeWidth={4} />
      </g>
    </Place>
  );
};

/** Company / shop sign. */
export const Signboard: React.FC<
  PlaceProps & { title: string; subtitle?: string; bg?: string; color?: string; subColor?: string; width?: number; fontSize?: number }
> = (p) => {
  const { W } = useStage();
  const fs0 = p.fontSize ?? 54;
  const maxW = p.width ?? W - 60;
  const fs = fitFontSize(p.title, fs0, maxW - 100);
  const subFs = fitFontSize(p.subtitle ?? "", 26, maxW - 80, 800);
  const w = p.width ?? Math.min(maxW, Math.max(estimateTextWidth(p.title, fs) + 100, p.subtitle ? estimateTextWidth(p.subtitle, subFs) + 80 : 0));
  const h = p.subtitle ? 136 : 104;
  return (
    <Place {...pickPlace(p)}>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={24} fill={p.bg ?? "#1E293B"} stroke={INK} strokeWidth={8} />
      <text {...txt(fs, p.color ?? "#FACC15")} y={p.subtitle ? -6 : fs * 0.36}>{p.title}</text>
      {p.subtitle ? <text {...txt(subFs, p.subColor ?? "#E2E8F0", { fontWeight: 800 })} y={42}>{p.subtitle}</text> : null}
    </Place>
  );
};

/** Desk / bank counter. Origin = top-center of the counter. */
export const Counter: React.FC<PlaceProps & { width?: number; height?: number; color?: string; top?: string }> = (p) => {
  const w = p.width ?? 520;
  const h = p.height ?? 190;
  return (
    <Place {...pickPlace(p)}>
      <rect x={-w / 2} y={25} width={w} height={h} rx={14} fill={p.color ?? "#94A3B8"} stroke={INK} strokeWidth={7} />
      <rect x={-w / 2 - 20} y={0} width={w + 40} height={35} rx={10} fill={p.top ?? "#64748B"} stroke={INK} strokeWidth={6} />
    </Place>
  );
};

/**
 * Hand-drawn arrow from the origin to (dx, dy), drawn on over `drawFrames`.
 * `curve` bends it (0 = straight, ±0.4 = strong arc).
 */
export const Arrow: React.FC<
  PlaceProps & { dx: number; dy: number; curve?: number; color?: string; width?: number; drawFrames?: number }
> = (p) => {
  const frame = useCurrentFrame();
  const at = p.at ?? 0;
  const t = tween(frame, [at, at + (p.drawFrames ?? 14)], [0, 1]);
  const c = p.curve ?? 0.25;
  const mx = p.dx / 2 - p.dy * c;
  const my = p.dy / 2 + p.dx * c;
  const ang = Math.atan2(p.dy - my, p.dx - mx);
  const head = 26;
  const col = p.color ?? "#EF4444";
  const w = p.width ?? 10;
  return (
    <Place {...pickPlace({ ...p, enter: p.enter ?? "none" })}>
      <path
        d={`M 0 0 Q ${mx} ${my} ${p.dx} ${p.dy}`}
        fill="none"
        stroke={col}
        strokeWidth={w}
        strokeLinecap="round"
        pathLength={1}
        strokeDasharray={1}
        strokeDashoffset={1 - t}
      />
      {t > 0.92 ? (
        <path
          d={`M ${p.dx} ${p.dy} L ${p.dx - head * Math.cos(ang - 0.5)} ${p.dy - head * Math.sin(ang - 0.5)} M ${p.dx} ${p.dy} L ${
            p.dx - head * Math.cos(ang + 0.5)
          } ${p.dy - head * Math.sin(ang + 0.5)}`}
          stroke={col}
          strokeWidth={w}
          strokeLinecap="round"
          fill="none"
        />
      ) : null}
    </Place>
  );
};

export const Calendar: React.FC<PlaceProps & { day: string | number; month?: string; color?: string }> = (p) => (
  <Place {...pickPlace(p)}>
    <rect x={-80} y={-90} width={160} height={180} rx={16} fill="#FFFFFF" stroke={INK} strokeWidth={7} />
    <path d="M -80 -50 L -80 -74 Q -80 -90 -64 -90 L 64 -90 Q 80 -90 80 -74 L 80 -50 Z" fill={p.color ?? "#EF4444"} stroke={INK} strokeWidth={7} />
    <text {...txt(26, "#FFFFFF")} y={-60}>{p.month ?? "HARI"}</text>
    <text {...txt(84, INK)} y={50}>{String(p.day)}</text>
    <line x1={-40} y1={-104} x2={-40} y2={-76} stroke={INK} strokeWidth={8} strokeLinecap="round" />
    <line x1={40} y1={-104} x2={40} y2={-76} stroke={INK} strokeWidth={8} strokeLinecap="round" />
  </Place>
);

export const Phone: React.FC<PlaceProps & { screen?: string; text?: string; textColor?: string }> = (p) => (
  <Place {...pickPlace(p)}>
    <rect x={-80} y={-150} width={160} height={300} rx={26} fill={INK} />
    <rect x={-68} y={-128} width={136} height={250} rx={14} fill={p.screen ?? "#38BDF8"} />
    <rect x={-22} y={-142} width={44} height={8} rx={4} fill="#475569" />
    {p.text ? (
      <text {...txt(30, p.textColor ?? "#FFFFFF")} y={8}>
        {p.text}
      </text>
    ) : null}
  </Place>
);

/** Origin = bottom-center. */
export const House: React.FC<PlaceProps & { color?: string; roof?: string; door?: string }> = (p) => (
  <Place {...pickPlace(p)}>
    <rect x={-150} y={-200} width={300} height={200} fill={p.color ?? "#FDE68A"} stroke={INK} strokeWidth={7} />
    <path d="M -185 -195 L 0 -330 L 185 -195 Z" fill={p.roof ?? "#EF4444"} stroke={INK} strokeWidth={7} strokeLinejoin="round" />
    <rect x={-35} y={-120} width={70} height={120} rx={6} fill={p.door ?? "#92400E"} stroke={INK} strokeWidth={6} />
    <rect x={-120} y={-160} width={60} height={55} rx={4} fill="#BAE6FD" stroke={INK} strokeWidth={5} />
    <rect x={60} y={-160} width={60} height={55} rx={4} fill="#BAE6FD" stroke={INK} strokeWidth={5} />
  </Place>
);

/** Side-view car facing right. Origin = road contact point (bottom-center). */
export const Car: React.FC<PlaceProps & { color?: string; spin?: boolean }> = (p) => {
  const frame = useCurrentFrame();
  const rot = p.spin === false ? 0 : frame * 12;
  const wheel = (cx: number) => (
    <g transform={`translate(${cx} -34) rotate(${rot})`}>
      <circle r={34} fill={INK} />
      <circle r={14} fill="#CBD5E1" />
      <line x1={-14} y1={0} x2={14} y2={0} stroke={INK} strokeWidth={4} />
    </g>
  );
  return (
    <Place {...pickPlace(p)}>
      <path
        d="M -170 -40 L -170 -100 Q -160 -118 -120 -120 L -80 -180 Q -70 -192 -50 -192 L 60 -192 Q 80 -192 92 -178 L 130 -122 Q 168 -118 176 -96 L 178 -40 Z"
        fill={p.color ?? "#3B82F6"}
        stroke={INK}
        strokeWidth={7}
        strokeLinejoin="round"
      />
      <path d="M -66 -128 L -42 -172 L 0 -172 L 0 -128 Z" fill="#BAE6FD" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
      <path d="M 14 -128 L 14 -172 L 58 -172 L 92 -128 Z" fill="#BAE6FD" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
      <circle cx={164} cy={-92} r={9} fill="#FEF08A" stroke={INK} strokeWidth={3} />
      {wheel(-100)}
      {wheel(105)}
    </Place>
  );
};

/** Origin = bottom of the trunk. */
export const Tree: React.FC<PlaceProps & { color?: string; sway?: boolean }> = (p) => {
  const frame = useCurrentFrame();
  const sway = p.sway === false ? 0 : Math.sin(frame * 0.05 + (p.seed ?? 0)) * 2;
  return (
    <Place {...pickPlace(p)}>
      <rect x={-18} y={-150} width={36} height={150} rx={6} fill="#92400E" stroke={INK} strokeWidth={6} />
      <g transform={`rotate(${sway} 0 -150)`}>
        {/* stroked blobs, then the same blobs unstroked on top = one merged outline */}
        {[
          [0, -235, 95],
          [-72, -180, 62],
          [72, -180, 62],
          [0, -170, 70],
        ].map(([cx, cy, r], i) => (
          <circle key={`o${i}`} cx={cx} cy={cy} r={r} fill={p.color ?? "#4ADE80"} stroke={INK} strokeWidth={7} />
        ))}
        {[
          [0, -235, 95],
          [-72, -180, 62],
          [72, -180, 62],
          [0, -170, 70],
        ].map(([cx, cy, r], i) => (
          <circle key={`f${i}`} cx={cx} cy={cy} r={r - 3.5} fill={p.color ?? "#4ADE80"} />
        ))}
      </g>
    </Place>
  );
};
