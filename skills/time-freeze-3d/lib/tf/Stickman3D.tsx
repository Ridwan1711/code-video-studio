import React from "react";
import * as THREE from "three";
import { COLORS } from "./theme";
import { TM, canvasTex } from "./toon";

/**
 * The narrator: a cel-shaded 3D stickman (big round head, drawn face, beanie, hoodie, ink stick limbs).
 * Faces +z. Height ~2.6 units. Everything is posed from plain numbers, so it is deterministic.
 */

export type Expr = "neutral" | "happy" | "smug" | "shock" | "grin" | "wink";

export type Pose = {
  /** [pitch forward, roll outward, elbow bend] in radians; R = character's right (screen left) */
  armR: [number, number, number];
  armL: [number, number, number];
  /** [hip pitch forward, knee bend] */
  legR: [number, number];
  legL: [number, number];
  lean: number;
  twist: number;
  headYaw: number;
  headTilt: number;
  headNod: number;
  bob: number;
};

export const POSES: Record<string, Pose> = {
  idle: { armR: [0.05, 0.18, 0.25], armL: [0.05, 0.18, 0.25], legR: [0, 0], legL: [0, 0], lean: 0, twist: 0, headYaw: 0, headTilt: 0, headNod: 0, bob: 0 },
  talk: { armR: [0.5, 0.35, 1.3], armL: [0.1, 0.2, 0.4], legR: [0, 0], legL: [0, 0], lean: 0.03, twist: 0.05, headYaw: 0, headTilt: 0.06, headNod: 0, bob: 0 },
  point: { armR: [1.45, 0.55, 0.05], armL: [0.1, 0.22, 0.5], legR: [0, 0], legL: [0.1, 0.1], lean: 0, twist: -0.25, headYaw: -0.35, headTilt: 0, headNod: 0, bob: 0 },
  pointCam: { armR: [1.5, 0.15, 0.1], armL: [0.05, 0.2, 0.4], legR: [0, 0], legL: [0, 0], lean: 0.06, twist: 0.1, headYaw: 0, headTilt: -0.08, headNod: 0.05, bob: 0 },
  wave: { armR: [0.2, 2.5, 0.6], armL: [0.05, 0.2, 0.3], legR: [0, 0], legL: [0, 0], lean: 0, twist: 0.05, headYaw: 0.05, headTilt: 0.12, headNod: 0, bob: 0 },
  shrug: { armR: [0.7, 0.9, 1.6], armL: [0.7, 0.9, 1.6], legR: [0, 0], legL: [0, 0], lean: -0.04, twist: 0, headYaw: 0, headTilt: 0.18, headNod: -0.05, bob: 0.03 },
  cheer: { armR: [0.3, 2.7, 0.2], armL: [0.3, 2.7, 0.2], legR: [0.15, 0.3], legL: [0, 0], lean: -0.06, twist: 0, headYaw: 0, headTilt: 0, headNod: -0.12, bob: 0.08 },
  present: { armR: [0.9, 1.0, 0.3], armL: [0.9, 1.0, 0.3], legR: [0, 0], legL: [0, 0], lean: 0.02, twist: 0, headYaw: 0, headTilt: -0.06, headNod: 0, bob: 0 },
  think: { armR: [0.6, 0.3, 2.3], armL: [0.6, 0.6, 1.9], legR: [0, 0], legL: [0.1, 0.15], lean: 0, twist: 0.1, headYaw: 0.2, headTilt: 0.15, headNod: -0.1, bob: 0 },
  touch: { armR: [1.1, 0.25, 0.2], armL: [0.1, 0.2, 0.4], legR: [0.2, 0.1], legL: [-0.1, 0.1], lean: 0.12, twist: -0.3, headYaw: -0.4, headTilt: 0, headNod: 0.1, bob: 0 },
};

/** Walk cycle at phase p (radians). */
export function walkPose(p: number, base: Pose = POSES.idle): Pose {
  const s = Math.sin(p);
  const c = Math.cos(p);
  return {
    ...base,
    armR: [base.armR[0] - 0.55 * s, base.armR[1], base.armR[2] + 0.35],
    armL: [base.armL[0] + 0.55 * s, base.armL[1], base.armL[2] + 0.35],
    legR: [0.55 * s, Math.max(0, -c) * 0.9 + 0.1],
    legL: [-0.55 * s, Math.max(0, c) * 0.9 + 0.1],
    lean: base.lean + 0.06,
    bob: Math.abs(Math.cos(p)) * 0.06,
    twist: base.twist + 0.08 * s,
  };
}

