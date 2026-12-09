/**
 * <AutoScene> — "director mode": render a whole scene from storyboard JSON.
 * No TSX needed for most scenes:
 *
 * {
 *   "id": "scene_03",
 *   "narration": "...",
 *   "set": "room",                         // or { "type": "street", "y": 640 }
 *   "banner": "hari ke-2: naik pangkat",
 *   "narrator": "budi",                    // whose mouth moves on single-voice narration
 *   "elements": [
 *     { "id": "budi", "type": "Actor", "x": 480, "y": 790, "scale": 1.3, "look": "rags", "label": "BUDI" },
 *     { "id": "sign", "type": "Signboard", "x": 1180, "y": 250, "title": "PT. GEMBEL CORP" },
 *     { "id": "crew", "type": "Actor", "x": 1000, "y": 790, "repeat": 3, "dx": 230, "stagger": 6, "look": "rags", "pose": "celebrate" },
 *     { "id": "saldo", "type": "Sticker", "x": 1560, "y": 470, "top": "SALDO", "text": "Rp20 jt" },
 *     { "id": "cash", "type": "Burst", "x": 1560, "y": 470, "kind": "bill" },
 *     { "type": "SpeechBubble", "line": 1, "x": 700, "y": 300 }      // shows during dialogue line 1
 *   ],
 *   "beats": [ ... see core/beats.tsx ... ]
 * }
 *
 * Elements are drawn in order (first = back). An element whose id is shown by
 * a beat starts hidden; others are visible from the start. `repeat` makes
 * copies (`crew.0`, `crew.1`...), offset by dx/dy and staggered on show.
 * A full-screen chapter card scene: { "chapter": { "title": "HARI 3", "subtitle": "...", "steps": 7, "active": 2 } }
 */
import React from "react";
import { AbsoluteFill } from "remotion";
import { useBeats } from "../core/beats";
import { Sfx, useAutoSfx } from "../audio/Audio";
import { MOOD_BG, moodPalette } from "../core/theme";
import { useScene } from "../core/timeline";
import { Actor } from "../characters/Actor";
import { ChapterCard, TopBanner } from "../hud/Hud";
import { Cloud, Ground, LightBeam, Room, Skyline, Street, Sun, Sunburst } from "../props/backgrounds";
import { Gang, KamarKos, Pasar, SetPart, Teras, Warung } from "../props/locales";
import { BarChart, CounterText, InfoCard, Meter, Pill, SpeechBubble, Sticker, TitleCard } from "../props/cards";
import {
  Arrow,
  Calendar,
  Car,
  Coin,
  Counter,
  GiftBox,
  Heart,
  House,
  Lightbulb,
  MoneyBag,
  MoneyBill,
  Phone,
  Signboard,
  Sparkle,
  TrafficLight,
  Tree,
} from "../props/objects";
import { Burst, FloatUp, Rain } from "../props/particles";
import { Depth, SceneCamera } from "../stage/Camera";
import { BoilFilter, ImpactLines, useLook } from "../stage/Atmosphere";
import { SkyGradient, Stage, useStage } from "../stage/Stage";
import { KineticAuto } from "../kinetic/Phrase";
import { AnimeActor } from "../anime/AnimeActor";
import { AnimeBackdrop } from "../anime/Backdrop";
import { FocusLines, Halftone, ImpactFrame } from "../anime/Fx";
import { PodcastAuto, TalkingHead, AudioWaveform, SpeakerLowerThird } from "../podcast";
import { BouncingBallLyrics, Critter, KidsBackdrop, MoralCard } from "../kids";
import { ComparisonBars, IndonesiaMap, LineChart, PieDonut, RupiahText, SourceCard, StatCard } from "../data";

/* eslint-disable @typescript-eslint/no-explicit-any */
type AnyFC = React.FC<any>;

/** Element types usable in storyboard JSON (all accept PlaceProps). */
export const ELEMENTS: Record<string, AnyFC> = {
  Actor,
  Stickman: Actor,
  AnimeActor,
  AnimeBackdrop,
  FocusLines,
  Halftone,
  ImpactFrame,
  LineChart,
  ComparisonBars,
  PieDonut,
  StatCard,
  IndonesiaMap,
  SourceCard,
  RupiahText,
  KidCritter: Critter,
  KidsBackdrop,
  MoralCard,
  BouncingBallLyrics,
  TalkingHead,
  AudioWaveform,
  SpeakerLowerThird,
  Sticker,
  Pill,
  TitleCard,
  InfoCard,
  SpeechBubble,
  Meter,
  BarChart,
  CounterText,
  Signboard,
  MoneyBag,
  MoneyBill,
  Coin,
  Heart,
  Sparkle,
  GiftBox,
  Lightbulb,
  TrafficLight,
  Calendar,
  Phone,
  House,
  Car,
  Tree,
  Arrow,
  Counter,
  Sun,
  Cloud,
};

