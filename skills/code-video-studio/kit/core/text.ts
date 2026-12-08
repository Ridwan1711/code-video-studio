/**
 * Text width for auto-sizing pills, stickers, cards and bubbles.
 *
 * In the renderer (Chromium) the width is MEASURED with a canvas and the real font, so layouts fit
 * whatever font the machine has (Segoe UI on Windows, Inter on the VPS, which runs wider).
 * Outside a browser it falls back to a heuristic tuned for heavy sans. Both are deterministic.
 * Pass an explicit width to a component when you need exact layout; text then shrinks to fit it.
 */
import { FONT } from "./theme";

const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F000}-\u{1F2FF}]/u;
const INVISIBLE = /[️‍]/;

/** Heuristic width (no DOM). */
export function guessTextWidth(text: string, fontSize: number, weight = 900): number {
  let units = 0;
  for (const ch of text) {
    if (INVISIBLE.test(ch)) continue;
    if (EMOJI.test(ch)) units += 1.25;
    else if (/[MWmw@%]/.test(ch)) units += 0.92;
    else if (/[A-Z0-9#$&]/.test(ch)) units += 0.68;
    else if (/[iljI.,:;!'|]/.test(ch)) units += 0.3;
    else if (ch === " ") units += 0.3;
    else units += 0.56;
  }
  return units * fontSize * (weight >= 800 ? 1.04 : 0.96);
}

let ctx: CanvasRenderingContext2D | null | undefined;
const cache = new Map<string, number>();

function canvas(): CanvasRenderingContext2D | null {
  if (ctx !== undefined) return ctx;
  try {
    ctx = typeof document !== "undefined" ? document.createElement("canvas").getContext("2d") : null;
  } catch {
    ctx = null;
  }
  return ctx;
}

/** Width of `text` at `fontSize` px (measured in the browser, estimated elsewhere). */
export function estimateTextWidth(text: string, fontSize: number, weight = 900, family: string = FONT.display): number {
  const c = canvas();
  if (!c || !text) return guessTextWidth(text, fontSize, weight);
  const key = `${weight}|${family}|${text}`;
  let w100 = cache.get(key);
  if (w100 === undefined) {
    c.font = `${weight} 100px ${family}`;
    w100 = c.measureText(text).width;
    cache.set(key, w100);
  }
  // never narrower than the heuristic's 90%: guards against a font that is not loaded yet
  return Math.max((w100 * fontSize) / 100, guessTextWidth(text, fontSize, weight) * 0.9);
}

/**
 * Font size that makes `text` fit in `maxWidth` (never larger than `fontSize`, never below
 * `minScale` of it; below that the text is allowed to overflow rather than become unreadable).
 */
export function fitFontSize(text: string, fontSize: number, maxWidth: number, weight = 900, minScale = 0.5): number {
  const w = estimateTextWidth(text, fontSize, weight);
  if (w <= maxWidth || w <= 0) return fontSize;
  return Math.max(fontSize * minScale, (fontSize * maxWidth) / w);
}

/** Greedy word-wrap by text width. */
export function wrapText(text: string, fontSize: number, maxWidth: number, weight = 900): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (cur && estimateTextWidth(next, fontSize, weight) > maxWidth) {
      lines.push(cur);
      cur = w;
    } else {
      cur = next;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}
