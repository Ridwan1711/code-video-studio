/**
 * <CodeEditor> — an animated code window for tutorial videos.
 *
 *   <CodeEditor x={80} y={140} w={1040} h={760} title="Root.tsx" lang="tsx"
 *     code={ROOT_CODE}
 *     type={[{ lines: [5, 9], at: cue("komposisi") }]}          // lines typed in (hidden before)
 *     remove={[{ lines: 7, at: cue("jangan") }]}                // red strike, then collapse
 *     highlight={[{ lines: 6, at: cue("ukuran"), until: cue("Tiga") }]}   // focus band, rest dims
 *     marks={[{ line: 6, match: "1920", at: cue("seribu") }]}    // box around a substring
 *     callouts={[{ line: 8, at: cue("lima detik"), text: "150 / 30 = 5 detik" }]} />
 *
 * Lines are 1-based and refer to `code`. Everything is a pure function of the frame:
 * typing speed is `cps` characters per second (leading indentation appears at once).
 */
import React, { useMemo } from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { springAt, tween } from "../core/motion";
import { FONT } from "../core/theme";
import { AppWindow, WindowBox } from "./Window";
import { CODE_THEME, CodeLang, MONO_FONT, Token, tokenColor, tokenizeLine } from "./syntax";

type LineSel = number | [number, number];

export interface CodeTypeOp {
  lines: LineSel;
  at: number;
  /** Characters per second (default 38). */
  cps?: number;
}
export interface CodeRemoveOp {
  lines: LineSel;
  at: number;
}
export interface CodeHighlight {
  lines: LineSel;
  at: number;
  until?: number;
  color?: string;
  /** Dim the other lines while active (default true). */
  dimOthers?: boolean;
}
export interface CodeMark {
  line: number;
  /** Substring to box (first occurrence, or `nth`). */
  match: string;
  nth?: number;
  at: number;
  until?: number;
  color?: string;
}
export interface CodeCallout {
  line: number;
  at: number;
  until?: number;
  text: string;
  color?: string;
}

export interface CodeEditorProps extends WindowBox {
  code: string;
  lang?: CodeLang;
  title?: string;
  fontSize?: number;
  lineHeight?: number;
  type?: CodeTypeOp[];
  remove?: CodeRemoveOp[];
  highlight?: CodeHighlight[];
  marks?: CodeMark[];
  callouts?: CodeCallout[];
  lineNumbers?: boolean;
  /** Show a caret while typing (default true). */
  cursor?: boolean;
  /** Opacity of non-focused lines while a highlight is active. */
  dim?: number;
  glow?: string;
}

const inSel = (sel: LineSel, n: number) => (Array.isArray(sel) ? n >= sel[0] && n <= sel[1] : n === sel);
const selLines = (sel: LineSel) =>
  Array.isArray(sel) ? Array.from({ length: sel[1] - sel[0] + 1 }, (_, i) => sel[0] + i) : [sel];

const LANG_DOT: Record<string, string> = {
  tsx: "#38BDF8",
  ts: "#3B82F6",
  js: "#FACC15",
  json: "#FBBF24",
  bash: "#4ADE80",
  text: "#94A3B8",
};

/** Split tokens so [s, e) can be wrapped (char offsets in the line). */
function splitTokens(tokens: Token[], s: number, e: number) {
  const out: Array<Token & { marked: boolean }> = [];
  let pos = 0;
  for (const t of tokens) {
    const a = pos;
    const b = pos + t.text.length;
    const cuts = [a, Math.max(a, Math.min(b, s)), Math.max(a, Math.min(b, e)), b];
    for (let i = 0; i < 3; i++) {
      if (cuts[i + 1] > cuts[i]) {
        out.push({
          text: t.text.slice(cuts[i] - a, cuts[i + 1] - a),
          kind: t.kind,
          marked: i === 1,
        });
      }
    }
    pos = b;
  }
  return out;
}

