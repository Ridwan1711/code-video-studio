/**
 * Phrases: turn the scene's real word timings into kinetic type.
 *
 *   groupPhrases   words -> short phrases (breaks on punctuation, pauses, balanced by length)
 *   KineticPhrase  ONE phrase: auto layout (stack / center / split / diagonal / giant), each word
 *                  lands on its own startFrame, emphasis words get a treatment, numbers roll
 *   KineticText    the whole scene: phrases in sequence, layout changes every phrase
 *   planKinetic    the same plan as data (phrase windows + hit frames for stage shake / sfx)
 *   KineticAuto    director mode: renders a scene from `"kinetic": {...}` in storyboard JSON
 */
import React from "react";
import { AbsoluteFill, Easing, useCurrentFrame } from "remotion";
import { Sfx, useAutoSfx } from "../audio/Audio";
import { clamp01 } from "../core/motion";
import { normalizeWord, useScene, useSceneOptional, WordTiming } from "../core/timeline";
import { ConcreteLayout, chooseLayout, giantIndex, KineticLayout, layoutPhrase, PlacedWord } from "./layout";
import { KineticFlip, KineticStage, useKinetic } from "./Stage";
import { Emphasis, EmphasisKind, EnterKind, formatNumber, ParsedNumber, parseNumberToken, RollingNumber } from "./Text";

/* ---------------------------------------------------------------- grouping */

export interface GroupOptions {
  /** Most words in one phrase. Default 4. */
  maxWords?: number;
  /** Most characters in one phrase. Default 26. */
  maxChars?: number;
  /** A pause longer than this many frames always starts a new phrase. Default 10. */
  pause?: number;
}

export interface PhraseGroup {
  /** Word index range [from, to). */
  from: number;
  to: number;
}

/**
 * Split narration words into phrases: hard breaks at sentence ends and pauses, soft breaks at commas,
 * then long runs are cut into BALANCED chunks (8 words -> 4 + 4, never 7 + 1).
 */
