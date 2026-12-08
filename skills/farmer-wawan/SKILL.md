---
name: farmer-wawan
description: >-
  End-to-end production skill for Farmer Wawan (@FarmerWawan) — global,
  kid-friendly, scientifically accurate agriculture & plant-science explainers
  in cozy 16-bit farm-sim Pixel-Art Micro-Simulation (code-video-studio preset
  pixel-sim, 65–75s TikTok Creator Rewards + YouTube Shorts format with
  1× -> 10× -> 100× Multi-Level Microscope Zoom) using ElevenLabs Denas voice
  (arwfiAiEfIHHZCwcYYx2, S2 key group).
---

# Farmer Wawan (`@FarmerWawan`) — 16-Bit Pixel-Art Science Production Skill

Produce high-retention, scientifically accurate (every claim sourced, contested ones hedged), kid-friendly agriculture & plant-science videos for **Farmer Wawan (`@FarmerWawan`)** optimized simultaneously for **TikTok Creator Rewards (>60s)**, **YouTube Shorts**, and **Instagram Reels**:
1. **Visual Identity**: **cozy 16-bit farm-sim Pixel-Art Micro-Simulation (`pixel-sim`)** (`1080×1920` 9:16 vertical, `180×320` crisp 6× nearest-neighbor pixel grid, `30 fps`).
2. **Voiceover**: **ElevenLabs Denas (`arwfiAiEfIHHZCwcYYx2`)**, env key group `S2` (`EleventLAB_API_KEY_S2_1`).
3. **Target Duration**: **63–75 seconds** (~150–175 spoken English words across 7 scenes — always strictly `> 60.0s` for TikTok monetization!).
4. **Content Mix**: **80% Mind-Blowing Plant & Farm Science (ELI5)** + **20% Mini Farm Tip / Kid Backyard Takeaway**.

> Read [references/persona-and-style.md](./references/persona-and-style.md) for Farmer Wawan's persona, palette, and pixel sprite specs, and [pixel/README.md](./pixel/README.md) for the storyboard `pixel` schema. The 3D Blender/Meshy scripts in `scripts/` (`pack_character.py`, `pack_props.py`, `inject_animations.py`, `assemble_farm_scene.py`, `render_blender.py`, `blender_npr_lib.py`) are **DRAFT, parked since 2026-12-06**: do not use them for episodes unless the owner reactivates 3D mode (see [scripts/README.md](./scripts/README.md)).

---

## 1. Fixed Channel Config

| Setting | Value |
| :--- | :--- |
| **Channel Name** | `Farmer Wawan` |
| **Handle** | `@FarmerWawan` |
| **Language** | Simple English (CEFR A2–B1, kid-friendly + scientifically accurate) |
| **Visual Preset** | `pixel-sim` (`1080×1920`, `180×320` virtual pixel grid = exact 6×, `30 fps`) |
| **Target Duration** | **63–75 seconds** (`> 60s` for TikTok Creator Rewards + YT Shorts) |
| **TTS Provider** | `elevenlabs` |
| **Voice ID (Denas)** | `arwfiAiEfIHHZCwcYYx2` |
| **Key Group** | `S2` (`EleventLAB_API_KEY_S2_1` in `.env`) |
| **BGM** | `chiptune` + `upbeat` (8-bit retro groove) + 8-bit SFX (`blip_8bit`, `alert_8bit`, `whoosh`, `pop`, `heal_chime`) |

---

## 2. Signature 7-Scene Multi-Zoom Structure (`1× → 10× → 100×`)

Every episode follows the microscope progression. The zoom badge (top-left) always shows world base × camera zoom,
so viewers feel the dive. Reference episode: `projects/wawan-ep1-pixel` (its `storyboard.json` is the template).

| # | Shot | `pixel` block pattern |
| :- | :- | :- |
| 1 | **Hook (1× FARM)**: Wawan on his farm asks a mind-blowing question. | `world: "farm"`, poses/faces/emotes on key words, a teaser (`opts.teaserOn`) that hints at the answer. |
| 2 | **"Let's zoom under the dirt!" (1× → 10×)** | `dive: { from: "farm", target: "boots", on: "zoom", pose: "point" }` into the 10× world. |
| 3 | **Core mechanism (10×)** | Same world as scene 2 (no transition = continuity), leaders on the words they name. |
| 4 | **Deep zoom (10× → 100×)** | `dive` from the 10× world into the 100× world, `exit: "mosaic"`. |
| 5 | **Plot twist #1** | `enter: "mosaic"`, `pullOut` from 100× back to 10×. |
| 6 | **Plot twist #2: action** | `shake` on impact words only, alarm leaders, emotes. |
| 7 | **Farm tip + outro (10× → 1×)** | `world: "farm"`, `pullOut: { target: "boots" }`, `loopOut: true`, ends on *"Stay curious, keep growing!"* |

---

## 3. Science Check (mandatory, before TTS)

The channel promises *scientifically accurate*. Every scene gets a `science` list:

```json
"science": [{ "claim": "Attacked plants can warn neighbours through a fungal network",
              "status": "emerging (lab only)",
              "source": "Song et al. (2010) PLoS ONE; Babikova et al. (2013) Ecology Letters" }]
```

- `solid`: textbook fact. Say it plainly.
- `emerging`: real studies, few of them, or only in the lab. Say where it was seen (*"in lab tests"*, *"can"*).
- `contested`: scientists disagree. The narration MUST hedge (*"some scientists think"*, *"researchers are still testing it"*).
  Example: mother trees feeding seedlings (Simard 1997 vs the Karst et al. 2023 review).
