import React from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { useCurrentFrame } from "remotion";

type V3 = [number, number, number];

export type CamKey = {
  at: number;
  pos: V3;
  look: V3;
  fov?: number;
  /** frames to travel from the previous pose (default 20). 0 = hard cut */
  dur?: number;
  /** handheld shake amplitude in units (default 0.03) */
  shake?: number;
  /** slow dolly toward the look point, units per second (default 0.15) */
  push?: number;
  /** roll in radians (dutch angle) */
  roll?: number;
};

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const noise = (f: number, seed: number) => Math.sin(f * 0.071 + seed) * 0.6 + Math.sin(f * 0.137 + seed * 2.3) * 0.3 + Math.sin(f * 0.29 + seed * 5.1) * 0.1;

export function cameraAt(keys: CamKey[], f: number, fps = 30) {
  const ks = [...keys].sort((a, b) => a.at - b.at);
  let i = 0;
  while (i + 1 < ks.length && ks[i + 1].at <= f) i++;
  const k = ks[i];
  const prev = ks[i - 1];
  const dur = k.dur ?? 20;
  let pos = k.pos;
  let look = k.look;
  let fov = k.fov ?? 45;
  let roll = k.roll ?? 0;
  if (prev && dur > 0 && f < k.at + dur) {
    const p = ease(Math.max(0, (f - k.at) / dur));
    pos = lerp3(prev.pos, k.pos, p);
    look = lerp3(prev.look, k.look, p);
    fov = (prev.fov ?? 45) + ((k.fov ?? 45) - (prev.fov ?? 45)) * p;
    roll = (prev.roll ?? 0) + ((k.roll ?? 0) - (prev.roll ?? 0)) * p;
  }
  // slow push in
  const held = Math.max(0, f - (k.at + (prev && dur > 0 ? dur : 0))) / fps;
  const dir = new THREE.Vector3(look[0] - pos[0], look[1] - pos[1], look[2] - pos[2]).normalize();
  const push = (k.push ?? 0.15) * held;
  pos = [pos[0] + dir.x * push, pos[1] + dir.y * push, pos[2] + dir.z * push];
  const sh = k.shake ?? 0.03;
  pos = [pos[0] + noise(f, 1) * sh, pos[1] + noise(f, 7) * sh, pos[2]];
  look = [look[0] + noise(f, 3) * sh * 0.6, look[1] + noise(f, 11) * sh * 0.6, look[2]];
  // travel speed (for whip blur)
  let speed = 0;
  if (prev && dur > 0 && f >= k.at && f < k.at + dur) {
    const d = Math.hypot(k.pos[0] - prev.pos[0], k.pos[1] - prev.pos[1], k.pos[2] - prev.pos[2]);
    const t = (f - k.at) / dur;
    speed = (d / dur) * (t < 0.5 ? 12 * t * t : 12 * (1 - t) * (1 - t)) ;
  }
  return { pos, look, fov, roll, speed };
}

/** Puts the R3F camera on the key track. Place inside <ThreeCanvas>. */
export const CameraRig: React.FC<{ keys: CamKey[] }> = ({ keys }) => {
  const f = useCurrentFrame();
  const cam = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const c = cameraAt(keys, f);
  cam.position.set(...c.pos);
  cam.up.set(Math.sin(c.roll), Math.cos(c.roll), 0);
  cam.lookAt(...c.look);
  cam.fov = c.fov;
  cam.near = 0.05;
  cam.far = 400;
  cam.updateProjectionMatrix();
  return null;
};
