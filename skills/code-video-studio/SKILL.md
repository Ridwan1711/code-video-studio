---
name: code-video-studio
description: >-
  End-to-end Full-Code AI Video Production Studio with model-agnostic TTS narration,
  word-level synced captions, procedural SFX, and modular visual style presets
  (Pixel-Art Micro-Simulation, Low-Poly 3D Isometric Diorama, and 2D Vector Stickman
  Storytelling). Use when the user asks to create, script, animate, or render a
  programmatic/code-based explainer video, Shorts/Reels, or YouTube animation.
---

# Code Video Studio (Full-Code AI Video + Model-Agnostic TTS)

Produce deterministic, broadcast-ready animated videos 100% in code (Remotion + React + Canvas 2D / SVG / Three.js) synchronized to **any TTS model** with frame-accurate word timestamps, karaoke captions, and procedural sound effects.

> **Studio-Kit first.** Every project ships with `src/kit/`, a shared library of characters (IK-rigged `Stickman` with poses, moods, outfits and lip-sync), props, cards, HUD, captions, camera, transitions, audio helpers and the pixel engine. **Read [kit/README.md](./kit/README.md) before writing scene code** and compose scenes from it. Do not redraw components that already exist.

---

## Available Visual Styles

Choose a visual preset based on the user's topic and aspect ratio, then **read its style blueprint** before writing any scene code:

| Preset ID | Visual Style | Default Aspect | Best For | Blueprint |
| :--- | :--- | :--- | :--- | :--- |
| `pixel-sim` | **Pixel-Art Micro-Simulation (8-Bit)** | `9:16` (1080×1920 or 720×1280) | Biology, medical, physics, "what happens inside your body" loopable Shorts | [style-pixel-sim.md](./references/style-pixel-sim.md) |
| `lowpoly-diorama` | **Low-Poly 3D Isometric Diorama** | `9:16` (1080×1920) | Science facts, everyday myths, cozy floating hex-island explainers | [style-lowpoly-diorama.md](./references/style-lowpoly-diorama.md) |
| `stickman-story` | **2D Vector Stickman & Data Story** | `16:9` (1920×1080) or `9:16` | Personal finance, life comparisons, storytelling with live HUD counters & charts | [style-2d-stickman-story.md](./references/style-2d-stickman-story.md) |
| `storybook-watercolor` | **2D Ink & Watercolor Storybook (Pure SVG)** | `9:16` (1080×1920) or `16:9` | Farmer Wawan (`@FarmerWawan`) botanical science & nature explainers using rigged `<FarmerWawan />` SVG puppet | [style-blender-watercolor.md](./references/style-blender-watercolor.md) |
| `code-cast` | **Developer Tutorial Screencast (Code + Terminal + Live Preview)** | `16:9` (1920×1080) | Programming tutorials (Code to Video series): animated editor, terminal, preview pane, flow diagrams, host cam | [style-code-cast.md](./references/style-code-cast.md) |
| `paper-cutout` | **Stop-Motion Cut Paper (Torn Shapes + Split-Pin Puppets)** | `9:16` (1080×1920) or `16:9` | Folk tales, kids' stories, history and culture, cozy narrated Shorts | [style-paper-cutout.md](./references/style-paper-cutout.md) |
| `whiteboard-doodle` | **Whiteboard Marker Explainer (Draw-On Doodles + Handwriting)** | `16:9` (1920×1080) or `9:16` | Concept explainers, finance/math, how-it-works lessons drawn as the voice speaks | [style-whiteboard-doodle.md](./references/style-whiteboard-doodle.md) |
| `kinetic-type` | **Kinetic Typography (Words Land on the Voice)** | `9:16` (1080×1920) or `16:9` | Shorts hooks, fakta/mitos verdicts, quotes, punchy recaps, intros | [style-kinetic-type.md](./references/style-kinetic-type.md) |
| `anime-cel` | **2D Anime Cel-Shaded (Original Characters, Lip Flap, Manga FX)** | `9:16` (1080×1920) or `16:9` | Budi-style comedy, dialogue drama, reaction bits, podcast-style conversations | [style-anime-cel.md](./references/style-anime-cel.md) |

