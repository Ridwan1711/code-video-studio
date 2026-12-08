/**
 * mx core: word cues, the slow-motion clock and the camera path.
 * Everything here is a pure function of the frame, so the 3D world (inside ThreeCanvas)
 * and the 2D overlays (labels projected from 3D) always agree.
 */
import * as THREE from "three";

export type V3 = [number, number, number];

/* ------------------------------------------------------------------ timeline + cues -- */

export interface TlWord {
  text: string;
  startFrame: number;
  endFrame: number;
}
export interface TlScene {
  id: string;
  startFrame: number;
  durationFrames: number;
  audioFile: string;
  words: TlWord[];
}
export interface Timeline {
  fps: number;
  totalFrames: number;
  scenes: TlScene[];
}

/** A word with absolute frames. */
export interface AbsWord extends TlWord {
  scene: string;
  key: string;
}

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}-]/gu, "");

export function absWords(tl: Timeline): AbsWord[] {
  return tl.scenes.flatMap((s) =>
    s.words.map((w) => ({
      ...w,
      scene: s.id,
      key: norm(w.text),
      startFrame: s.startFrame + w.startFrame,
      endFrame: s.startFrame + w.endFrame,
    })),
  );
}

/**
 * A cue is a frame number or a word spec:
 *   "bendungan"            first word "bendungan" (case/punctuation ignored)
 *   "muter#3"              third "muter" in the whole video
 *   "s6/muter#2"           second "muter" inside the scene whose id starts with "s6"
 *   "klik+6" / "klik-10"   offset in frames
 *   "klik>"                end of the word instead of its start
 *   "s3"                   start of the scene whose id starts with "s3"
 *   "end" / "end-30"       the last frame of the video (+ offset)
 */
export type Cue = number | string;