/** Effects that take a start frame instead of PlaceProps. */
const EFFECTS: Record<string, AnyFC> = { Burst, Rain, FloatUp };

export interface SceneElement {
  id?: string;
  type: string;
  repeat?: number;
  dx?: number;
  dy?: number;
  stagger?: number;
  /** Dialogue line index: visible while that line is spoken. */
  line?: number;
  [k: string]: unknown;
}

function expand(elements: SceneElement[]): SceneElement[] {
  const out: SceneElement[] = [];
  elements.forEach((el, i) => {
    const n = Math.max(1, Math.floor(el.repeat ?? 1));
    const baseId = el.id ?? `${el.type.toLowerCase()}_${i}`;
    for (let k = 0; k < n; k++) {
      const { repeat, dx, dy, stagger, ...rest } = el;
      void repeat;
      out.push({
        ...rest,
        id: n > 1 ? `${baseId}.${k}` : baseId,
        x: typeof el.x === "number" ? el.x + (dx ?? 0) * k : el.x,
        y: typeof el.y === "number" ? el.y + (dy ?? 0) * k : el.y,
        seed: (el.seed as number | undefined) ?? k + i * 7,
        beatDelay: (stagger ?? 0) * k,
      });
    }
  });
  return out;
}

type SetSpec = string | ({ type: string } & Record<string, unknown>);

