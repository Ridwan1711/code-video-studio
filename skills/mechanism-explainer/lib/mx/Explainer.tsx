/**
 * <Explainer>: the whole video in one component.
 *
 *   <Explainer timeline={tl} script={SCRIPT} world={World} />
 *
 * One continuous ThreeCanvas (no cuts: the camera path does the editing), the slow-motion
 * clock, and every overlay (HUD, title, numbered questions, callouts, sound words, gauge,
 * captions) plus voice, music and SFX. The topic-specific parts are `script` (data, cued on
 * narration words) and `world` (the 3D model, which reads the clock through useMx()).
 */
import React, { useMemo } from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { absWords, CamKey, clamp01, Cue, makeCamera, makeClock, makeCue, project, SpeedKey, Timeline, V3, window01 } from "./core";
import { MxProvider, MxStatic } from "./context";
import { BadgeKind, CaptionBar, Callout, ChapterCard, Gauge, Pop, TitleBanner, TopHud, Vignette } from "./hud";
import { canvasTexture } from "./materials";

type Cued<T> = Omit<T, "at"> & { at: Cue };

export interface ExplainerScript {
  /** Frames added after the narration (the loop back to the hook). */
  extraFrames?: number;
  title: { lines: string[]; highlight?: string[]; sub?: string; show: [Cue, Cue][] };
  /**
   * HUD counter. Default: `real / slow` (e.g. real rpm). Or give `value` (and a `label` function)
   * to show anything else per frame (a temperature, a year...).
   */
  counter: {
    label: [string, string] | ((f: number) => [string, string]);
    real?: number;
    value?: (f: number, slow: number) => string;
  };
  speed: Cued<SpeedKey>[];
  camera: Cued<CamKey>[];
  chapters: { n?: number; text: string; from: Cue; to: Cue }[];
  /** `at` may be a function of the frame and the mechanism time, for parts that move. */
  callouts: { text: string; at: V3 | ((f: number, t: number) => V3); from: Cue; to: Cue; dx?: number; dy?: number; color?: string }[];
  pops: { text: string; at: Cue; x: number; y: number; color?: string; rot?: number; unit?: number; sfx?: string; volume?: number }[];
  gauge?: { from: Cue; to: Cue; marks: string[]; label: [string, string]; value: (slow: number, f: number) => number; number: (slow: number, f: number) => string };
  sfx?: { at: Cue; file: string; volume?: number }[];
  music?: { file: string; volume?: number; duck?: number };
  captions?: false | { maxWords?: number; top?: number };
  stage?: { background?: string; floor?: string; grid?: string; fog?: [number, number] };
}

export function explainerFrames(tl: Timeline, script: ExplainerScript) {
  return tl.totalFrames + (script.extraFrames ?? 0);
}

/* ---------------------------------------------------------------- 3D stage -- */
const CameraRig: React.FC<{ camera: (f: number) => { pos: V3; look: V3; fov: number } }> = ({ camera }) => {
  const f = useCurrentFrame();
  const cam = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const p = camera(f);
  cam.position.set(...p.pos);
  cam.lookAt(...p.look);
  cam.fov = p.fov;
  // tiny subjects (fibres, chips) need a small near plane; keep the depth range ~1:10000
  const dist = Math.hypot(p.pos[0] - p.look[0], p.pos[1] - p.look[1], p.pos[2] - p.look[2]);
  cam.near = Math.max(0.0015, Math.min(0.05, dist * 0.012));
  cam.far = Math.min(500, cam.near * 10000);
  cam.updateProjectionMatrix();
  return null;
};

const StageEnv: React.FC<{ background: string; fog: [number, number]; floor: string; grid: string }> = ({ background, fog, floor, grid }) => {
  const scene = useThree((s) => s.scene);
  scene.background = new THREE.Color(background);
  if (!scene.fog) scene.fog = new THREE.Fog(background, fog[0], fog[1]);
  const tex = useMemo(
    () =>
      canvasTexture(
        256,
        256,
        (c) => {
          c.fillStyle = floor;
          c.fillRect(0, 0, 256, 256);
          c.strokeStyle = grid;
          c.lineWidth = 3;
          c.strokeRect(0, 0, 256, 256);
          c.lineWidth = 1;
          c.beginPath();
          c.moveTo(128, 0);
          c.lineTo(128, 256);
          c.moveTo(0, 128);
          c.lineTo(256, 128);
          c.stroke();
        },
        [60, 60],
      ),
    [floor, grid],
  );
  return (
    <>
      <hemisphereLight args={["#DCE6FF", "#2B2F58", 1.25]} />
      <directionalLight
        position={[8, 16, 10]}
        intensity={2.3}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-10, 6, -12]} intensity={0.8} color="#8FB4FF" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.62, 0]} receiveShadow>
        <planeGeometry args={[240, 240]} />
        <meshToonMaterial map={tex} />
      </mesh>
    </>
  );
};

