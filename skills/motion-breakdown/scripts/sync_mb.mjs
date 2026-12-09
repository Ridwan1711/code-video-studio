#!/usr/bin/env node
/**
 * Copy the motion-breakdown library (lib/mb) into a project's src/mb.
 *
 *   node .agents/skills/motion-breakdown/scripts/sync_mb.mjs --project projects/<slug>
 *
 * Your own heroes live in src/mb/heroes/ too: files that do not exist in lib/mb/heroes are kept.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const LIB = path.resolve(here, "..", "lib", "mb");

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  let n = 0;
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name);
    const b = path.join(to, e.name);
    if (e.isDirectory()) n += copyDir(a, b);
    else {
      fs.copyFileSync(a, b);
      n++;
    }
  }
  return n;
}

export function copyMb(projectDir) {
  return copyDir(LIB, path.join(projectDir, "src", "mb"));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf("--project");
  const project = path.resolve(i >= 0 ? process.argv[i + 1] : ".");
  console.log(`src/mb: ${copyMb(project)} files synced`);
}