const SetPiece: React.FC<{ set?: SetSpec; mood?: string }> = ({ set, mood }) => {
  const { W, H } = useStage();
  const pal = moodPalette(mood);
  const spec: { type: string } & Record<string, unknown> = typeof set === "string" ? { type: set } : set ?? { type: "sky" };
  const n = (k: string, d: number) => (typeof spec[k] === "number" ? (spec[k] as number) : d);
  const c = (k: string, d: string) => (typeof spec[k] === "string" ? (spec[k] as string) : d);
  // Each set is split into parallax layers: sky (far) / middle / action plane (z = 1).
  switch (spec.type) {
    case "room": {
      const floorY = n("floorY", Math.round(H * 0.7));
      const props = { floorY, wall: c("wall", pal.sky[0]), floor: c("floor", "#D6B98C"), window: spec.window !== false, picture: !!spec.picture };
      return (
        <>
          <Depth z={0.82}>
            <Room {...props} part="back" />
          </Depth>
          <Depth z={1}>
            <Room {...props} part="floor" />
          </Depth>
        </>
      );
    }
    case "street": {
      const y = n("y", Math.round(H * 0.6));
      return (
        <>
          <Depth z={0.2}>
            <SkyGradient top={c("top", "#7DD3FC")} bottom={c("bottom", "#E0F2FE")} />
            {spec.sun !== false ? <Sun x={W * 0.88} y={H * 0.14} r={60} /> : null}
            <Cloud x={W * 0.22} y={H * 0.12} scale={0.8} drift={0.35} />
          </Depth>
          <Depth z={0.55}>
            <Skyline baseY={y} seed={n("seed", 3)} />
          </Depth>
          <Depth z={1}>
            <Street y={y} />
          </Depth>
        </>
      );
    }
    case "sunburst":
      return (
        <Depth z={0.35}>
          <Sunburst colorA={c("colorA", pal.burst[0])} colorB={c("colorB", pal.burst[1])} />
        </Depth>
      );
    case "night": {
      const y = n("y", Math.round(H * 0.72));
      return (
        <>
          <Depth z={0.15}>
            <SkyGradient top={MOOD_BG.night.sky[0]} bottom={MOOD_BG.night.sky[1]} />
          </Depth>
          <Depth z={0.5}>
            <Skyline baseY={y} seed={n("seed", 5)} colors={["#1E293B", "#334155", "#0F172A"]} />
          </Depth>
          <Depth z={1}>
            <Ground y={y} color="#1E293B" />
          </Depth>
        </>
      );
    }
    // everyday locations (props/locales.tsx): outdoor ones get the mood sky behind them
    case "warung":
    case "gang":
    case "pasar":
    case "teras":
    case "kos":
    case "kamar": {
      const floorY = n("floorY", Math.round(H * 0.72));
      const s = (k: string) => (typeof spec[k] === "string" ? (spec[k] as string) : undefined);
      const opts = { floorY, floor: s("floor"), wall: s("wall") };
      const set = (part: SetPart) =>
        spec.type === "warung" ? (
          <Warung {...opts} part={part} sign={s("sign")} />
        ) : spec.type === "gang" ? (
          <Gang {...opts} part={part} walls={Array.isArray(spec.walls) ? (spec.walls as [string, string]) : undefined} />
        ) : spec.type === "pasar" ? (
          <Pasar {...opts} part={part} />
        ) : spec.type === "teras" ? (
          <Teras {...opts} part={part} number={s("number")} door={s("door")} />
        ) : (
          <KamarKos {...opts} part={part} poster={s("poster")} />
        );
      const outdoor = spec.type === "warung" || spec.type === "gang" || spec.type === "pasar";
      return (
        <>
          {outdoor ? (
            <Depth z={0.2}>
              <SkyGradient top={c("top", pal.sky[0])} bottom={c("bottom", pal.sky[1])} />
              {spec.sun !== false && spec.type !== "pasar" ? <Sun x={W * 0.86} y={H * 0.12} r={56} /> : null}
              <Cloud x={W * 0.2} y={H * 0.1} scale={0.75} drift={0.3} />
            </Depth>
          ) : null}
          <Depth z={0.82}>{set("back")}</Depth>
          <Depth z={1}>{set("front")}</Depth>
        </>
      );
    }
    case "plain":
      return <rect x={-60} y={-60} width={W + 120} height={H + 120} fill={c("color", pal.sky[0])} />;
    case "beam": {
      const g = n("groundY", Math.round(H * 0.72));
      return (
        <>
          <Depth z={0.25}>
            <SkyGradient top={c("top", "#FEF9C3")} bottom={c("bottom", "#FFFBEB")} />
          </Depth>
          <Depth z={0.7}>
            <LightBeam x={n("x", W / 2)} bottomY={g} at={0} />
          </Depth>
          <Depth z={1}>
            <Ground y={g} color={c("floor", "#FDE68A")} />
          </Depth>
        </>
      );
    }
    default: {
      const g = n("groundY", Math.round(H * 0.72));
      return (
        <>
          <Depth z={0.25}>
            <SkyGradient top={c("top", pal.sky[0])} bottom={c("bottom", pal.sky[1])} />
          </Depth>
          <Depth z={1}>
            <Ground y={g} color={c("floor", pal.floor)} />
          </Depth>
        </>
      );
    }
  }
};

/** Element-aware automatic sound for a `show` beat (autoSfx). */
function autoShowSound(el: SceneElement | undefined, enter?: string): { name: string; delay: number } {
  if (enter === "drop") return { name: "thud", delay: 8 };
  if (!el) return { name: "pop", delay: 0 };
  if (enter === "stamp" || el.type === "Sticker") return { name: "stamp", delay: 2 };
  if (["MoneyBag", "MoneyBill", "Coin"].includes(el.type)) return { name: "kaching", delay: 0 };
  if ((el.type === "Burst" || el.type === "Rain") && ["bill", "coin"].includes(String(el.kind))) return { name: "kaching", delay: 0 };
  if (el.type === "Signboard" || el.type === "TitleCard") return { name: "swish", delay: 0 };
  return { name: "pop", delay: 0 };
}

const AutoSceneSfx: React.FC<{ elements: SceneElement[] }> = ({ elements }) => {
  const beats = useBeats();
  const auto = useAutoSfx();
  if (!auto) return null;
  const byId = new Map(elements.map((e) => [String(e.id).split(".")[0], e]));
  return (
    <>
      {beats.list.map((b, i) => {
        if (b.sfx !== undefined || !b.show) return null;
        const first = (Array.isArray(b.show) ? b.show : [b.show])[0];
        const el = byId.get(first);
        const enter = b.enter ?? (el?.enter as string | undefined);
        const { name, delay } = autoShowSound(el, enter);
        return <Sfx key={i} name={name} at={b.frame + delay} volume={0.42} />;
      })}
    </>
  );
};

