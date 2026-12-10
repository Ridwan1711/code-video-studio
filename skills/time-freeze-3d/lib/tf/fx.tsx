import React from "react";
import * as THREE from "three";
import { COLORS } from "./theme";
import { TM, Toon, canvasTex, rand, useLook } from "./toon";

/**
 * World-time effects. Every component here takes `t` (world seconds), so the time keys
 * freeze, rewind or slip them without any extra code. t < 0 = not happened yet.
 */
type V3 = [number, number, number];

const G = -9.8;

/** Ballistic position: from + v t + g t^2 / 2. */
export const ballistic = (from: V3, v: V3, t: number, g = G): V3 => [from[0] + v[0] * t, from[1] + v[1] * t + 0.5 * g * t * t, from[2] + v[2] * t];

const ballTex = () =>
  canvasTex("ball", 256, 128, (c, w, h) => {
    c.fillStyle = "#FFFFFF";
    c.fillRect(0, 0, w, h);
    c.fillStyle = COLORS.ink;
    for (let i = 0; i < 9; i++) {
      const x = ((i * 0.37) % 1) * w;
      const y = (0.2 + ((i * 0.61) % 0.6)) * h;
      c.beginPath();
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        c.lineTo(x + Math.cos(a) * 16, y + Math.sin(a) * 16);
      }
      c.fill();
    }
  });

/**
 * A projectile (a big kicked ball by default) with shockwave rings and a speed trail.
 * `from`, `v` define the flight; `g` gravity (0 = straight line).
 */
export const Projectile: React.FC<{ t: number; from: V3; v: V3; g?: number; radius?: number; rings?: number; color?: string }> = ({
  t,
  from,
  v,
  g = -2,
  radius = 0.45,
  rings = 4,
  color = "#FFFFFF",
}) => {
  if (t < 0) return null;
  const p = ballistic(from, v, t, g);
  const vel = new THREE.Vector3(v[0], v[1] + g * t, v[2]);
  const speed = vel.length();
  const dir = vel.clone().normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  const e = new THREE.Euler().setFromQuaternion(q);
  const ringE = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir));
  const trailLen = Math.min(speed * 0.12, 2.4);
  return (
    <group>
      <TM geo={<sphereGeometry args={[radius, 32, 20]} />} color={color} map={ballTex()} position={p} rotation={[t * 9, t * 4, 0]} outline={0.05} />
      {/* speed trail */}
      <mesh position={[p[0] - dir.x * trailLen * 0.5, p[1] - dir.y * trailLen * 0.5, p[2] - dir.z * trailLen * 0.5]} rotation={e}>
        <cylinderGeometry args={[radius * 0.95, radius * 0.2, trailLen, 16, 1, true]} />
        <meshBasicMaterial color="#FFFFFF" transparent opacity={0.28} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      {/* shockwave rings left behind along the path */}
      {Array.from({ length: rings }).map((_, i) => {
        const born = i * 0.07;
        const age = t - born;
        if (age < 0 || age > 0.9) return null;
        const rp = ballistic(from, v, born, g);
        const rr = radius * (1.1 + age * 2.8);
        return (
          <mesh key={i} position={rp} rotation={ringE}>
            <torusGeometry args={[rr, 0.025 + 0.02 * (1 - age), 8, 48]} />
            <meshBasicMaterial color="#FFFFFF" transparent opacity={0.75 * (1 - age / 0.9)} depthWrite={false} />
          </mesh>
        );
      })}
    </group>
  );
};

/** A cartoon dust / smoke explosion: toon puffs pushed out from `at`, plus rocks with gravity. */
export const Burst: React.FC<{ t: number; at: V3; size?: number; puffs?: number; rocks?: number; seed?: number }> = ({
  t,
  at,
  size = 1.6,
  puffs = 16,
  rocks = 22,
  seed = 4,
}) => {
  if (t < 0) return null;
  const grow = 1 - Math.exp(-t * 6);
  const rise = t * 0.6;
  return (
    <group position={at}>
      {/* flash core */}
      {t < 0.25 && (
        <mesh>
          <icosahedronGeometry args={[size * (0.6 + t * 3), 2]} />
          <meshBasicMaterial color="#FFF2B0" transparent opacity={1 - t / 0.25} />
        </mesh>
      )}
      {Array.from({ length: puffs }).map((_, i) => {
        const a = rand(seed + i) * Math.PI * 2;
        const up = 0.2 + rand(seed + i * 3) * 0.9;
        const d = size * (0.6 + rand(seed + i * 5) * 0.9) * grow;
        const s = size * (0.35 + rand(seed + i * 7) * 0.45) * (0.4 + grow * 0.8) * Math.max(0.3, 1 - Math.max(0, t - 1.2) * 0.4);
        const hot = i % 3 !== 2 && t < 1.6;
        return (
          <TM
            key={i}
            geo={<icosahedronGeometry args={[1, 1]} />}
            color={hot ? (i % 2 ? "#F7A23A" : "#FFC94A") : "#A89F95"}
            emissive={hot ? "#E2581C" : undefined}
            position={[Math.cos(a) * d, up * d + rise * (1 + up), Math.sin(a) * d * 0.7]}
            scale={s}
            outline={0.03}
            shadow={false}
          />
        );
      })}
      {Array.from({ length: rocks }).map((_, i) => {
        const a = rand(seed + i * 13) * Math.PI * 2;
        const sp = 3 + rand(seed + i * 17) * 5;
        const vy = 3 + rand(seed + i * 19) * 6;
        let y = vy * t + 0.5 * G * t * t;
        let tt = t;
        if (y < -at[1]) {
          // landed: stop where it hit
          const tl = (vy + Math.sqrt(vy * vy + 2 * -G * at[1])) / -G;
          tt = tl;
          y = -at[1];
        }
        return (
          <TM
            key={`r${i}`}
            geo={<dodecahedronGeometry args={[0.07 + rand(seed + i) * 0.08, 0]} />}
            color={i % 2 ? "#E9E1D3" : "#8B7B67"}
            position={[Math.cos(a) * sp * tt, y + 0.06, Math.sin(a) * sp * tt]}
            rotation={[tt * 8 + i, tt * 6, 0]}
            outline={0.08}
            shadow={false}
          />
        );
      })}
    </group>
  );
};

/**
 * Falling leaves in a box around `center`. They loop on world time (so they hang in the air when
 * time stops) and can be blown out by a burst (`burstAt`, `burstT`).
 */
export const Leaves: React.FC<{ t: number; center?: V3; box?: V3; count?: number; seed?: number }> = ({
  t,
  center = [0, 2.5, 0],
  box = [8, 5, 10],
  count = 70,
  seed = 7,
}) => {
  const { rehearsal } = useLook();
  if (rehearsal > 0.5) return null;
  return (
    <group position={center}>
      {Array.from({ length: count }).map((_, i) => {
        const fall = 0.5 + rand(seed + i) * 0.6;
        const ph = rand(seed + i * 3);
        const yy = ((((ph - (t * fall) / box[1]) % 1) + 1) % 1) - 0.5;
        const x = (rand(seed + i * 5) - 0.5) * box[0] + Math.sin(t * 2 + i) * 0.35;
        const z = (rand(seed + i * 7) - 0.5) * box[2];
        const col = COLORS.leaves[i % COLORS.leaves.length];
        return (
          <mesh key={i} position={[x, yy * box[1], z]} rotation={[t * 3 + i, t * 2.3 + i * 0.7, i]}>
            <planeGeometry args={[0.16, 0.11]} />
            <Toon color={col} side={THREE.DoubleSide} />
          </mesh>
        );
      })}
    </group>
  );
};
