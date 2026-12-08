/**
 * Audio helpers: scene voice, timed SFX, storyboard SFX cues, ducked BGM.
 */
import React, { useMemo } from "react";
import { Audio, Easing, Sequence, staticFile } from "remotion";
import { tween } from "../core/motion";
import { useBeatsOptional } from "../core/beats";
import { cueFrame, SceneMeta, speechSpans, Timeline, useScene, useSceneOptional } from "../core/timeline";

/** Plays the current scene's TTS file (from timeline.json). */
export const SceneVoice: React.FC<{ volume?: number }> = ({ volume = 1 }) => {
  const { scene } = useScene();
  return scene.audioFile ? <Audio src={staticFile(scene.audioFile)} volume={volume} /> : null;
};

/**
 * One sound effect at a scene-local frame. Files live in public/sfx/<name>.wav
 * (generate_sfx.py). Pair with useCue(): <Sfx name="ding" at={cue("approved")} />
 */
export const Sfx: React.FC<{
  name: string;
  at?: number;
  volume?: number;
  ext?: string;
  /** Pitch multiplier (1 = original, 2 = one octave up). Applied at render time only. */
  pitch?: number;
}> = ({ name, at = 0, volume = 0.4, ext = "wav", pitch }) => (
  <Sequence from={Math.max(0, Math.round(at))} layout="none" name={`sfx:${name}`}>
    <Audio src={staticFile(`sfx/${name}.${ext}`)} volume={volume} toneFrequency={pitch} />
  </Sequence>
);

/**
 * Storyboard cue entry. Either a bare name or an object synced to a phrase:
 *   "whoosh"                                   -> spread across the scene
 *   { "sfx": "ding", "on": "dua puluh juta" }  -> fires when that phrase starts
 *   { "sfx": "pop", "at": 45, "volume": 0.5 }  -> fixed scene-local frame
 */
export type SfxCue =
  | string
  | { sfx: string; on?: string; at?: number; nth?: number; offset?: number; edge?: "start" | "end"; volume?: number };

/** Renders all `sfxCues` of the current scene. */
export const SceneSfxCues: React.FC<{ cues?: unknown; volume?: number }> = ({ cues, volume = 0.4 }) => {
  const { scene } = useScene();
  const list = Array.isArray(cues) ? (cues as SfxCue[]) : [];
  const n = list.length;
  return (
    <>
      {list.map((c, i) => {
        if (typeof c === "string") {
          // Bare names: first at scene start, others spread evenly.
          const at = Math.round((scene.durationFrames * i) / Math.max(1, n));
          return <Sfx key={i} name={c} at={at} volume={volume} />;
        }
        let at = c.at ?? 0;
        if (c.on) {
          const f = cueFrame(scene.words, c.on, { nth: c.nth, offset: c.offset ?? -2, edge: c.edge });
          if (f === null) {
            // eslint-disable-next-line no-console
            console.warn(`[kit] sfx cue "${c.on}" not found in ${scene.id}`);
          } else at = f;
        }
        return <Sfx key={i} name={c.sfx} at={at} volume={c.volume ?? volume} />;
      })}
    </>
  );
};

/**
 * Background music for the whole video (place at MainVideo root, not in a
 * scene). Automatically ducks under narration using timeline word timings.
 *   <Bgm src="audio/bgm.mp3" timeline={timeline} />
 */
export const Bgm: React.FC<{
  src: string;
  timeline: Timeline;
  /** Volume with no narration. */
  base?: number;
  /** Volume under narration. */
  duck?: number;
  /** Frames to ramp between duck/base. */
  ramp?: number;
  fadeIn?: number;
  fadeOut?: number;
  loop?: boolean;
}> = ({ src, timeline, base = 0.26, duck = 0.13, ramp = 10, fadeIn = 15, fadeOut = 30, loop = true }) => {
  const spans = useMemo(() => speechSpans(timeline), [timeline]);
  const total = timeline.totalFrames;
  const volume = (f: number) => {
    let dist = Infinity;
    for (const [a, b] of spans) {
      if (f >= a && f <= b) {
        dist = 0;
        break;
      }
      dist = Math.min(dist, f < a ? a - f : f - b);
    }
    const level = tween(dist, [0, ramp], [duck, base], Easing.linear);
    const fade = Math.min(tween(f, [0, fadeIn], [0, 1]), tween(f, [total - fadeOut, total], [1, 0]));
    return level * fade;
  };
  return <Audio src={staticFile(src)} loop={loop} volume={volume} />;
};

/** Is automatic SFX on for this scene? (storyboard root or scene "autoSfx": true) */
export const useAutoSfx = () => {
  const ctx = useSceneOptional();
  const v = ctx?.meta?.autoSfx ?? ctx?.story?.autoSfx;
  return v === true;
};

/**
 * Plays every `sfx` declared on the current scene's beats. With autoSfx on,
 * beats without an explicit sfx also get: hop -> "boing", a `set` that
 * increases a value -> "kaching". (AutoScene adds element-aware sounds for
 * `show`: stamp / kaching / thud / pop.) Use `"sfx": []` to silence a beat.
 */