export function makeCue(tl: Timeline, total: number) {
  const words = absWords(tl);
  return (c: Cue): number => {
    if (typeof c === "number") return c;
    let rest = c.trim();
    let off = 0;
    const mo = rest.match(/([+-]\d+)$/);
    if (mo) {
      off = Number(mo[1]);
      rest = rest.slice(0, -mo[1].length);
    }
    const atEnd = rest.endsWith(">");
    if (atEnd) rest = rest.slice(0, -1);
    let nth = 1;
    const mn = rest.match(/#(\d+)$/);
    if (mn) {
      nth = Number(mn[1]);
      rest = rest.slice(0, -mn[0].length);
    }
    let scope = "";
    const slash = rest.indexOf("/");
    if (slash >= 0) {
      scope = rest.slice(0, slash);
      rest = rest.slice(slash + 1);
    }
    const word = norm(rest);
    if (word === "end") return total - 1 + off;
    const inScope = (id: string) => !scope || id === scope || id.startsWith(`${scope}_`);
    const pool = words.filter((w) => inScope(w.scene) && w.key.startsWith(word));
    const exact = pool.filter((w) => w.key === word);
    const list = exact.length >= nth ? exact : pool;
    const hit = list[nth - 1];
    if (!hit) {
      const sc = !scope && tl.scenes.find((s) => s.id === rest || s.id.startsWith(`${rest}_`));
      if (sc) return sc.startFrame + off;
      throw new Error(`mx: cue "${c}" not found in the narration`);
    }
    return (atEnd ? hit.endFrame : hit.startFrame) + off;
  };
}

/* ------------------------------------------------------------------ easing + helpers -- */

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};
export const easeInOut = (x: number) => {
  const t = clamp01(x);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
export const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
export const easeOutBack = (x: number) => {
  const t = clamp01(x);
  const c1 = 1.9;
  return 1 + (c1 + 1) * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** 0 before `from`, ramps to 1 over `fadeIn`, back to 0 over `fadeOut` before `to`. */
export function window01(f: number, from: number, to: number, fadeIn = 10, fadeOut = 10): number {
  if (f < from || f > to) return 0;
  return Math.min(clamp01((f - from) / Math.max(1, fadeIn)), clamp01((to - f) / Math.max(1, fadeOut)));
}

/* ------------------------------------------------------------------ slow-motion clock -- */

/**
 * slow = how many times slower than reality (1 = real speed, 16 = 16x slower).
 * The change is eased in log space over `ramp` frames, starting at `at`.
 */
export interface SpeedKey {
  at: number;
  slow: number;
  ramp?: number;
  /** Override the HUD badge for this key ("MELAMBAT...", "x2 LEBIH CEPAT!" are automatic). */
  label?: string;
}

export interface Clock {
  /** Real-world seconds that have passed in the mechanism at frame f. */
  t: (f: number) => number;
  slow: (f: number) => number;
  /** The key in effect at f and how far its ramp is (0..1). */
  key: (f: number) => { key: SpeedKey; index: number; p: number; since: number };
}

export function makeClock(keys: SpeedKey[], total: number, fps: number): Clock {
  const ks = [...keys].sort((a, b) => a.at - b.at);
  if (!ks.length || ks[0].at > 0) ks.unshift({ at: 0, slow: 1 });
  const slowAt = (f: number) => {
    let cur = Math.log2(ks[0].slow);
    for (const k of ks) {
      if (f < k.at) break;
      const p = smooth((f - k.at) / Math.max(1, k.ramp ?? 18));
      cur = lerp(cur, Math.log2(k.slow), p);
    }
    return Math.pow(2, cur);
  };
  const n = Math.max(2, Math.ceil(total) + 2);
  const slowArr = new Float64Array(n);
  const tArr = new Float64Array(n);
  for (let i = 0; i < n; i++) slowArr[i] = slowAt(i);
  for (let i = 1; i < n; i++) tArr[i] = tArr[i - 1] + 1 / fps / slowArr[i - 1];
  const idx = (f: number) => Math.max(0, Math.min(n - 2, f));
  return {
    t: (f) => {
      const i = Math.floor(idx(f));
      return tArr[i] + (idx(f) - i) / fps / slowArr[i];
    },
    slow: (f) => slowArr[Math.round(idx(f))],
    key: (f) => {
      let index = 0;
      ks.forEach((k, i) => {
        if (f >= k.at) index = i;
      });
      const key = ks[index];
      return { key, index, p: clamp01((f - key.at) / Math.max(1, key.ramp ?? 18)), since: f - key.at };
    },
  };
}

/** Angle (radians) and blur amount for a part spinning at `rpm` real revolutions per minute. */
export function spinOf(t: number, slow: number, rpm: number, fps = 30) {
  const angle = (t * rpm * Math.PI * 2) / 60;
  const revPerFrame = rpm / 60 / fps / slow;
  const blur = smooth((revPerFrame - 0.06) / 0.14);
  return { angle, blur, revPerFrame };
}

/* ------------------------------------------------------------------ camera path -- */

/**
 * At frame `at` the camera starts flying to this pose and arrives `dur` frames later,
 * then holds (with a gentle drift). Keys must not overlap.
 */
export interface CamKey {
  at: number;
  dur?: number;
  pos: V3;
  look: V3;
  fov?: number;
  ease?: "inOut" | "out" | "linear";
  /** Drift amplitude while holding (world units, default 0.12). */
  drift?: number;
}
export interface CamPose {
  pos: V3;
  look: V3;
  fov: number;
}

export function makeCamera(keys: CamKey[]) {
  const ks = [...keys].sort((a, b) => a.at - b.at);
  return (f: number): CamPose => {
    let pose: CamPose = { pos: ks[0].pos, look: ks[0].look, fov: ks[0].fov ?? 50 };
    let drift = ks[0].drift ?? 0.12;
    for (let i = 1; i < ks.length; i++) {
      const k = ks[i];
      if (f < k.at) break;
      const raw = clamp01((f - k.at) / Math.max(1, k.dur ?? 40));
      const e = k.ease === "linear" ? raw : k.ease === "out" ? easeOut(raw) : easeInOut(raw);
      pose = { pos: lerp3(pose.pos, k.pos, e), look: lerp3(pose.look, k.look, e), fov: lerp(pose.fov, k.fov ?? pose.fov, e) };
      drift = k.drift ?? 0.12;
    }
    // slow handheld-ish drift, continuous over the whole video
    const d = drift;
    const pos: V3 = [pose.pos[0] + Math.sin(f / 61) * d, pose.pos[1] + Math.sin(f / 47 + 1) * d * 0.6, pose.pos[2] + Math.cos(f / 73) * d];
    return { pos, look: pose.look, fov: pose.fov };
  };
}

/** Screen position (px) of a world point for a camera pose. `behind` when it is behind the camera. */
const projCam = new THREE.PerspectiveCamera();
const tmp = new THREE.Vector3();
export function project(pose: CamPose, p: V3, width: number, height: number) {
  projCam.fov = pose.fov;
  projCam.aspect = width / height;
  projCam.near = 0.05;
  projCam.far = 500;
  projCam.position.set(...pose.pos);
  projCam.lookAt(...pose.look);
  projCam.updateProjectionMatrix();
  projCam.updateMatrixWorld(true);
  tmp.set(...p).project(projCam);
  return { x: ((tmp.x + 1) / 2) * width, y: ((1 - tmp.y) / 2) * height, behind: tmp.z > 1 };
}
