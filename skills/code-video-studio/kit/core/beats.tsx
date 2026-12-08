/**
 * Storyboard BEATS — word-anchored events, declared as data:
 *
 *   "beats": [
 *     { "on": "Gembel Corp", "show": "sign", "enter": "drop", "sfx": "whoosh" },
 *     { "on": "agensi", "actor": "budi", "look": "boss", "mood": "smug" },
 *     { "on": "cerdas", "camera": { "focus": "budi", "zoom": 1.3, "hold": 40 } },
 *     { "on": "dua puluh juta", "show": "saldo", "sfx": "ding", "shake": true, "set": { "saldo": 20 } },
 *     { "id": "exit", "after": "saldo", "offset": 45, "actor": "budi", "walkTo": 1500 }
 *   ]
 *
 * Timing: `on` (phrase in the narration, see cueFrame), `at` (scene frame),
 * or `after` (another beat id) + `offset`. `nth`, `edge` ("start"|"end") work
 * like cue options; `offset` defaults to -2 for `on` so pops land ON the word.
 *
 * Every kit prop with `beat="sign"` (or an AutoScene element with id "sign")
 * appears on the beat that shows it and leaves on the beat that hides it.
 */
import React, { createContext, useContext, useMemo } from "react";
import { Easing } from "remotion";
import type { EnterAnim } from "./Place";
import { tween } from "./motion";
import { cueFrame, WordTiming } from "./words";

export interface BeatCamera {
  zoom?: number;
  x?: number;
  y?: number;
  /** Element / actor id to center on (needs a focus map: AutoScene provides one). */
  focus?: string;
  /** Frames to arrive (default 12). */
  dur?: number;
  /** Return to wide after this many frames. */
  hold?: number;
}

export interface Beat {
  id?: string;
  // ---- timing
  on?: string;
  nth?: number;
  edge?: "start" | "end";
  at?: number;
  after?: string;
  offset?: number;
  /** Dialogue: fire when line N starts (index into scene.lines). */
  line?: number;
  // ---- visibility
  show?: string | string[];
  hide?: string | string[];
  enter?: EnterAnim;
  // ---- sound
  sfx?: string | string[];
  volume?: number;
  // ---- camera
  camera?: BeatCamera | "wide";
  shake?: boolean | number;
  /** Manga impact lines + flash (true, or { x, y, color } in stage px). */
  impact?: boolean | { x?: number; y?: number; color?: string };
  // ---- story values (persistent HUD): { "saldo": 20 }
  set?: Record<string, number>;
  // ---- actor state (Actor name)
  actor?: string;
  pose?: string;
  mood?: string;
  look?: unknown;
  legs?: string;
  fx?: string | string[] | null;
  facing?: "left" | "right";
  hold?: string | null;
  holdText?: string;
  lookAt?: string | { x: number; y: number } | null;
  /** Walk to this x (stage px). `dur` frames (default: distance / 9). `run: true` to run. */
  walkTo?: number;
  dur?: number;
  run?: boolean;
  /** One-off reaction: a little hop. */
  hop?: boolean;
}

export interface ResolvedBeat extends Beat {
  frame: number;
  index: number;
}

const asList = (v: string | string[] | undefined | null) => (v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]);

/** Resolve beat frames (scene-local). Unresolvable beats are dropped with a warning. */
export function resolveBeats(
  beats: Beat[],
  words: WordTiming[],
  lines: Array<{ startFrame: number }> = [],
  sceneId = "?"
): ResolvedBeat[] {
  const byId = new Map<string, number>();
  const out: ResolvedBeat[] = [];
  // Two passes so `after` can reference beats declared later.
  const pending = beats.map((b, index) => ({ b, index }));
  for (let pass = 0; pass < 3 && pending.length; pass++) {
    for (let i = pending.length - 1; i >= 0; i--) {
      const { b, index } = pending[i];
      let f: number | null = null;
      if (typeof b.at === "number") f = b.at + (b.offset ?? 0);
      else if (b.on) f = cueFrame(words, b.on, { nth: b.nth, edge: b.edge, offset: b.offset ?? -2 });
      else if (typeof b.line === "number") f = lines[b.line] ? lines[b.line].startFrame + (b.offset ?? 0) : null;
      else if (b.after) {
        const base = byId.get(b.after);
        if (base === undefined) continue; // maybe next pass
        f = base + (b.offset ?? 0);
      } else f = b.offset ?? 0;
      pending.splice(i, 1);
      if (f === null) {
        // eslint-disable-next-line no-console
        console.warn(`[kit] beat ${b.id ?? index} in ${sceneId}: "${b.on ?? b.after ?? b.line}" not found, beat skipped`);
        continue;
      }
      const r = { ...b, frame: Math.max(0, Math.round(f)), index };
      out.push(r);
      if (b.id) byId.set(b.id, r.frame);
    }
  }
  for (const { b, index } of pending) {
    // eslint-disable-next-line no-console
    console.warn(`[kit] beat ${b.id ?? index} in ${sceneId}: after "${b.after}" never resolved, beat skipped`);
  }
  return out.sort((a, b) => a.frame - b.frame || a.index - b.index);
}

