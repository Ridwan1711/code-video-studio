#!/usr/bin/env node
/**
 * Scaffolder for `8bit-education` episodes.
 * Usage:
 *   node .agents/skills/8bit-education/scripts/new_episode.mjs --slug venus-flytrap-8bit --theme bog-hunt
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SKILL_ROOT = path.resolve(HERE, "..");
const REPO_ROOT = path.resolve(SKILL_ROOT, "../../..");
const BASE_SCAFFOLDER = path.join(REPO_ROOT, ".agents/skills/code-video-studio/scripts/scaffold_project.mjs");

function parseArgs(argv) {
  const args = { slug: "", theme: "bog-hunt", out: "projects" };
  for (let i = 2; i < argv.length; i++) {
    const k = argv[i];
    const v = argv[i + 1];
    if (k === "--slug" && v) {
      args.slug = v;
      i++;
    } else if (k === "--theme" && v) {
      args.theme = v;
      i++;
    } else if (k === "--out" && v) {
      args.out = v;
      i++;
    }
  }
  if (!args.slug) {
    console.error("Usage: node new_episode.mjs --slug <topic-8bit> [--theme botany-major|bog-hunt|storm-minor]");
    process.exit(1);
  }
  return args;
}

const args = parseArgs(process.argv);
const projDir = path.resolve(REPO_ROOT, args.out, args.slug);

// 1. Run base pixel-sim scaffolder from code-video-studio
execFileSync(process.execPath, [BASE_SCAFFOLDER, "--slug", args.slug, "--style", "pixel-sim", "--out", args.out], {
  cwd: REPO_ROOT,
  stdio: "inherit",
});

// 2. Copy eduPrimitives.ts -> src/sim/primitives.ts & synth_8bit_audio.py -> scripts/synth_audio.py
fs.mkdirSync(path.join(projDir, "src/sim"), { recursive: true });
fs.mkdirSync(path.join(projDir, "scripts"), { recursive: true });

fs.copyFileSync(path.join(SKILL_ROOT, "kit/eduPrimitives.ts"), path.join(projDir, "src/sim/primitives.ts"));
fs.copyFileSync(path.join(SKILL_ROOT, "scripts/synth_8bit_audio.py"), path.join(projDir, "scripts/synth_audio.py"));

// 3. Patch package.json restore-audio to synthesize our exact theme BGM + 22 SFX
const pkgPath = path.join(projDir, "package.json");
const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
pkg.scripts["restore-audio"] = `python scripts/synth_audio.py --theme ${args.theme}`;
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n", "utf8");

// 4. Write 900-frame Root.tsx & starter timeline.json
fs.writeFileSync(
  path.join(projDir, "src/Root.tsx"),
  `import React from "react";
import { Composition } from "remotion";
import { MainVideo } from "./MainVideo";

export const RemotionRoot: React.FC = () => (
  <Composition id="MainVideo" component={MainVideo} durationInFrames={900} fps={30} width={1080} height={1920} />
);
`,
  "utf8"
);

fs.writeFileSync(
  path.join(projDir, "public/audio/timeline.json"),
  JSON.stringify(
    {
      fps: 30,
      provider: "8bit-education-chiptune",
      voice: "none",
      totalDurationSec: 30.0,
      totalFrames: 900,
      scenes: [{ id: "sim_loop", audioFile: null, narration: "", durationSec: 30.0, paddingFrames: 0, startFrame: 0, durationFrames: 900, words: [] }],
    },
    null,
    2
  ) + "\n",
  "utf8"
);

console.log(`[8bit-education] Ready at ${projDir} (360x640 -> 1080x1920, 900f @ 30fps, theme=${args.theme})`);
