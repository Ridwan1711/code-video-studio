#!/usr/bin/env node
/**
 * Validate storyboard beats against the real narration timing.
 *
 *   node .agents/skills/code-video-studio/scripts/check_beats.mjs --project projects/<slug>
 *
 * Prints every beat with its frame/time and what it does, and flags:
 *   - phrases (`on`, sfxCues `on`, `<key>At`) not found in the scene words
 *   - `after` references that never resolve
 *   - show/hide/actor/camera-focus ids missing from the scene `elements`
 *   - SFX names without a file in public/sfx
 *   - beats that land after the scene ends
 * Exit code 1 when there are errors (run it before rendering).
 *
 *   --director   also check that the episode is directed with some variety (the factory uses this):
 *                at least 3 different sets incl. one location set (warung/gang/teras/pasar/kos),
 *                a set order unlike the previous episode of the series, 2+ camera beats, 1+ impact beat,
 *                and one dialogue scene where 2+ cast members speak with their own voices.
 */
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const pi = args.indexOf("--project");
if (pi < 0 || !args[pi + 1]) {
  console.error("Usage: node check_beats.mjs --project projects/<slug>");
  process.exit(1);
}
const projectDir = path.resolve(args[pi + 1]);
const storyboard = JSON.parse(fs.readFileSync(path.join(projectDir, "storyboard.json"), "utf8"));
const timeline = JSON.parse(fs.readFileSync(path.join(projectDir, "public", "audio", "timeline.json"), "utf8"));
const sfxDir = path.join(projectDir, "public", "sfx");
const sfxFiles = new Set(fs.existsSync(sfxDir) ? fs.readdirSync(sfxDir).map((f) => f.replace(/\.(wav|mp3|ogg)$/i, "")) : []);
// generated SFX are not in git: names listed in sfx.json count as present (restore_audio.py rebuilds them)
try {
  for (const f of JSON.parse(fs.readFileSync(path.join(sfxDir, "sfx.json"), "utf8")).files || []) sfxFiles.add(f.replace(/\.(wav|mp3|ogg)$/i, ""));
} catch {
  /* no manifest */
}
sfxFiles.delete("sfx");
const fps = timeline.fps || 30;

// Same rules as kit/core/words.ts
const norm = (s) =>
  String(s)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "");

function findPhrase(words, query, nth = 1) {
  const parts = String(query)
    .trim()
    .split(/\s+/)
    .map((q) => ({ wild: q.endsWith("*"), n: norm(q) }))
    .filter((p) => p.n);
  if (!parts.length) return -1;
  let count = 0;
  for (let i = 0; i <= words.length - parts.length; i++) {
    let ok = true;
    for (let j = 0; j < parts.length; j++) {
      const w = norm(words[i + j].text);
      if (parts[j].wild ? !w.startsWith(parts[j].n) : w !== parts[j].n) {
        ok = false;
        break;
      }
    }
    if (ok && ++count === nth) return i;
  }
  return -1;
}

function cue(words, query, { nth = 1, edge = "start", offset = 0 } = {}) {
  const i = findPhrase(words, query, nth);
  if (i < 0) return null;
  const n = String(query).trim().split(/\s+/).filter(Boolean).length;
  const base = edge === "end" ? words[i + n - 1].endFrame : words[i].startFrame;
  return Math.max(0, base + offset);
}

function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

function suggest(words, query) {
  const first = norm(String(query).split(/\s+/)[0] || "");
  const n = String(query).trim().split(/\s+/).length;
  let best = null;
  words.forEach((w, i) => {
    const d = lev(first, norm(w.text));
    if (!best || d < best.d) best = { d, i };
  });
  if (!best || best.d > Math.max(2, first.length / 2)) return "";
  return words
    .slice(best.i, best.i + n)
    .map((w) => w.text)
    .join(" ");
}

const t = (f) => `${(f / fps).toFixed(2)}s`.padStart(7);
const list = (v) => (v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]);
const KNOWN_TYPES = new Set(
  "Actor Stickman Sticker Pill TitleCard InfoCard SpeechBubble Meter BarChart CounterText Signboard MoneyBag MoneyBill Coin Heart Sparkle GiftBox Lightbulb TrafficLight Calendar Phone House Car Tree Arrow Counter Sun Cloud Burst Rain FloatUp".split(" ")
);

