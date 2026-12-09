/**
 * Pure layout math for kinetic type: given the words of ONE phrase, the safe rectangle and a text
 * measuring function (the kit's real-font canvas measure), return where every word sits and how big it
 * is, so the phrase always fits. No React, no randomness: same input, same output.
 */

export interface KineticRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type ConcreteLayout = "stack" | "center" | "split" | "diagonal" | "giant";
export type KineticLayout = "auto" | ConcreteLayout;

export interface LayoutWord {
  /** Display text (already uppercased if the style wants it). */
  text: string;
  /** Emphasized word: gets the big size in stack / split, the giant slot in "giant". */
  strong: boolean;
}

export interface PlacedWord {
  /** Index into the phrase's word list. */
  i: number;
  /** Center of the word, in stage px. */
  x: number;
  y: number;
  /** Font size in px. */
  size: number;
  /** Degrees. */
  rot: number;
  /** Measured width at `size`. */
  w: number;
  role: "giant" | "main" | "small";
}

export interface PlacedLayout {
  kind: ConcreteLayout;
  words: PlacedWord[];
  /** Divider line (split layout). */
  rule?: { x1: number; y1: number; x2: number; y2: number; thick: number };
}

export interface LayoutOptions {
  measure: (text: string, size: number) => number;
  /** Largest body size (px). Giant words may go to 1.5x. */
  maxSize: number;
  /** Line height as a fraction of font size (0.92 suits uppercase). */
  lineHeight?: number;
  /** Phrase number; drives the variety of "auto" and the left/right flush of stacks. */
  index?: number;
  /** Layout used by the previous phrase (auto never repeats it twice in a row). */
  prev?: ConcreteLayout;
  /** Distance scale: 1 at 1080 px wide. */
  unit?: number;
}

/** Safe area for text. 9:16 keeps clear of the Shorts/Reels/TikTok UI (top bar, caption + buttons). */
export function kineticSafe(W: number, H: number): KineticRect {
  if (H > W) {
    const left = Math.round(W * 0.067);
    const right = Math.round(W * 0.111);
    const top = Math.round(H * 0.12);
    const bottom = Math.round(H * 0.77);
    return { x: left, y: top, w: W - left - right, h: bottom - top };
  }
  const mx = Math.round(W * 0.0625);
  const top = Math.round(H * 0.09);
  const bottom = Math.round(H * 0.1);
  return { x: mx, y: top, w: W - mx * 2, h: H - top - bottom };
}

const SPACE = 0.26; // word gap as a fraction of the font size
const ROT = -6; // degrees, diagonal layout

type Measure = LayoutOptions["measure"];

/** Largest size <= cap at which `text` is at most `maxW` wide. */
function fitWidth(text: string, cap: number, maxW: number, measure: Measure): number {
  const w = measure(text, cap);
  return w <= maxW || w <= 0 ? cap : Math.floor((cap * maxW) / w);
}

function lineWidth(texts: string[], size: number, measure: Measure): number {
  let w = 0;
  texts.forEach((t, i) => {
    w += measure(t, size) + (i ? SPACE * size : 0);
  });
  return w;
}

/** Greedy wrap. Returns null when a single word is wider than maxW. */
function wrap(texts: string[], size: number, maxW: number, measure: Measure): number[][] | null {
  const lines: number[][] = [];
  let cur: number[] = [];
  for (let i = 0; i < texts.length; i++) {
    if (measure(texts[i], size) > maxW) return null;
    const next = [...cur, i];
    if (cur.length && lineWidth(next.map((k) => texts[k]), size, measure) > maxW) {
      lines.push(cur);
      cur = [i];
    } else cur = next;
  }
  if (cur.length) lines.push(cur);
  return lines;
}

interface Block {
  size: number;
  lines: number[][];
  h: number;
}

/** Biggest size <= cap where the words wrap into lines that fit maxW x maxH. */
function fitBlock(texts: string[], cap: number, maxW: number, maxH: number, lh: number, measure: Measure): Block {
  let s = cap;
  for (let guard = 0; guard < 80; guard++) {
    const lines = wrap(texts, s, maxW, measure);
    if (lines && lines.length * s * lh <= maxH) return { size: s, lines, h: lines.length * s * lh };
    s = Math.floor(s * 0.95);
    if (s < 18) break;
  }
  // Last resort: one word per line at a width-fit size (never overflows horizontally).
  const widest = Math.max(...texts.map((t) => measure(t, 100)));
  s = Math.max(18, Math.min(cap, Math.floor((100 * maxW) / Math.max(1, widest))));
  const lines = texts.map((_, i) => [i]);
  return { size: s, lines, h: lines.length * s * lh };
}

