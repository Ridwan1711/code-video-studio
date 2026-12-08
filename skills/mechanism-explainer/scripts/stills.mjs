#!/usr/bin/env node
/**
 * Render several stills in one bundle (fast QA of camera framing, labels and HUD).
 *   node .agents/skills/mechanism-explainer/scripts/stills.mjs --project projects/<slug> --frames 0,300,600 [--out out/stills] [--scale 0.5]
 */
import path from "node:path";
import fs from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const arg = (k, d) => {
  const i = process.argv.indexOf(k);
  return i >= 0 ? process.argv[i + 1] : d;
};
const project = path.resolve(arg("--project", "."));
const frames = arg("--frames", "0").split(",").map(Number);
const out = path.resolve(project, arg("--out", "out/stills"));
const scale = Number(arg("--scale", "0.5"));
const req = createRequire(path.join(project, "package.json"));
const { bundle } = await import(pathToFileURL(req.resolve("@remotion/bundler")).href);
const { selectComposition, renderStill } = await import(pathToFileURL(req.resolve("@remotion/renderer")).href);

fs.mkdirSync(out, { recursive: true });
const serveUrl = await bundle({ entryPoint: path.join(project, "src", "index.ts") });
const composition = await selectComposition({ serveUrl, id: "MainVideo", chromiumOptions: { gl: "angle" } });
for (const frame of frames) {
  const output = path.join(out, `f${String(frame).padStart(4, "0")}.png`);
  await renderStill({ serveUrl, composition, frame, output, scale, chromiumOptions: { gl: "angle" } });
  console.log("still", output);
}
