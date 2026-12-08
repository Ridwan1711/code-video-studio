/**
 * Timeline + scene context. StoryVideo / MainVideo wraps every scene in
 * <SceneProvider>, so any component inside a scene can ask
 *   - when is the word X spoken?           useCue()
 *   - is someone talking right now, how loud, which vowel?   useSpeech()
 *   - what do the storyboard beats say?     useBeats()   (see beats.tsx)
 *
 * All frames returned by scene hooks are SCENE-LOCAL (0 = scene start),
 * which is exactly what useCurrentFrame() returns inside a <Sequence>.
 */
import React, { createContext, useCallback, useContext, useMemo } from "react";
import { Easing, useCurrentFrame } from "remotion";
import { BeatsProvider } from "./beats";
import { clamp01, tween } from "./motion";
import { CueOptions, cueFrame, vowelAt, WordTiming, wordAt } from "./words";

export * from "./words";

export interface DialogueLine {
  speaker: string;
  text: string;
  startFrame: number;
  endFrame: number;
}

export interface SceneTiming {
  id: string;
  audioFile?: string | null;
  narration?: string;
  durationSec?: number;
  paddingFrames?: number;
  startFrame: number;
  durationFrames: number;
  words: WordTiming[];
  /** "native" (edge/elevenlabs), "estimated", or "aligned" (analyze_audio.py). */
  wordTiming?: string;
  /** Per-frame voice loudness 0-100 (analyze_audio.py). Drives lip-sync. */
  envelope?: number[];
  /** Dialogue scenes: who speaks when. */
  lines?: DialogueLine[];
}

export interface Timeline {
  fps: number;
  totalFrames: number;
  totalDurationSec?: number;
  provider?: string;
  voice?: string;
  scenes: SceneTiming[];
}

/** A storyboard scene entry (free-form; only `id` is required). */
export type SceneMeta = { id: string } & Record<string, unknown>;

interface SceneCtxValue {
  scene: SceneTiming;
  index: number;
  meta?: SceneMeta;
  /** Root storyboard object (title, voices, narrator, speakerColors...). */
  story?: Record<string, unknown>;
}

const SceneCtx = createContext<SceneCtxValue | null>(null);

export const SceneProvider: React.FC<{
  scene: SceneTiming;
  index?: number;
  meta?: SceneMeta;
  story?: Record<string, unknown>;
  children: React.ReactNode;
}> = ({ scene, index = 0, meta, story, children }) => {
  const value = useMemo(() => ({ scene, index, meta, story }), [scene, index, meta, story]);
  return (
    <SceneCtx.Provider value={value}>
      <BeatsProvider beats={meta?.beats} words={scene.words} lines={scene.lines} sceneId={scene.id}>
        {children}
      </BeatsProvider>
    </SceneCtx.Provider>
  );
};

export const useScene = (): SceneCtxValue => {
  const ctx = useContext(SceneCtx);
  if (!ctx) {
    throw new Error("useScene() must be used inside <SceneProvider> (StoryVideo/MainVideo wraps each scene).");
  }
  return ctx;
};

/** Same as useScene() but returns null outside a scene instead of throwing. */
export const useSceneOptional = () => useContext(SceneCtx);

/**
 * const cue = useCue();
 * <Sticker at={cue("Gembel Corp")} ... />
 * <Sfx name="ding" at={cue("dua puluh juta", { edge: "end" })} />
 */
export const useCue = () => {
  const { scene } = useScene();
  return useCallback(
    (query: string, opts: CueOptions = {}): number => {
      const f = cueFrame(scene.words, query, opts);
      if (f === null) {
        // eslint-disable-next-line no-console
        console.warn(`[kit] cue "${query}" not found in ${scene.id}; using fallback ${opts.fallback ?? 0}`);
        return opts.fallback ?? 0;
      }
      return f;
    },
    [scene]
  );
};

export interface SpeechState {
  speaking: boolean;
  wordIndex: number;
  word: WordTiming | null;
  /** Mouth openness 0-1 (voice envelope if analyzed, else syllable estimate). */
  level: number;
  /** Current vowel a/i/u/e/o ("" when silent). */
  vowel: string;
  speaker: string | null;
  /** Smoothed loudness over the last ~6 frames (for gestures / head nods). */
  energy: number;
}

/**
 * Narration state at the current frame. Safe outside a scene (silent).
 * Pass `speaker` to only count words said by that speaker; `includeUntagged`
 * also counts words without a speaker tag (single-voice narration).
 */