> To add a new visual style later, add a new `references/style-<id>.md` blueprint and register its template in `scripts/scaffold_project.mjs`.

---

## End-to-End Production Workflow

Follow these 6 phases in order. Do not skip audio-first timing—**voice duration drives scene frames**, never the other way around.

### Phase 1: Brief & Storyboard (`storyboard.json`)

1. Confirm with the user (or infer from prompt):
   - **Topic & Language** (e.g., Indonesian, English)
   - **Visual Style** (`pixel-sim`, `lowpoly-diorama`, `stickman-story`, or custom hybrid)
   - **Aspect Ratio & Target Duration** (`9:16` Shorts 25–90s, or `16:9` YouTube 2–5m)
   - **TTS Engine & Voice** (default: `edge-tts` if no API key/provider specified; see [tts-providers.md](./references/tts-providers.md))
2. Write a tight, punchy script split into numbered **Scenes** (`scene_01`, `scene_02`, ...):
   - Hook in the first 2–3 seconds.
   - Keep sentences short and visual—every 2–4 seconds must have a visual change (camera cut, prop pop-in, counter update, particle burst, or callout).
   - For `pixel-sim`, narration is optional (can be pure chiptune + SFX + leader-line labels, or voiced).
3. Save `storyboard.json` inside `projects/<slug>/storyboard.json` with:
   - `title`, `style`, `fps` (default `30`), `width`, `height`, `ttsProvider`, `voice`
   - `scenes[]`: `{ id, narration, visualBeat, callouts[], sfxCues[], mood }`
   - **Director mode (preferred for stickman-story):** describe the scene's visuals as data:
     `set`, `banner`, `elements[]` (characters + props with positions) and `beats[]`
     (what happens ON which spoken phrase: show/hide, actor pose/mood/look/walkTo/hop, camera, shake, sfx, HUD `set`).
     Scenes written this way render with no TSX. Full reference: [kit/README.md §0](./kit/README.md).
   - **Dialogue:** instead of `narration`, give `lines: [{ "speaker": "budi", "text": "..." }]` and a root
     `voices: { "narrator": "...", "budi": "..." }`. Each speaker gets their own voice, and each Actor's mouth moves
     only on its own lines. Use root `speakerColors` for caption colors.
   - Persistent HUD (saldo / hari): root `hud` + beats with `"set": { "saldo": 20 }`.
   - Finish (recommended for stickman-story): root `"autoSfx": true`, `"music": { "default": "upbeat" }` and
     `"look": { "depth": true, "drift": 1, "grain": 0.05, "vignette": 0.22 }`. Add `"impact": true` on punchline
     beats (manga speed lines + flash) and a closing `{ "on": "<last word>", "edge": "end", "sfx": "rimshot" }` for jokes.
   - Anchor every beat to a phrase that is literally in the narration (`"on": "dua puluh juta"`). Write numbers in the
     narration the way the voice says them ("dua puluh juta", not "20 juta") so beats can find them.

### Phase 2: Scaffold the Project

Run the project scaffolder to create a clean Remotion workspace in `projects/<slug>/`. It also copies the Studio-Kit into `src/kit/` and generates a timeline-driven `MainVideo.tsx` (voice, SFX cues, captions and scene transitions are already wired) plus a `src/scenes/index.ts` registry:

```powershell
node .agents/skills/code-video-studio/scripts/scaffold_project.mjs `
  --slug "<project-slug>" `
  --style "<pixel-sim|lowpoly-diorama|stickman-story>" `
  --out "projects"
```

Then install dependencies inside `projects/<slug>/`:

```powershell
cd projects/<slug>
npm install
```

### Phase 3: Model-Agnostic TTS + Word Timestamps

> **Before generating TTS**, run the anti-slop linter and fix the script: `python3 -I .agents/skills/anti-slop/scripts/slop_check.py projects/<slug>` (see [anti-slop](../anti-slop/SKILL.md)). TTS credits are spent per run.

Generate per-scene (or full-script) voiceover audio and exact word-level timestamps using [generate_tts.py](./scripts/generate_tts.py). Read [tts-providers.md](./references/tts-providers.md) for provider flags (`edge`, `openai`, `elevenlabs`, `gemini`, `custom`).

Example (zero-cost local default via `edge-tts`):

```powershell
python .agents/skills/code-video-studio/scripts/generate_tts.py `
  --storyboard "projects/<slug>/storyboard.json" `
  --provider edge `
  --voice "id-ID-ArdiNeural" `
  --out-dir "projects/<slug>/public/audio" `
  --fps 30
```