export const BeatSfx: React.FC<{ volume?: number }> = ({ volume = 0.45 }) => {
  const beats = useBeatsOptional();
  const auto = useAutoSfx();
  if (!beats) return null;
  const last: Record<string, number> = {};
  const nodes: React.ReactNode[] = [];
  beats.list.forEach((b, i) => {
    if (b.sfx !== undefined) {
      (Array.isArray(b.sfx) ? b.sfx : [b.sfx]).forEach((name, k) =>
        nodes.push(<Sfx key={`${i}-${k}`} name={name} at={b.frame} volume={b.volume ?? volume} />)
      );
    } else if (auto) {
      let rose = false;
      for (const [key, v] of Object.entries(b.set ?? {})) {
        if (v > (last[key] ?? 0)) rose = true;
      }
      if (b.hop) nodes.push(<Sfx key={`${i}-auto`} name="boing" at={b.frame} volume={volume * 0.8} />);
      else if (rose) nodes.push(<Sfx key={`${i}-auto`} name="kaching" at={b.frame} volume={volume} />);
    }
    for (const [key, v] of Object.entries(b.set ?? {})) last[key] = v;
  });
  return <>{nodes}</>;
};

/* --------------------------------------------------------------------------
 * Music bed: one looping track per musical style, switched per scene by mood
 * (crossfaded), ducked under narration. Generate tracks with
 * scripts/generate_bgm.py (public/bgm/<style>.wav) or drop your own files.
 *
 * storyboard root:  "music": { "default": "upbeat", "base": 0.24, "duck": 0.11,
 *                              "fade": 20, "tracks": { "upbeat": "bgm/upbeat.wav" } }
 * storyboard scene: "music": "tense" | "none"   (else chosen from the scene mood)
 * ------------------------------------------------------------------------*/

/** Default mood -> generate_bgm.py style. */
export const MOOD_MUSIC: Record<string, string> = {
  hook: "upbeat",
  hustle: "upbeat",
  success: "upbeat",
  cta: "upbeat",
  calm: "lofi",
  wholesome: "lofi",
  sad: "lofi",
  tense: "tense",
  twist: "tense",
  night: "tense",
  struggle: "tense",
  pixel: "chiptune",
};

export interface MusicConfig {
  default?: string;
  base?: number;
  duck?: number;
  fade?: number;
  tracks?: Record<string, string>;
}

/** Which track each scene uses (null = silence). */
export function sceneMusic(timeline: Timeline, metas: SceneMeta[], cfg: MusicConfig = {}): Array<string | null> {
  return timeline.scenes.map((sc) => {
    const meta = metas.find((m) => m.id === sc.id);
    const m = meta?.music;
    if (m === "none" || m === false) return null;
    if (typeof m === "string") return m;
    const mood = typeof meta?.mood === "string" ? meta.mood : undefined;
    return (mood && MOOD_MUSIC[mood]) || cfg.default || "upbeat";
  });
}

export const MusicBed: React.FC<{ timeline: Timeline; storyboard: { scenes: SceneMeta[] } & Record<string, unknown> }> = ({
  timeline,
  storyboard,
}) => {
  const cfg = (storyboard.music ?? {}) as MusicConfig;
  const base = cfg.base ?? 0.24;
  const duck = cfg.duck ?? 0.11;
  const fade = cfg.fade ?? 20;
  const spans = useMemo(() => speechSpans(timeline), [timeline]);
  const plan = useMemo(() => sceneMusic(timeline, storyboard.scenes, cfg), [timeline, storyboard, cfg]);
  const used = Array.from(new Set(plan.filter((p): p is string => !!p)));
  const total = timeline.totalFrames;
  const sceneIdx = (f: number) => {
    for (let i = timeline.scenes.length - 1; i >= 0; i--) if (f >= timeline.scenes[i].startFrame) return i;
    return 0;
  };
  const weight = (track: string, f: number) => {
    const i = sceneIdx(f);
    const cur = plan[i] === track ? 1 : 0;
    if (i === 0) return cur;
    const prev = plan[i - 1] === track ? 1 : 0;
    const t = (f - timeline.scenes[i].startFrame) / Math.max(1, fade);
    if (t >= 1 || prev === cur) return cur;
    // silence -> music starts quickly; music -> silence cuts fast (comedy stinger)
    if (plan[i] === null) return prev * Math.max(0, 1 - t * 3);
    return prev + (cur - prev) * t;
  };
  const duckAt = (f: number) => {
    let dist = Infinity;
    for (const [a, b] of spans) {
      if (f >= a && f <= b) {
        dist = 0;
        break;
      }
      dist = Math.min(dist, f < a ? a - f : f - b);
    }
    return tween(dist, [0, 10], [duck, base], Easing.linear);
  };
  return (
    <>
      {used.map((track) => (
        <Audio
          key={track}
          src={staticFile(cfg.tracks?.[track] ?? `bgm/${track}.wav`)}
          loop
          volume={(f) => {
            const fadeIo = Math.min(tween(f, [0, 15], [0, 1]), tween(f, [total - 30, total], [1, 0]));
            return weight(track, f) * duckAt(f) * fadeIo;
          }}
        />
      ))}
    </>
  );
};