function placeBlock(
  b: Block,
  texts: string[],
  offset: number,
  top: number,
  safe: KineticRect,
  align: "left" | "center" | "right",
  lh: number,
  measure: Measure,
  role: PlacedWord["role"]
): PlacedWord[] {
  const out: PlacedWord[] = [];
  b.lines.forEach((line, li) => {
    const lw = lineWidth(line.map((k) => texts[k]), b.size, measure);
    let x = align === "left" ? safe.x : align === "right" ? safe.x + safe.w - lw : safe.x + (safe.w - lw) / 2;
    const y = top + (li + 0.5) * b.size * lh;
    for (const k of line) {
      const w = measure(texts[k], b.size);
      out.push({ i: offset + k, x: x + w / 2, y, size: b.size, rot: 0, w, role });
      x += w + SPACE * b.size;
    }
  });
  return out;
}

const firstStrong = (words: LayoutWord[]) => words.findIndex((w) => w.strong);

/** Which word takes the giant slot: the first emphasized one, else the longest (last on ties). */
export function giantIndex(words: LayoutWord[]): number {
  const s = firstStrong(words);
  if (s >= 0) return s;
  let g = 0;
  words.forEach((w, i) => {
    if (w.text.length >= words[g].text.length) g = i;
  });
  return g;
}

/* ------------------------------------------------------------------ layouts */

function layoutCenter(words: LayoutWord[], safe: KineticRect, o: Required<Pick<LayoutOptions, "measure" | "maxSize">> & { lh: number }): PlacedLayout {
  const texts = words.map((w) => w.text);
  const b = fitBlock(texts, o.maxSize, safe.w, safe.h, o.lh, o.measure);
  const top = safe.y + (safe.h - b.h) * 0.45;
  return { kind: "center", words: placeBlock(b, texts, 0, top, safe, "center", o.lh, o.measure, "main") };
}

function layoutStack(words: LayoutWord[], safe: KineticRect, o: { measure: Measure; maxSize: number; lh: number; index: number }): PlacedLayout {
  const f = words.map((w) => (w.strong ? 1 : 0.66));
  let base = o.maxSize;
  let sizes: number[] = [];
  for (let guard = 0; guard < 60; guard++) {
    sizes = words.map((w, i) => fitWidth(w.text, Math.floor(base * f[i]), safe.w, o.measure));
    const total = sizes.reduce((a, s) => a + s * o.lh, 0);
    if (total <= safe.h) break;
    base = Math.floor(base * 0.94);
  }
  const total = sizes.reduce((a, s) => a + s * o.lh, 0);
  const align = o.index % 2 === 0 ? "left" : "right";
  let y = safe.y + (safe.h - total) * 0.42;
  const out: PlacedWord[] = words.map((w, i) => {
    const size = sizes[i];
    const width = o.measure(w.text, size);
    const x = align === "left" ? safe.x + width / 2 : safe.x + safe.w - width / 2;
    const cy = y + (size * o.lh) / 2;
    y += size * o.lh;
    return { i, x, y: cy, size, rot: 0, w: width, role: w.strong ? "giant" : "main" };
  });
  return { kind: "stack", words: out };
}

function layoutSplit(words: LayoutWord[], safe: KineticRect, o: { measure: Measure; maxSize: number; lh: number; unit: number }): PlacedLayout | null {
  const n = words.length;
  if (n < 2) return null;
  const fs = firstStrong(words);
  const k = fs >= 1 ? fs : Math.ceil(n / 2);
  const topT = words.slice(0, k).map((w) => w.text);
  const botT = words.slice(k).map((w) => w.text);
  const top = fitBlock(topT, o.maxSize * 0.42, safe.w, safe.h * 0.34, o.lh, o.measure);
  const bot = fitBlock(botT, o.maxSize, safe.w, safe.h * 0.52, o.lh, o.measure);
  const gap = Math.max(36 * o.unit, safe.h * 0.07);
  const total = top.h + gap + bot.h;
  const y0 = safe.y + (safe.h - total) * 0.45;
  const placed = [
    ...placeBlock(top, topT, 0, y0, safe, "left", o.lh, o.measure, "small"),
    ...placeBlock(bot, botT, k, y0 + top.h + gap, safe, "right", o.lh, o.measure, "main"),
  ];
  const ry = y0 + top.h + gap / 2;
  return { kind: "split", words: placed, rule: { x1: safe.x, y1: ry, x2: safe.x + safe.w, y2: ry, thick: Math.round(10 * o.unit) } };
}

