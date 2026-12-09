/**
 * Indonesian syllable splitter + helpers to turn a melody-timing list into karaoke lines.
 * Good enough for children's lyrics (a-ku, ber-ma-in, bang-ku, nya-ma-n). The melody spec can always give
 * explicit syllables, which wins over this.
 */
const VOWELS = "aeiou";
const DIGRAPHS = ["ng", "ny", "sy", "kh"];

function units(word: string): string[] {
  const w = word.toLowerCase();
  const out: string[] = [];
  for (let i = 0; i < w.length; i++) {
    const two = w.slice(i, i + 2);
    if (DIGRAPHS.includes(two)) {
      out.push(two);
      i++;
    } else out.push(w[i]);
  }
  return out;
}

/** "bermain" -> ["ber","main"], "bunga" -> ["bu","nga"]. Keeps the original letter case. */
export function syllabify(word: string): string[] {
  const clean = word.replace(/[^A-Za-zÀ-ÿ]/g, "");
  if (!clean) return [word];
  const u = units(clean);
  const isV = (s: string) => s.length === 1 && VOWELS.includes(s);
  const nuclei: number[] = [];
  u.forEach((s, i) => isV(s) && nuclei.push(i));
  if (nuclei.length <= 1) return [clean];
  const cuts: number[] = [];
  for (let n = 0; n < nuclei.length - 1; n++) {
    const a = nuclei[n];
    const b = nuclei[n + 1];
    const cons = b - a - 1;
    cuts.push(cons <= 1 ? a + 1 : a + 2); // V-CV | VC-CV
  }
  // convert unit index cuts to string offsets
  const lens = u.map((s) => s.length);
  const parts: string[] = [];
  let prev = 0;
  for (const c of cuts) {
    const end = lens.slice(0, c).reduce((x, y) => x + y, 0);
    parts.push(clean.slice(prev, end));
    prev = end;
  }
  parts.push(clean.slice(prev));
  return parts;
}

export interface Syllable {
  text: string;
  startFrame: number;
  endFrame: number;
  /** A space follows this syllable (end of a word). */
  space?: boolean;
}

export interface LyricLine {
  syllables: Syllable[];
  startFrame: number;
  endFrame: number;
}

/** Group syllables (in time order) into lines by `lineEnds` (index of the last syllable of each line). */
export function linesFromSyllables(syllables: Syllable[], lineEnds: number[]): LyricLine[] {
  const lines: LyricLine[] = [];
  let from = 0;
  for (const end of lineEnds) {
    const s = syllables.slice(from, end + 1);
    if (s.length) lines.push({ syllables: s, startFrame: s[0].startFrame, endFrame: s[s.length - 1].endFrame });
    from = end + 1;
  }
  return lines;
}