let errors = 0;
let warnings = 0;
const err = (m) => {
  errors++;
  console.log(`   ✗ ${m}`);
};
const warn = (m) => {
  warnings++;
  console.log(`   ! ${m}`);
};

const metas = new Map((storyboard.scenes || []).map((s) => [s.id, s]));
for (const scene of timeline.scenes) {
  const meta = metas.get(scene.id) || {};
  const words = scene.words || [];
  const lines = scene.lines || [];
  console.log(
    `\n${scene.id}  (${t(scene.durationFrames)}, ${scene.durationFrames}f, words: ${scene.wordTiming || "?"}${scene.envelope ? ", lip-sync envelope" : ""}${lines.length ? `, ${lines.length} dialogue lines` : ""})`
  );
  if (!metas.has(scene.id)) warn("no storyboard entry for this timeline scene");

  const elements = Array.isArray(meta.elements) ? meta.elements : null;
  const ids = new Set();
  const actors = new Set();
  if (elements) {
    elements.forEach((el, i) => {
      const id = el.id || `${String(el.type).toLowerCase()}_${i}`;
      ids.add(id);
      if (el.type === "Actor" || el.type === "Stickman") actors.add(id);
      if (!KNOWN_TYPES.has(el.type)) err(`element "${id}": unknown type "${el.type}"`);
      if (typeof el.line === "number" && !lines[el.line]) err(`element "${id}": line ${el.line} does not exist`);
    });
  }

  // beats
  const beats = Array.isArray(meta.beats) ? meta.beats : [];
  if (!words.length && beats.some((b) => b.on)) {
    err(`no narration words in timeline.json for this scene yet: run generate_tts.py first, then check again`);
    continue;
  }
  const byId = new Map();
  const resolved = [];
  const pending = beats.map((b, index) => ({ b, index }));
  for (let pass = 0; pass < 3 && pending.length; pass++) {
    for (let i = pending.length - 1; i >= 0; i--) {
      const { b, index } = pending[i];
      let f = null;
      let how = "";
      if (typeof b.at === "number") {
        f = b.at + (b.offset || 0);
        how = `at ${b.at}`;
      } else if (b.on) {
        f = cue(words, b.on, { nth: b.nth, edge: b.edge, offset: b.offset ?? -2 });
        how = `on "${b.on}"`;
        if (f === null) {
          const s = suggest(words, b.on);
          err(`beat ${b.id ?? index}: phrase "${b.on}" not in narration${s ? `. Closest: "${s}"` : ""}`);
        }
      } else if (typeof b.line === "number") {
        f = lines[b.line] ? lines[b.line].startFrame + (b.offset || 0) : null;
        how = `line ${b.line}`;
        if (f === null) err(`beat ${b.id ?? index}: dialogue line ${b.line} does not exist`);
      } else if (b.after) {
        if (!byId.has(b.after)) continue;
        f = byId.get(b.after) + (b.offset || 0);
        how = `after ${b.after}${b.offset ? ` ${b.offset > 0 ? "+" : ""}${b.offset}` : ""}`;
      } else {
        f = b.offset || 0;
        how = "scene start";
      }
      pending.splice(i, 1);
      if (f === null) continue;
      if (b.id) byId.set(b.id, f);
      resolved.push({ b, index, f, how });
    }
  }
  for (const { b, index } of pending) err(`beat ${b.id ?? index}: after "${b.after}" never resolves`);

  resolved.sort((a, b) => a.f - b.f);
  for (const { b, index, f, how } of resolved) {
    const acts = [];
    if (b.show) acts.push(`show ${list(b.show).join(",")}${b.enter ? ` (${b.enter})` : ""}`);
    if (b.hide) acts.push(`hide ${list(b.hide).join(",")}`);
    if (b.sfx) acts.push(`sfx ${list(b.sfx).join(",")}`);
    if (b.camera) acts.push(b.camera === "wide" ? "camera wide" : `camera ${b.camera.focus ?? `${b.camera.x},${b.camera.y}`} x${b.camera.zoom ?? 1.3}${b.camera.hold ? ` hold ${b.camera.hold}` : ""}`);
    if (b.shake) acts.push("shake");
    if (b.impact) acts.push("impact");
    if (b.set) acts.push(`set ${Object.entries(b.set).map(([k, v]) => `${k}=${v}`).join(" ")}`);
    if (b.actor) {
      const st = ["pose", "mood", "look", "legs", "fx", "facing", "hold", "lookAt"].filter((k) => b[k] !== undefined).map((k) => `${k}=${typeof b[k] === "object" ? JSON.stringify(b[k]) : b[k]}`);
      if (typeof b.walkTo === "number") st.push(`walkTo=${b.walkTo}`);
      if (b.hop) st.push("hop");
      acts.push(`${b.actor}: ${st.join(" ")}`);
    }
    console.log(`   f${String(f).padStart(5)} ${t(f)}  ${(b.id ? `[${b.id}] ` : "") + how}`.padEnd(44) + ` → ${acts.join(" | ") || "(no action)"}`);
    if (f >= scene.durationFrames) warn(`beat ${b.id ?? index} at f${f} is after the scene ends (f${scene.durationFrames})`);
    if (elements) {
      for (const tgt of [...list(b.show), ...list(b.hide)]) if (!ids.has(tgt)) err(`beat ${b.id ?? index}: element "${tgt}" not in elements`);
      if (b.actor && !actors.has(b.actor)) err(`beat ${b.id ?? index}: actor "${b.actor}" is not an Actor element`);
      if (b.camera && b.camera.focus && !ids.has(b.camera.focus)) err(`beat ${b.id ?? index}: camera focus "${b.camera.focus}" not in elements`);
    }
    for (const s of list(b.sfx)) if (sfxFiles.size && !sfxFiles.has(s)) err(`beat ${b.id ?? index}: sfx "${s}" has no file in public/sfx`);
  }

  // sfxCues + <key>At
  for (const c of Array.isArray(meta.sfxCues) ? meta.sfxCues : []) {
    const name = typeof c === "string" ? c : c.sfx;
    if (sfxFiles.size && !sfxFiles.has(name)) err(`sfxCue "${name}" has no file in public/sfx`);
    if (typeof c === "object" && c.on && cue(words, c.on, { nth: c.nth }) === null) {
      const s = suggest(words, c.on);
      err(`sfxCue "${name}": phrase "${c.on}" not in narration${s ? `. Closest: "${s}"` : ""}`);
    }
  }
  for (const [k, v] of Object.entries(meta)) {
    if (k.endsWith("At") && typeof v === "string" && cue(words, v) === null) {
      const s = suggest(words, v);
      err(`${k}: phrase "${v}" not in narration${s ? `. Closest: "${s}"` : ""}`);
    }
  }
}

