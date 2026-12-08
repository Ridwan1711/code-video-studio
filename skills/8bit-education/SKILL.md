---
name: 8bit-education
description: >-
  End-to-end production skill for viral `8BIT EDUCATION` style scientific &
  botanical pixel-art micro-simulations (1080x1920 9:16 vertical rendered from a
  razor-sharp 360x640 3x integer virtual pixel grid, 30 fps, 900 frames = 30.000s
  seamless infinite loop) driven 100% by procedural 128.0 BPM NES 2A03 chiptune
  music and frame-locked 8-bit micro-SFX mastered to -14.0 LUFS (zero voiceover,
  universal visual storytelling with scalloped Bayer dithering, molecular tokens,
  viewfinder reticles, bevelled mode badges, and leader-line callouts). Use when
  the user asks for an `8BIT EDUCATION` animation, plant/biology/physics pixel
  micro-simulation, or pure chiptune + 8-bit SFX explainer loop.
---

# 8BIT EDUCATION — Pure Pixel-Art Science Micro-Simulation Skill

Create loop-locked, universally understandable scientific & botanical micro-simulations (`1080×1920`, `30 fps`, `30.000s`) where **crisp `360×640` pixel art + molecular badges + leader-line callouts + 128.0 BPM NES chiptune + 50+ frame-accurate 8-bit SFX** explain complex mechanisms without a single word of spoken narration.

---

## 1. Non-Negotiable Format & Loop Invariants

| Parameter | Exact Value | Reason |
| :--- | :--- | :--- |
| **Output Video** | `1080×1920` (`9:16`), `30 fps`, H.264 CRF 18 | Exact **`3×` integer upscale** of `360×640` (`0` subpixel blur, `0` mixels) |
| **Virtual Canvas** | `360×640` (`<PixelStage width={360} height={640} fadeIn={0}>`) | Fine enough for smooth anatomical curves & molecular formulas, chunky enough for authentic 16-bit/8-bit dither texture |
| **Total Duration** | **`900 frames` = `30.000 seconds`** | Matches **`16 bars` of `4/4` @ `128.0 BPM`** (`1,323,000` samples @ `44.1 kHz` with zero sample drift) |
| **Audio Mode** | Pure NES 2A03 Chiptune (`volume 0.62`) + 50–65 timed 8-bit SFX (`volume 0.30–0.50`) | Mastered via two-pass EBU R128 (`master_audio.py`) to **`-14.0 LUFS` / `-1.5 dBTP`** |
| **Infinite Loop Rule** | Frame `899` dissolves via 4×4 Bayer dither back to Frame `0` | Periodic motions MUST divide `900` frames (e.g. `(frame * 0.4) % 360`, `sin((frame / 900) * 2π * k)`) |

> Read [references/visual-and-audio-bible.md](./references/visual-and-audio-bible.md) for the `360×640` safe-zone coordinate map, molecular token catalog, and non-crossing callout layout rules.

---

## 2. Signature 6-Phase Story Structure (`900 Frames`)

1. **Phase 0 — Macro Trigger & Viewfinder Lock (`Frames 0–89`, Badge: `NOW`, Dot `1/5`)**:
   - Macro organism in its natural environment (sky, scalloped dithered clouds/hills, cross-sectioned soil/bog).
   - External trigger occurs (sunlight photons hit leaf, insect lands on trap, raindrop hits seed).
   - Cream-white 4-corner Viewfinder `[   ]` (`drawViewfinder`) snaps in 3 stepped jumps onto the target zone (`reticle_tick` ×2 → `reticle_lock`), followed by a 12-frame `drawBayerCrossfade` dive (`dither_dive`).
2. **Phase 1 — Entry / Sensory Micro-World (`Frames 90–249`, Badge: `>> ROOT` / `MICRO`, Dot `1–2/5`)**:
   - `10×–100×` cross-section showing uptake or sensory trigger (e.g. root hair osmosis, trigger-hair mechanoreceptor & `Ca2+` threshold).
3. **Phase 2 — Transport / Biomechanical Action (`Frames 250–419`, Badge: `>> STEM` / `SLOW`, Dot `2–3/5`)**:
   - Conduit transport or rapid biomechanical actuation (e.g. xylem pump & stomata opening, or `0.1s` turgor shift & snap-buckling).
4. **Phase 3 — Cellular Organelle / Chamber Setup (`Frames 420–569`, Badge: `MICRO` / `>> DAYS`, Dot `3–4/5`)**:
   - Bar 9 (`Frame 450 = 15.00s`) musical Section B drop lands here! Ingredients or digestive enzymes converge inside the core chamber.