export const AutoScene: React.FC = () => {
  const { scene, meta } = useScene();
  const beats = useBeats();
  const autoSfx = useAutoSfx();
  const chapter = meta?.chapter as Record<string, unknown> | undefined;
  if (chapter) {
    return (
      <>
        {autoSfx && !meta?.sfxCues ? <Sfx name="swish" at={0} volume={0.5} /> : null}
        <ChapterCard
        title={String(chapter.title ?? "")}
        subtitle={chapter.subtitle as string | undefined}
        steps={chapter.steps as number | undefined}
        active={chapter.active as number | undefined}
        colors={chapter.colors as [string, string] | undefined}
      />
      </>
    );
  }
  // kinetic-type: { "kinetic": { "mood": "punch", "emphasis": ["juta"], "layout": "auto" } } (see kit/kinetic)
  if (meta?.kinetic) return <KineticAuto config={meta.kinetic} />;
  // podcast-to-video: { "podcast": { "show": "...", "speakers": [{ "id": "raka", "name": "Raka", "role": "Host" }] } } (see kit/podcast)
  if (meta?.podcast) return <PodcastAuto config={meta.podcast as any} />;
  const look = useLook();
  const raw = Array.isArray(meta?.elements) ? (meta!.elements as SceneElement[]) : [];
  const elements = expand(raw);
  const lines = scene.lines ?? [];

  // Camera focus points: characters by their head, everything else by its origin.
  const focus: Record<string, { x: number; y: number }> = {};
  for (const el of elements) {
    if (typeof el.x !== "number" || typeof el.y !== "number") continue;
    const isChar = el.type === "Actor" || el.type === "Stickman" || el.type === "AnimeActor";
    const sc = (el.scale as number | undefined) ?? 1;
    focus[el.id!] = { x: el.x, y: isChar ? el.y - 190 * sc : el.y };
    const base = el.id!.split(".")[0];
    if (!focus[base]) focus[base] = focus[el.id!];
  }

  // Impact beats: center on the first shown element, else the stage center.
  const impacts = beats.list
    .filter((b) => b.impact)
    .map((b) => {
      const o = typeof b.impact === "object" ? b.impact : {};
      const shown = b.show ? (Array.isArray(b.show) ? b.show[0] : b.show) : undefined;
      const f = shown ? focus[shown] : undefined;
      return { at: b.frame, x: o.x ?? f?.x, y: o.y ?? f?.y, color: o.color };
    });

  return (
    <AbsoluteFill>
      <SceneCamera focus={focus} parallax={!!look.depth} drift={look.drift ?? (look.depth ? 1 : 0)}>
        <Stage>
          <BoilFilter amount={look.boil ?? 0}>
          <SetPiece set={meta?.set as SetSpec | undefined} mood={meta?.mood as string | undefined} />
          {elements.map((el) => {
            const { type, id, line, ...props } = el;
            if (typeof line === "number" && lines[line]) {
              const ln = lines[line];
              props.at = props.at ?? ln.startFrame;
              props.exitAt = props.exitAt ?? ln.endFrame + 8;
              if (type === "SpeechBubble" && props.text === undefined) props.text = ln.text;
            }
            const z = typeof props.depth === "number" ? (props.depth as number) : 1;
            const Effect = EFFECTS[type];
            if (Effect) {
              const at = beats.showAt(id!) ?? (props.at as number | undefined) ?? 0;
              return (
                <Depth key={id} z={z}>
                  <Effect {...props} at={at + ((props.beatDelay as number | undefined) ?? 0)} />
                </Depth>
              );
            }
            const Comp = ELEMENTS[type];
            if (!Comp) {
              // eslint-disable-next-line no-console
              console.warn(`[kit] AutoScene: unknown element type "${type}" (${id})`);
              return null;
            }
            const base = id!.split(".")[0];
            const extra = type === "Actor" || type === "Stickman" || type === "AnimeActor" ? { name: id, speaker: (props.speaker as string | undefined) ?? base } : {};
            return (
              <Depth key={id} z={z}>
                <Comp beat={id} {...props} {...extra} />
              </Depth>
            );
          })}
          </BoilFilter>
        </Stage>
      </SceneCamera>
      {impacts.map((im, i) => (
        <ImpactLines key={`impact-${i}`} at={im.at} x={im.x} y={im.y} color={im.color} />
      ))}
      <AutoSceneSfx elements={raw} />
      {typeof meta?.banner === "string" ? <TopBanner text={meta.banner} bg={moodPalette(meta?.mood as string | undefined).accent} /> : null}
    </AbsoluteFill>
  );
};
