/**
 * <StoryVideo> — the whole video from timeline.json + storyboard.json.
 *
 *   <StoryVideo timeline={timeline} storyboard={storyboard} scenes={SCENES} overlay={<MyHud />} />
 *
 * For every scene: SceneProvider (words, beats, speakers) -> entrance
 * transition -> scene component -> voice -> storyboard sfxCues -> beat SFX ->
 * captions. Scene component resolution: `scenes[id]` (hand-written TSX), else
 * AutoScene when the storyboard scene has `elements` or `chapter`, else
 * `fallback`.
 *
 * Per-scene storyboard switches: "transition": "iris", "captions": false, "hud": false.
 *
 * Cover: storyboard "publish": { "coverFrame": 54 } shows that frame as the very first frame of the
 * video (one frame). TikTok uses the first frame as the default cover and feeds show it before play,
 * so the hook card is what people see. Render it as out/cover.jpg too (YouTube thumbnail, Telegram).
 *
 * Persistent HUD from JSON (values change on beats: { "set": { "saldo": 520 } }):
 *   "hud": [
 *     { "corner": "bl", "items": [
 *         { "badge": true, "text": "HARI {value}", "value": "hari", "initial": 1, "format": "int" },
 *         { "text": "SALDO: {value}", "value": "saldo", "format": "juta", "dot": "#22C55E" } ] },
 *     { "corner": "br", "items": [ { "text": "😂 FIKSI HUMOR", "bg": "#1E293B", "color": "#FFF" } ] }
 *   ]
 */
import React, { useMemo } from "react";
import { AbsoluteFill, Freeze, Sequence, useCurrentFrame } from "remotion";
import { Bgm, BeatSfx, MusicBed, SceneSfxCues, SceneVoice } from "../audio/Audio";
import { Captions, CaptionsProps } from "../captions/Captions";
import { beatValue } from "../core/beats";
import { formatID, formatJuta, formatPercent, formatRupiah } from "../core/format";
import { activeSceneAt, SceneMeta, SceneProvider, Timeline } from "../core/timeline";
import { HudBadge, HudCorner, HudPill } from "../hud/Hud";
import { Atmosphere } from "../stage/Atmosphere";
import { SceneEnter, SceneTransition } from "../stage/SceneEnter";
import { AutoScene } from "./AutoScene";

export interface StoryVideoProps {
  timeline: Timeline;
  storyboard: { scenes: SceneMeta[] } & Record<string, unknown>;
  /** Hand-written scene components by storyboard id. */
  scenes?: Record<string, React.FC>;
  /** Used when a scene has no component and no `elements`. Default AutoScene. */
  fallback?: React.FC;
  /** Entrance transition for scenes after the first (default "whip"). */
  transition?: SceneTransition;
  /** Caption options, or false to disable captions everywhere. */
  captions?: Partial<CaptionsProps> | false;
  background?: string;
  /** Background music under the whole video (ducks under narration). */
  bgm?: { src: string; base?: number; duck?: number };
  sfxVolume?: number;
  /** Persistent overlay (HUD) drawn above all scenes. */
  overlay?: React.ReactNode;
}

export const StoryVideo: React.FC<StoryVideoProps> = ({
  timeline,
  storyboard,
  scenes = {},
  fallback,
  transition = "whip",
  captions = {},
  background = "#111",
  bgm,
  sfxVolume = 0.4,
  overlay,
}) => {
  const metas = useMemo(() => new Map(storyboard.scenes.map((m) => [m.id, m])), [storyboard]);
  const frame = useCurrentFrame();
  const coverFrame = (storyboard.publish as { coverFrame?: unknown } | undefined)?.coverFrame;
  const body = (
    <AbsoluteFill style={{ backgroundColor: background }}>
      {timeline.scenes.map((scene, i) => {
        const meta = metas.get(scene.id);
        const auto = Array.isArray(meta?.elements) || !!meta?.chapter;
        const Scene = scenes[scene.id] ?? (auto ? AutoScene : fallback ?? AutoScene);
        const tr = (meta?.transition as SceneTransition | undefined) ?? (i === 0 ? "none" : transition);
        const showCaptions = captions !== false && meta?.captions !== false;
        return (
          <Sequence key={scene.id} name={scene.id} from={scene.startFrame} durationInFrames={scene.durationFrames}>
            <SceneProvider scene={scene} index={i} meta={meta} story={storyboard}>
              <SceneEnter type={tr}>
                <Scene />
              </SceneEnter>
              <Atmosphere />
              <SceneVoice />
              <SceneSfxCues cues={meta?.sfxCues} volume={sfxVolume} />
              <BeatSfx volume={sfxVolume + 0.05} />
              {showCaptions ? <Captions {...(captions || {})} /> : null}
            </SceneProvider>
          </Sequence>
        );
      })}
      {bgm ? <Bgm src={bgm.src} timeline={timeline} base={bgm.base} duck={bgm.duck} /> : null}
      {storyboard.music ? <MusicBed timeline={timeline} storyboard={storyboard} /> : null}
      {Array.isArray(storyboard.hud) ? <StoryHud timeline={timeline} storyboard={storyboard} /> : null}
      {overlay}
    </AbsoluteFill>
  );
  if (frame === 0 && typeof coverFrame === "number" && coverFrame > 0) return <Freeze frame={coverFrame}>{body}</Freeze>;
  return body;
};

interface HudItem {
  text?: string;
  value?: string;
  initial?: number;
  format?: "juta" | "rupiah" | "int" | "percent" | "raw";
  dot?: string;
  bg?: string;
  color?: string;
  badge?: boolean;
}

const fmt = (v: number, f: HudItem["format"]) =>
  f === "juta"
    ? formatJuta(v)
    : f === "rupiah"
      ? formatRupiah(v)
      : f === "percent"
        ? formatPercent(v / 100)
        : f === "int"
          ? formatID(Math.round(v))
          : String(Math.round(v * 10) / 10);

/** Persistent HUD declared in storyboard.hud (hidden on scenes with "hud": false). */
export const StoryHud: React.FC<{ timeline: Timeline; storyboard: { scenes: SceneMeta[] } & Record<string, unknown> }> = ({
  timeline,
  storyboard,
}) => {
  const frame = useCurrentFrame();
  const active = activeSceneAt(timeline, frame);
  const meta = storyboard.scenes.find((m) => m.id === active.id);
  if (meta?.hud === false) return null;
  const groups = storyboard.hud as Array<{ corner: "tl" | "tr" | "bl" | "br" | "tc" | "bc"; items: HudItem[] }>;
  return (
    <>
      {groups.map((g, gi) => (
        <HudCorner key={gi} corner={g.corner}>
          {g.items.map((it, ii) => {
            const v = it.value ? fmt(beatValue(timeline, storyboard.scenes, frame, it.value, it.initial ?? 0), it.format ?? "raw") : "";
            const text = it.text ? it.text.replace("{value}", v) : v;
            return it.badge ? (
              <HudBadge key={ii} text={text} bg={it.bg} color={it.color} />
            ) : (
              <HudPill key={ii} text={text} dot={it.dot} bg={it.bg} color={it.color} />
            );
          })}
        </HudCorner>
      ))}
    </>
  );
};