Add `--reuse` when you re-run TTS after editing a few lines: scenes whose narration, voice and provider are
unchanged keep their audio (no paid credits spent on them); only the edited scenes are synthesized again.

This produces:
- `public/audio/scene_01.mp3`, `scene_02.mp3`, ...
- `public/audio/timeline.json` containing exact `durationSec`, `durationFrames`, `startFrame`, and word-level `words: [{ text, startFrame, endFrame }]` for every scene.
- After synthesis, [analyze_audio.py](./scripts/analyze_audio.py) runs on its own. It adds a per-frame lip-sync `envelope` and
  **re-times estimated word timings** (Gemini/OpenAI/custom) to the real pauses in the audio (mean error ~2.3 frames
  vs 9–18 before). Dialogue scenes also get `lines` and per-word `speaker`. Skip it with `--no-analyze`, or run it
  again by hand after replacing audio.

> **Golden Rule**: All Remotion `<Sequence from={...} durationInFrames={...}>` timings MUST read from `timeline.json` so narration and animation never drift out of sync.

### Phase 4: Procedural SFX & Music

Generate crisp, copyright-free SFX with [generate_sfx.py](./scripts/generate_sfx.py). The `stickman-story` preset includes the comedy pack (kaching, boing, rimshot "ba-dum-tss", sad_trombone, scratch, slide_up, stamp, swish, drumroll):

```powershell
python .agents/skills/code-video-studio/scripts/generate_sfx.py `
  --out-dir "projects/<slug>/public/sfx" `
  --preset "<pixel-sim|lowpoly-diorama|stickman-story|comedy|all>"
```

Generate loopable, copyright-free background music with [generate_bgm.py](./scripts/generate_bgm.py) (styles: `upbeat`, `lofi`, `tense`, `chiptune`; same `--seed` = same music):

```powershell
python .agents/skills/code-video-studio/scripts/generate_bgm.py `
  --out-dir "projects/<slug>/public/bgm" --styles upbeat,lofi,tense --seed 7