export const CodeEditor: React.FC<CodeEditorProps> = ({
  code,
  lang = "tsx",
  title,
  fontSize = 28,
  lineHeight = 1.6,
  type = [],
  remove = [],
  highlight = [],
  marks = [],
  callouts = [],
  lineNumbers = true,
  cursor = true,
  dim = 0.32,
  glow,
  ...box
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const lines = useMemo(() => code.replace(/\n$/, "").split("\n"), [code]);
  const tokens = useMemo(() => lines.map((l) => tokenizeLine(l, lang)), [lines, lang]);
  const lineH = Math.round(fontSize * lineHeight);
  const pad = 22;
  const gutterW = lineNumbers ? Math.round(fontSize * 2.4) : 12;

  // Typing schedule: when each typed line starts and how many chars show.
  const typing = useMemo(() => {
    const map = new Map<number, { start: number; indent: number; len: number; cps: number }>();
    for (const op of type) {
      const cps = op.cps ?? 38;
      let t = op.at;
      for (const n of selLines(op.lines)) {
        const text = lines[n - 1] ?? "";
        const indent = text.length - text.trimStart().length;
        const len = text.length - indent;
        map.set(n, { start: t, indent, len, cps });
        t += ((len + 1) / cps) * fps;
      }
    }
    return map;
  }, [type, lines, fps]);

  const removal = (n: number) => remove.find((r) => inSel(r.lines, n));

  // Per-line state at this frame.
  const rows = lines.map((text, i) => {
    const n = i + 1;
    const ty = typing.get(n);
    let height = 1;
    let shown = text.length;
    let typingNow = false;
    if (ty) {
      height = tween(frame, [ty.start - 1, ty.start + 4], [0, 1]);
      const typed = Math.floor(((frame - ty.start) / fps) * ty.cps);
      shown = frame < ty.start ? 0 : ty.indent + Math.max(0, Math.min(ty.len, typed));
      typingNow = frame >= ty.start && typed < ty.len + 4;
    }
    const rm = removal(n);
    let strike = 0;
    if (rm) {
      strike = tween(frame, [rm.at, rm.at + 10], [0, 1]);
      height = Math.min(height, tween(frame, [rm.at + 22, rm.at + 30], [1, 0]));
    }
    const hl = highlight.filter((h) => inSel(h.lines, n) && frame >= h.at && (h.until === undefined || frame < h.until));
    return { n, text, height, shown, typingNow, strike, hl };
  });

  // Focus dimming (any highlight with dimOthers active).
  const activeHl = highlight.filter((h) => frame >= h.at && (h.until === undefined || frame < h.until + 8) && h.dimOthers !== false);
  const focusAmt = activeHl.reduce((m, h) => {
    const inA = tween(frame, [h.at, h.at + 8], [0, 1]);
    const outA = h.until !== undefined ? tween(frame, [h.until, h.until + 8], [1, 0]) : 1;
    return Math.max(m, Math.min(inA, outA));
  }, 0);

  // Caret: last line currently typing, else the last line whose typing just finished.
  let caretLine = -1;
  for (const r of rows) if (r.typingNow) caretLine = r.n;

  // Auto-scroll so the caret / last highlight stays in view.
  const viewH = box.h - 50 - pad * 2;
  let yAcc = 0;
  const yOf = new Map<number, number>();
  for (const r of rows) {
    yOf.set(r.n, yAcc);
    yAcc += r.height * lineH;
  }
  const focusLine = caretLine > 0 ? caretLine : activeHl.length ? selLines(activeHl[activeHl.length - 1].lines)[0] : -1;
  const focusY = focusLine > 0 ? (yOf.get(focusLine) ?? 0) : 0;
  const scroll = Math.max(0, Math.min(yAcc - viewH, focusY - viewH * 0.55));

  return (
    <AppWindow {...box} title={title} titleDot={LANG_DOT[lang]} badge={lang.toUpperCase()} glow={glow}>
      <div style={{ position: "absolute", inset: 0, overflow: "hidden", padding: `${pad}px 0` }}>
        <div style={{ transform: `translateY(${-Math.max(0, scroll)}px)` }}>
          {rows.map((r) => {
            const focused = r.hl.length > 0;
            const opacity = focusAmt > 0 && !focused ? 1 - focusAmt * (1 - dim) : 1;
            const hlColor = r.hl[0]?.color ?? CODE_THEME.accent;
            const hlIn = r.hl.length ? tween(frame, [r.hl[0].at, r.hl[0].at + 8], [0, 1]) : 0;
            const mark = marks.find((m) => m.line === r.n && frame >= m.at && (m.until === undefined || frame < m.until));
            let ms = -1;
            let me = -1;
            if (mark) {
              let idx = -1;
              for (let k = 0; k <= (mark.nth ?? 0); k++) idx = r.text.indexOf(mark.match, idx + 1);
              if (idx >= 0) {
                ms = idx;
                me = idx + mark.match.length;
              }
            }
            const markPop = mark ? springAt(frame, mark.at, fps, "pop") : 0;
            const visibleTokens = (() => {
              // cut tokens at `shown` chars
              const out: Token[] = [];
              let left = r.shown;
              for (const t of tokens[r.n - 1]) {
                if (left <= 0) break;
                out.push({ text: t.text.slice(0, left), kind: t.kind });
                left -= t.text.length;
              }
              return out;
            })();
            const parts = splitTokens(visibleTokens, ms, me);
            const co = callouts.filter((c) => c.line === r.n && frame >= c.at && (c.until === undefined || frame < c.until));
            const showCaret = cursor && r.n === caretLine && Math.floor(frame / 8) % 2 === 0;
            return (
              <div
                key={r.n}
                style={{
                  position: "relative",
                  height: r.height * lineH,
                  overflow: r.height < 1 ? "hidden" : "visible",
                  opacity: Math.min(opacity, r.height < 1 ? r.height : 1),
                  display: "flex",
                  alignItems: "center",
                  whiteSpace: "pre",
                  fontFamily: MONO_FONT,
                  fontSize,
                  lineHeight: `${lineH}px`,
                }}
              >
                {hlIn > 0 ? (
                  <div
                    style={{
                      position: "absolute",
                      left: 0,
                      right: 0,
                      top: 0,
                      bottom: 0,
                      background: `${hlColor}22`,
                      borderLeft: `5px solid ${hlColor}`,
                      opacity: hlIn,
                    }}
                  />
                ) : null}
                {r.strike > 0 ? (
                  <div
                    style={{
                      position: "absolute",
                      left: 0,
                      right: 0,
                      top: 0,
                      bottom: 0,
                      background: `${CODE_THEME.bad}26`,
                      borderLeft: `5px solid ${CODE_THEME.bad}`,
                      opacity: r.strike,
                    }}
                  />
                ) : null}
                <div
                  style={{
                    width: gutterW,
                    flexShrink: 0,
                    textAlign: "right",
                    paddingRight: 22,
                    color: focused ? CODE_THEME.text : CODE_THEME.gutter,
                    fontSize: fontSize * 0.8,
                    position: "relative",
                  }}
                >
                  {lineNumbers ? r.n : ""}
                </div>
                <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                  {(() => {
                    const first = parts.findIndex((p) => p.marked);
                    const last = first < 0 ? -1 : parts.length - 1 - [...parts].reverse().findIndex((p) => p.marked);
                    const span = (p: Token, k: number) => (
                      <span key={k} style={{ color: tokenColor(p.kind) }}>
                        {p.text}
                      </span>
                    );
                    if (first < 0) return parts.map(span);
                    const mc = mark?.color ?? CODE_THEME.warn;
                    return [
                      ...parts.slice(0, first).map(span),
                      <span
                        key="mark"
                        style={{
                          borderRadius: 6,
                          boxShadow: `0 0 0 ${3 * markPop}px ${mc}`,
                          background: `${mc}2A`,
                        }}
                      >
                        {parts.slice(first, last + 1).map((p, k) => span(p, k))}
                      </span>,
                      ...parts.slice(last + 1).map((p, k) => span(p, k + 1000)),
                    ];
                  })()}
                  {r.strike > 0 ? (
                    <div
                      style={{
                        position: "absolute",
                        left: 0,
                        top: "52%",
                        height: 3,
                        width: `${r.strike * 100}%`,
                        background: CODE_THEME.bad,
                      }}
                    />
                  ) : null}
                  {showCaret ? (
                    <span
                      style={{
                        display: "inline-block",
                        width: Math.round(fontSize * 0.12),
                        height: fontSize * 1.15,
                        background: CODE_THEME.accent,
                        marginLeft: 2,
                      }}
                    />
                  ) : null}
                </div>
                {co.map((c, k) => {
                  const s = springAt(frame, c.at, fps, "pop");
                  const color = c.color ?? CODE_THEME.warn;
                  return (
                    <div
                      key={k}
                      style={{
                        marginLeft: 28,
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        transform: `translateX(${(1 - s) * 30}px) scale(${0.85 + 0.15 * s})`,
                        opacity: Math.min(1, s * 1.5),
                        transformOrigin: "0% 50%",
                      }}
                    >
                      <div style={{ width: 34, height: 3, background: color, borderRadius: 2 }} />
                      <div
                        style={{
                          background: color,
                          color: "#0B1120",
                          fontFamily: FONT.display,
                          fontWeight: 900,
                          fontSize: fontSize * 0.78,
                          padding: "4px 14px",
                          borderRadius: 10,
                          lineHeight: 1.25,
                        }}
                      >
                        {c.text}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </AppWindow>
  );
};
