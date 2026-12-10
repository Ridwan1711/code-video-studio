#!/usr/bin/env node
/**
 * Render a contact sheet of still frames (one bundle, many frames) to check layout fast.
 *
 *   node .agents/skills/time-freeze-3d/scripts/stills.mjs --project . --frames 0,60,120 [--scale 0.4] [--browser <path>] [--gl angle|swangle]
 *
 * Writes out/stills/f<frame>.png and, if ffmpeg is on PATH, out/stills/sheet.png.
 */
import path from "node:path";
import fs from "node:fs";
import { execSync } from "node:child_process";
import { createRequire } from "node:module";

const arg = (k, d) => {
  const i = process.argv.indexOf(k);
  return i >= 0 ? process.argv[i + 1] : d;
};
const project = path.resolve(arg("--project", "."));
const req = createRequire(path.join(project, "package.json"));
const { bundle } = await import(req.resolve("@remotion/bundler"));
const { selectComposition, renderStill } = await import(req.resolve("@remotion/renderer"));
const scale = Number(arg("--scale", "0.4"));
const browserExecutable = arg("--browser", undefined);
const gl = arg("--gl", undefined);
const serveUrl = await bundle({ entryPoint: path.join(project, "src/index.ts") });
const composition = await selectComposition({ serveUrl, id: "MainVideo", browserExecutable });
const frames = arg("--frames", "0")
  .split(",")
  .map(Number)
  .filter((n) => n < composition.durationInFrames);
const outDir = path.join(project, "out", "stills");
fs.mkdirSync(outDir, { recursive: true });
for (const frame of frames) {
  const output = path.join(outDir, `f${frame}.png`);
  await renderStill({ serveUrl, composition, frame, output, scale, browserExecutable, chromiumOptions: gl ? { gl } : {} });
  console.log(output);
}
try {
  const inputs = frames.map((f) => `-i "${path.join(outDir, `f${f}.png`)}"`).join(" ");
  const cols = Math.min(frames.length, 6);
  const rows = Math.ceil(frames.length / cols);
  const pads = frames.length < cols * rows ? cols * rows - frames.length : 0;
  const layout = frames.map((_, i) => `[${i}:v]`).join("");
  execSync(
    `ffmpeg -v error -y ${inputs} -filter_complex "${layout}xstack=inputs=${frames.length}:layout=${Array.from({ length: frames.length }, (_, i) => `${(i % cols) ? Array.from({length: i % cols}, () => "w0").join("+") : 0}_${Math.floor(i / cols) ? Array.from({length: Math.floor(i / cols)}, () => "h0").join("+") : 0}`).join("|")}:fill=gray" "${path.join(outDir, "sheet.png")}"`,
  );
  console.log(path.join(outDir, "sheet.png"), pads ? "" : "");
} catch {
  /* ffmpeg missing or one frame: skip the sheet */
}
