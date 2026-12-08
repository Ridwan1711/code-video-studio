#!/usr/bin/env node
/**
 * Scaffold a mechanism-explainer project.
 *
 *   node .agents/skills/mechanism-explainer/scripts/new_project.mjs --slug mesin-ep2-kulkas --title "Bagaimana Kulkas Bikin Dingin"
 *
 * Creates projects/<slug>/ from ../template, vendors src/mx + src/kit, generates the
 * mechanism SFX pack and the chiptune/upbeat music bed, and runs npm install (skip: --no-install).
 */
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { copyMx } from "./sync_mx.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(here, "..", "..", "..", "..");
const TEMPLATE = path.resolve(here, "..", "template");
const STUDIO = path.join(REPO, ".agents", "skills", "code-video-studio", "scripts");

const arg = (k, d) => {
  const i = process.argv.indexOf(k);
  return i >= 0 ? process.argv[i + 1] : d;
};
const slug = arg("--slug");
const title = arg("--title", slug);
if (!slug || !/^[a-z0-9-]+$/.test(slug)) {
  console.error('usage: new_project.mjs --slug <kebab-slug> [--title "..."] [--no-install]');
  process.exit(1);
}
const dest = path.join(REPO, "projects", slug);
if (fs.existsSync(dest)) {
  console.error(`projects/${slug} already exists`);
  process.exit(1);
}

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name);
    const b = path.join(to, e.name);
    if (e.isDirectory()) copyDir(a, b);
    else fs.writeFileSync(b, fs.readFileSync(a, "utf8").replaceAll("__SLUG__", slug).replaceAll("__TITLE__", title));
  }
}

copyDir(TEMPLATE, dest);
const r = copyMx(dest);
console.log(`projects/${slug}: template + mx (${r.mx} files) + kit`);

const py = (script, args) => {
  for (const exe of ["python", "python3"]) {
    try {
      execSync(`${exe} "${path.join(STUDIO, script)}" ${args}`, { cwd: dest, stdio: "inherit" });
      return;
    } catch {
      /* try the next interpreter */
    }
  }
  console.warn(`! could not run ${script}`);
};
py("generate_sfx.py", "--out-dir public/sfx --preset mechanism");
py("generate_bgm.py", "--out-dir public/bgm --styles chiptune,upbeat");

if (!process.argv.includes("--no-install")) execSync("npm install --no-audit --no-fund", { cwd: dest, stdio: "inherit" });

console.log(`
next:
  1. write the narration in projects/${slug}/storyboard.json (hook, 3-4 numbered questions, "jadi ..." payoff)
  2. cd projects/${slug} && npm run tts
  3. model the mechanism in src/world/, cue everything in src/script.ts
  4. node ../../.agents/skills/mechanism-explainer/scripts/stills.mjs --project . --frames 0,300,600,...
  5. npm run render && npm run master`);