```

Turn it on with storyboard root `"music": { "default": "upbeat" }`. Each scene picks a track from its `mood`
(hook/hustle/success/cta → upbeat, calm/wholesome/sad → lofi, tense/twist/night/struggle → tense), or set it
directly with scene `"music": "tense" | "none"`. Tracks crossfade between scenes and duck under narration on their own.
`"none"` cuts the music instantly, which works well for a comedy stinger with `scratch`. Your own tracks:
`"music": { "tracks": { "upbeat": "bgm/my-song.mp3" } }`.
`"autoSfx": true` adds sounds on its own (stamp for stickers, kaching for money, boing for hops, thud for drops,
kaching when a `set` value rises). Use `"sfx": []` on a beat to keep it silent.
See [audio-sfx-recipes.md](./references/audio-sfx-recipes.md).

**Generated WAVs are not in git.** Both generators are deterministic and write a manifest (`public/bgm/bgm.json`,
`public/sfx/sfx.json`), and git keeps only those. After `git pull` brings in a factory episode, or on a fresh clone,
rebuild them byte-for-byte before studio/render (new projects do this on their own in `npm run studio|render|still`):

```powershell
python .agents/skills/code-video-studio/scripts/restore_audio.py --all
```

Your own music or SFX must not be `.wav` inside `public/bgm/` or `public/sfx/`, or git skips it: use `.mp3`, or
force it in with `git add -f`.

### Phase 5: Author Scenes with the Studio-Kit

1. Read the selected style blueprint in `references/style-<id>.md` **and** [kit/README.md](./kit/README.md) (component catalog).
2. **First choice: director mode.** Scenes with `elements` + `beats` in the storyboard render on their own (AutoScene). Only write TSX when a scene needs custom visuals the kit does not have. Then add one component in `projects/<slug>/src/scenes/` and register it in `src/scenes/index.ts` (`scene_02: Scene02Gembel`). Registered TSX wins over director mode for that scene. `MainVideo.tsx` (`<StoryVideo>`) already handles voice, SFX, beats, captions, HUD and transitions. Scenes only draw visuals.
3. Compose from kit parts: `<Stage>` + backgrounds (`Room`, `Street`, `Sunburst`...) + `<Stickman look pose mood talking="auto">` + props/cards (`Sticker`, `InfoCard`, `Signboard`, `Burst`...) + `<Camera>` + HTML HUD (`TopBanner`, `HudCorner`). Pixel-sim uses `<PixelStage draw>` + engine helpers + `PixelPanel` / `LeaderCallout`.
4. **Sync visuals to the words, not to guessed frame numbers**: `const cue = useCue(); <Sticker at={cue("dua puluh juta")} />`, `<Sfx name="ding" at={cue("approved")} />`, `look={frame < cue("agensi") ? "rags" : "boss"}`. Storyboard `sfxCues` can be `{ "sfx": "ding", "on": "<phrase>" }`, and persistent HUD values can change on a phrase with `<key>At` (see `storyValue`).
5. Determinism rules still apply: no `Math.random()` (use `rand(key)` / `random(seed)`), no CSS transitions or `requestAnimationFrame`. Every motion is a pure function of `frame`.
   Action beats (a jump, kick, strike, landing, reveal) follow [directed-motion](../directed-motion/SKILL.md): anticipation, hit-stop, impact frame, camera push, follow-through, loop check.
6. Missing a component? Add a **generic** version to `.agents/skills/code-video-studio/kit/`, export it from `kit/index.ts`, check it in `projects/_kit-showcase`, then run `npm run sync-kit` in the project. Never edit `src/kit/` inside a project directly.

### Phase 6: Visual QA & Render

0. **Validate beats** (fast, no rendering). Fix every ✗ before you render:
   ```powershell
   node .agents/skills/code-video-studio/scripts/check_beats.mjs --project projects/<slug>
   ```
   It prints each beat with its frame/time and flags phrases missing from the narration (with the closest match),
   unknown element/actor ids and missing SFX files. Add `--director` for series episodes: it also wants 3+ sets
   incl. a location set, a set order unlike the previous episode, 2+ camera beats, an impact beat and a dialogue scene.
1. **Preview / Frame-Check** key frames before full render to catch clipping, text overflow, or bad framing:
   ```powershell
   npx remotion still src/index.ts MainVideo out/preview_01.png --frame=45
   npx remotion still src/index.ts MainVideo out/preview_mid.png --frame=300
   ```
   Inspect the rendered PNGs with `read_file` to verify layout, typography, and contrast.
2. **Render Final MP4**:
   ```powershell
   npx remotion render src/index.ts MainVideo out/<slug>.mp4 --codec=h264 --crf=18 --pixel-format=yuv420p
   ```
   For `lowpoly-diorama` (Three.js / WebGL), add `--gl=angle` (or `--gl=swiftshader` if headless without GPU).
3. **Master the loudness** to -14 LUFS / -1.5 dBTP (YouTube, Shorts, Reels, TikTok). This is two-pass and copies the video stream:
   ```powershell
   python .agents/skills/code-video-studio/scripts/master_audio.py --in out/<slug>.mp4
   ```
   (`npm run master` in the project.) Deliver `out/<slug>_master.mp4`.
4. **Verify Output** with `ffprobe` (check duration, video/audio streams, resolution, and file size) and report the output path to the user.

### Phase 7: Publish to Postiz (YouTube + TikTok in one go)

**Publish only when the user asks you to.** Posting goes out to their real channels.
Two tools talk to the same self-hosted Postiz, with the same environment variables
(`POSTIZ_API_URL=https://<postiz-host>/api`, `POSTIZ_API_KEY`; set in the Windows user environment, or the repo-root `.env`):

| Job | Tool |
| :--- | :--- |
| Publish an episode (upload + one post per channel, from `storyboard.json`) | [publish_postiz.py](./scripts/publish_postiz.py) (the factory uses this too) |
| Everything else: list/edit/delete posts, reschedule, analytics, other platforms | the `postiz` CLI, see the `postiz` skill (`.agents/skills/postiz/SKILL.md`) |

