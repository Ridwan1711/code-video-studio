#!/usr/bin/env node
/**
 * Scaffold a time-freeze-3d project.
 *
 *   node .agents/skills/time-freeze-3d/scripts/new_project.mjs --slug tf-ep1-jam-pasir-api [--out projects] [--no-install]
 *
 * Creates <out>/<slug>/ from ../template, vendors src/tf, generates the SFX pack and the
 * music bed with the code-video-studio scripts (when that skill is installed next to this one),
 * and runs npm install.
 */
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { copyTf } from "./sync_tf.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const SKILLS = path.resolve(here, "..", "..");
const TEMPLATE = path.resolve(here, "..", "template");
const STUDIO = path.join(SKILLS, "code-video-studio", "scripts");

const arg = (k, d) => {
  const i = process.argv.indexOf(k);
  return i >= 0 ? process.argv[i + 1] : d;
};
const slug = arg("--slug");
if (!slug || !/^[a-z0-9-]+$/.test(slug)) {
  console.error("usage: new_project.mjs --slug <kebab-slug> [--out projects] [--no-install]");
  process.exit(1);
}
const outRoot = path.resolve(arg("--out", path.join(SKILLS, "..", "..", "projects")));
const dest = path.join(outRoot, slug);
if (fs.existsSync(dest)) {
  console.error(`${dest} already exists`);
  process.exit(1);
}

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name);
    const b = path.join(to, e.name);
    if (e.isDirectory()) copyDir(a, b);
    else fs.writeFileSync(b, fs.readFileSync(a, "utf8").replaceAll("__SLUG__", slug));
  }
}

copyDir(TEMPLATE, dest);
console.log(`${dest}: template + src/tf (${copyTf(dest)} files)`);

const py = (script, args) => {
  const file = path.join(STUDIO, script);
  if (!fs.existsSync(file)) return console.warn(`! ${script} not found (install the code-video-studio skill), skipping`);
  for (const exe of ["python", "python3"]) {
    try {
      execSync(`${exe} "${file}" ${args}`, { cwd: dest, stdio: "inherit" });
      return;
    } catch {
      /* next interpreter */
    }
  }
  console.warn(`! could not run ${script}`);
};
py("generate_sfx.py", "--out-dir public/sfx --preset all");
py("generate_bgm.py", "--out-dir public/bgm --styles upbeat,tense,lofi");
for (const exe of ["python", "python3"]) {
  try {
    execSync(`${exe} "${path.join(here, "make_sfx.py")}" --out-dir public/sfx`, { cwd: dest, stdio: "inherit" });
    break;
  } catch {
    /* next interpreter */
  }
}

if (!process.argv.includes("--no-install")) execSync("npm install --no-audit --no-fund", { cwd: dest, stdio: "inherit" });

console.log(`
next:
  1. write the narration (storyboard.json) and voice it: npm run tts (optional), then edit src/script.ts
     (time keys, camera keys, actor keys, lines) and the world-time props in src/world/Scene.tsx
  2. npx tsc --noEmit
  3. node <skills>/time-freeze-3d/scripts/stills.mjs --project . --frames 10,40,150,300,500,800
  4. npm run render && npm run master`);
