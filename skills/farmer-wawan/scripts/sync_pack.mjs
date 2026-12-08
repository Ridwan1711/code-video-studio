#!/usr/bin/env node
/**
 * Copy the Farmer Wawan pixel pack (../pixel) into a project's src/wawan/.
 *
 *   node .agents/skills/farmer-wawan/scripts/sync_pack.mjs --project projects/<slug> [--dry-run]
 *
 * Like sync_kit.mjs: the project keeps a frozen copy so old episodes re-render
 * the same. Run it when you WANT an episode to pick up pack improvements, and
 * sync the Studio-Kit too (the pack imports ../kit).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const PACK_DIR = path.resolve(here, "..", "pixel");

function listFiles(dir, base = dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...listFiles(p, base));
    else out.push(path.relative(base, p));
  }
  return out;
}

export function copyPack(projectDir, { dryRun = false } = {}) {
  const dest = path.join(projectDir, "src", "wawan");
  const src = listFiles(PACK_DIR);
  const existing = fs.existsSync(dest) ? listFiles(dest) : [];
  const report = { added: [], updated: [], removed: [], unchanged: [] };
  for (const rel of src) {
    const from = path.join(PACK_DIR, rel);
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
  if (pi < 0 || !args[pi + 1]) {
    console.error("Usage: node sync_pack.mjs --project projects/<slug> [--dry-run]");
    process.exit(1);
  }
  const dryRun = args.includes("--dry-run");
  const projectDir = path.resolve(args[pi + 1]);
  const r = copyPack(projectDir, { dryRun });
  const tag = dryRun ? "[dry-run] " : "";
  for (const k of ["added", "updated", "removed"]) for (const f of r[k]) console.log(`${tag}${k.padEnd(8)} src/wawan/${f}`);
  console.log(
    `${tag}wawan pack -> ${path.relative(process.cwd(), path.join(projectDir, "src", "wawan"))}: ` +
      `${r.added.length} added, ${r.updated.length} updated, ${r.removed.length} removed, ${r.unchanged.length} unchanged`
  );
}