export const useSpeech = (speaker?: string, includeUntagged = true): SpeechState => {
  const frame = useCurrentFrame();
  const ctx = useSceneOptional();
  const silent: SpeechState = { speaking: false, wordIndex: -1, word: null, level: 0, vowel: "", speaker: null, energy: 0 };
  if (!ctx) return silent;
  const { words, envelope } = ctx.scene;
  const idx = wordAt(words, frame);
  if (idx < 0) return silent;
  const w = words[idx];
  if (speaker !== undefined) {
    const mine = w.speaker ? w.speaker === speaker : includeUntagged;
    if (!mine) return { ...silent, speaker: w.speaker ?? null };
  }
  let level: number;
  let energy: number;
  if (envelope && envelope.length > frame) {
    level = clamp01((envelope[Math.max(0, frame)] ?? 0) / 100);
    let sum = 0;
    for (let k = 0; k < 7; k++) sum += envelope[Math.max(0, frame - k)] ?? 0;
    energy = clamp01(sum / 7 / 100);
  } else {
    const syll = Math.max(1, (w.text.match(/[aiueoy]+/gi) ?? []).length);
    const p = clamp01((frame - w.startFrame) / Math.max(1, w.endFrame - w.startFrame));
    level = 0.25 + 0.75 * Math.abs(Math.sin(Math.PI * p * syll));
    energy = 0.6;
  }
  return { speaking: true, wordIndex: idx, word: w, level, vowel: vowelAt(w, frame), speaker: w.speaker ?? null, energy };
};

/* --------------------------------------------------------------------------
 * Global (whole-video) helpers — use these in MainVideo / persistent HUDs.
 * ------------------------------------------------------------------------*/

export const activeSceneAt = (timeline: Timeline, frame: number): SceneTiming => {
  const s = timeline.scenes.find(
    (sc) => frame >= sc.startFrame && frame < sc.startFrame + sc.durationFrames
  );
  return s ?? timeline.scenes[timeline.scenes.length - 1];
};

export const activeSceneIndex = (timeline: Timeline, frame: number) =>
  Math.max(0, timeline.scenes.indexOf(activeSceneAt(timeline, frame)));

export type MetaSource = SceneMeta[] | Map<string, SceneMeta>;
export const getMeta = (metas: MetaSource, id: string): SceneMeta | undefined =>
  metas instanceof Map ? metas.get(id) : metas.find((m) => m.id === id);
const num = (v: unknown): number | undefined => (typeof v === "number" ? v : undefined);

/**
 * Smoothly animated story value for persistent HUDs (saldo, skor, hari...).
 * Reads `${key}Start` / `${key}End` from the storyboard scene. If the scene
 * also has `${key}At` (a phrase), the change happens over ~20 frames when
 * that phrase is spoken; otherwise it eases across the whole scene.
 * (For values set by beats — { "set": { "saldo": 20 } } — use beatValue().)
 */
export function storyValue(
  timeline: Timeline,
  metas: MetaSource,
  frame: number,
  key: string,
  opts: { settleFrames?: number; changeFrames?: number } = {}
): number {
  const scene = activeSceneAt(timeline, frame);
  const meta = getMeta(metas, scene.id);
  const start = num(meta?.[`${key}Start`]) ?? num(meta?.[key]) ?? 0;
  const end = num(meta?.[`${key}End`]) ?? start;
  const local = frame - scene.startFrame;
  const at = meta?.[`${key}At`];
  if (typeof at === "string") {
    const f = cueFrame(scene.words, at);
    if (f !== null) {
      return tween(local, [f, f + (opts.changeFrames ?? 20)], [start, end], Easing.out(Easing.cubic));
    }
  }
  const settle = opts.settleFrames ?? 12;
  const t = clamp01(local / Math.max(1, scene.durationFrames - settle));
  return start + (end - start) * Easing.inOut(Easing.cubic)(t);
}

/** Merged spans (global frames) where any narration is audible. */
export function speechSpans(timeline: Timeline, mergeGap = 12): Array<[number, number]> {
  const spans: Array<[number, number]> = [];
  for (const sc of timeline.scenes) {
    for (const w of sc.words) {
      const a = sc.startFrame + w.startFrame;
      const b = sc.startFrame + w.endFrame;
      const last = spans[spans.length - 1];
      if (last && a - last[1] <= mergeGap) last[1] = Math.max(last[1], b);
      else spans.push([a, b]);
    }
  }
  return spans;
}