const matches = (target: string, el: string) => target === el || el.startsWith(`${target}.`);

export interface ActorBase {
  x: number;
  y?: number;
  pose?: string;
  mood?: string;
  look?: unknown;
  legs?: string;
  facing?: "left" | "right";
}

export interface ActorState {
  x: number;
  pose?: string;
  mood?: string;
  look?: unknown;
  legs?: string;
  fx?: string | string[];
  facing?: "left" | "right";
  hold?: string;
  holdText?: string;
  lookAt?: string | { x: number; y: number };
  /** Previous pose + frame the current pose started (for blending). */
  poseFrom?: string;
  poseAt?: number;
  /** Last frame a pose/mood/look change happened (squash & stretch reaction). */
  reactAt?: number;
  hopAt?: number;
  moving: boolean;
}

export interface BeatsApi {
  list: ResolvedBeat[];
  frame(id: string): number | undefined;
  showAt(el: string): number | undefined;
  hideAt(el: string): number | undefined;
  enterFor(el: string): EnterAnim | undefined;
  /** Does any beat show this element? (then it starts hidden) */
  controls(el: string): boolean;
  actor(name: string, frame: number, base: ActorBase): ActorState;
  cameraKeys(focus?: Record<string, { x: number; y: number }>): Array<{ at: number; zoom?: number; x?: number; y?: number; dur?: number; ease?: (t: number) => number }>;
  shakes(): Array<{ at: number; intensity?: number }>;
}

export function makeBeatsApi(list: ResolvedBeat[]): BeatsApi {
  const showBeat = (el: string) => list.find((b) => asList(b.show).some((t) => matches(t, el)));
  const hideBeat = (el: string) => list.find((b) => asList(b.hide).some((t) => matches(t, el)));
  return {
    list,
    frame: (id) => list.find((b) => b.id === id)?.frame,
    showAt: (el) => showBeat(el)?.frame,
    hideAt: (el) => hideBeat(el)?.frame,
    enterFor: (el) => showBeat(el)?.enter,
    controls: (el) => !!showBeat(el),
    actor(name, frame, base) {
      const st: ActorState = {
        x: base.x,
        pose: base.pose,
        mood: base.mood,
        look: base.look,
        legs: base.legs,
        facing: base.facing,
        moving: false,
      };
      let walkLegs: string | undefined;
      for (const b of list) {
        // "crew" also drives repeated copies "crew.0", "crew.1"...
        if (!b.actor || !(b.actor === name || name.startsWith(`${b.actor}.`)) || b.frame > frame) continue;
        if (b.pose !== undefined && b.pose !== st.pose) {
          st.poseFrom = st.pose ?? "idle";
          st.poseAt = b.frame;
          st.pose = b.pose;
          st.reactAt = b.frame;
        }
        if (b.mood !== undefined && b.mood !== st.mood) {
          st.mood = b.mood;
          st.reactAt = b.frame;
        }
        if (b.look !== undefined) {
          st.look = b.look;
          st.reactAt = b.frame;
        }
        if (b.legs !== undefined) st.legs = b.legs;
        if (b.fx !== undefined) st.fx = b.fx ?? undefined;
        if (b.facing !== undefined) st.facing = b.facing;
        if (b.hold !== undefined) st.hold = b.hold ?? undefined;
        if (b.holdText !== undefined) st.holdText = b.holdText;
        if (b.lookAt !== undefined) st.lookAt = b.lookAt ?? undefined;
        if (b.hop) st.hopAt = b.frame;
        if (typeof b.walkTo === "number") {
          const from = st.x;
          const dist = Math.abs(b.walkTo - from);
          const dur = b.dur ?? Math.max(12, Math.round(dist / (b.run ? 16 : 9)));
          const t = Math.min(1, (frame - b.frame) / dur);
          st.x = tween(frame, [b.frame, b.frame + dur], [from, b.walkTo], Easing.inOut(Easing.quad));
          if (dist > 1) st.facing = b.walkTo > from ? "right" : "left";
          if (t < 1) {
            st.moving = true;
            walkLegs = b.run ? "run" : "walk";
          } else {
            st.moving = false;
            walkLegs = undefined;
            st.x = b.walkTo;
          }
        }
      }
      if (walkLegs) st.legs = walkLegs;
      return st;
    },
    cameraKeys(focus = {}) {
      const keys: Array<{ at: number; zoom?: number; x?: number; y?: number; dur?: number; ease?: (t: number) => number }> = [];
      for (const b of list) {
        if (!b.camera) continue;
        if (b.camera === "wide") {
          keys.push({ at: b.frame, zoom: 1, dur: 15 });
          continue;
        }
        const c = b.camera;
        const f = c.focus ? focus[c.focus] : undefined;
        if (c.focus && !f) {
          // eslint-disable-next-line no-console
          console.warn(`[kit] camera focus "${c.focus}" unknown; pass a focus map or x/y`);
        }
        keys.push({ at: b.frame, zoom: c.zoom ?? 1.3, x: c.x ?? f?.x, y: c.y ?? f?.y, dur: c.dur ?? 12, ease: Easing.out(Easing.cubic) });
        if (c.hold) keys.push({ at: b.frame + c.hold, zoom: 1, dur: 15 });
      }
      return keys.sort((a, b) => a.at - b.at);
    },
    shakes() {
      return list
        .filter((b) => b.shake)
        .map((b) => ({ at: b.frame, intensity: typeof b.shake === "number" ? b.shake : 14 }));
    },
  };
}

