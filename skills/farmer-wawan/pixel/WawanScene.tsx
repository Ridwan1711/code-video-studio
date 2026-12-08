/**
 * <WawanScene> — a whole Farmer Wawan pixel scene from storyboard JSON.
 * Use it as the StoryVideo fallback: every scene with a `pixel` block renders
 * with no scene code at all.
 *
 *   "pixel": {
 *     "world": "underground",                       // registry name (worlds.ts)
 *     "opts": { "mode": "warning", "shieldOn": "fill" },   // "<x>On": phrase -> "<x>At": frame
 *     "dive": { "from": "farm", "target": "boots", "on": "zoom", "pose": "point" },
 *     "pullOut": { "target": "highway" },
 *     "enter": "mosaic", "exit": "mosaic",
 *     "poses":   [{ "pose": "wave" }, { "pose": "talk", "on": "Look", "offset": -3 }],
 *     "faces":   [{ "face": "surprised", "on": "Nope", "dur": 16 }],
 *     "titles":  [{ "text": "MYCORRHIZAL FUNGI", "sub": "ROOT NETWORK", "at": "settle", "dur": 90 }],
 *     "leaders": [{ "label": "FUNGAL THREADS", "anchor": "web", "dir": "ul", "on": "threads", "until": { "on": "roots" } }],
 *     "emotes":  [{ "kind": "!", "on": "Nope", "dur": 22 }],
 *     "shake":   [{ "on": "chomp", "amp": 3, "sfx": "thud" }],
 *     "loopOut": true
 *   }
 *
 * Timing: { "on": phrase, "nth", "offset" } or { "at": frame | "start" | "swap" | "settle" | "end" }.
 * "swap" = the dive's world swap, "settle" = when the camera is done moving.
 */
import React from "react";
import {
  Ctx,
  DiveSpec,
  EmoteKind,
  PixelStage,
  PixelTransition,
  PullOutSpec,
  Sfx,
  cueFrame,
  diveCamera,
  diveStepFrames,
  diveSwapFrame,
  drawDialogBox,
  drawEmote,
  drawLeader,
  drawLockOn,
  drawPixelPanel,
  drawProgressDots,
  drawZoomBadge,
  impulseShake,
  lockOnStepFrames,
  mosaicPulse,
  pullOutCamera,
  pullOutStepFrames,
  px,
  useScene,
  useSpeech,
} from "../kit";
import { WAWAN_PALETTE } from "./palette";
import { drawWawanPortrait, WawanFace, WawanPose } from "./sprites";
import { ActorState, Anchor, getWorld, PixelWorld } from "./worlds";

export type At = number | "start" | "swap" | "settle" | "end";
export interface Timing {
  on?: string;
  at?: At;
  offset?: number;
  nth?: number;
}
export type LeaderDir = "ur" | "ul" | "dr" | "dl" | "r" | "l" | "u" | "d";

export interface PixelSceneSpec {
  world: string;
  opts?: Record<string, unknown>;
  mag?: number;
  magLabel?: string;
  dive?: {
    from: string;
    fromOpts?: Record<string, unknown>;
    target: string | Anchor;
    on?: string;
    at?: number;
    pose?: WawanPose;
    lockColor?: string;
  };
  pullOut?: { target: string | Anchor; at?: number };
  enter?: PixelTransition;
  exit?: PixelTransition;
  poses?: Array<Timing & { pose: WawanPose }>;
  faces?: Array<Timing & { face: WawanFace; dur?: number }>;
  titles?: Array<
    Timing & { text: string; sub?: string; dur?: number; until?: Timing | At; hold?: boolean; fill?: string; color?: string }
  >;
  leaders?: Array<
    Timing & { label: string; anchor?: string; from?: Anchor; to?: Anchor; dir?: LeaderDir; until?: Timing | At; color?: string }
  >;
  emotes?: Array<Timing & { kind: EmoteKind; anchor?: string; x?: number; y?: number; dur?: number; sfx?: string | false }>;
  shake?: Array<Timing & { amp?: number; decay?: number; sfx?: string }>;
  /** Last scene: clear title + dialog in the final frames so the video loops into frame 0. */
  loopOut?: boolean;
}

