/**
 * mx parts: reusable mechanical pieces built from code (no 3D files).
 *   Gear, Coil, Shaft, FlowPipe (fluid moving in a glass pipe), FlowDots (particles on a path:
 *   water, electrons, air), GuideArc (dashed rotation arrow), SpinBlur (motion disc at real speed),
 *   Bolt ring, Label anchors are plain V3 points used by the script.
 */
import React, { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { V3 } from "./core";
import { canvasTexture, Glass, Glow, Toon } from "./materials";

/* ------------------------------------------------------------------------ Gear -- */
export const Gear: React.FC<{
  teeth?: number;
  radius?: number;
  width?: number;
  hole?: number;
  color?: string;
  position?: V3;
  rotation?: V3;
}> = ({ teeth = 14, radius = 0.5, width = 0.18, hole = 0.08, color = "#F2C230", position, rotation }) => {
  const geo = useMemo(() => {
    const s = new THREE.Shape();
    const inner = radius * 0.82;
    const steps = teeth * 4;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const r = i % 4 === 1 || i % 4 === 2 ? radius : inner;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) s.moveTo(x, y);
      else s.lineTo(x, y);
    }
    const h = new THREE.Path();
    h.absarc(0, 0, hole, 0, Math.PI * 2, true);
    s.holes.push(h);
    const g = new THREE.ExtrudeGeometry(s, { depth: width, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1 });
    g.translate(0, 0, -width / 2);
    return g;
  }, [teeth, radius, width, hole]);
  return (
    <mesh geometry={geo} position={position} rotation={rotation} castShadow>
      <Toon color={color} />
    </mesh>
  );
};

/* ------------------------------------------------------------------------ Coil -- */
/** Copper winding: stacked rings around the Y axis. */
export const Coil: React.FC<{ radius?: number; turns?: number; height?: number; wire?: number; color?: string; position?: V3; rotation?: V3; glow?: number }> = ({
  radius = 0.3,
  turns = 8,
  height = 0.4,
  wire = 0.025,
  color = "#E8894A",
  position,
  rotation,
  glow = 0,
}) => (
  <group position={position} rotation={rotation}>
    {Array.from({ length: turns }).map((_, i) => (
      <mesh key={i} position={[0, -height / 2 + (i + 0.5) * (height / turns), 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[radius, wire, 6, 28]} />
        <Toon color={color} emissive="#FFB347" emissiveIntensity={glow * 0.7} />
      </mesh>
    ))}
  </group>
);

/* ------------------------------------------------------------------------ Shaft -- */
export const Shaft: React.FC<{ from: V3; to: V3; radius?: number; color?: string; stripe?: string; angle?: number }> = ({
  from,
  to,
  radius = 0.06,
  color = "#B9C2D6",
  stripe = "#E5484D",
  angle = 0,
}) => {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const len = a.distanceTo(b);
  const mid = a.clone().add(b).multiplyScalar(0.5);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return (
    <group position={mid.toArray() as V3} quaternion={q}>
      <group rotation={[0, angle, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[radius, radius, len, 16]} />
          <Toon color={color} />
        </mesh>
        {/* a painted stripe so the rotation is readable */}
        <mesh position={[radius * 0.92, 0, 0]}>
          <boxGeometry args={[radius * 0.3, len * 0.9, radius * 0.5]} />
          <Toon color={stripe} />
        </mesh>
      </group>
    </group>
  );
};

/* ------------------------------------------------------------------------ paths -- */
export function curveOf(points: V3[], closed = false, tension = 0.5) {
  return new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed, "catmullrom", tension);
}

const stripeTex = () =>
  canvasTexture(256, 64, (c) => {
    c.fillStyle = "#2F7DE1";
    c.fillRect(0, 0, 256, 64);
    c.fillStyle = "#5FB2FF";
    for (let i = 0; i < 4; i++) c.fillRect(i * 64, 0, 26, 64);
    c.fillStyle = "#D8F0FF";
    for (let i = 0; i < 4; i++) c.fillRect(i * 64 + 4, 0, 6, 64);
  });

/**
 * A pipe with fluid inside. The fluid stripes move with `flow` (world units travelled),
 * so a slow-motion clock slows the water too. `fill` (0..1) = how far the fluid has reached.
 */
export const FlowPipe: React.FC<{
  points: V3[];
  radius?: number;
  flow: number;
  fill?: number;
  glass?: number;
  shell?: string;
  segments?: number;
}> = ({ points, radius = 0.16, flow, fill = 1, glass = 1, shell = "#9AA6BF", segments = 120 }) => {
  const curve = useMemo(() => curveOf(points), [points]);
  const len = useMemo(() => curve.getLength(), [curve]);
  const outer = useMemo(() => new THREE.TubeGeometry(curve, segments, radius, 16, false), [curve, radius, segments]);
  const tex = useMemo(() => stripeTex(), []);
  const innerGeo = useMemo(() => {
    if (fill <= 0.001) return null;
    const pts = curve.getSpacedPoints(segments).slice(0, Math.max(2, Math.round(segments * Math.min(1, fill)) + 1));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), Math.max(2, pts.length * 2), radius * 0.72, 12, false);
  }, [curve, fill, radius, segments]);
  // TubeGeometry: u runs along the curve, so stripes drawn along x cross the pipe.
  // The canvas holds 4 stripes; one stripe every ~0.45 world units.
  tex.repeat.set(Math.max(1, (len * Math.min(1, fill)) / 1.8), 1);
  tex.offset.set(-flow / 1.8, 0);
  return (
    <group>
      {innerGeo && (
        <mesh geometry={innerGeo}>
          <Toon color="#FFFFFF" map={tex} emissive="#1F5FBF" emissiveIntensity={0.25} />
        </mesh>
      )}
      {glass > 0.001 && (
        <mesh geometry={outer} renderOrder={3}>
          <Glass opacity={glass} color="#CFE6FF" />
        </mesh>
      )}
      {glass < 0.999 && (
        <mesh geometry={outer}>
          <Toon color={shell} opacity={1 - glass} />
        </mesh>
      )}
    </group>
  );
};

