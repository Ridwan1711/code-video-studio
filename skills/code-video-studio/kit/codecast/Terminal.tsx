/**
 * <Terminal> — animated shell session.
 *
 *   <Terminal x={1000} y={600} w={820} h={320} entries={[
 *     { at: cue("perintah"), cmd: "npx create-video@latest", out: ["✔ Project created"] },
 *     { at: cue("render"), cmd: "npx remotion render", progress: { dur: 60, total: 150 }, done: "✔ out/video.mp4" },
 *   ]} />
 *
 * The command is typed at `cps`, output lines follow, an optional progress bar
 * fills over `dur` frames, then `done` prints. Only the last `maxLines` rows show.
 */
import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { tween } from "../core/motion";
import { AppWindow, WindowBox } from "./Window";
import { CODE_THEME, MONO_FONT, tokenColor, tokenizeLine } from "./syntax";

export type TermLine = string | { text: string; color?: string };

export interface TermEntry {
  at: number;
  cmd?: string;
  cps?: number;
  out?: TermLine[];
  /** Frames between output lines (default 4). */
  outGap?: number;
  progress?: { dur: number; total?: number; label?: string; color?: string; cells?: number };
  done?: TermLine;
}

export interface TerminalProps extends WindowBox {
  entries: TermEntry[];
  title?: string;
  prompt?: string;
  cwd?: string;
  fontSize?: number;
  maxLines?: number;
  glow?: string;
}

type Row = { key: string; node: React.ReactNode };

export const Terminal: React.FC<TerminalProps> = ({
  entries,
  title = "terminal",
  prompt = "❯",
  cwd = "~/studio",
  fontSize = 24,
  maxLines,
  glow,
  ...box
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const lineH = Math.round(fontSize * 1.55);
  const rowsCap = maxLines ?? Math.max(3, Math.floor((box.h - 50 - 36) / lineH));
  const rows: Row[] = [];

  const lineNode = (l: TermLine, key: string) => {
    const t = typeof l === "string" ? { text: l } : l;
    return { key, node: <span style={{ color: t.color ?? CODE_THEME.text }}>{t.text}</span> };
  };

  entries.forEach((e, ei) => {
    if (frame < e.at) return;
    let t = e.at;
    if (e.cmd !== undefined) {
      const cps = e.cps ?? 26;
      const n = Math.max(0, Math.min(e.cmd.length, Math.floor(((frame - e.at) / fps) * cps)));
      const typing = n < e.cmd.length;
      const toks = tokenizeLine(e.cmd.slice(0, n), "bash");
      rows.push({
        key: `c${ei}`,
        node: (
          <>
            <span style={{ color: CODE_THEME.good }}>{prompt} </span>
            <span style={{ color: CODE_THEME.accent2 }}>{cwd} </span>
            {toks.map((tk, k) => (
              <span key={k} style={{ color: tokenColor(tk.kind) }}>
                {tk.text}
              </span>
            ))}
            {typing || Math.floor(frame / 8) % 2 === 0 ? (
              <span
                style={{
                  display: "inline-block",
                  width: fontSize * 0.55,
                  height: fontSize * 1.05,
                  verticalAlign: "middle",
                  background: typing || !e.out?.length ? CODE_THEME.text : "transparent",
                  marginLeft: 3,
                }}
              />
            ) : null}
          </>
        ),
      });
      t = e.at + (e.cmd.length / cps) * fps + 8;
    }
    const gap = e.outGap ?? 4;
    (e.out ?? []).forEach((l, k) => {
      if (frame >= t + k * gap) rows.push(lineNode(l, `o${ei}-${k}`));
    });
    t += (e.out?.length ?? 0) * gap + 4;
    if (e.progress && frame >= t) {
      const p = tween(frame, [t, t + e.progress.dur], [0, 1], (x) => x);
      const total = e.progress.total ?? 100;
      const cells = e.progress.cells ?? 28;
      const filled = Math.round(p * cells);
      const color = e.progress.color ?? CODE_THEME.accent;
      rows.push({
        key: `p${ei}`,
        node: (
          <>
            <span style={{ color: CODE_THEME.dim }}>{e.progress.label ?? "Rendering"} </span>
            <span style={{ color }}>{"█".repeat(filled)}</span>
            <span style={{ color: "#26324A" }}>{"█".repeat(cells - filled)}</span>
            <span style={{ color: CODE_THEME.text }}>
              {"  "}
              {Math.round(p * total)}/{total}
            </span>
          </>
        ),
      });
      t += e.progress.dur + 6;
    }
    if (e.done !== undefined && frame >= t) rows.push(lineNode(e.done, `d${ei}`));
  });

  const shown = rows.slice(-rowsCap);
  return (
    <AppWindow {...box} title={title} titleDot={CODE_THEME.good} badge="ZSH" bg="#090E1A" glow={glow}>
      <div
        style={{
          position: "absolute",
          inset: 0,
          padding: "18px 24px",
          fontFamily: MONO_FONT,
          fontSize,
          lineHeight: `${lineH}px`,
          whiteSpace: "pre",
          color: CODE_THEME.text,
        }}
      >
        {shown.map((r) => (
          <div key={r.key}>{r.node}</div>
        ))}
      </div>
    </AppWindow>
  );
};