// music bed tracks (storyboard "music" + scene "music"/mood)
if (storyboard.music) {
  const MOOD_MUSIC = { hook: "upbeat", hustle: "upbeat", success: "upbeat", cta: "upbeat", calm: "lofi", wholesome: "lofi", sad: "lofi", tense: "tense", twist: "tense", night: "tense", struggle: "tense", pixel: "chiptune" };
  const cfg = storyboard.music;
  const used = new Set();
  for (const sc of storyboard.scenes || []) {
    if (sc.music === "none" || sc.music === false) continue;
    used.add(typeof sc.music === "string" ? sc.music : MOOD_MUSIC[sc.mood] || cfg.default || "upbeat");
  }
  console.log(`\nmusic: ${[...used].join(", ") || "(none)"}`);
  for (const tr of used) {
    const rel = (cfg.tracks && cfg.tracks[tr]) || `bgm/${tr}.wav`;
    const inManifest = (() => {
      try {
        const m = JSON.parse(fs.readFileSync(path.join(projectDir, "public", "bgm", "bgm.json"), "utf8"));
        return Object.values(m).some((e) => e && e.file === rel && e.seed !== undefined);
      } catch {
        return false;
      }
    })();
    if (!inManifest && !fs.existsSync(path.join(projectDir, "public", rel))) err(`music track "${tr}" missing: public/${rel} (run generate_bgm.py --styles ${tr})`);
  }
}
if (storyboard.autoSfx) {
  for (const s of ["boing", "kaching", "stamp", "thud", "pop", "swish"]) {
    if (sfxFiles.size && !sfxFiles.has(s)) err(`autoSfx needs public/sfx/${s}.wav (run generate_sfx.py --preset stickman-story)`);
  }
}