const lerpN = (a: number, b: number, t: number) => a + (b - a) * t;
export function blendPose(a: Pose, b: Pose, t: number): Pose {
  const l3 = (x: [number, number, number], y: [number, number, number]) => x.map((v, i) => lerpN(v, y[i], t)) as [number, number, number];
  const l2 = (x: [number, number], y: [number, number]) => x.map((v, i) => lerpN(v, y[i], t)) as [number, number];
  return {
    armR: l3(a.armR, b.armR),
    armL: l3(a.armL, b.armL),
    legR: l2(a.legR, b.legR),
    legL: l2(a.legL, b.legL),
    lean: lerpN(a.lean, b.lean, t),
    twist: lerpN(a.twist, b.twist, t),
    headYaw: lerpN(a.headYaw, b.headYaw, t),
    headTilt: lerpN(a.headTilt, b.headTilt, t),
    headNod: lerpN(a.headNod, b.headNod, t),
    bob: lerpN(a.bob, b.bob, t),
  };
}

/* ------------------------------------------------------------------ face */

const FW = 540;
const FH = 450;

function drawFace(c: CanvasRenderingContext2D, expr: Expr, open: boolean, blink: boolean) {
  c.clearRect(0, 0, FW, FH);
  c.lineCap = "round";
  c.lineJoin = "round";
  c.strokeStyle = COLORS.ink;
  c.fillStyle = COLORS.ink;
  const ex = [FW / 2 - 70, FW / 2 + 70];
  const ey = FH * 0.4;
  // eyes
  ex.forEach((x, i) => {
    const winkThis = expr === "wink" && i === 1;
    if (blink || expr === "happy" || winkThis) {
      c.lineWidth = 13;
      c.beginPath();
      c.arc(x, ey + 12, 30, Math.PI * 1.15, Math.PI * 1.85);
      c.stroke();
      return;
    }
    const r = expr === "shock" ? 46 : 40;
    c.lineWidth = 11;
    c.fillStyle = "#FFFFFF";
    c.beginPath();
    c.ellipse(x, ey, r * 0.85, r, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = COLORS.ink;
    const pr = expr === "shock" ? 11 : 17;
    c.beginPath();
    c.arc(x + 6, ey + 4, pr, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#FFFFFF";
    c.beginPath();
    c.arc(x + 12, ey - 3, pr * 0.32, 0, Math.PI * 2);
    c.fill();
    if (expr === "smug" || expr === "grin") {
      // heavy upper lid
      c.fillStyle = "#FFFFFF";
      c.fillRect(x - r, ey - r - 6, r * 2, r * 0.9);
      c.lineWidth = 12;
      c.beginPath();
      c.moveTo(x - r * 0.9, ey - r * 0.15);
      c.lineTo(x + r * 0.9, ey - r * 0.1);
      c.stroke();
    }
  });
  // brows
  c.lineWidth = 14;
  const browY = ey - 62;
  ex.forEach((x, i) => {
    const s = i === 0 ? -1 : 1;
    let tilt = 0;
    if (expr === "smug") tilt = i === 0 ? 10 : -6;
    if (expr === "shock") tilt = -12;
    if (expr === "grin") tilt = 8;
    c.beginPath();
    c.moveTo(x - 34, browY + (s < 0 ? tilt : -tilt) * 0.2 + (expr === "shock" ? -14 : 0));
    c.quadraticCurveTo(x, browY - 12 + (expr === "shock" ? -14 : 0), x + 34, browY + (s < 0 ? -tilt : tilt) * 0.6 + (expr === "shock" ? -14 : 0));
    c.stroke();
  });
  // mouth
  const my = FH * 0.7;
  c.lineWidth = 12;
  c.fillStyle = "#3A1218";
  if (open || expr === "shock") {
    const w = expr === "shock" ? 34 : expr === "happy" || expr === "grin" ? 70 : 52;
    const h = expr === "shock" ? 46 : 40;
    c.beginPath();
    if (expr === "shock") c.ellipse(FW / 2, my, w, h, 0, 0, Math.PI * 2);
    else {
      c.moveTo(FW / 2 - w, my - 10);
      c.quadraticCurveTo(FW / 2, my - 2, FW / 2 + w, my - 10);
      c.quadraticCurveTo(FW / 2 + w * 0.6, my + h, FW / 2, my + h);
      c.quadraticCurveTo(FW / 2 - w * 0.6, my + h, FW / 2 - w, my - 10);
    }
    c.fill();
    c.stroke();
    c.fillStyle = "#E8606A";
    c.beginPath();
    c.ellipse(FW / 2, my + h * 0.62, w * 0.45, h * 0.28, 0, 0, Math.PI * 2);
    c.fill();
    return;
  }
  c.beginPath();
  if (expr === "smug" || expr === "grin") {
    c.moveTo(FW / 2 - 50, my);
    c.quadraticCurveTo(FW / 2 + 10, my + 24, FW / 2 + 60, my - 18);
  } else if (expr === "happy") {
    c.moveTo(FW / 2 - 60, my - 8);
    c.quadraticCurveTo(FW / 2, my + 46, FW / 2 + 60, my - 8);
  } else {
    c.moveTo(FW / 2 - 40, my);
    c.quadraticCurveTo(FW / 2, my + 18, FW / 2 + 40, my);
  }
  c.stroke();
}

const faceTex = (expr: Expr, open: boolean, blink: boolean) =>
  canvasTex(`face-${expr}-${open}-${blink}`, FW, FH, (c) => drawFace(c, expr, open, blink));

/* ------------------------------------------------------------------ body */

const Limb: React.FC<{ len: number; r?: number }> = ({ len, r = 0.04 }) => (
  <mesh position={[0, -len / 2, 0]} castShadow>
    <cylinderGeometry args={[r, r, len, 8]} />
    <meshBasicMaterial color={COLORS.ink} />
  </mesh>
);

const Arm: React.FC<{ side: 1 | -1; a: [number, number, number] }> = ({ side, a }) => (
  <group position={[side * 0.34, 1.55, 0]} rotation={[0, 0, side * a[1]]}>
    <group rotation={[-a[0], 0, 0]}>
      <Limb len={0.46} />
      <group position={[0, -0.46, 0]} rotation={[-a[2], 0, 0]}>
        <Limb len={0.42} />
        <TM geo={<sphereGeometry args={[0.11, 14, 10]} />} color="#FFFFFF" position={[0, -0.46, 0]} outline={0.12} />
      </group>
    </group>
  </group>
);

const Leg: React.FC<{ side: 1 | -1; a: [number, number] }> = ({ side, a }) => (
  <group position={[side * 0.15, 0.86, 0]} rotation={[-a[0], 0, 0]}>
    <Limb len={0.42} r={0.045} />
    <group position={[0, -0.42, 0]} rotation={[a[1], 0, 0]}>
      <Limb len={0.38} r={0.045} />
      <group position={[0, -0.42, 0.06]}>
        <TM geo={<sphereGeometry args={[0.1, 14, 10]} />} color="#FFFFFF" scale={[1.05, 0.75, 1.7]} outline={0.1} />
        <mesh position={[0, 0.03, -0.02]} scale={[1.07, 0.4, 1.4]}>
          <sphereGeometry args={[0.1, 14, 8]} />
          <meshToonMaterial color="#E2483D" />
        </mesh>
      </group>
    </group>
  </group>
);

export const Stickman3D: React.FC<{
  pose: Pose;
  expr?: Expr;
  talking?: boolean;
  /** frame number, drives blinking and the mouth flap */
  f: number;
  position?: [number, number, number];
  rotY?: number;
  hoodie?: string;
  beanie?: string;
  stripe?: string;
}> = ({ pose, expr = "neutral", talking, f, position = [0, 0, 0], rotY = 0, hoodie = "#E2483D", beanie = "#2E5BD8", stripe = "#FFD23F" }) => {
  const blink = f % 97 < 3;
  const open = !!talking && Math.floor(f / 3) % 2 === 0;
  const tex = faceTex(expr, open, blink && expr !== "shock");
  return (
    <group position={[position[0], position[1] + pose.bob, position[2]]} rotation={[0, rotY, 0]}>
      <Leg side={-1} a={pose.legR} />
      <Leg side={1} a={pose.legL} />
      <group position={[0, 0.84, 0]} rotation={[pose.lean, pose.twist, 0]}>
        <group position={[0, -0.84, 0]}>
          {/* hoodie */}
          <TM geo={<cylinderGeometry args={[0.3, 0.42, 0.86, 16]} />} color={hoodie} position={[0, 1.24, 0]} outline={0.035} />
          <TM geo={<torusGeometry args={[0.24, 0.09, 8, 16]} />} color={hoodie} position={[0, 1.68, -0.04]} rotation={[Math.PI / 2, 0, 0]} outline={0.05} />
          {[-0.08, 0.08].map((x) => (
            <mesh key={x} position={[x, 1.48, 0.3]} rotation={[-0.3, 0, 0]}>
              <cylinderGeometry args={[0.012, 0.012, 0.22, 6]} />
              <meshBasicMaterial color="#FFFFFF" />
            </mesh>
          ))}
          <Arm side={-1} a={pose.armR} />
          <Arm side={1} a={pose.armL} />
          {/* head */}
          <group position={[0, 2.18, 0]} rotation={[pose.headNod, pose.headYaw, pose.headTilt]}>
            <TM geo={<sphereGeometry args={[0.5, 40, 28]} />} color="#FFFFFF" outline={0.035} />
            <mesh>
              <sphereGeometry args={[0.503, 40, 28, Math.PI / 2 - 0.9, 1.8, 0.8, 1.5]} />
              <meshBasicMaterial map={tex} transparent depthWrite={false} />
            </mesh>
            {/* beanie */}
            <group position={[0, 0.17, 0]} rotation={[-0.12, 0, 0.06]}>
              <TM geo={<sphereGeometry args={[0.53, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2.4]} />} color={beanie} outline={0.03} />
              <TM geo={<torusGeometry args={[0.5, 0.07, 10, 32]} />} color={stripe} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.15, 0]} outline={0.06} />
              <TM geo={<icosahedronGeometry args={[0.13, 1]} />} color={stripe} position={[0, 0.58, 0]} outline={0.08} />
            </group>
          </group>
        </group>
      </group>
    </group>
  );
};