const DIR: Record<LeaderDir, [number, number]> = {
  ur: [22, -26],
  ul: [-22, -26],
  dr: [22, 24],
  dl: [-22, 24],
  r: [30, 0],
  l: [-30, 0],
  u: [0, -30],
  d: [0, 28],
};

const FALLBACK_WORLD: PixelWorld = {
  base: { mag: 1, label: "?" },
  anchors: () => ({}),
  draw: (ctx, s) => px(ctx, 0, 0, s.w, s.h, "#2B2433"),
};

/** "<name>On": "phrase" -> "<name>At": frame. */
function resolveOpts(opts: Record<string, unknown> | undefined, words: Parameters<typeof cueFrame>[0], sceneId: string) {
  const out: Record<string, unknown> = { ...(opts ?? {}) };
  for (const [k, v] of Object.entries(opts ?? {})) {
    if (k.endsWith("On") && typeof v === "string") {
      const f = cueFrame(words, v);
      if (f === null) console.warn(`[wawan] ${sceneId}: opts.${k} phrase "${v}" not in narration`);
      else out[`${k.slice(0, -2)}At`] = f;
    }
  }
  return out;
}

const DiveSfx: React.FC<{ dive: DiveSpec }> = ({ dive }) => (
  <>
    {lockOnStepFrames(dive).map((f, i) => (
      <Sfx key={`lock-${i}`} name="tick" at={f} volume={0.25} />
    ))}
    {diveStepFrames(dive).map((f, i) => (
      <Sfx key={`step-${i}`} name="blip_8bit" at={f} volume={0.32} pitch={[1.2, 1.5, 2][i] ?? 2} />
    ))}
    <Sfx name="whoosh" at={diveSwapFrame(dive)} volume={0.35} />
  </>
);

