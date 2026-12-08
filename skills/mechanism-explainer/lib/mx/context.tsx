/**
 * mx context: what every part needs each frame.
 *   const { f, t, slow, cue, spin } = useMx();
 *   rotation={[0, spin(300).angle, 0]}      // a part turning at 300 real rpm
 */
import React, { createContext, useContext } from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { CamPose, Clock, Cue, spinOf } from "./core";

export interface MxState {
  f: number;
  fps: number;
  /** Real-world seconds of mechanism time (slows down with the HUD speed). */
  t: number;
  /** Current slow factor (1 = real speed). */
  slow: number;
  cue: (c: Cue) => number;
  clock: Clock;
  pose: CamPose;
  spin: (rpm: number) => { angle: number; blur: number; revPerFrame: number };
  /** 0..1 progress of [from, to] cues, eased. */
  span: (from: Cue, to: Cue) => number;
}

export interface MxStatic {
  cue: (c: Cue) => number;
  clock: Clock;
  camera: (f: number) => CamPose;
}

const Ctx = createContext<MxStatic | null>(null);

export const MxProvider: React.FC<{ value: MxStatic; children: React.ReactNode }> = ({ value, children }) => (
  <Ctx.Provider value={value}>{children}</Ctx.Provider>
);

export function useMx(): MxState {
  const s = useContext(Ctx);
  if (!s) throw new Error("useMx() outside <Explainer>");
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = s.clock.t(f);
  const slow = s.clock.slow(f);
  return {
    f,
    fps,
    t,
    slow,
    cue: s.cue,
    clock: s.clock,
    pose: s.camera(f),
    spin: (rpm) => spinOf(t, slow, rpm, fps),
    span: (from, to) => {
      const a = s.cue(from);
      const b = s.cue(to);
      const x = Math.max(0, Math.min(1, (f - a) / Math.max(1, b - a)));
      return x * x * (3 - 2 * x);
    },
  };
}