/* ------------------------------------------------------------------ actor track */

export type ActorKey = {
  at: number;
  pose?: keyof typeof POSES;
  expr?: Expr;
  /** world position on the ground (x, z); the actor walks there from the previous key */
  to?: [number, number];
  /** frames the walk takes (default: 1.1 units per second) */
  walk?: number;
  rotY?: number;
};

/** Resolve an actor track at frame f into pose + placement. */
export function actorAt(keys: ActorKey[], f: number, fps = 30) {
  const ks = [...keys].sort((a, b) => a.at - b.at);
  let pos: [number, number] = ks[0]?.to ?? [0, 0];
  let rotY = ks[0]?.rotY ?? 0;
  let poseName: keyof typeof POSES = ks[0]?.pose ?? "idle";
  let prevPose: keyof typeof POSES = poseName;
  let poseAt = 0;
  let expr: Expr = ks[0]?.expr ?? "neutral";
  let walking = false;
  let walkPhase = 0;
  for (let i = 0; i < ks.length; i++) {
    const k = ks[i];
    if (k.at > f) break;
    if (k.pose && k.pose !== poseName) {
      prevPose = poseName;
      poseName = k.pose;
      poseAt = k.at;
    }
    if (k.expr) expr = k.expr;
    if (k.rotY !== undefined) rotY = k.rotY;
    if (k.to) {
      const from = pos;
      const dist = Math.hypot(k.to[0] - from[0], k.to[1] - from[1]);
      const dur = k.walk ?? Math.max(1, Math.round((dist / 1.1) * fps));
      const p = Math.min(1, (f - k.at) / dur);
      pos = [from[0] + (k.to[0] - from[0]) * p, from[1] + (k.to[1] - from[1]) * p];
      if (p < 1 && dist > 0.01) {
        walking = true;
        walkPhase = ((f - k.at) / fps) * Math.PI * 2 * 1.6;
        if (k.rotY === undefined) rotY = Math.atan2(k.to[0] - from[0], k.to[1] - from[1]);
      } else walking = false;
    }
  }
  const t = Math.min(1, (f - poseAt) / 8);
  const e = t * t * (3 - 2 * t);
  let pose = blendPose(POSES[prevPose], POSES[poseName], e);
  if (walking) pose = walkPose(walkPhase, pose);
  // breathing
  pose = { ...pose, bob: pose.bob + Math.sin(f / 14) * 0.01 };
  return { pose, expr, x: pos[0], z: pos[1], rotY, walking };
}