if (args.includes("--director")) directorChecks();

console.log(`\n${errors ? `✗ ${errors} error(s)` : "✓ all beats resolve"}${warnings ? `, ${warnings} warning(s)` : ""}`);
process.exit(errors ? 1 : 0);

/* ------------------------------------------------------------------------------------------------ */
/* --director: variety checks, so a nightly episode is not a copy of the last one                    */
/* ------------------------------------------------------------------------------------------------ */
function directorChecks() {
  const LOCATIONS = ["warung", "gang", "teras", "pasar", "kos", "kamar"];
  const scenes = storyboard.scenes || [];
  const setOf = (sc) => (sc.chapter ? "chapter" : typeof sc.set === "string" ? sc.set : sc.set && sc.set.type ? sc.set.type : "sky");
  const order = scenes.map(setOf);
  const beats = scenes.flatMap((sc) => sc.beats || []);
  const cams = beats.filter((b) => b.camera && b.camera !== "wide").length;
  const impacts = beats.filter((b) => b.impact).length;
  const distinct = new Set(order.filter((x) => x !== "chapter"));

  console.log(`\ndirector: sets ${order.join(" → ")} | camera beats ${cams} | impact beats ${impacts}`);
  if (distinct.size < 3) err(`director: only ${distinct.size} different set(s); use at least 3`);
  if (!order.some((x) => LOCATIONS.includes(x))) err(`director: no location set; use at least one of ${LOCATIONS.slice(0, 5).join(", ")}`);
  if (cams < 2) err(`director: ${cams} camera beat(s); add at least 2 ("camera": { "focus": "<id>", "zoom": 1.3, "hold": 40 })`);
  if (impacts < 1) err(`director: no impact beat; put "impact": true on the punchline`);

  // previous episode of the same series: <series>-ep<N-1>-*
  const m = path.basename(projectDir).match(/^(.*)-ep(\d+)-/);
  if (m) {
    const root = path.dirname(projectDir);
    const prev = fs.readdirSync(root).find((d) => d.startsWith(`${m[1]}-ep${Number(m[2]) - 1}-`));
    if (prev) {
      try {
        const psb = JSON.parse(fs.readFileSync(path.join(root, prev, "storyboard.json"), "utf8"));
        const porder = (psb.scenes || []).map(setOf);
        console.log(`   previous (${prev}): ${porder.join(" → ")}`);
        if (porder.join(",") === order.join(",")) err(`director: same set order as ${prev}; change it`);
      } catch {
        /* unreadable previous storyboard */
      }
    }
  }

  // dialogue: a scene with lines from 2+ speakers, each an Actor in that scene with a voice
  const voices = storyboard.voices || {};
  const dialogue = scenes.filter((sc) => Array.isArray(sc.lines) && new Set(sc.lines.map((l) => l.speaker || "narrator")).size >= 2);
  if (!dialogue.length) err(`director: no dialogue scene; give one scene "lines" with 2+ cast members (see the series bible)`);
  for (const sc of dialogue) {
    const actorIds = new Set((sc.elements || []).filter((e) => e.type === "Actor" || e.type === "Stickman").map((e) => e.id));
    for (const sp of new Set(sc.lines.map((l) => l.speaker || "narrator"))) {
      if (sp !== "narrator" && !actorIds.has(sp)) err(`director: ${sc.id}: speaker "${sp}" has no Actor with that id in the scene`);
      const hasVoice = voices[sp] || sc.lines.filter((l) => (l.speaker || "narrator") === sp).every((l) => l.voice);
      if (!hasVoice) err(`director: ${sc.id}: speaker "${sp}" has no voice in storyboard "voices"`);
    }
  }
}
