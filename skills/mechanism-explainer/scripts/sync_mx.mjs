#!/usr/bin/env node
/**
 * Copy the mechanism-explainer library (../lib/mx) into a project's src/mx/, and the
 * Studio-Kit into src/kit/ (mx uses the kit's pixel font).
 *
 *   node .agents/skills/mechanism-explainer/scripts/sync_mx.mjs --project projects/<slug>
 *
 * Projects keep frozen copies so old videos re-render the same. Run it only when a
 * project SHOULD pick up library changes.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { copyKit } from "../../code-video-studio/scripts/sync_kit.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
export const MX_DIR = path.resolve(here, "..", "lib", "mx");

export function copyMx(projectDir) {
  const dest = path.join(projectDir, "src", "mx");
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(dest, { recursive: true });
  for (const f of fs.readdirSync(MX_DIR)) fs.copyFileSync(path.join(MX_DIR, f), path.join(dest, f));
  const kit = copyKit(projectDir);
  return { mx: fs.readdirSync(dest).length, kitChanged: kit.added.length + kit.updated.length + kit.removed.length };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const i = process.argv.indexOf("--project");
  if (i < 0 || !process.argv[i + 1]) {
    console.error("usage: sync_mx.mjs --project projects/<slug>");
    process.exit(1);
  }
  const dir = path.resolve(process.argv[i + 1]);
  const r = copyMx(dir);
  console.log(`mx: ${r.mx} files -> ${path.join(dir, "src", "mx")}; kit: ${r.kitChanged} file(s) changed`);
}