function layoutDiagonal(words: LayoutWord[], safe: KineticRect, o: { measure: Measure; maxSize: number; lh: number }): PlacedLayout {
  const n = words.length;
  const rad = (Math.abs(ROT) * Math.PI) / 180;
  const f = words.map((w) => (w.strong ? 1 : 0.8));
  const room = safe.w * 0.88;
  let base = o.maxSize * 0.9;
  let sizes: number[] = [];
  for (let guard = 0; guard < 60; guard++) {
    sizes = words.map((w, i) => fitWidth(w.text, Math.floor(base * f[i]), room, o.measure));
    if (sizes.reduce((a, s) => a + s * o.lh, 0) <= safe.h * 0.9) break;
    base = Math.floor(base * 0.94);
  }
  const total = sizes.reduce((a, s) => a + s * o.lh, 0);
  let y = safe.y + (safe.h - total) * 0.45;
  const cx = safe.x + safe.w / 2;
  const spread = safe.w * 0.16;
  const out = words.map((w, i) => {
    const size = sizes[i];
    const width = o.measure(w.text, size);
    // rotated footprint: width*cos + height*sin
    const half = (width * Math.cos(rad) + size * o.lh * Math.sin(rad)) / 2;
    const t = n === 1 ? 0.5 : i / (n - 1);
    let x = cx - spread + 2 * spread * t;
    x = Math.max(safe.x + half, Math.min(safe.x + safe.w - half, x));
    const cy = y + (size * o.lh) / 2 - (x - cx) * Math.tan(rad) * 0.35;
    y += size * o.lh;
    return { i, x, y: cy, size, rot: ROT, w: width, role: (w.strong ? "giant" : "main") as PlacedWord["role"] };
  });
  return { kind: "diagonal", words: out };
}

function layoutGiant(words: LayoutWord[], safe: KineticRect, o: { measure: Measure; maxSize: number; lh: number; unit: number }): PlacedLayout {
  const g = giantIndex(words);
  const gsize = fitWidth(words[g].text, Math.floor(o.maxSize * 1.5), safe.w, o.measure);
  const gh = gsize * 0.9;
  const small = Math.max(40 * o.unit, Math.min(110 * o.unit, gsize * 0.24));
  const preT = words.slice(0, g).map((w) => w.text);
  const postT = words.slice(g + 1).map((w) => w.text);
  const room = (safe.h - gh) / 2 - 20 * o.unit;
  const pre = preT.length ? fitBlock(preT, small, safe.w, Math.max(room, small), o.lh, o.measure) : null;
  const post = postT.length ? fitBlock(postT, small, safe.w, Math.max(room, small), o.lh, o.measure) : null;
  const gap = 18 * o.unit;
  const total = (pre ? pre.h + gap : 0) + gh + (post ? post.h + gap : 0);
  let y = safe.y + (safe.h - total) * 0.45;
  const out: PlacedWord[] = [];
  if (pre) {
    out.push(...placeBlock(pre, preT, 0, y, safe, "center", o.lh, o.measure, "small"));
    y += pre.h + gap;
  }
  out.push({ i: g, x: safe.x + safe.w / 2, y: y + gh / 2, size: gsize, rot: 0, w: o.measure(words[g].text, gsize), role: "giant" });
  y += gh + gap;
  if (post) out.push(...placeBlock(post, postT, g + 1, y, safe, "center", o.lh, o.measure, "small"));
  return { kind: "giant", words: out };
}

/* ------------------------------------------------------------------- choose */

/** Pick a layout for a phrase: varied, but always suited to its word count. Never repeats `prev`. */
export function chooseLayout(words: LayoutWord[], index: number, prev?: ConcreteLayout): ConcreteLayout {
  const n = words.length;
  const strong = words.some((w) => w.strong);
  let pool: ConcreteLayout[];
  if (n <= 1) pool = ["giant"];
  else if (n === 2) pool = strong ? ["stack", "giant", "diagonal"] : ["stack", "diagonal"];
  else if (n === 3) pool = strong ? ["split", "stack", "giant", "diagonal", "center"] : ["split", "stack", "diagonal", "center"];
  else if (n <= 5) pool = ["center", "split", "stack", "diagonal"];
  else pool = ["center", "split"];
  for (let k = 0; k < pool.length; k++) {
    const c = pool[(index + k) % pool.length];
    if (c !== prev) return c;
  }
  return pool[index % pool.length];
}

/** Lay out one phrase. `kind` "auto" picks per phrase (see chooseLayout). */
export function layoutPhrase(words: LayoutWord[], kind: KineticLayout, safe: KineticRect, o: LayoutOptions): PlacedLayout {
  const lh = o.lineHeight ?? 0.92;
  const unit = o.unit ?? 1;
  const index = o.index ?? 0;
  if (words.length === 0) return { kind: "center", words: [] };
  const resolved = kind === "auto" ? chooseLayout(words, index, o.prev) : kind;
  const base = { measure: o.measure, maxSize: o.maxSize, lh, unit };
  switch (resolved) {
    case "stack":
      if (words.length === 1) return layoutGiant(words, safe, base);
      return layoutStack(words, safe, { ...base, index });
    case "split":
      return layoutSplit(words, safe, base) ?? layoutGiant(words, safe, base);
    case "diagonal":
      return layoutDiagonal(words, safe, base);
    case "giant":
      return layoutGiant(words, safe, base);
    default:
      return layoutCenter(words, safe, base);
  }
}