- Never invent a number. Cite a real paper or textbook you are sure of, or drop the claim.

`check_wawan.mjs` fails a contested claim without hedge words and warns on an unhedged emerging one.

---

## 4. End-to-End Production Workflow

### Phase 1: New episode (pixel-sim + Wawan pack)

```powershell
node .agents/skills/farmer-wawan/scripts/new_episode.mjs --slug "wawan-ep<N>-<topic>"
cd "projects/wawan-ep<N>-<topic>"; npm install
```

This scaffolds a 1080×1920 pixel-sim project, copies the Wawan pack to `src/wawan/` (sprites, worlds, palette,
`WawanScene`) and writes a 7-scene storyboard template. MainVideo renders every scene with `<WawanScene>`:
**no scene code**. Captions are off: the RPG dialog box with Wawan's talking portrait carries the narration.

### Phase 2: Storyboard (`storyboard.json`)

Per scene: `narration` (simple English, CEFR A2–B1), `science`, `sfxCues`, and a `pixel` block. 7 scenes,
about 1,250–1,350 narration characters (≈ 65–72 s). Full `pixel` schema, worlds and anchors:
[pixel/README.md](./pixel/README.md). Keys you will use most:

- `world` + `opts` (`"<x>On": "phrase"` becomes a frame, e.g. `shieldOn`, `teaserOn`)
- `dive` / `pullOut` (camera), `enter` / `exit` (`"mosaic"` between different worlds)
- `poses`, `faces`, `titles`, `leaders` (`anchor` + `dir` or `to`), `emotes`, `shake`, `loopOut`
- Timing on everything: `{ "on": "phrase", "offset": 6 }` or `{ "at": "settle" | "swap" | "end" | frame }`

**New topic, new world?** Register it in the episode's `src/scenes/worlds.ts` with `registerWorld(name, { base,
anchors, draw })` (see the built-ins in `src/wawan/worlds.ts`: ambient motion on `s.t`, timed events on `s.local`/`s.f`).
Draw with any colors: the WAWAN-64 palette lock snaps them. Reusable worlds belong in the pack (`pixel/worlds.ts`).

### Phase 3: Denas TTS + 8-Bit SFX + BGM

```powershell
python .agents/skills/code-video-studio/scripts/generate_tts.py `
  --storyboard "projects/wawan-ep<N>-<topic>/storyboard.json" `
  --provider elevenlabs --voice "arwfiAiEfIHHZCwcYYx2" `
  --out-dir "projects/wawan-ep<N>-<topic>/public/audio" --fps 30 --reuse

python .agents/skills/code-video-studio/scripts/generate_sfx.py --out-dir "projects/wawan-ep<N>-<topic>/public/sfx" --preset "all"
python .agents/skills/code-video-studio/scripts/generate_bgm.py --out-dir "projects/wawan-ep<N>-<topic>/public/bgm" --style "chiptune" --seed 42
python .agents/skills/code-video-studio/scripts/generate_bgm.py --out-dir "projects/wawan-ep<N>-<topic>/public/bgm" --style "upbeat" --seed 42
```

`--reuse` keeps the audio of scenes whose narration did not change, so fixing one line costs one scene of
ElevenLabs credits. `totalDurationSec` must be **> 61 s**.

### Phase 4: Validate

```powershell
node .agents/skills/farmer-wawan/scripts/check_wawan.mjs --project "projects/wawan-ep<N>-<topic>"
node .agents/skills/code-video-studio/scripts/check_beats.mjs --project "projects/wawan-ep<N>-<topic>"
```

### Phase 5: Render, master, look

```powershell
cd "projects/wawan-ep<N>-<topic>"
npm run typecheck
npm run render
npm run master
```

Render 3 stills (`npx remotion still src/index.ts MainVideo out/s.png --frame=<n>`): the hook, a dive, the outro.
Check that labels do not cover the subject and that nothing sits in the app UI zones (kit README §8).

---

## 5. Look & Motion Rules (enforced by the pack)

- 180×320 virtual grid, exact 6× at 1080×1920. Never CSS-scale the stage; zoom = integer camera steps.
- Built-in 5×7 bitmap font only. WAWAN-64 palette lock on every world pixel (`"pixelPalette": false` to opt out).
- Signature dive: reticle lock-on → 1× → 2× → 5× → 10× with rising blips → mosaic world swap.
- Wawan is always on screen (field sprite or dialog portrait): lip-sync from the voice level, blinks, faces.
- Emotes (`! ? ♥ … !! +`) on key words with a soft pop; leaders appear on the word they name.
- Shake only on impact words. World changes cut through mosaic; same-world scenes cut with no transition.
- Organic hyphae that grow and branch, tapered roots, cluster canopies, ambient particles in every world.
- The last scene ends with `loopOut` so the video loops into frame 0 (rewatch rate).

## 6. Files

| Path | What |
| :- | :- |
| `pixel/` | The Wawan pack (copied to `src/wawan/`): `sprites.ts`, `art.ts`, `worlds.ts`, `palette.ts`, `WawanScene.tsx`, README |
| `templates/storyboard.template.json` | 7-scene starter with every `pixel` pattern |
| `scripts/new_episode.mjs` | Scaffold + pack + template |
| `scripts/sync_pack.mjs` | Re-copy the pack into an episode (`--dry-run` first) |
| `scripts/check_wawan.mjs` | Validator (worlds, anchors, phrases, SFX, science hedging, duration) |
| `references/persona-and-style.md` | Persona, voice, pixel style bible |
| `scripts/*.py` (Blender) | 3D mode, **DRAFT, parked** (see `scripts/README.md`) |