export const WawanScene: React.FC = () => {
  const { scene, meta, story, index } = useScene();
  const speech = useSpeech();
  const spec = (meta?.pixel as PixelSceneSpec | undefined) ?? { world: "farm", poses: [{ pose: "talk" }] };
  const len = scene.durationFrames;
  const words = scene.words;

  const mainWorld = getWorld(spec.world) ?? FALLBACK_WORLD;
  if (!getWorld(spec.world)) console.warn(`[wawan] ${scene.id}: unknown world "${spec.world}"`);
  const mainOpts = resolveOpts(spec.opts, words, scene.id);
  const anchors = mainWorld.anchors(mainOpts);

  const cue = (q: string, nth?: number) => {
    const f = cueFrame(words, q, { nth });
    if (f === null) console.warn(`[wawan] ${scene.id}: phrase "${q}" not in narration`);
    return f;
  };

  // camera plan
  let dive: DiveSpec | undefined;
  let swap = 0;
  const fromWorld = spec.dive ? getWorld(spec.dive.from) ?? FALLBACK_WORLD : undefined;
  const fromOpts = spec.dive ? resolveOpts(spec.dive.fromOpts, words, scene.id) : {};
  if (spec.dive && fromWorld) {
    const t = typeof spec.dive.target === "string" ? fromWorld.anchors(fromOpts)[spec.dive.target] : spec.dive.target;
    const target = t ?? { x: 90, y: 160 };
    const at = Math.max(12, spec.dive.at ?? (spec.dive.on ? cue(spec.dive.on) ?? 12 : 12));
    dive = { x: target.x, y: target.y, at, lockAt: at - 12 };
    swap = diveSwapFrame(dive);
  }
  let pull: PullOutSpec | undefined;
  if (spec.pullOut) {
    const t = typeof spec.pullOut.target === "string" ? anchors[spec.pullOut.target] : spec.pullOut.target;
    pull = { x: t?.x ?? 90, y: t?.y ?? 160, at: spec.pullOut.at ?? 2 };
  }
  const settle = dive ? swap + 10 : pull ? (pull.at ?? 2) + 22 : 4;
  const diveCam = dive ? diveCamera(dive) : undefined;
  const pullCam = pull ? pullOutCamera(pull) : undefined;

  const resolve = (tm: Timing | undefined, def?: number): number | undefined => {
    if (!tm) return def;
    let base: number | undefined;
    if (tm.on) {
      const c = cue(tm.on, tm.nth);
      if (c === null) return undefined;
      base = c;
    } else if (tm.at !== undefined) {
      base =
        typeof tm.at === "number" ? tm.at : tm.at === "start" ? 0 : tm.at === "swap" ? swap : tm.at === "settle" ? settle : len;
    } else base = def;
    return base === undefined ? undefined : base + (tm.offset ?? 0);
  };
  const asTiming = (u: Timing | At | undefined): Timing | undefined =>
    u === undefined ? undefined : typeof u === "object" ? u : { at: u };

  // actor timelines
  const poses = (spec.poses ?? [])
    .map((p) => ({ pose: p.pose, f: resolve(p, 0) }))
    .filter((p): p is { pose: WawanPose; f: number } => p.f !== undefined)
    .sort((a, b) => a.f - b.f);
  const faces = (spec.faces ?? [])
    .map((p) => ({ face: p.face, f: resolve(p, 0), dur: p.dur }))
    .filter((p): p is { face: WawanFace; f: number; dur: number | undefined } => p.f !== undefined)
    .sort((a, b) => a.f - b.f);
  const poseAt = (f: number): WawanPose => {
    if (dive && f < swap && spec.dive?.pose) return spec.dive.pose;
    let p: WawanPose = "hold_greens";
    for (const e of poses) if (f >= e.f) p = e.pose;
    return p;
  };
  const faceAt = (f: number): WawanFace => {
    let face: WawanFace = "normal";
    faces.forEach((e, i) => {
      const end = e.dur !== undefined ? e.f + e.dur : faces[i + 1]?.f ?? Infinity;
      if (f >= e.f && f < end) face = e.face;
    });
    return face;
  };
  const actor = (f: number): ActorState => ({ pose: poseAt(f), face: faceAt(f), talking: speech.speaking, level: speech.level });

  const magAt = (f: number) => {
    if (dive && diveCam && fromWorld && f < swap) return fromWorld.base.mag * (diveCam(f).zoom ?? 1);
    return (spec.mag ?? mainWorld.base.mag) * (pullCam ? pullCam(f).zoom ?? 1 : 1);
  };
  const labelAt = (f: number) => (dive && fromWorld && f < swap ? fromWorld.base.label : spec.magLabel ?? mainWorld.base.label);

  // overlay elements
  const endCut = spec.loopOut ? len - 10 : undefined;
  const titles = (spec.titles ?? []).map((t) => {
    const at = resolve(t, settle) ?? settle;
    let until = t.until !== undefined ? resolve(asTiming(t.until)) : t.hold ? undefined : at + (t.dur ?? 85);
    if (endCut !== undefined) until = Math.min(until ?? endCut, endCut);
    return { ...t, at, until };
  });
  const leaders = (spec.leaders ?? []).flatMap((l) => {
    const at = resolve(l);
    if (at === undefined) return [];
    const from = l.from ?? (l.anchor ? anchors[l.anchor] : undefined);
    if (!from) {
      console.warn(`[wawan] ${scene.id}: leader "${l.label}" has no anchor/from`);
      return [];
    }
    const [dx, dy] = DIR[l.dir ?? (from.x < 90 ? "ur" : "ul")];
    const to = l.to ?? { x: from.x + dx, y: from.y + dy };
    const until = resolve(asTiming(l.until));
    return [{ from, to, label: l.label, at, until, color: l.color }];
  });
  const emotes = (spec.emotes ?? []).flatMap((e) => {
    const at = resolve(e);
    if (at === undefined) return [];
    const a = e.anchor ? anchors[e.anchor] : anchors.wawanHead;
    const x = e.x ?? a?.x ?? 90;
    const y = e.y ?? a?.y ?? 100;
    return [{ kind: e.kind, x, y, at, dur: e.dur ?? 30, sfx: e.sfx }];
  });
  const shakes = (spec.shake ?? []).flatMap((s) => {
    const at = resolve(s);
    return at === undefined ? [] : [{ at, amp: s.amp ?? 3, decay: s.decay ?? 14, sfx: s.sfx }];
  });
  const shakeAt = shakes.length
    ? impulseShake(
        shakes.map((s) => s.at),
        Math.max(...shakes.map((s) => s.amp)),
        Math.max(...shakes.map((s) => s.decay))
      )
    : undefined;
  const sceneCount = Array.isArray(story?.scenes) ? (story?.scenes as unknown[]).length : 7;

  const draw = (ctx: Ctx, f: number, size: { w: number; h: number }) => {
    const t = scene.startFrame + f;
    if (dive && fromWorld && f < swap) {
      fromWorld.draw(ctx, { t, f, local: f, w: size.w, h: size.h, opts: fromOpts, actor: actor(f) });
    } else {
      mainWorld.draw(ctx, { t, f, local: dive ? f - swap : f, w: size.w, h: size.h, opts: mainOpts, actor: actor(f) });
    }
  };

  const overlay = (ctx: Ctx, f: number, size: { w: number }) => {
    if (dive) drawLockOn(ctx, f, dive, spec.dive?.lockColor ?? "#FFD54F");
    for (const l of leaders) drawLeader(ctx, f, { ...l, canvasWidth: size.w });
    for (const e of emotes) drawEmote(ctx, e.kind, e.x, e.y, f, e.at, e.dur);

    let changedAt: number | undefined;
    for (let k = f; k > Math.max(0, f - 6); k--) {
      if (magAt(k - 1) !== magAt(k)) {
        changedAt = k;
        break;
      }
    }
    drawZoomBadge(ctx, f, { mag: magAt(f), label: labelAt(f), changedAt });
    drawProgressDots(ctx, { count: sceneCount, active: index, label: "FARMER WAWAN" });

    for (const t of titles) {
      if (f < t.at) continue;
      let tf = f;
      if (t.until !== undefined && f >= t.until) {
        const k = f - t.until;
        if (k >= 4) continue;
        tf = t.at + 3 - k;
      }
      drawPixelPanel(ctx, tf, { title: t.text, subtitle: t.sub, at: t.at, fill: t.fill, color: t.color, canvasWidth: size.w });
    }

    drawDialogBox(ctx, f, {
      words,
      name: "WAWAN",
      maxLines: 2,
      textUntil: spec.loopOut ? len - 8 : undefined,
      portrait: (c, x, y) => drawWawanPortrait(c, x, y, f, { level: speech.level, talking: speech.speaking, face: faceAt(f) }),
    });
  };

  return (
    <PixelStage
      draw={draw}
      camera={dive && diveCam ? (f) => (f < swap ? diveCam(f) : undefined) : pullCam}
      mosaic={dive ? mosaicPulse(swap) : undefined}
      shakeAt={shakeAt}
      enter={spec.enter ?? "none"}
      exit={spec.exit ?? "none"}
      overlay={overlay}
      palette={story?.pixelPalette === false ? undefined : WAWAN_PALETTE}
    >
      {dive ? <DiveSfx dive={dive} /> : null}
      {pull
        ? pullOutStepFrames(pull).map((f, i) => <Sfx key={`out-${i}`} name="blip_8bit" at={f} volume={0.3} pitch={[2, 1.5, 1.2][i] ?? 1} />)
        : null}
      {emotes.map((e, i) => (e.sfx === false ? null : <Sfx key={`emote-${i}`} name={e.sfx ?? "pop"} at={e.at} volume={0.22} />))}
      {shakes.map((s, i) => (s.sfx ? <Sfx key={`shake-${i}`} name={s.sfx} at={s.at} volume={0.3} /> : null))}
    </PixelStage>
  );
};
