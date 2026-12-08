# Style Blueprint: 3D Ink & Watercolor Storybook (`blender-watercolor`)

> **STATUS: DRAFT, parked since 2026-12-06.** The owner is not using or developing the 3D Blender mode for now. Do not pick `blender-watercolor` or render Blender clips for any episode, and do not use it in the factory, unless the owner reactivates 3D mode. Notes: [farmer-wawan/scripts/README.md](../../farmer-wawan/scripts/README.md).

> **Reference DNA**: Hand-inked botanical watercolor storybook rendered in 3D via **Blender 4.5 CLI (EEVEE Next NPR)** and composited in Remotion (`WatercolorStage`). Built for **Farmer Wawan (`@FarmerWawan`)**.

---

## 1. Pipeline Architecture

1. **Audio-First TTS (`generate_tts.py`)**: Synthesize narration with ElevenLabs (`voice: bLVjZH2LIDr1ybKr6Fwk`, `--key-group S2` → `EleventLAB_API_KEY_S2_1`). Produces `public/audio/scene_XX.mp3` and `public/audio/timeline.json` with per-frame `envelope` and word timings.
2. **Blender 4.5 NPR Render (`farmer-wawan/scripts/render_blender.py`)**: Reads `storyboard.json` + `timeline.json` and renders 3D Ink & Watercolor clips (`public/blender/scene_XX.mp4`) at exact frame counts with audio-driven lip-sync, eye blinks, hand gestures, and camera choreography.
3. **Remotion Composite (`WatercolorStage`)**: Layers the Blender footage under a cold-press watercolor paper grain (`mixBlendMode: multiply`), sunlit vignette, hand-inked parchment callout banners (`#FBF6E9` + `#221A14` ink border), word-synced karaoke captions, SFX, and upbeat acoustic BGM.

## 2. Default Format & Look

- **Resolution**: `1080×1920` (9:16 Shorts) or `1920×1080` (16:9 YouTube), `30 fps`.
- **Sets (`blenderSet`)**:
  - `"farm"` — Farmer Wawan in straw hat & plaid shirt, tropical garden beds, rustic bamboo *saung* hut.
  - `"underground"` — 3D soil cutaway with tree roots, glowing mycorrhizal "Wood Wide Web" filaments, and animated signal pulses.
- **Poses (`pose`)**: `"hold_greens"` (default), `"explain"`, `"idle"`.

## 3. Kit Mapping

Use `WatercolorStage` from `src/kit` as the root of every scene, reading `meta.callouts?.[0]` for the top field-note banner. `StoryVideo` handles voice, SFX, BGM, transitions, and karaoke captions automatically.