/* ---------------------------------------------------------------- component -- */
export const Explainer: React.FC<{ timeline: Timeline; script: ExplainerScript; world: React.FC }> = ({ timeline: tl, script, world: World }) => {
  const f = useCurrentFrame();
  const { width, height, fps, durationInFrames } = useVideoConfig();

  const st = useMemo(() => {
    const cue = makeCue(tl, durationInFrames);
    const speed = script.speed.map((k) => ({ ...k, at: cue(k.at) })).sort((a, b) => a.at - b.at);
    if (!speed.length || speed[0].at > 0) speed.unshift({ at: 0, slow: 1 });
    const clock = makeClock(speed, durationInFrames, fps);
    const camera = makeCamera(script.camera.map((k) => ({ ...k, at: cue(k.at) })));
    const words = absWords(tl);
    const maxSlow = Math.max(2, ...speed.map((k) => k.slow));
    return { cue, speed, clock, camera, words, maxSlow } as MxStatic & { speed: SpeedKey[]; words: ReturnType<typeof absWords>; maxSlow: number };
  }, [tl, script, durationInFrames, fps]);

  const { cue, clock, speed, words, maxSlow } = st;
  const pose = st.camera(f);
  const slow = clock.slow(f);

  /* HUD badge */
  const k = clock.key(f);
  const prev = k.index > 0 ? speed[k.index - 1].slow : speed[0].slow;
  let label: string;
  let kind: BadgeKind;
  if (k.key.label) {
    label = k.key.label;
    kind = slow < 1.05 ? "real" : "slow";
  } else if (k.key.slow > prev && k.p < 1) {
    label = "MELAMBAT...";
    kind = "slowing";
  } else if (k.key.slow < prev && k.since < 40) {
    label = k.key.slow <= 1.01 ? "KECEPATAN ASLI!" : `x${Math.round(prev / k.key.slow)} LEBIH CEPAT!`;
    kind = k.key.slow <= 1.01 ? "real" : "fast";
  } else if (slow < 1.05) {
    label = "KECEPATAN ASLI";
    kind = "real";
  } else {
    label = `${Math.round(slow)}x LEBIH LAMBAT`;
    kind = "slow";
  }
  const pulse = k.since >= 0 && k.since < 10 && k.index > 0 ? 1 - k.since / 10 : 0;
  const meter = 1 - Math.log2(slow) / Math.log2(maxSlow);

  /* title + chapters */
  const titleAppear = Math.max(0, ...script.title.show.map(([a, b]) => (cue(a) === 0 ? (f <= cue(b) ? window01(f, -100, cue(b), 1, 12) : 0) : window01(f, cue(a), cue(b), 14, 12))));
  const chapter = script.chapters.map((c) => ({ c, a: window01(f, cue(c.from), cue(c.to), 14, 10) })).find((x) => x.a > 0);

  /* captions */
  const cap = script.captions === false ? null : script.captions ?? {};
  let capWords: string[] = [];
  let capActive = -1;
  if (cap) {
    const max = cap.maxWords ?? 3;
    const groups: (typeof words)[] = [];
    let cur: typeof words = [];
    words.forEach((w, i) => {
      const next = words[i + 1];
      cur.push(w);
      if (cur.length >= max || /[.,?!]$/.test(w.text) || !next || next.scene !== w.scene) {
        groups.push(cur);
        cur = [];
      }
    });
    const g = groups.find((gr) => f >= gr[0].startFrame - 2 && f <= gr[gr.length - 1].endFrame + 6);
    if (g) {
      capWords = g.map((w) => w.text.replace(/[.,]$/, ""));
      g.forEach((w, i) => {
        if (f >= w.startFrame) capActive = i;
      });
    }
  }

  /* gauge */
  const gauge = script.gauge;
  const gaugeAppear = gauge ? window01(f, cue(gauge.from), cue(gauge.to), 12, 10) : 0;

  /* audio */
  const speaking = (fr: number) => words.some((w) => fr >= w.startFrame - 3 && fr <= w.endFrame + 6);
  const music = script.music;

  return (
    <AbsoluteFill style={{ background: script.stage?.background ?? "#1B2142" }}>
      <MxProvider value={st}>
        <ThreeCanvas width={width} height={height} shadows flat gl={{ antialias: true }} camera={{ fov: pose.fov, position: pose.pos }}>
          <MxProvider value={st}>
            <CameraRig camera={st.camera} />
            <StageEnv
              background={script.stage?.background ?? "#1B2142"}
              fog={script.stage?.fog ?? [40, 120]}
              floor={script.stage?.floor ?? "#232A55"}
              grid={script.stage?.grid ?? "#323C74"}
            />
            <World />
          </MxProvider>
        </ThreeCanvas>
      </MxProvider>
      <Vignette />

      {/* callouts (under the HUD) */}
      {script.callouts.map((c, i) => {
        const a = window01(f, cue(c.from), cue(c.to), 16, 8);
        if (a <= 0) return null;
        const p = project(pose, typeof c.at === "function" ? c.at(f, clock.t(f)) : c.at, width, height);
        // only label what is on screen (and not under the HUD or the captions)
        if (p.behind || p.x < 16 || p.x > width - 16 || p.y < 260 || p.y > height - 300) return null;
        const dx = c.dx ?? (p.x > width / 2 ? -170 : 170);
        return <Callout key={i} x={p.x} y={p.y} dx={dx} dy={c.dy ?? -90} text={c.text} color={c.color} appear={a} bounds={{ W: width, H: height }} />;
      })}

      {script.pops.map((p, i) => (
        <Pop key={i} text={p.text} x={p.x} y={p.y} age={f - cue(p.at)} color={p.color} rot={p.rot} unit={p.unit} />
      ))}

      <TopHud
        label={label}
        kind={kind}
        meter={meter}
        counter={script.counter.value ? script.counter.value(f, slow) : String(Math.round((script.counter.real ?? 0) / slow))}
        counterLabel={typeof script.counter.label === "function" ? script.counter.label(f) : script.counter.label}
        width={width}
        pulse={pulse}
      />
      <TitleBanner lines={script.title.lines} highlight={script.title.highlight} sub={script.title.sub} appear={titleAppear} width={width} />
      {chapter && titleAppear <= 0 && <ChapterCard n={chapter.c.n} text={chapter.c.text} appear={chapter.a} width={width} />}
      {gauge && <Gauge appear={gaugeAppear} value={gauge.value(slow, f)} number={gauge.number(slow, f)} label={gauge.label} marks={gauge.marks} />}
      {cap && capWords.length > 0 && <CaptionBar words={capWords} active={capActive} width={width} top={cap.top} />}

      {/* sound */}
      {tl.scenes.map((s) => (
        <Sequence key={s.id} from={s.startFrame} durationInFrames={s.durationFrames + 30} layout="none">
          <Audio src={staticFile(s.audioFile)} />
        </Sequence>
      ))}
      {music && (
        <Audio
          src={staticFile(music.file)}
          loop
          volume={(fr) => {
            const base = music.volume ?? 0.22;
            const tail = 1 - clamp01((fr - (durationInFrames - 20)) / 20);
            return (speaking(fr) ? base * (music.duck ?? 0.55) : base) * tail;
          }}
        />
      )}
      {[...(script.sfx ?? []).map((s) => ({ at: s.at, file: s.file, volume: s.volume })), ...script.pops.filter((p) => p.sfx).map((p) => ({ at: p.at, file: p.sfx!, volume: p.volume }))].map(
        (s, i) => (
          <Sequence key={`sfx${i}`} from={Math.max(0, cue(s.at))} durationInFrames={90} layout="none">
            <Audio src={staticFile(s.file)} volume={s.volume ?? 0.5} />
          </Sequence>
        ),
      )}
    </AbsoluteFill>
  );
};
