#!/usr/bin/env node
/**
 * Validate a Farmer Wawan pixel episode before rendering.
 *
 *   node .agents/skills/farmer-wawan/scripts/check_wawan.mjs --project projects/<slug>
 *
 * Errors (exit 1):
 *   - total duration <= 61 s (TikTok Creator Rewards needs > 60 s)
 *   - a scene without a `pixel` block, or an unknown world / anchor / dive target
 *   - an `on` phrase (pixel timings, opts "<x>On", sfxCues) that is not in the narration
 *   - a sfx name with no file in public/sfx
 *   - a scene without `science` entries, or a "contested" claim whose narration has
 *     no hedge words (some scientists, may, might, think, lab, testing...)
 * Warnings: an unhedged "emerging" claim, long titles / labels that will wrap or
 * crowd, scenes shorter than 6 s.
 */
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const pi = args.indexOf("--project");
if (pi < 0 || !args[pi + 1]) {
  console.error("Usage: node check_wawan.mjs --project projects/<slug>");
  process.exit(1);
}
const dir = path.resolve(args[pi + 1]);
const read = (p) => fs.readFileSync(path.join(dir, p), "utf8");
const sb = JSON.parse(read("storyboard.json"));
const tl = JSON.parse(read("public/audio/timeline.json"));
const fps = tl.fps || 30;
const sfxDir = path.join(dir, "public", "sfx");
const sfx = new Set(fs.existsSync(sfxDir) ? fs.readdirSync(sfxDir).map((f) => f.replace(/\.(wav|mp3|ogg)$/i, "")) : []);

// worlds + anchors, read from the pack and the episode's own worlds file
const worlds = {};
for (const f of ["src/wawan/worlds.ts", "src/scenes/worlds.ts"]) {
  if (!fs.existsSync(path.join(dir, f))) continue;
  const src = read(f);
  const re = /registerWorld\(\s*"([^"]+)"/g;
  let m;
  const starts = [];
  while ((m = re.exec(src))) starts.push({ name: m[1], at: m.index });
  starts.forEach((s, i) => {
    const body = src.slice(s.at, starts[i + 1]?.at ?? src.length);
    const a = body.slice(body.indexOf("anchors"), body.indexOf("draw"));
    worlds[s.name] = new Set([...a.matchAll(/(\w+):\s*\{\s*(?:\.\.\.|x:)/g)].map((x) => x[1]));
    if (/wawanHead/.test(a) || /WAWAN_FEET/.test(a)) worlds[s.name].add("wawanHead");
  });
}

const norm = (s) =>
  String(s)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "");
const has = (words, q) => {
  const parts = String(q).trim().split(/\s+/).map((p) => ({ wild: p.endsWith("*"), n: norm(p) }));
  for (let i = 0; i <= words.length - parts.length; i++) {
    if (parts.every((p, j) => (p.wild ? norm(words[i + j].text).startsWith(p.n) : norm(words[i + j].text) === p.n))) return true;
  }
  return false;
};

let errors = 0;
let warnings = 0;
const err = (id, m) => {
  errors++;
  console.log(`  ✗ ${id}: ${m}`);
};
const warn = (id, m) => {
  warnings++;
  console.log(`  ! ${id}: ${m}`);
};

console.log(`Farmer Wawan check: ${path.basename(dir)}  (${tl.totalDurationSec}s, ${sb.scenes.length} scenes)`);
if (!(tl.totalDurationSec > 61)) err("video", `duration ${tl.totalDurationSec}s must be > 61 s`);

const HEDGE = /\b(some scientists|scientists think|may|might|could|can|maybe|in lab|lab tests?|testing|still studying|researchers|we think|probably)\b/i;