const BeatsCtx = createContext<BeatsApi | null>(null);

export const BeatsProvider: React.FC<{
  beats?: unknown;
  words: WordTiming[];
  lines?: Array<{ startFrame: number }>;
  sceneId?: string;
  children: React.ReactNode;
}> = ({ beats, words, lines, sceneId, children }) => {
  const api = useMemo(
    () => makeBeatsApi(resolveBeats(Array.isArray(beats) ? (beats as Beat[]) : [], words, lines, sceneId)),
    [beats, words, lines, sceneId]
  );
  return <BeatsCtx.Provider value={api}>{children}</BeatsCtx.Provider>;
};

/** Beats of the current scene (empty API outside a scene). */
export const useBeats = (): BeatsApi => useContext(BeatsCtx) ?? EMPTY;
export const useBeatsOptional = () => useContext(BeatsCtx);
const EMPTY = makeBeatsApi([]);

/* --------------------------------------------------------------------------
 * Global story values from `set` beats, for persistent HUDs in MainVideo:
 *   const saldo = beatValue(timeline, storyboard.scenes, frame, "saldo", 0);
 * ------------------------------------------------------------------------*/
interface TLScene {
  id: string;
  startFrame: number;
  durationFrames: number;
  words: WordTiming[];
  lines?: Array<{ startFrame: number }>;
}

const resolvedCache = new WeakMap<object, Array<{ frame: number; set: Record<string, number> }>>();

export function beatValue(
  timeline: { scenes: TLScene[] },
  metas: Array<{ id: string } & Record<string, unknown>>,
  frame: number,
  key: string,
  initial = 0,
  changeFrames = 20
): number {
  let events = resolvedCache.get(metas);
  if (!events) {
    events = [];
    for (const sc of timeline.scenes) {
      const meta = metas.find((m) => m.id === sc.id);
      const beats = Array.isArray(meta?.beats) ? (meta!.beats as Beat[]) : [];
      for (const b of resolveBeats(beats, sc.words, sc.lines, sc.id)) {
        if (b.set) events.push({ frame: sc.startFrame + b.frame, set: b.set });
      }
    }
    events.sort((a, b) => a.frame - b.frame);
    resolvedCache.set(metas, events);
  }
  let value = initial;
  for (const e of events) {
    if (!(key in e.set)) continue;
    if (frame < e.frame) break;
    const target = e.set[key];
    value = tween(frame, [e.frame, e.frame + changeFrames], [value, target], Easing.out(Easing.cubic));
  }
  return value;
}
