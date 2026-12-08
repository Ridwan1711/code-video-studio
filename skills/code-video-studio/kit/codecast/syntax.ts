/**
 * Tiny deterministic syntax highlighter for code-cast videos.
 * No async loading, no external grammar: a line tokenizer that is good
 * enough for TSX / TS / JSON / bash snippets shown on screen.
 */

export type CodeLang = "tsx" | "ts" | "js" | "json" | "bash" | "text";

export type TokenKind =
  | "kw"
  | "str"
  | "num"
  | "com"
  | "fn"
  | "type"
  | "tag"
  | "attr"
  | "prop"
  | "punct"
  | "op"
  | "cmd"
  | "flag"
  | "plain";

export interface Token {
  text: string;
  kind: TokenKind;
}

/** Studio code theme (dark navy, high contrast for 1080p video). */
export const CODE_THEME = {
  bg: "#0B1120",
  panel: "#0F172A",
  panelLight: "#162036",
  bar: "#0A0F1C",
  border: "rgba(148, 163, 184, 0.16)",
  gutter: "#46546F",
  text: "#DCE4F2",
  dim: "#64748B",
  accent: "#38BDF8",
  accent2: "#A78BFA",
  good: "#4ADE80",
  bad: "#F87171",
  warn: "#FBBF24",
  kw: "#C4A1FF",
  str: "#A6E37C",
  num: "#FFAF6E",
  com: "#5D6B88",
  fn: "#6CB6FF",
  type: "#FFD37A",
  tag: "#FF7F9C",
  attr: "#7EE2D2",
  prop: "#93D5FF",
  punct: "#8D9AB5",
  op: "#7DD3FC",
  cmd: "#6CB6FF",
  flag: "#FFD37A",
  plain: "#DCE4F2",
} as const;

export const MONO_FONT =
  "'JetBrains Mono', 'Cascadia Code', Consolas, 'DejaVu Sans Mono', 'Liberation Mono', monospace";

const KEYWORDS = new Set(
  (
    "import export from const let var function return if else for while do new await async default type " +
    "interface extends implements as of in true false null undefined class this typeof instanceof void " +
    "switch case break continue try catch finally throw yield"
  ).split(" ")
);

const PATTERNS_CODE: Array<[RegExp, TokenKind | "ident"]> = [
  [/^\/\/.*/, "com"],
  [/^"(?:[^"\\]|\\.)*"?/, "str"],
  [/^'(?:[^'\\]|\\.)*'?/, "str"],
  [/^`(?:[^`\\]|\\.)*`?/, "str"],
  [/^\d[\d_]*(?:\.\d+)?/, "num"],
  [/^<\/?(?=[A-Za-z])/, "punct"],
  [/^[A-Za-z_$][\w$]*/, "ident"],
  [/^\s+/, "plain"],
  [/^=>|^===|^!==|^==|^&&|^\|\||^\?\?|^[=+\-*/!&|?:%]/, "op"],
  [/^[{}()[\];,.<>]/, "punct"],
  [/^./, "plain"],
];

function classifyIdent(word: string, rest: string, prev: Token | undefined): TokenKind {
  if (KEYWORDS.has(word)) return "kw";
  const next = rest.replace(/^\s+/, "");
  if (prev && prev.kind === "punct" && /<\/?$/.test(prev.text)) return "tag";
  if (/^=\s*[{"']/.test(next) && !/^==/.test(next)) return "attr";
  if (/^\(/.test(next) || /^<[A-Z]/.test(next)) return "fn";
  if (/^[A-Z]/.test(word)) return "type";
  if (/^\??:(?!:)/.test(next) && prev?.text !== "?") return "prop";
  return "plain";
}

function tokenizeCode(line: string): Token[] {
  const out: Token[] = [];
  let rest = line;
  while (rest.length) {
    for (const [re, kind] of PATTERNS_CODE) {
      const m = re.exec(rest);
      if (!m || !m[0]) continue;
      const text = m[0];
      rest = rest.slice(text.length);
      const prev = [...out].reverse().find((t) => t.text.trim() !== "");
      out.push({ text, kind: kind === "ident" ? classifyIdent(text, rest, prev) : kind });
      break;
    }
  }
  return out;
}

function tokenizeJson(line: string): Token[] {
  const out: Token[] = [];
  let rest = line;
  while (rest.length) {
    let m: RegExpExecArray | null;
    if ((m = /^"(?:[^"\\]|\\.)*"?/.exec(rest))) {
      const after = rest.slice(m[0].length).replace(/^\s+/, "");
      out.push({ text: m[0], kind: after.startsWith(":") ? "prop" : "str" });
    } else if ((m = /^-?\d[\d.]*/.exec(rest))) out.push({ text: m[0], kind: "num" });
    else if ((m = /^(true|false|null)\b/.exec(rest))) out.push({ text: m[0], kind: "kw" });
    else if ((m = /^\s+/.exec(rest))) out.push({ text: m[0], kind: "plain" });
    else {
      m = /^./.exec(rest)!;
      out.push({ text: m[0], kind: "punct" });
    }
    rest = rest.slice(m[0].length);
  }
  return out;
}

function tokenizeBash(line: string): Token[] {
  const out: Token[] = [];
  let rest = line;
  let first = true;
  while (rest.length) {
    let m: RegExpExecArray | null;
    if ((m = /^#.*/.exec(rest))) out.push({ text: m[0], kind: "com" });
    else if ((m = /^\s+/.exec(rest))) out.push({ text: m[0], kind: "plain" });
    else if ((m = /^"(?:[^"\\]|\\.)*"?|^'[^']*'?/.exec(rest))) out.push({ text: m[0], kind: "str" });
    else if ((m = /^--?[\w-]+(=\S*)?/.exec(rest))) out.push({ text: m[0], kind: "flag" });
    else if ((m = /^[|&;>]+/.exec(rest))) {
      out.push({ text: m[0], kind: "op" });
      first = true;
      rest = rest.slice(m[0].length);
      continue;
    } else {
      m = /^\S+/.exec(rest)!;
      out.push({ text: m[0], kind: first ? "cmd" : "plain" });
      first = false;
    }
    rest = rest.slice(m[0].length);
  }
  return out;
}

export function tokenizeLine(line: string, lang: CodeLang = "tsx"): Token[] {
  if (lang === "text") return [{ text: line, kind: "plain" }];
  if (lang === "json") return tokenizeJson(line);
  if (lang === "bash") return tokenizeBash(line);
  return tokenizeCode(line);
}

export const tokenColor = (kind: TokenKind): string => CODE_THEME[kind] ?? CODE_THEME.text;