5. **Phase 4 — Core Reaction / Synthesis (`Frames 570–729`, Badge: `SLOW` / `>> FEED`, Dot `4/5`)**:
   - High-energy transformation with `impulseShake`, electric arcs (`drawElectricArc`), expanding dotted shockwaves, and hexagonal nutrient crystal synthesis (`GLUCOSE`, `NIT`, `ATP`).
6. **Phase 5 — Macro Payoff & Seamless Bayer Reset (`Frames 730–899`, Badge: `>> GROW` → `NOW`, Dot `5/5` → `1/5`)**:
   - Zoom out to the identical Phase 0 macro camera framing. Show visible growth/blooming/reopening payoff, then `drawBayerCrossfade` (`Frames 858–898`) back into the exact Frame `0` state.

---

## 3. Production Workflow

### Step 1: Scaffold a New `8BIT EDUCATION` Episode

Run [scripts/new_episode.mjs](./scripts/new_episode.mjs) from the repository root:

```powershell
node .agents/skills/8bit-education/scripts/new_episode.mjs `
  --slug "<topic-slug>-8bit" `
  --theme "<botany-major|bog-hunt|mimosa-reflex|storm-minor>"
cd "projects/<topic-slug>-8bit"
npm install --no-audit --no-fund
```

This creates `projects/<topic-slug>-8bit/` pre-wired with:
- `src/kit/` (from `code-video-studio`)
- `src/sim/primitives.ts` (copied from [kit/eduPrimitives.ts](./kit/eduPrimitives.ts))
- `scripts/synth_audio.py` (copied from [scripts/synth_8bit_audio.py](./scripts/synth_8bit_audio.py), wired to `npm run restore-audio`)
- `src/Root.tsx` (`1080×1920`, `30 fps`, `900 frames`) & `src/MainVideo.tsx`

### Step 2: Synthesize Chiptune BGM + 22 Scientific 8-Bit SFX

```powershell
python "projects/<topic-slug>-8bit/scripts/synth_audio.py" --theme "<botany-major|bog-hunt|storm-minor>"
```

Generates `public/audio/bgm_8bit.wav` (`30.000s`, `128.0 BPM` seamless loop) and `22` crisp mono WAV effects in `public/sfx/`.

### Step 3: Author Worlds (`src/sim/worlds.ts`) & Choreography (`src/sim/SimVideo.tsx`)

- Compose worlds strictly with integer coordinates (`Math.round`) using `src/sim/primitives.ts` (`pxDisc`, `pxShadedDisc`, `pxDitherDisc`, `pxRoundedRect`, `drawScallopedBand`, `drawToken`, `drawBlockArrow`, `drawElectricArc`, `drawChargeMeter`, `drawEduHud`, `drawEduCallout`, `drawViewfinder`, `drawBayerCrossfade`).
- Clip interior scalloped bands (`ctx.save(); ctx.beginPath(); ctx.rect(...); ctx.clip(); ... ctx.restore()`) when drawing inside bounded organelles/chambers so double membranes stay unbroken.
- Anchor ~50–65 frame-accurate `<Sfx name="..." at={frame} />` events in `SFX_SCORE`.

### Step 4: Mandatory 6-Phase Visual QA Before Full Render

1. Typecheck: `npm run typecheck`
2. Render 6 preview stills (one per phase):
   ```powershell
   npx remotion still src/index.ts MainVideo out/qa_01.png --frame=64
   npx remotion still src/index.ts MainVideo out/qa_02.png --frame=175
   npx remotion still src/index.ts MainVideo out/qa_03.png --frame=340
   npx remotion still src/index.ts MainVideo out/qa_04.png --frame=500
   npx remotion still src/index.ts MainVideo out/qa_05.png --frame=660
   npx remotion still src/index.ts MainVideo out/qa_06.png --frame=810
   ```
3. Inspect every PNG with `read_file`: verify **zero crossed leader lines**, **zero callout anchors covering token text**, **unbroken organelle borders**, and **clean HUD clearance (`y >= 88`)**. Fix any overlap and re-check the still before full render.

### Step 5: Full Render & `-14 LUFS` Mastering

```powershell
npm run render
npm run master
ffprobe -v quiet -print_format json -show_format -show_streams "out/<topic-slug>-8bit_master.mp4"
```

Deliver `out/<topic-slug>-8bit_master.mp4` and inspect it with `read_file` to verify smooth visual transitions and audio balance.
