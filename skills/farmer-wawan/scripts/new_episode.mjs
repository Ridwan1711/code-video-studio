#!/usr/bin/env node
/**
 * New Farmer Wawan pixel episode, ready for storyboard JSON (no scene code).
 *
 *   node .agents/skills/farmer-wawan/scripts/new_episode.mjs --slug wawan-ep2-<topic> [--out projects]
 *
 * 1. scaffolds a pixel-sim project (1080x1920) with the Studio-Kit
 * 2. copies the Wawan pack to src/wawan/
 * 3. MainVideo: captions off, every scene renders <WawanScene> from its `pixel` block
 * 4. storyboard.json from templates/storyboard.template.json (ElevenLabs Denas, S2 keys)
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { copyPack } from "./sync_pack.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const SKILL = path.resolve(here, "..");
const SCAFFOLD = path.resolve(SKILL, "..", "code-video-studio", "scripts", "scaffold_project.mjs");

const args = process.argv.slice(2);
const get = (k, d) => {
  const i = args.indexOf(k);
  return i >= 0 && args[i + 1] ? args[i + 1] : d;
};
const slug = get("--slug");
const out = get("--out", "projects");
if (!slug || !/^wawan-ep\d+-[a-z0-9-]+$/.test(slug)) {
  console.error("Usage: node new_episode.mjs --slug wawan-ep<N>-<topic> [--out projects]");
  process.exit(1);
}
const projectDir = path.resolve(out, slug);
if (fs.existsSync(path.join(projectDir, "storyboard.json"))) {
  console.error(`${projectDir} already exists; not overwriting.`);
  process.exit(1);
}

execFileSync(process.execPath, [SCAFFOLD, "--slug", slug, "--style", "pixel-sim", "--out", out], { stdio: "inherit" });
const pack = copyPack(projectDir);

fs.writeFileSync(
  path.join(projectDir, "src", "scenes", "index.ts"),
  `import type React from "react";
import { WawanScene } from "../wawan";

/**
 * Farmer Wawan: every scene renders <WawanScene> from its storyboard "pixel"
 * block. Only add a TSX scene here for a one-off shot the template cannot do.
 * New worlds for a new topic: registerWorld() in src/scenes/worlds.ts.
 */
export const SCENES: Record<string, React.FC> = {};

export const FallbackScene: React.FC = WawanScene;
`
);

fs.writeFileSync(
  path.join(projectDir, "src", "scenes", "worlds.ts"),
  `/**
 * Episode-specific worlds. Register them here; storyboard "pixel.world" can
 * then use the name. Built-in: farm, underground, micro-cell, mother-tree.
 *
 * import { registerWorld } from "../wawan";
 * registerWorld("leaf-stomata", { base: { mag: 100, label: "LEAF" }, anchors: () => ({ pore: { x: 90, y: 150 } }), draw: (ctx, s) => {} });
 */
export {};
`
);

fs.writeFileSync(
  path.join(projectDir, "src", "MainVideo.tsx"),
  `import React from "react";
import timeline from "../public/audio/timeline.json";
import storyboard from "../storyboard.json";
import { StoryVideo, type SceneMeta, type Timeline } from "./kit";
import { FallbackScene, SCENES } from "./scenes";
import "./scenes/worlds";

const TL = timeline as unknown as Timeline;
const SB = storyboard as unknown as { scenes: SceneMeta[] } & Record<string, unknown>;

/**
 * Farmer Wawan pixel episode. Captions are off: each scene draws the RPG
 * dialog box with Wawan's talking portrait (WawanScene).
 */
export const MainVideo: React.FC = () => (
  <StoryVideo timeline={TL} storyboard={SB} scenes={SCENES} fallback={FallbackScene} transition="none" captions={false} />
);
`
);

const tpl = JSON.parse(fs.readFileSync(path.join(SKILL, "templates", "storyboard.template.json"), "utf8"));
tpl.title = slug;
fs.writeFileSync(path.join(projectDir, "storyboard.json"), JSON.stringify(tpl, null, 2) + "\n");

console.log(`Wawan pack copied to src/wawan (${pack.added.length} files).`);
console.log(`Next: write storyboard.json (narration + "pixel" blocks), then TTS / SFX / BGM, check_wawan.mjs, render.`);
