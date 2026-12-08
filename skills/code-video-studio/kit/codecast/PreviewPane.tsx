/**
 * <PreviewPane> — "what the code renders", shown next to the editor.
 *
 *   <PreviewPane x={1140} y={140} w={700} h={460} at={cue("kanan")}
 *     size={{ w: 1920, h: 1080 }} frame={pf} total={150}>
 *     <MyLittleVideo frame={pf} />            // drawn at 1920x1080, scaled to fit
 *   </PreviewPane>
 *
 * The children are laid out in a virtual canvas of `size` and scaled down, so a
 * mini composition can be written at real resolution. The scrubber under it
 * shows `frame / total` (pass the preview's own frame, e.g. a looping one).
 */
import React from "react";
import { FONT } from "../core/theme";
import { AppWindow, WindowBox } from "./Window";
import { CODE_THEME, MONO_FONT } from "./syntax";

export interface PreviewPaneProps extends WindowBox {
  size?: { w: number; h: number };
  /** Frame shown in the scrubber. Omit to hide the scrubber. */
  frame?: number;
  total?: number;
  title?: string;
  canvasBg?: string;
  glow?: string;
  children?: React.ReactNode;
}

const SCRUB_H = 64;

export const PreviewPane: React.FC<PreviewPaneProps> = ({
  size = { w: 1920, h: 1080 },
  frame,
  total = 150,
  title = "Remotion Preview",
  canvasBg = "#FFFFFF",
  glow,
  children,
  ...box
}) => {
  const innerW = box.w - 36;
  const innerH = box.h - 50 - 36 - (frame !== undefined ? SCRUB_H : 0);
  const scale = Math.min(innerW / size.w, innerH / size.h);
  const cw = size.w * scale;
  const ch = size.h * scale;
  const p = frame !== undefined ? Math.max(0, Math.min(1, frame / Math.max(1, total - 1))) : 0;
  return (
    <AppWindow {...box} title={title} titleDot={CODE_THEME.accent2} badge="LIVE" bg="#0C1222" glow={glow}>
      <div style={{ position: "absolute", left: 18, right: 18, top: 18, height: innerH, display: "flex", justifyContent: "center" }}>
        <div
          style={{
            width: cw,
            height: ch,
            position: "relative",
            overflow: "hidden",
            borderRadius: 8,
            background: canvasBg,
            backgroundImage:
              canvasBg === "checker"
                ? "repeating-conic-gradient(#1E293B 0% 25%, #162036 0% 50%)"
                : undefined,
            backgroundSize: canvasBg === "checker" ? "32px 32px" : undefined,
            boxShadow: "0 0 0 1.5px rgba(148,163,184,0.25)",
          }}
        >
          <div style={{ width: size.w, height: size.h, transform: `scale(${scale})`, transformOrigin: "0 0", position: "absolute" }}>
            {children}
          </div>
        </div>
      </div>
      {frame !== undefined ? (
        <div
          style={{
            position: "absolute",
            left: 18,
            right: 18,
            bottom: 14,
            height: SCRUB_H - 14,
            display: "flex",
            alignItems: "center",
            gap: 18,
          }}
        >
          <div
            style={{
              width: 0,
              height: 0,
              borderTop: "11px solid transparent",
              borderBottom: "11px solid transparent",
              borderLeft: `18px solid ${CODE_THEME.text}`,
            }}
          />
          <div style={{ flex: 1, height: 10, borderRadius: 99, background: "#1E293B", position: "relative" }}>
            <div style={{ width: `${p * 100}%`, height: "100%", borderRadius: 99, background: CODE_THEME.accent }} />
            <div
              style={{
                position: "absolute",
                left: `${p * 100}%`,
                top: -7,
                width: 24,
                height: 24,
                marginLeft: -12,
                borderRadius: 99,
                background: "#FFFFFF",
                boxShadow: `0 0 0 4px ${CODE_THEME.accent}`,
              }}
            />
          </div>
          <div style={{ fontFamily: MONO_FONT, fontSize: 22, color: CODE_THEME.text, minWidth: 150, textAlign: "right" }}>
            <span style={{ fontFamily: FONT.display, fontWeight: 800, color: CODE_THEME.dim, fontSize: 16, letterSpacing: 1 }}>
              FRAME{" "}
            </span>
            {String(Math.round(frame)).padStart(3, " ")}/{total}
          </div>
        </div>
      ) : null}
    </AppWindow>
  );
};
