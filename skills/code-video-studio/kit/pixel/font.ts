/**
 * Built-in 5x7 bitmap font for pixel-sim. No font files, no network: text is
 * drawn as rects on the same pixel grid as the art, so it never looks like a
 * smooth web font pasted on top of a pixel game.
 *
 *   drawPixelText(ctx, "100X ROOT CELL", 90, 40, { align: "center", color: "#FFD54F", shadow: PIXEL_INK });
 *   const lines = wrapPixelText("LONG SENTENCE ...", 120);
 *
 * Uppercase only (lowercase is drawn as uppercase). Glyphs are proportional:
 * advance = glyph width + `spacing` (default 1). Line height = 7 + `leading`.
 */
import type { Ctx } from "./engine";

const G: Record<string, string[]> = {
  A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  B: ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
  C: [".###.", "#...#", "#....", "#....", "#....", "#...#", ".###."],
  D: ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  F: ["#####", "#....", "#....", "####.", "#....", "#....", "#...."],
  G: [".###.", "#...#", "#....", "#.###", "#...#", "#...#", ".####"],
  H: ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  I: ["###", ".#.", ".#.", ".#.", ".#.", ".#.", "###"],
  J: ["..###", "...#.", "...#.", "...#.", "...#.", "#..#.", ".##.."],
  K: ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"],
  L: ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
  M: ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
  N: ["#...#", "#...#", "##..#", "#.#.#", "#..##", "#...#", "#...#"],
  O: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  P: ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
  Q: [".###.", "#...#", "#...#", "#...#", "#.#.#", "#..#.", ".##.#"],
  R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  S: [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
  T: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  U: ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  V: ["#...#", "#...#", "#...#", "#...#", "#...#", ".#.#.", "..#.."],
  W: ["#...#", "#...#", "#...#", "#.#.#", "#.#.#", "#.#.#", ".#.#."],
  X: ["#...#", "#...#", ".#.#.", "..#..", ".#.#.", "#...#", "#...#"],
  Y: ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
  Z: ["#####", "....#", "...#.", "..#..", ".#...", "#....", "#####"],
  "0": [".###.", "#...#", "#..##", "#.#.#", "##..#", "#...#", ".###."],
  "1": [".#.", "##.", ".#.", ".#.", ".#.", ".#.", "###"],
  "2": [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  "3": ["####.", "....#", "....#", ".###.", "....#", "....#", "####."],
  "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  "6": ["..##.", ".#...", "#....", "####.", "#...#", "#...#", ".###."],
  "7": ["#####", "....#", "...#.", "..#..", ".#...", ".#...", ".#..."],
  "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  "9": [".###.", "#...#", "#...#", ".####", "....#", "...#.", ".##.."],
  ".": [".", ".", ".", ".", ".", ".", "#"],
  ",": ["..", "..", "..", "..", "..", ".#", "#."],
  "!": ["#", "#", "#", "#", "#", ".", "#"],
  "?": [".###.", "#...#", "....#", "...#.", "..#..", ".....", "..#.."],
  ":": [".", "#", ".", ".", ".", "#", "."],
  ";": ["..", ".#", "..", "..", "..", ".#", "#."],
  "'": ["#", "#", ".", ".", ".", ".", "."],
  '"': ["#.#", "#.#", "...", "...", "...", "...", "..."],
  "-": ["...", "...", "...", "###", "...", "...", "..."],
  "+": [".....", "..#..", "..#..", "#####", "..#..", "..#..", "....."],
  "=": ["...", "...", "###", "...", "###", "...", "..."],
  "×": ["...", "...", "#.#", ".#.", "#.#", "...", "..."],
  "%": ["##..#", "##..#", "...#.", "..#..", ".#...", "#..##", "#..##"],
  "/": ["....#", "....#", "...#.", "..#..", ".#...", "#....", "#...."],
  "(": [".#", "#.", "#.", "#.", "#.", "#.", ".#"],
  ")": ["#.", ".#", ".#", ".#", ".#", ".#", "#."],
  "&": [".##..", "#..#.", "#.#..", ".#...", "#.#.#", "#..#.", ".##.#"],
  "*": [".....", "#.#.#", ".###.", "#####", ".###.", "#.#.#", "....."],
  "<": ["...#", "..#.", ".#..", "#...", ".#..", "..#.", "...#"],
  ">": ["#...", ".#..", "..#.", "...#", "..#.", ".#..", "#..."],
  _: ["...", "...", "...", "...", "...", "...", "###"],
  "@": [".###.", "#...#", "#.###", "#.#.#", "#.###", "#....", ".###."],
  "#": [".#.#.", ".#.#.", "#####", ".#.#.", "#####", ".#.#.", ".#.#."],
  "•": ["..", "..", "..", "##", "##", "..", ".."],
  "…": [".....", ".....", ".....", ".....", ".....", ".....", "#.#.#"],
  "—": ["....", "....", "....", "####", "....", "....", "...."],
  "♥": [".#.#.", "#####", "#####", ".###.", "..#..", ".....", "....."],
  "→": [".....", "..#..", "...#.", "#####", "...#.", "..#..", "....."],
  "[": ["##", "#.", "#.", "#.", "#.", "#.", "##"],
  "]": ["##", ".#", ".#", ".#", ".#", ".#", "##"],
};

export const PIXEL_FONT_HEIGHT = 7;
/** Glyph rows for one character ("#" = filled), or null for space / unknown. */
export const pixelGlyph = (ch: string): string[] | null => glyphOf(ch);
const SPACE_W = 3;

const glyphOf = (ch: string): string[] | null => {
  if (ch === "’" || ch === "‘") return G["'"];
  if (ch === "“" || ch === "”") return G['"'];
  if (ch === "–") return G["-"];
  return G[ch] ?? G[ch.toUpperCase()] ?? null;
};

export interface PixelTextOptions {
  color?: string;
  /** 1px drop shadow (down-right) in this color. */
  shadow?: string;
  /** 1px outline on all four sides in this color (wins over shadow). */
  outline?: string;
  /** Integer size multiplier (each font pixel = `scale` canvas pixels). */
  scale?: number;
  align?: "left" | "center" | "right";
  spacing?: number;
  /** Extra pixels between lines. */
  leading?: number;
  /** Per-character color override (index into the string). */
  colorAt?: (index: number) => string | undefined;
  /** Only draw the first N characters (typewriter). */
  maxChars?: number;
}

/** Width in canvas pixels of one line of text. */
export function measurePixelText(text: string, opts: Pick<PixelTextOptions, "scale" | "spacing"> = {}): number {
  const s = Math.max(1, Math.round(opts.scale ?? 1));
  const sp = opts.spacing ?? 1;
  let w = 0;
  const chars = Array.from(text);
  chars.forEach((ch, i) => {
    const g = ch === " " ? null : glyphOf(ch);
    w += (g ? g[0].length : SPACE_W) + (i < chars.length - 1 ? sp : 0);
  });
  return w * s;
}

/** Greedy word wrap to `maxWidth` canvas pixels. */
export function wrapPixelText(text: string, maxWidth: number, opts: Pick<PixelTextOptions, "scale" | "spacing"> = {}): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (cur && measurePixelText(next, opts) > maxWidth) {
      lines.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

function drawLine(ctx: Ctx, text: string, x: number, y: number, color: string, s: number, sp: number, colorAt?: (i: number) => string | undefined, offset = 0, maxChars = Infinity) {
  let cx = Math.round(x);
  const cy = Math.round(y);
  Array.from(text).forEach((ch, i) => {
    if (offset + i >= maxChars) return;
    const g = ch === " " ? null : glyphOf(ch);
    if (!g) {
      cx += (SPACE_W + sp) * s;
      return;
    }
    ctx.fillStyle = colorAt?.(offset + i) ?? color;
    for (let r = 0; r < g.length; r++) {
      const row = g[r];
      for (let c = 0; c < row.length; c++) {
        if (row[c] === "#") ctx.fillRect(cx + c * s, cy + r * s, s, s);
      }
    }
    cx += (row0(g) + sp) * s;
  });
}
const row0 = (g: string[]) => g[0].length;

/**
 * Draw text (single line or "\n"-separated lines). (x, y) is the top of the
 * first line; x is the left edge, center or right edge depending on `align`.
 * Returns the drawn block's height in canvas pixels.
 */
export function drawPixelText(ctx: Ctx, text: string, x: number, y: number, opts: PixelTextOptions = {}): number {
  const s = Math.max(1, Math.round(opts.scale ?? 1));
  const sp = opts.spacing ?? 1;
  const color = opts.color ?? "#FFFFFF";
  const lines = text.split("\n");
  const lh = (PIXEL_FONT_HEIGHT + (opts.leading ?? 2)) * s;
  let offset = 0;
  lines.forEach((line, li) => {
    const lw = measurePixelText(line, { scale: s, spacing: sp });
    const lx = opts.align === "center" ? x - lw / 2 : opts.align === "right" ? x - lw : x;
    const ly = y + li * lh;
    const max = opts.maxChars ?? Infinity;
    if (opts.outline) {
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]] as const) {
        drawLine(ctx, line, lx + dx * s, ly + dy * s, opts.outline, s, sp, undefined, offset, max);
      }
    } else if (opts.shadow) {
      drawLine(ctx, line, lx + s, ly + s, opts.shadow, s, sp, undefined, offset, max);
    }
    drawLine(ctx, line, lx, ly, color, s, sp, opts.colorAt, offset, max);
    offset += Array.from(line).length + 1;
  });
  return lines.length * lh - (opts.leading ?? 2) * s;
}