[publish_postiz.py](./scripts/publish_postiz.py) uploads the video once and creates one post per channel.
**Several series share this Postiz** (Budi, Farmer Wawan), so always pick the channels: storyboard `publish.channels`
or `--channels`. Without them it posts to every YouTube + TikTok channel. The factory takes them from `factory/channels.json`.

```powershell
python .agents/skills/code-video-studio/scripts/publish_postiz.py --list
python .agents/skills/code-video-studio/scripts/publish_postiz.py --project projects/<slug> --when draft --dry-run
python .agents/skills/code-video-studio/scripts/publish_postiz.py --project projects/<slug> --when now
python .agents/skills/code-video-studio/scripts/publish_postiz.py --project projects/<slug> --when "2026-12-06 19:00"
```

- `--when` is required. Use `now`, `draft` (saved in the Postiz calendar only) or local WIB time `YYYY-MM-DD HH:MM`.
- The script picks `out/<slug>_master.mp4`, or the newest `out/*.mp4`. Override it with `--video`.
- Text comes from `storyboard.json`: `title`, plus an optional `"publish": { "title", "caption", "hashtags": [...], "youtubePrivacy", "tiktokMode", "channels": [...], "coverFrame", "youtubeThumbnail" }`.
- Cover: `coverFrame` makes that frame the first frame of the render (TikTok's default cover; the TikTok API takes no
  cover in inbox mode). `"youtubeThumbnail": true` (or `--yt-thumbnail`) also uploads `out/cover.jpg` as the YouTube
  thumbnail. It is opt-in: custom thumbnails need a phone-verified YouTube channel, and the file must be under 2 MB.
  Flags (`--title --caption --hashtags --channels --youtube-privacy --tiktok-mode`) override it.
- The TikTok app is an unaudited Sandbox, so the default `tiktokMode` is `upload`. The video then lands in the TikTok app inbox, and the
  owner publishes it by hand within 24 h. `direct` posts only as SELF_ONLY, to a private account.
- The Public API is rate-limited (about 30 requests per hour). One publish uses 3 requests.

---

## References & Scripts Index

- **Style Blueprints**:
  - [Pixel-Art Micro-Simulation](./references/style-pixel-sim.md)
  - [Low-Poly 3D Isometric Diorama](./references/style-lowpoly-diorama.md)
  - [2D Vector Stickman & Data Story](./references/style-2d-stickman-story.md)
- **Audio & TTS**:
  - [Model-Agnostic TTS Providers](./references/tts-providers.md)
  - [Procedural SFX & Mixing Recipes](./references/audio-sfx-recipes.md)
- **Studio-Kit**:
  - [kit/README.md](./kit/README.md): component catalog and API (read before writing scenes)
  - Visual gallery: `projects/_kit-showcase` (`npx remotion studio src/index.ts`)
- **Executable Scripts**:
  - [generate_tts.py](./scripts/generate_tts.py)
  - [generate_sfx.py](./scripts/generate_sfx.py)
  - [scaffold_project.mjs](./scripts/scaffold_project.mjs): new project with the kit included
  - [sync_kit.mjs](./scripts/sync_kit.mjs): pull kit updates into an existing project (`--project projects/<slug> [--dry-run]`)
  - [analyze_audio.py](./scripts/analyze_audio.py): lip-sync envelope + word re-timing (runs automatically after TTS)
  - [check_beats.mjs](./scripts/check_beats.mjs): validate storyboard beats against the narration before rendering
  - [generate_bgm.py](./scripts/generate_bgm.py): procedural loopable music (upbeat / lofi / tense / chiptune)
  - [master_audio.py](./scripts/master_audio.py): two-pass loudness mastering to -14 LUFS
  - [restore_audio.py](./scripts/restore_audio.py): rebuild the generated music + SFX that git does not keep (`--all`, `--check`)
  - [publish_postiz.py](./scripts/publish_postiz.py): one upload, posted to all YouTube + TikTok channels via Postiz
- **Example project**: `projects/demo-dialog-bank`. Everything in `storyboard.json` (dialogue, beats, HUD, chapter card), no scene TSX.
