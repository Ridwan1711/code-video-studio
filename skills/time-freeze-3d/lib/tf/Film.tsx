import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { CameraRig, cameraAt, type CamKey } from "./camera";
import { BigNumber, CommentBar, Flash, RewindFx, TimeHud, Vignette, WordCaption, gradeFilter, isTalking, wordTrack, type Line, type Word } from "./overlay";
import { Stickman3D, actorAt, type ActorKey } from "./Stickman3D";
import { makeClock, type Clock, type TimeKey, type TimeMode } from "./time";
import { Look } from "./toon";
import { SkyAndLight, Village } from "./world";

export type WorldProps = { f: number; t: number; rehearsal: boolean; clock: Clock };

export type FilmScript = {
  fps?: number;
  frames: number;
  /** world clock: initial world time and the freeze / rewind keys */
  time: { start: number; keys: TimeKey[] };
  camera: CamKey[];
  actor: ActorKey[];
  /** narration lines; words are spread automatically unless `words` is given (real TTS timings) */
  lines: Line[];
  words?: Word[];
  /** frame ranges shown as the grey "rehearsal" world */
  rehearsal?: [number, number][];
  numbers?: { at: number; to: number; value: number; label?: string; sub?: string; prefix?: string; suffix?: string }[];
  cta?: { at: number; keyword: string; note?: string; placeholder?: string; button?: string };
  hud?: { labels?: Record<TimeMode, string>; hideBefore?: number; hidden?: [number, number][] };
  flashes?: number[];
  sfx?: { at: number; name: string; vol?: number }[];
  music?: { src: string; volume?: number };
  /** narration clips (voiceClips(timeline) from generate_tts.py), optional */
  voice?: { from: number; src: string }[];
  voiceVolume?: number;
  /** character colours */
  look?: { hoodie?: string; beanie?: string; stripe?: string };
};

const inRanges = (f: number, r?: [number, number][]) => !!r?.some(([a, b]) => f >= a && f < b);

export const Film: React.FC<{ script: FilmScript; World: React.FC<WorldProps>; clock: Clock; words: Word[] }> = ({ script: s, World, clock, words }) => {
  const f = useCurrentFrame();
  const t = clock.t(f);
  const mode = clock.mode(f);
  const reh = inRanges(f, s.rehearsal);
  const a = actorAt(s.actor, f, s.fps ?? 30);
  const cam = cameraAt(s.camera, f);
  const k = Math.min(1, Math.abs(clock.rate(f) - 1));
  const blur = Math.min(10, cam.speed * 6);
  const hudHidden = reh || inRanges(f, s.hud?.hidden);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <AbsoluteFill style={{ filter: `${gradeFilter(mode, k)}${blur > 0.4 ? ` blur(${blur.toFixed(1)}px)` : ""}` }}>
        <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: true }} camera={{ fov: 45, position: [0, 2, 5] }}>
          <Look rehearsal={reh ? 1 : 0}>
            <SkyAndLight />
            <Village rehearsal={reh} />
            <World f={f} t={t} rehearsal={reh} clock={clock} />
            {/* the narrator keeps his colours in the grey rehearsal world */}
            <Look rehearsal={0}>
              <Stickman3D pose={a.pose} expr={a.expr} talking={isTalking(words, f)} f={f} position={[a.x, 0, a.z]} rotY={a.rotY} {...s.look} />
            </Look>
            <CameraRig keys={s.camera} />
          </Look>
        </ThreeCanvas>
      </AbsoluteFill>
      <RewindFx on={mode === "rewind"} />
      <Vignette />
      {!hudHidden && <TimeHud clock={clock} labels={s.hud?.labels} hideBefore={s.hud?.hideBefore} />}
      {s.numbers?.map((n, i) => <BigNumber key={i} {...n} />)}
      <WordCaption words={words} />
      {s.cta && <CommentBar {...s.cta} />}
      {s.flashes?.map((at, i) => <Flash key={i} at={at} />)}
    </AbsoluteFill>
  );
};

/** Composition root: picture + music + voice + SFX. */
export const FilmVideo: React.FC<{ script: FilmScript; World: React.FC<WorldProps> }> = ({ script: s, World }) => {
  const clock = React.useMemo(() => makeClock(s.time.keys, s.fps ?? 30, s.time.start), [s]);
  const words = React.useMemo(() => s.words ?? wordTrack(s.lines, s.fps ?? 30), [s]);
  return (
    <AbsoluteFill>
      <Film script={s} World={World} clock={clock} words={words} />
      {s.music && <Audio src={staticFile(s.music.src)} loop volume={(s.music.volume ?? 0.3) * (s.voice?.length ? 0.6 : 1)} />}
      {s.voice?.map((v, i) => (
        <Sequence key={`v${i}`} from={v.from} layout="none">
          <Audio src={staticFile(v.src)} volume={s.voiceVolume ?? 1} />
        </Sequence>
      ))}
      {s.sfx?.map((c, i) => (
        <Sequence key={i} from={c.at} durationInFrames={60} layout="none">
          <Audio src={staticFile(`sfx/${c.name}.wav`)} volume={c.vol ?? 0.6} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
