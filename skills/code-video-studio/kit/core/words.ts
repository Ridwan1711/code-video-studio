/**
 * Word lookup helpers shared by timeline, beats, captions and characters.
 */

export interface WordTiming {
  text: string;
  startFrame: number;
  endFrame: number;
  startSec?: number;
  endSec?: number;
  /** Dialogue scenes: who says this word ("narrator", "budi"...). */
  speaker?: string;
  /** Dialogue scenes: index into scene.lines. */
  line?: number;
}

/** "Corp!" -> "corp", "Rp20" -> "rp20", "ditiru," -> "ditiru" */
export const normalizeWord = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "");

/**
 * Index of the first word of the nth match of `query` (1-based nth), or -1.
 * Query can be a phrase ("gembel corp") and a token ending in * is a prefix
 * match ("tobat*" matches "tobat", "tobatnya").
 */
export function findPhrase(words: WordTiming[], query: string, nth = 1): number {
  const parts = query
    .trim()
    .split(/\s+/)
    .map((q) => ({ wild: q.endsWith("*"), norm: normalizeWord(q) }))
    .filter((p) => p.norm.length > 0);
  if (parts.length === 0) return -1;
  let count = 0;
  for (let i = 0; i <= words.length - parts.length; i++) {
    let ok = true;
    for (let j = 0; j < parts.length; j++) {
      const w = normalizeWord(words[i + j].text);
      const p = parts[j];
      if (p.wild ? !w.startsWith(p.norm) : w !== p.norm) {
        ok = false;
        break;
      }
    }
    if (ok) {
      count++;
      if (count === nth) return i;
    }
  }
  return -1;
}

export interface CueOptions {
  /** Which occurrence (1-based). Default 1. */
  nth?: number;
  /** Start of the first word (default) or end of the last word. */
  edge?: "start" | "end";
  /** Frames to add (negative = anticipate, e.g. -3 so a pop lands ON the word). */
  offset?: number;
  /** Frame to use if the phrase is not found (a warning is logged). */
  fallback?: number;
}

/** Scene-local frame of a phrase, or null if not found. */
export function cueFrame(words: WordTiming[], query: string, opts: CueOptions = {}): number | null {
  const i = findPhrase(words, query, opts.nth ?? 1);
  if (i < 0) return null;
  const n = query.trim().split(/\s+/).filter(Boolean).length;
  const base = opts.edge === "end" ? words[i + n - 1].endFrame : words[i].startFrame;
  return Math.max(0, base + (opts.offset ?? 0));
}

/** Index of the word being spoken at `frame` (scene-local), or -1. */
export const wordAt = (words: WordTiming[], frame: number, pad = 1) => {
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (frame >= w.startFrame - pad && frame <= w.endFrame + pad) return i;
  }
  return -1;
};

/** Vowel of the syllable being spoken (a/i/u/e/o) for mouth shapes. */
export function vowelAt(word: WordTiming, frame: number): string {
  const groups = word.text.toLowerCase().match(/[aiueo]+/g) ?? ["a"];
  const p = Math.max(0, Math.min(0.999, (frame - word.startFrame) / Math.max(1, word.endFrame - word.startFrame + 1)));
  return groups[Math.floor(p * groups.length)][0];
}