export function groupPhrases(words: WordTiming[], o: GroupOptions = {}): PhraseGroup[] {
  const maxWords = o.maxWords ?? 4;
  const maxChars = o.maxChars ?? 26;
  const pause = o.pause ?? 10;
  const segs: PhraseGroup[] = [];
  let from = 0;
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const next = words[i + 1];
    const sentenceEnd = /[.?!…]["')”]?$/.test(w.text);
    const soft = /[,;:—]["')”]?$/.test(w.text) && i + 1 - from >= 2;
    const gap = next ? next.startFrame - w.endFrame : 0;
    if (!next || sentenceEnd || soft || gap > pause) {
      segs.push({ from, to: i + 1 });
      from = i + 1;
    }
  }
  const out: PhraseGroup[] = [];
  for (const sg of segs) {
    const n = sg.to - sg.from;
    let chunks = Math.max(1, Math.ceil(n / maxWords));
    for (; chunks <= n; chunks++) {
      const base = Math.floor(n / chunks);
      const extra = n % chunks;
      let ok = true;
      let a = sg.from;
      for (let c = 0; c < chunks; c++) {
        const len = base + (c < extra ? 1 : 0);
        const chars = words.slice(a, a + len).map((x) => x.text).join(" ").length;
        if (chars > maxChars && len > 1) ok = false;
        a += len;
      }
      if (ok) break;
    }
    chunks = Math.min(chunks, n);
    const base = Math.floor(n / chunks);
    const extra = n % chunks;
    let a = sg.from;
    for (let c = 0; c < chunks; c++) {
      const len = base + (c < extra ? 1 : 0);
      out.push({ from: a, to: a + len });
      a += len;
    }
  }
  return out;
}

/* ---------------------------------------------------------------- phrase data */

export type EmphasisSpec = string | { word: string; kind?: EmphasisKind; color?: string };

export interface PhraseOptions {
  /** Layout for every phrase. "auto" (default) varies it per phrase. */
  layout?: KineticLayout;
  /** Words to emphasize: "juta", "tobat*" (prefix) or { word, kind, color }. */
  emphasis?: EmphasisSpec[];
  /** Treatments handed out to plain-string emphasis, in order. */
  kinds?: EmphasisKind[];
  /** UPPERCASE the text (default true). */
  uppercase?: boolean;
  /** "minimal" keeps ? and !, drops commas and dots (default). */
  punctuation?: "minimal" | "keep" | "none";
  /** Roll numeric words ("20", "Rp20", "3,5%"). Default true. */
  numbers?: boolean;
  /** Also turn number words ("tujuh", "seratus") into rolling digits. Default false. */
  digits?: boolean;
  /** Entrance for every word ("auto" follows the layout). */
  enter?: EnterKind | "auto";
  /** Frames a word starts BEFORE its spoken start so the impact lands on the voice. Default 3. */
  lead?: number;
  /** Largest body font size px (default 330 at 1080 wide). */
  maxSize?: number;
}

export interface PhraseItem {
  raw: string;
  /** Text as drawn (for numbers: what the finished number looks like). */
  text: string;
  start: number;
  end: number;
  kind: EmphasisKind;
  color?: string;
  num: ParsedNumber | null;
  strong: boolean;
}

export const DEFAULT_KINDS: EmphasisKind[] = ["punch", "highlight", "underline", "color", "shake", "outline"];

function displayText(raw: string, uppercase: boolean, punct: "minimal" | "keep" | "none"): string {
  let t = raw;
  if (punct === "none") t = t.replace(/[^\p{L}\p{N}%$/&+#'-]+/gu, "");
  else if (punct === "minimal") t = t.replace(/[.,;:…]+$/u, "").replace(/^["“'(]+|["”')]+$/gu, "").replace(/[?!]{2,}$/u, (m) => m[0]);
  return uppercase ? t.toUpperCase() : t;
}

function matchEmphasis(raw: string, specs: EmphasisSpec[], kinds: EmphasisKind[]): { kind: EmphasisKind; color?: string } | null {
  const n = normalizeWord(raw);
  if (!n) return null;
  for (let i = 0; i < specs.length; i++) {
    const sp = specs[i];
    const word = typeof sp === "string" ? sp : sp.word;
    const norm = normalizeWord(word);
    if (!norm) continue;
    if (word.endsWith("*") ? n.startsWith(norm) : n === norm) {
      const kind = (typeof sp === "string" ? undefined : sp.kind) ?? kinds[i % kinds.length];
      return { kind, color: typeof sp === "string" ? undefined : sp.color };
    }
  }
  return null;
}

export function buildItems(words: WordTiming[], o: PhraseOptions = {}): PhraseItem[] {
  const uppercase = o.uppercase ?? true;
  const kinds = o.kinds?.length ? o.kinds : DEFAULT_KINDS;
  return words.map((w) => {
    const m = matchEmphasis(w.text, o.emphasis ?? [], kinds);
    const num = o.numbers === false ? null : parseNumberToken(w.text, o.digits ?? false);
    let text = displayText(w.text, uppercase, o.punctuation ?? "minimal");
    if (num) {
      text = `${num.prefix}${formatNumber(num.to, num.decimals).replace(/\d/g, "0")}${num.suffix}`;
      if (uppercase) text = text.toUpperCase();
    }
    return { raw: w.text, text, start: w.startFrame, end: w.endFrame, kind: m?.kind ?? "none", color: m?.color, num, strong: !!m || !!num };
  });
}

/* --------------------------------------------------------------- KineticPhrase */

export interface KineticPhraseProps extends PhraseOptions {
  /** The words of this phrase (scene-local frames). Default: all words of the scene. */
  words?: WordTiming[];
  /** Phrase number (drives auto layout variety). */
  index?: number;
  /** Layout of the previous phrase (auto never repeats it). */
  prev?: ConcreteLayout;
  /** Scene-local frame this phrase goes away (default: last word end + hold). */
  until?: number;
  /** Frames the finished phrase stays up after the last word. Default 14. */
  hold?: number;
  /** "fade" fades the last 4 frames, "cut" disappears at once (default). */
  exit?: "cut" | "fade";
}

const ENTER_VARIANTS: EnterKind[] = ["slide-left", "slide-right"];

function enterFor(layout: ConcreteLayout, pw: PlacedWord, idx: number, kind: EmphasisKind, user: EnterKind | "auto" | undefined): EnterKind {
  if (user && user !== "auto") return user;
  if (kind === "punch" || pw.role === "giant" && layout === "giant") return "slam";
  switch (layout) {
    case "stack":
      return "mask";
    case "split":
      return pw.role === "small" ? "slide-left" : "slide-right";
    case "diagonal":
      return ENTER_VARIANTS[idx % 2];
    case "giant":
      return pw.role === "small" ? "mask" : "slam";
    default:
      return "pop";
  }
}

export const KineticPhrase: React.FC<KineticPhraseProps> = (props) => {
  const frame = useCurrentFrame();
  const k = useKinetic();
  const ctx = useSceneOptional();
  const words = props.words ?? ctx?.scene.words ?? [];
  if (!words.length) return null;
  const lead = props.lead ?? 3;
  const items = buildItems(words, props);
  const first = items[0].start - lead;
  const last = items[items.length - 1].end;
  const until = props.until ?? last + (props.hold ?? 14);
  if (frame < first - 1 || frame > until) return null;

  const maxSize = props.maxSize ?? Math.round((k.vertical ? 330 : 300) * k.unit);
  const placed = layoutPhrase(
    items.map((it) => ({ text: it.text, strong: it.strong })),
    props.layout ?? "auto",
    k.safe,
    { measure: k.measure, maxSize, index: props.index ?? 0, prev: props.prev, unit: k.unit }
  );

  const fade = props.exit === "fade" ? clamp01((until - frame) / 4) : 1;
  const firstBottom = placed.words.find((w) => w.role !== "small");
  const ruleAt = firstBottom ? items[firstBottom.i].start - lead - 4 : first;

  return (
    <AbsoluteFill style={{ opacity: fade }}>
      {placed.rule && frame >= ruleAt ? (
        <div
          style={{
            position: "absolute",
            left: placed.rule.x1,
            top: placed.rule.y1 - placed.rule.thick / 2,
            width: placed.rule.x2 - placed.rule.x1,
            height: placed.rule.thick,
            background: k.scheme.ink,
            borderRadius: placed.rule.thick,
            transformOrigin: "left center",
            transform: `scaleX(${Easing.out(Easing.cubic)(clamp01((frame - ruleAt) / 10))})`,
          }}
        />
      ) : null}
      {placed.words.map((pw, n) => {
        const it = items[pw.i];
        const at = it.start - lead;
        if (frame < at) return null;
        const giant = placed.kind === "giant" && pw.role === "giant";
        return (
          <div
            key={pw.i}
            style={{
              position: "absolute",
              left: pw.x,
              top: pw.y,
              transform: `translate(-50%, -50%) rotate(${pw.rot}deg)`,
              whiteSpace: "nowrap",
            }}
          >
            {it.num ? (
              <RollingNumber
                to={it.num.to}
                at={at}
                dur={Math.max(22, it.end - it.start + 14)}
                size={pw.size}
                prefix={it.num.prefix}
                suffix={it.num.suffix}
                decimals={it.num.decimals}
                color={it.color}
                maxWidth={k.safe.w}
              />
            ) : (
              <Emphasis
                text={it.text}
                at={at}
                size={pw.size}
                kind={it.kind}
                color={it.color}
                enter={enterFor(placed.kind, pw, n, it.kind, props.enter)}
                ring={giant}
                landShake={giant || it.kind === "punch"}
              />
            )}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

/* ----------------------------------------------------------------- planning */

export interface KineticPlanOptions extends PhraseOptions, GroupOptions {
  hold?: number;
}

export interface PhrasePlan {
  index: number;
  from: number;
  to: number;
  layout: ConcreteLayout;
  /** Frame the first word starts animating (spoken start - lead). */
  at: number;
  /** Frame the phrase goes away. */
  until: number;
}

export interface KineticPlan {
  phrases: PhrasePlan[];
  /** Frames where something lands hard (punch / shake / giant word): for stage shake + sfx. */
  hits: number[];
  /** First frame of each phrase after the first: for whoosh sfx. */
  cuts: number[];
}

/** Everything about the phrases as data: windows, resolved layouts, hit frames. */
export function planKinetic(words: WordTiming[], o: KineticPlanOptions = {}): KineticPlan {
  const lead = o.lead ?? 3;
  const hold = o.hold ?? 14;
  const groups = groupPhrases(words, o);
  const phrases: PhrasePlan[] = [];
  const hits: number[] = [];
  let prev: ConcreteLayout | undefined;
  groups.forEach((g, index) => {
    const ws = words.slice(g.from, g.to);
    const items = buildItems(ws, o);
    const lw = items.map((it) => ({ text: it.text, strong: it.strong }));
    const layout = !o.layout || o.layout === "auto" ? chooseLayout(lw, index, prev) : o.layout;
    prev = layout;
    const at = items[0].start - lead;
    const nextWord = words[g.to];
    const lastEnd = items[items.length - 1].end;
    let until = lastEnd + hold;
    if (nextWord) {
      const nextAt = nextWord.startFrame - lead;
      if (nextAt - lastEnd <= 24) until = nextAt - 1;
      until = Math.min(until, nextAt - 1);
    }
    phrases.push({ index, from: g.from, to: g.to, layout, at, until });
    const gi = layout === "giant" ? giantIndex(lw) : -1;
    items.forEach((it, i) => {
      if (it.kind === "punch" || it.kind === "shake" || i === gi) hits.push(it.start - lead + 3);
    });
  });
  const cuts = phrases.slice(1).map((p) => p.at);
  return { phrases, hits, cuts };
}

/* ---------------------------------------------------------------- KineticText */

export interface KineticSfx {
  /** Sound at every phrase change (default "swish"; false = none). */
  whoosh?: string | false;
  /** Sound on every hit (default "stamp"; false = none). */
  hit?: string | false;
  volume?: number;
}

export interface KineticTextProps extends KineticPlanOptions {
  /** Default: the scene's words. */
  words?: WordTiming[];
  exit?: "cut" | "fade";
  /** Play whoosh / hit sounds on the plan. Needs public/sfx/<name>.wav (generate_sfx.py). */
  sfx?: boolean | KineticSfx;
}

/** The whole scene as kinetic type: a new layout every phrase, every word on its spoken frame. */
export const KineticText: React.FC<KineticTextProps> = ({ words: wordsProp, exit, sfx, ...opts }) => {
  const frame = useCurrentFrame();
  const ctx = useSceneOptional();
  const words = wordsProp ?? ctx?.scene.words ?? [];
  const plan = planKinetic(words, opts);
  const active = plan.phrases.find((p) => frame >= p.at - 1 && frame <= p.until);
  const s: KineticSfx | null = sfx ? (sfx === true ? {} : sfx) : null;
  const vol = s?.volume ?? 0.4;
  const whoosh = s ? (s.whoosh === undefined ? "swish" : s.whoosh) : false;
  const hit = s ? (s.hit === undefined ? "stamp" : s.hit) : false;
  return (
    <>
      {active ? (
        <KineticPhrase
          key={active.index}
          {...opts}
          words={words.slice(active.from, active.to)}
          index={active.index}
          layout={active.layout}
          until={active.until}
          exit={exit}
        />
      ) : null}
      {whoosh ? plan.cuts.map((f, i) => <Sfx key={`w${i}`} name={whoosh} at={f} volume={vol * 0.55} />) : null}
      {hit ? plan.hits.map((f, i) => <Sfx key={`h${i}`} name={hit} at={f} volume={vol} />) : null}
    </>
  );
};

/* ---------------------------------------------------------------- KineticAuto */

export interface KineticConfig extends KineticTextProps {
  mood?: string;
  flips?: KineticFlip[];
  decor?: "none" | "dots" | "grid";
  font?: string;
  weight?: number;
  tracking?: number;
}

/**
 * Director mode. In the storyboard (scene, or root as a default for all scenes):
 *
 *   "kinetic": { "mood": "punch", "layout": "auto", "emphasis": ["juta", { "word": "gratis", "kind": "highlight" }],
 *                "flips": [{ "at": "MITOS", "scheme": 1 }], "digits": true, "sfx": true }
 *
 * `sfx` follows autoSfx when omitted. Needs the SceneProvider (StoryVideo provides it).
 */
export const KineticAuto: React.FC<{ config?: unknown }> = ({ config }) => {
  const { scene, meta, story } = useScene();
  const auto = useAutoSfx();
  const root = (story?.kinetic && typeof story.kinetic === "object" ? story.kinetic : {}) as KineticConfig;
  const own = (config && typeof config === "object" ? config : meta?.kinetic && typeof meta.kinetic === "object" ? meta.kinetic : {}) as KineticConfig;
  const cfg: KineticConfig = { ...root, ...own };
  const { mood, flips, decor, font, weight, tracking, sfx, ...text } = cfg;
  const plan = planKinetic(scene.words, text);
  return (
    <KineticStage mood={(mood ?? (meta?.mood as string | undefined)) as string | undefined} flips={flips} hits={plan.hits} decor={decor} font={font} weight={weight} tracking={tracking}>
      <KineticText {...text} sfx={sfx ?? auto} />
    </KineticStage>
  );
};
