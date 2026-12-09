import React, { useMemo } from "react";
import { AbsoluteFill, Easing, useCurrentFrame } from "remotion";
import { useScene } from "../core/timeline";
import { tween } from "../core/motion";
import { Stage, useStage } from "../stage/Stage";
import { AudioWaveform } from "./AudioWaveform";
import { PodcastDesk, PodcastSet } from "./PodcastSet";
import { SpeakerLowerThird } from "./SpeakerLowerThird";
import { TalkingHead } from "./TalkingHead";
import { shotAt, useShots, type CutOptions } from "./cuts";
import { podcastTheme, type HeadLook } from "./theme";

export interface PodcastSpeaker {
  id: string;
  name: string;
  role?: string;
  look?: HeadLook;
}

export interface PodcastConfig {
  mood?: string;
  /** Show name on the neon sign. */
  show?: string;
  speakers: PodcastSpeaker[];
  waveform?: boolean;
  lowerThirds?: boolean;
  cuts?: CutOptions | false;
}

/**
 * One call for a whole podcast scene: set, speakers at the desk, auto camera cuts (wide / close-up of whoever speaks),
 * lower thirds on a speaker's first line and after long silences, voice waveform. Reads word timings + `speaker` tags
 * from the scene, so it works for TTS dialogue and for transcribed + diarized real audio alike.
 * Storyboard JSON: { "podcast": { "show": "...", "speakers": [{ "id": "raka", "name": "Raka", "role": "Host" }] } }
 */
export const PodcastAuto: React.FC<{ config: PodcastConfig }> = ({ config }) => {
  const { scene } = useScene();
  const frame = useCurrentFrame();
  const { W, H, vertical } = useStage();
  const t = podcastTheme(config.mood);
  const ids = useMemo(() => config.speakers.map((s) => s.id), [config.speakers]);
  const shots = useShots(ids, config.cuts === false ? { establishing: 1e9 } : config.cuts);
  const n = ids.length;
  const sc = Math.min(1.25, (W / (n * 400)) * (vertical ? 1.05 : 1.0), (H / 1100) * 1.15);
  const deskTop = vertical ? H * 0.66 : H * 0.8;
  const ay = deskTop + 8;
  const ax = (i: number) => (W * (i + 1)) / (n + 1);

  const cur = shotAt(shots, frame);
  const z = cur.shot === "wide" ? 1 : (vertical ? 2.05 : 1.9) * (1 + 0.05 * tween(cur.local, [0, 100], [0, 1], Easing.out(Easing.quad)));
  const fx = cur.shot === "wide" ? W / 2 : ax(cur.shot);
  const fy = cur.shot === "wide" ? H / 2 : ay - 230 * sc;
  const cam = cur.shot === "wide" ? "" : `translate(${W / 2} ${vertical ? H * 0.42 : H * 0.5}) scale(${z}) translate(${-fx} ${-fy})`;

  // who speaks now (for the waveform color)
  const w = scene.words.find((x) => frame >= x.startFrame && frame <= x.endFrame + 3);
  const nowIdx = w?.speaker ? ids.indexOf(w.speaker) : -1;

  // lower third events: first line, and again after >= 8 s away
  const events = useMemo(() => {
    const out: { who: number; at: number }[] = [];
    const lastSeen: Record<number, number> = {};
    for (const x of scene.words) {
      const who = x.speaker ? ids.indexOf(x.speaker) : -1;
      if (who < 0) continue;
      if (lastSeen[who] === undefined || x.startFrame - lastSeen[who] > 240) out.push({ who, at: x.startFrame });
      lastSeen[who] = x.endFrame;
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene.id, ids.join("|")]);

  return (
    <AbsoluteFill>
      <Stage>
        <g transform={cam}>
          <PodcastSet theme={config.mood} title={config.show} />
          {config.speakers.map((s, i) => (
            <TalkingHead key={s.id} x={ax(i)} y={ay} scale={sc} speaker={s.id} look={s.look} seed={i * 5} ring={t.speaker[i % t.speaker.length]} flip={n === 2 && i === 1} />
          ))}
          <PodcastDesk theme={config.mood} />
        </g>
        {config.waveform !== false ? <AudioWaveform x={W / 2} y={vertical ? (cur.shot === "wide" ? H * 0.3 : H * 0.1) : H * 0.12} w={vertical ? 640 : 760} h={vertical ? 120 : 90} color={nowIdx >= 0 ? t.speaker[nowIdx % t.speaker.length] : "#fff"} /> : null}
        {config.lowerThirds !== false
          ? events.map((e, k) => {
              const s = config.speakers[e.who];
              return <SpeakerLowerThird key={k} x={vertical ? W * 0.05 : W * 0.04} y={vertical ? H * 0.7 : H * 0.84} at={e.at} name={s.name} role={s.role} color={t.speaker[e.who % t.speaker.length]} fontSize={vertical ? 54 : 46} />;
            })
          : null}
      </Stage>
    </AbsoluteFill>
  );
};
