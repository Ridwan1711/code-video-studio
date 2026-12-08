/**
 * RPG dialog box for pixel-sim: a talking portrait window, a name plate and a
 * text window that types the narration word by word in sync with the voice
 * (timeline word frames). It replaces karaoke captions in pixel videos.
 *
 *   overlay={(ctx, f) => drawDialogBox(ctx, f, {
 *     words: scene.words,
 *     name: "WAWAN",
 *     portrait: (c, x, y) => drawMyPortrait(c, x, y, f, speech.level),
 *   })}
 *
 * Default layout (180x320): portrait window 36x36 at (4, 186), text window
 * 146x38 at (4, 222). Everything stays left of x=150 (app buttons) and above
 * y=262 (app caption).
 */
import { PIXEL_INK } from "../core/theme";
import type { Ctx } from "./engine";
import { px } from "./engine";
import { drawPixelText, measurePixelText } from "./font";
import { drawPixelBox } from "./hud";

export interface DialogWord {
  text: string;
  startFrame: number;
  endFrame: number;
}

interface Placed {
  word: DialogWord;
  line: number;
  x: number;
}

const LINE_H = 9;

function layout(words: DialogWord[], maxWidth: number): Placed[] {
  const out: Placed[] = [];
  let line = 0;
  let x = 0;
  const space = measurePixelText(" ") + 2;
  for (const w of words) {
    const ww = measurePixelText(w.text);
    if (x > 0 && x + space + ww > maxWidth) {
      line++;
      x = 0;
    }
    const at = x === 0 ? 0 : x + space;
    out.push({ word: w, line, x: at });
    x = at + ww;
  }
  return out;
}

const linesOf = (words: DialogWord[], maxWidth: number) => layout(words, maxWidth).reduce((m, p) => Math.max(m, p.line + 1), 0);

/**
 * Split narration words into pages of at most `maxLines` wrapped lines.
 * Pages are packed from clauses (split after , . ! ? ; :) so a page never
 * ends mid-phrase when it can avoid it; a clause too long for one page is cut
 * into balanced parts (no orphan words).
 */
export function buildDialogPages(words: DialogWord[], maxWidth: number, maxLines = 3): DialogWord[][] {
  const clauses: DialogWord[][] = [];
  let cur: DialogWord[] = [];
  for (const w of words) {
    cur.push(w);
    if (/[.,!?;:…]["')]?$/.test(w.text)) {
      clauses.push(cur);
      cur = [];
    }
  }
  if (cur.length) clauses.push(cur);

  const parts: DialogWord[][] = [];
  for (const c of clauses) {
    if (linesOf(c, maxWidth) <= maxLines) {
      parts.push(c);
      continue;
    }
    for (let n = 2; n <= c.length; n++) {
      const size = Math.ceil(c.length / n);
      const chunks: DialogWord[][] = [];
      for (let i = 0; i < c.length; i += size) chunks.push(c.slice(i, i + size));
      if (chunks.every((ch) => linesOf(ch, maxWidth) <= maxLines)) {
        parts.push(...chunks);
        break;
      }
    }
  }

  const pages: DialogWord[][] = [];
  let page: DialogWord[] = [];
  for (const part of parts) {
    const endsSentence = /[.!?…]["')]?$/.test(page[page.length - 1]?.text ?? "");
    const merged = [...page, ...part];
    if (page.length && (linesOf(merged, maxWidth) > maxLines || (endsSentence && page.length >= 3))) {
      pages.push(page);
      page = [...part];
    } else page = merged;
  }
  if (page.length) pages.push(page);
  return pages;
}

export interface DialogBoxOptions {
  words: DialogWord[];
  name?: string;
  portrait?: (ctx: Ctx, x: number, y: number) => void;
  x?: number;
  y?: number;
  w?: number;
  maxLines?: number;
  fill?: string;
  rim?: string;
  textColor?: string;
  highlight?: string;
  nameFill?: string;
  portraitFill?: string;
  /** Characters typed per frame once a word starts (default 2). */
  cps?: number;
  /** From this frame on the text window is empty (e.g. so the last frame loops into the first). */
  textUntil?: number;
}

export function drawDialogBox(ctx: Ctx, frame: number, o: DialogBoxOptions) {
  const x = o.x ?? 4;
  const lines = o.maxLines ?? 3;
  const h = 10 + lines * LINE_H - 2 + 2;
  const y = o.y ?? 260 - h;
  const w = o.w ?? 146;
  const textW = w - 12;

  // portrait window + name plate
  if (o.portrait) {
    drawPixelBox(ctx, x, y - 36, 36, 37, { fill: o.portraitFill ?? "#7FC8E8", rim: o.rim ?? "#FFF3C4" });
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 2, y - 34, 32, 33);
    ctx.clip();
    o.portrait(ctx, x + 2, y - 34);
    ctx.restore();
  }
  if (o.name) {
    const nw = measurePixelText(o.name.toUpperCase()) + 10;
    const nx = o.portrait ? x + 38 : x + 4;
    drawPixelBox(ctx, nx, y - 11, nw, 12, { fill: o.nameFill ?? "#C0392B", rim: "#FFD54F", shadow: false });
    drawPixelText(ctx, o.name.toUpperCase(), nx + 5, y - 8, { color: "#FFFFFF", shadow: PIXEL_INK });
  }

  drawPixelBox(ctx, x, y, w, h, { fill: o.fill ?? "#1E1B2E", rim: o.rim ?? "#FFF3C4" });

  if (o.textUntil !== undefined && frame >= o.textUntil) return;
  const pages = buildDialogPages(o.words, textW, lines);
  if (!pages.length) return;
  let pi = 0;
  for (let i = 0; i < pages.length; i++) if (frame >= pages[i][0].startFrame) pi = i;
  const page = pages[pi];
  const cps = o.cps ?? 2;
  const placed = layout(page, textW);
  let allShown = true;
  for (const p of placed) {
    const k = frame - p.word.startFrame;
    if (k < 0) {
      allShown = false;
      continue;
    }
    const n = Math.min(p.word.text.length, Math.floor((k + 1) * cps));
    if (n < p.word.text.length) allShown = false;
    const active = frame >= p.word.startFrame && frame <= p.word.endFrame + 1;
    drawPixelText(ctx, p.word.text.slice(0, n), x + 6 + p.x, y + 6 + p.line * LINE_H, {
      color: active ? o.highlight ?? "#FFD54F" : o.textColor ?? "#FFFFFF",
      shadow: PIXEL_INK,
    });
  }
  // "more" arrow while waiting for the next page
  const nextStart = pages[pi + 1]?.[0].startFrame;
  if (allShown && nextStart !== undefined && Math.floor(frame / 8) % 2 === 0) {
    const ax = x + w - 10;
    const ay = y + h - 7;
    px(ctx, ax, ay, 5, 1, "#FFD54F");
    px(ctx, ax + 1, ay + 1, 3, 1, "#FFD54F");
    px(ctx, ax + 2, ay + 2, 1, 1, "#FFD54F");
  }
}