/**
 * Particles travelling along a path (water drops, electrons). `travel` = world units moved.
 * `visible` (0..1) trims how far along the path dots may appear.
 */
export const FlowDots: React.FC<{
  points: V3[];
  closed?: boolean;
  count?: number;
  travel: number;
  size?: number;
  color?: string;
  visible?: number;
  stretch?: number;
  opacity?: number;
}> = ({ points, closed = false, count = 24, travel, size = 0.05, color = "#FFE066", visible = 1, stretch = 1, opacity = 1 }) => {
  const curve = useMemo(() => curveOf(points, closed), [points, closed]);
  const len = useMemo(() => curve.getLength(), [curve]);
  const ref = useRef<THREE.InstancedMesh>(null);
  const m = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const up = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    for (let i = 0; i < count; i++) {
      let u = (((travel / len + i / count) % 1) + 1) % 1;
      const show = u <= visible;
      if (!closed) u = Math.min(u, 0.999);
      const p = curve.getPointAt(u);
      const tan = curve.getTangentAt(u);
      q.setFromUnitVectors(up, tan);
      const s = show ? size : 0;
      m.compose(p, q, new THREE.Vector3(s, s * stretch, s));
      mesh.setMatrixAt(i, m);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false} renderOrder={4}>
      <sphereGeometry args={[1, 10, 8]} />
      <Glow color={color} opacity={opacity} />
    </instancedMesh>
  );
};

/* ------------------------------------------------------------------------ guides -- */
/** Dashed arc with an arrowhead, lying in the XZ plane of its group (rotate the group to aim it). */
export const GuideArc: React.FC<{
  radius: number;
  from?: number;
  to?: number;
  color?: string;
  opacity?: number;
  position?: V3;
  rotation?: V3;
  dash?: number;
  thick?: number;
  phase?: number;
}> = ({ radius, from = 0.2, to = Math.PI * 1.4, color = "#FFFFFF", opacity = 1, position, rotation, dash = 18, thick = 0.018, phase = 0 }) => {
  if (opacity <= 0.01) return null;
  const n = dash;
  const items = [];
  for (let i = 0; i < n; i++) {
    const a0 = from + ((to - from) * (i + 0.15 + phase)) / n;
    const a1 = from + ((to - from) * (i + 0.6 + phase)) / n;
    const am = (a0 + a1) / 2;
    const l = radius * (a1 - a0);
    items.push(
      <mesh key={i} position={[Math.cos(am) * radius, 0, -Math.sin(am) * radius]} rotation={[0, am, 0]}>
        <boxGeometry args={[thick, thick, l]} />
        <Glow color={color} opacity={opacity} />
      </mesh>,
    );
  }
  const ae = to;
  return (
    <group position={position} rotation={rotation}>
      {items}
      <mesh position={[Math.cos(ae) * radius, 0, -Math.sin(ae) * radius]} rotation={[0, ae, 0]}>
        <group rotation={[-Math.PI / 2, 0, 0]}>
          <mesh rotation={[0, 0, 0]}>
            <coneGeometry args={[thick * 3.2, thick * 7, 4]} />
            <Glow color={color} opacity={opacity} />
          </mesh>
        </group>
      </mesh>
    </group>
  );
};

let blurTex: THREE.Texture | null = null;
/** Motion disc for a part spinning too fast to see (shown when spin().blur > 0). Lies in XZ. */
export const SpinBlur: React.FC<{ radius: number; inner?: number; amount: number; color?: string; position?: V3; rotation?: V3 }> = ({
  radius,
  inner = 0,
  amount,
  color = "#FFFFFF",
  position,
  rotation,
}) => {
  if (!blurTex)
    blurTex = canvasTexture(256, 256, (c) => {
      const g = c.createRadialGradient(128, 128, 10, 128, 128, 128);
      g.addColorStop(0, "rgba(255,255,255,0.0)");
      g.addColorStop(0.55, "rgba(255,255,255,0.35)");
      g.addColorStop(0.92, "rgba(255,255,255,0.55)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, 256, 256);
      c.strokeStyle = "rgba(255,255,255,0.7)";
      c.lineWidth = 3;
      for (let i = 0; i < 5; i++) {
        c.beginPath();
        c.arc(128, 128, 70 + i * 11, i * 1.3, i * 1.3 + 1.6);
        c.stroke();
      }
    });
  if (amount <= 0.01) return null;
  return (
    <mesh position={position} rotation={[-Math.PI / 2 + (rotation?.[0] ?? 0), rotation?.[1] ?? 0, rotation?.[2] ?? 0]} renderOrder={5}>
      <ringGeometry args={[inner, radius, 48]} />
      <meshBasicMaterial map={blurTex} color={color} transparent opacity={amount * 0.85} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
    </mesh>
  );
};

/** Ring of bolt heads (decoration that makes rotation readable). */
export const BoltRing: React.FC<{ radius: number; count?: number; size?: number; color?: string; y?: number }> = ({ radius, count = 8, size = 0.04, color = "#59607A", y = 0 }) =>
  <group>
    {Array.from({ length: count }).map((_, i) => {
      const a = (i / count) * Math.PI * 2;
      return (
        <mesh key={i} position={[Math.cos(a) * radius, y, Math.sin(a) * radius]}>
          <cylinderGeometry args={[size, size, size * 0.8, 6]} />
          <Toon color={color} />
        </mesh>
      );
    })}
  </group>;