for (const s of sb.scenes) {
  const t = tl.scenes.find((x) => x.id === s.id);
  const words = t?.words ?? [];
  const id = s.id;
  if (!t) {
    err(id, "not in timeline.json (run generate_tts.py)");
    continue;
  }
  if ((t.narration ?? "").trim() !== (s.narration ?? "").trim()) err(id, "narration changed since TTS: re-run generate_tts.py --reuse");
  if (t.durationFrames / fps < 6) warn(id, `only ${(t.durationFrames / fps).toFixed(1)} s`);

  const phrase = (q, where) => {
    if (q && !has(words, q)) err(id, `${where}: phrase "${q}" not in narration`);
  };
  const timing = (o, where) => {
    if (!o || typeof o !== "object") return;
    phrase(o.on, where);
  };

  for (const c of s.sfxCues ?? []) {
    const name = typeof c === "string" ? c : c.sfx;
    if (!sfx.has(name)) err(id, `sfx "${name}" has no file in public/sfx`);
    if (typeof c === "object") phrase(c.on, `sfxCue ${name}`);
  }

  const p = s.pixel;
  if (!p) {
    err(id, 'no "pixel" block (WawanScene would fall back to a plain farm shot)');
  } else {
    const anchorsOf = (w) => worlds[w] ?? new Set();
    if (!worlds[p.world]) err(id, `unknown world "${p.world}" (known: ${Object.keys(worlds).join(", ")})`);
    for (const [k, v] of Object.entries(p.opts ?? {})) if (k.endsWith("On")) phrase(v, `opts.${k}`);
    if (p.dive) {
      if (!worlds[p.dive.from]) err(id, `dive.from: unknown world "${p.dive.from}"`);
      else if (typeof p.dive.target === "string" && !anchorsOf(p.dive.from).has(p.dive.target))
        err(id, `dive.target "${p.dive.target}" is not an anchor of ${p.dive.from}`);
      phrase(p.dive.on, "dive.on");
      for (const [k, v] of Object.entries(p.dive.fromOpts ?? {})) if (k.endsWith("On")) phrase(v, `dive.fromOpts.${k}`);
    }
    if (p.pullOut && typeof p.pullOut.target === "string" && !anchorsOf(p.world).has(p.pullOut.target))
      err(id, `pullOut.target "${p.pullOut.target}" is not an anchor of ${p.world}`);
    for (const x of p.poses ?? []) timing(x, `pose ${x.pose}`);
    for (const x of p.faces ?? []) timing(x, `face ${x.face}`);
    for (const x of p.titles ?? []) {
      timing(x, `title "${x.text}"`);
      timing(x.until, `title "${x.text}" until`);
      if ((x.text ?? "").length > 22) warn(id, `title "${x.text}" is long (wraps to 2 lines)`);
      if ((x.sub ?? "").length > 24) warn(id, `title sub "${x.sub}" is long`);
    }
    for (const x of p.leaders ?? []) {
      timing(x, `leader "${x.label}"`);
      timing(x.until, `leader "${x.label}" until`);
      if (!x.from && !x.anchor) err(id, `leader "${x.label}" needs "anchor" or "from"`);
      if (x.anchor && !anchorsOf(p.world).has(x.anchor)) err(id, `leader "${x.label}": anchor "${x.anchor}" not in ${p.world}`);
      if (x.label.length > 18) warn(id, `leader "${x.label}" is long (> 18 chars)`);
    }
    for (const x of p.emotes ?? []) {
      timing(x, `emote ${x.kind}`);
      if (x.anchor && !anchorsOf(p.world).has(x.anchor)) err(id, `emote ${x.kind}: anchor "${x.anchor}" not in ${p.world}`);
      if (x.sfx && !sfx.has(x.sfx)) err(id, `emote sfx "${x.sfx}" has no file`);
    }
    for (const x of p.shake ?? []) {
      timing(x, "shake");
      if (x.sfx && !sfx.has(x.sfx)) err(id, `shake sfx "${x.sfx}" has no file`);
    }
  }

  const sci = s.science;
  if (!Array.isArray(sci) || !sci.length) err(id, 'no "science" entries (claim, status, source)');
  else
    for (const c of sci) {
      if (!c.claim || !c.status || !c.source) err(id, "science entry needs claim + status + source");
      if (!HEDGE.test(s.narration ?? "")) {
        const m = `"${c.claim}" is ${c.status}: the narration needs hedge words (some scientists think / may / in lab tests ...)`;
        if (/contested/i.test(c.status ?? "")) err(id, m);
        else if (/emerging/i.test(c.status ?? "")) warn(id, m);
      }
    }
}

for (const f of ["tick", "blip_8bit", "whoosh", "pop"]) if (!sfx.has(f)) err("sfx", `public/sfx/${f}.wav missing (WawanScene uses it)`);

console.log(errors ? `\n${errors} error(s), ${warnings} warning(s)` : `\nOK (${warnings} warning(s))`);
process.exit(errors ? 1 : 0);
