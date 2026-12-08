#!/usr/bin/env node
/**
 * Copy the Studio-Kit (../kit) into a project's src/kit/.
 *
 *   node .agents/skills/code-video-studio/scripts/sync_kit.mjs --project projects/<slug>
 *   node .agents/skills/code-video-studio/scripts/sync_kit.mjs --project projects/<slug> --dry-run
 *
 * The project keeps a frozen copy so old videos re-render exactly the same.
 * Run this only when you WANT a project to pick up kit improvements.
 * Files inside src/kit/ that no longer exist in the kit are removed.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const KIT_DIR = path.resolve(here, "..", "kit");

function listFiles(dir, base = dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...listFiles(p, base));
    else out.push(path.relative(base, p));
  }
  return out;
}

/** Returns { added, updated, removed, unchanged } relative paths. */
export function copyKit(projectDir, { dryRun = false } = {}) {
  const dest = path.join(projectDir, "src", "kit");
  const src = listFiles(KIT_DIR);
  const existing = fs.existsSync(dest) ? listFiles(dest) : [];
  const report = { added: [], updated: [], removed: [], unchanged: [] };

  for (const rel of src) {
    const from = path.join(KIT_DIR, rel);
    const to = path.join(dest, rel);
    const data = fs.readFileSync(from);
    if (!fs.existsSync(to)) report.added.push(rel);
    else if (!fs.readFileSync(to).equals(data)) report.updated.push(rel);
    else {
      report.unchanged.push(rel);
      continue;
    }
    if (!dryRun) {
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.writeFileSync(to, data);
    }
  }
  for (const rel of existing) {
    if (!src.includes(rel)) {
      report.removed.push(rel);
      if (!dryRun) fs.rmSync(path.join(dest, rel));
    }
  }
  return report;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  const pi = args.indexOf("--project");
  const project = pi >= 0 ? args[pi + 1] : "";
  const dryRun = args.includes("--dry-run");
  if (!project) {
    console.error("Usage: node sync_kit.mjs --project projects/<slug> [--dry-run]");
    process.exit(1);
  }
  const projectDir = path.resolve(project);
  if (!fs.existsSync(path.join(projectDir, "package.json"))) {
    console.error(`Not a project folder (no package.json): ${projectDir}`);
    process.exit(1);
  }
  const r = copyKit(projectDir, { dryRun });
  const tag = dryRun ? "[dry-run] " : "";
  for (const k of ["added", "updated", "removed"]) {
    for (const f of r[k]) console.log(`${tag}${k.padEnd(8)} src/kit/${f.replace(/\\/g, "/")}`);
  }
  console.log(
    `${tag}kit -> ${path.relative(process.cwd(), path.join(projectDir, "src", "kit"))}: ` +
      `${r.added.length} added, ${r.updated.length} updated, ${r.removed.length} removed, ${r.unchanged.length} unchanged`
  );
}
