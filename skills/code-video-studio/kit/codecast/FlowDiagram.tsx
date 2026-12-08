/**
 * <FlowDiagram> — boxes and arrows that build up on cue (pipelines, architecture).
 *
 *   <FlowDiagram
 *     nodes={[
 *       { id: "react", x: 300, y: 420, label: "React", sub: "<MyVideo />", icon: "⚛", at: cue("React") },
 *       { id: "mp4",   x: 1500, y: 420, label: "MP4", color: "#4ADE80", at: cue("MP4") },
 *     ]}
 *     edges={[{ from: "react", to: "mp4", at: cue("MP4"), flow: true }]} />
 *
 * Node x/y = box center in screen px. Edges are clipped to the box edges, draw
 * themselves in, then (flow: true) send packets along the line.
 */
import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { springAt, tween } from "../core/motion";
import { FONT } from "../core/theme";
import { CODE_THEME, MONO_FONT } from "./syntax";

export interface FlowNode {
  id: string;
  x: number;
  y: number;
  w?: number;
  h?: number;
  label: string;
  sub?: string;
  icon?: string;
  color?: string;
  at?: number;
  /** Pulse/glow from this frame (e.g. "active step"). */
  activeAt?: number;
  activeUntil?: number;
}

export interface FlowEdge {
  from: string;
  to: string;
  at?: number;
  dur?: number;
  label?: string;
  color?: string;
  /** Packets travelling along the edge after it is drawn. */
  flow?: boolean;
  curve?: number;
}

export interface FlowDiagramProps {
  nodes: FlowNode[];
  edges?: FlowEdge[];
  fontSize?: number;
}

function clipToBox(cx: number, cy: number, w: number, h: number, dx: number, dy: number) {
  const sx = dx === 0 ? Infinity : w / 2 / Math.abs(dx);
  const sy = dy === 0 ? Infinity : h / 2 / Math.abs(dy);
  const s = Math.min(sx, sy);
  return { x: cx + dx * s, y: cy + dy * s };
}

export const FlowDiagram: React.FC<FlowDiagramProps> = ({ nodes, edges = [], fontSize = 34 }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const size = (n: FlowNode) => ({ w: n.w ?? 300, h: n.h ?? (n.sub ? 150 : 110) });

  return (
    <>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width={width}
        height={height}
        style={{ position: "absolute", inset: 0, overflow: "visible" }}
      >
        {edges.map((e, i) => {
          const a = byId.get(e.from);
          const b = byId.get(e.to);
          if (!a || !b) return null;
          const at = e.at ?? Math.max(a.at ?? 0, b.at ?? 0);
          if (frame < at) return null;
          const sa = size(a);
          const sb = size(b);
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const p0 = clipToBox(a.x, a.y, sa.w + 28, sa.h + 28, dx, dy);
          const p1 = clipToBox(b.x, b.y, sb.w + 36, sb.h + 36, -dx, -dy);
          const len = Math.hypot(p1.x - p0.x, p1.y - p0.y);
          const nx = -(p1.y - p0.y) / (len || 1);
          const ny = (p1.x - p0.x) / (len || 1);
          const c = e.curve ?? 0;
          const mx = (p0.x + p1.x) / 2 + nx * c;
          const my = (p0.y + p1.y) / 2 + ny * c;
          const d = `M ${p0.x} ${p0.y} Q ${mx} ${my} ${p1.x} ${p1.y}`;
          const draw = tween(frame, [at, at + (e.dur ?? 14)], [0, 1]);
          const color = e.color ?? CODE_THEME.accent;
          // arrow head direction = tangent at end
          const tx = p1.x - mx;
          const ty = p1.y - my;
          const tl = Math.hypot(tx, ty) || 1;
          const ux = tx / tl;
          const uy = ty / tl;
          const head = `M ${p1.x} ${p1.y} L ${p1.x - ux * 22 - uy * 13} ${p1.y - uy * 22 + ux * 13} L ${p1.x - ux * 22 + uy * 13} ${p1.y - uy * 22 - ux * 13} Z`;
          const packets = e.flow && draw >= 1 ? [0, 1, 2] : [];
          return (
            <g key={i}>
              <path
                d={d}
                fill="none"
                stroke={color}
                strokeWidth={5}
                strokeLinecap="round"
                pathLength={1}
                strokeDasharray={1}
                strokeDashoffset={1 - draw}
                opacity={0.9}
              />
              {draw >= 1 ? <path d={head} fill={color} /> : null}
              {packets.map((k) => {
                const t = (((frame - at) / 40 + k / 3) % 1 + 1) % 1;
                const qx = (1 - t) * (1 - t) * p0.x + 2 * (1 - t) * t * mx + t * t * p1.x;
                const qy = (1 - t) * (1 - t) * p0.y + 2 * (1 - t) * t * my + t * t * p1.y;
                return <circle key={k} cx={qx} cy={qy} r={8} fill="#FFFFFF" opacity={Math.sin(t * Math.PI)} />;
              })}
              {e.label && draw >= 1 ? (
                <text
                  x={mx + nx * 26}
                  y={my + ny * 26 - 4}
                  textAnchor="middle"
                  fontFamily={MONO_FONT}
                  fontSize={fontSize * 0.62}
                  fill={CODE_THEME.dim}
                >
                  {e.label}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
      {nodes.map((n) => {
        const at = n.at ?? 0;
        if (frame < at) return null;
        const { w, h } = size(n);
        const s = springAt(frame, at, fps, "pop");
        const color = n.color ?? CODE_THEME.accent;
        const active = n.activeAt !== undefined && frame >= n.activeAt && (n.activeUntil === undefined || frame < n.activeUntil);
        const pulse = active ? 0.5 + 0.5 * Math.sin((frame - (n.activeAt ?? 0)) * 0.25) : 0;
        return (
          <div
            key={n.id}
            style={{
              position: "absolute",
              left: n.x - w / 2,
              top: n.y - h / 2,
              width: w,
              height: h,
              borderRadius: 22,
              background: CODE_THEME.panel,
              border: `3px solid ${color}`,
              boxShadow: `0 20px 50px rgba(0,0,0,0.5), 0 0 ${20 + pulse * 40}px ${color}${active ? "AA" : "33"}`,
              transform: `scale(${s})`,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              {n.icon ? <span style={{ fontSize: fontSize * 1.05 }}>{n.icon}</span> : null}
              <span style={{ fontFamily: FONT.display, fontWeight: 900, fontSize, color: "#FFFFFF" }}>{n.label}</span>
            </div>
            {n.sub ? (
              <div style={{ fontFamily: MONO_FONT, fontSize: fontSize * 0.62, color }}>{n.sub}</div>
            ) : null}
          </div>
        );
      })}
    </>
  );
};
