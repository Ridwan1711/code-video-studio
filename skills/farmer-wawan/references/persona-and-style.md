# Farmer Wawan — Persona & Pixel Style Bible

> The 3D watercolor spec that used to live here belongs to the parked Blender mode; see
> `references/../scripts/README.md` and `code-video-studio/references/style-blender-watercolor.md`.
> Everything below is the live style: cozy 16-bit farm-sim pixel art (original art, drawn in code).

## 1. Persona

- **Name**: Farmer Wawan (`@FarmerWawan`). The friendly genius farmer: a village farmer who thinks like a scientist.
- **Audience**: kids 6–12 worldwide, their families and teachers, curious adults.
- **Voice**: ElevenLabs Denas (`arwfiAiEfIHHZCwcYYx2`, key group `S2`). Simple English (CEFR A2–B1), short sentences.
- **Tone**: warm, upbeat, curious, gently funny, never condescending. Wonder first, then the why.
- **Honesty**: he says what scientists know and says it plainly when they are still testing something
  ("Some scientists think…", "In lab tests…", "Researchers are still testing it!"). Kids learn that science is a
  process. Every claim has a source in the storyboard `science` list (SKILL.md §3).
- **Catchphrases**:
  - Hook: *"Hold on, little sprout!"* / *"Wait—did you know…?"*
  - Dive cue: *"Let's zoom under the dirt!"* / *"Let's zoom in one hundred times!"*
  - Outro: *"Stay curious, keep growing!"*

## 2. Wawan sprites (`pixel/sprites.ts`)

| Sprite | Size | Notes |
| :- | :- | :- |
| Field sprite | ~28×46 sprite px, drawn at 2× (56×92 virtual px) | Feet at (90, 204) in the farm world. 1-sprite-px dark outline (`#221A14`). |
| Dialog portrait | 32×33 px, 1× | Head and shoulders in the portrait window of the dialog box. |

- **Silhouette**: wide woven straw hat (crown `#DFC07A`, brim `#C9A55C`, band `#5C4223`), dark hair with bangs,
  warm sunlit skin (`#E6AF84` / shade `#D29266`), rosy cheeks, big friendly grin.
- **Clothes**: grey-taupe plaid flannel (`#B2A290` with `#6E655C` / `#7D7368` lines) over an olive undershirt
  (`#4A5142`), rolled olive pants, muddy rubber boots.
- **Prop**: a bunch of kangkung with roots (pose `hold_greens`).
- **Poses**: `wave`, `talk`, `hold_greens`, `happy` (arm up), `point` (down-right, used for the dive), `surprised` (both arms up).
- **Faces**: `normal`, `happy` (^ ^ eyes), `surprised` (tall eyes, O mouth). Blink every ~3 s.
- **Lip-sync**: mouth closed / half / open from the voice envelope level (`timeline.json` `envelope`).

## 3. Worlds (`pixel/worlds.ts`)

| World | Base | What is in it | Anchors |
| :- | :- | :- | :- |
| `farm` | 1× FARM | Sky, two cloud layers, hills with a forest edge, bamboo saung, banana tree, fence, kangkung rows with roots, soil front, butterfly, pollen. `teaserAt`: glowing fungal web lights up in the soil. | `boots`, `soil`, `wawanFeet`, `wawanHead`, `forest`, `crops`, `sun` |
| `underground` | 10× SOIL | Soil cross-section, two trees with cluster canopies and tapered roots, the Wood Wide Web. `mode`: `grow` (threads grow), `wifi` (water/sugar packets), `warning` (bugs, alarm pulses, `shieldAt` purple shield). | `web`, `rootJunction`, `wifi`, `leftTree`, `rightTree`, `leftRoot`, `water`, `sugar`, `bugs`, `shield` |
| `micro-cell` | 100× CELL | Root cell with nucleus, arbuscule, soil grains, feeder threads, water/phosphorus in, sugar out. | `cell`, `nucleus`, `arbuscule`, `hypha`, `water`, `sugar` |
| `mother-tree` | 10× FOREST | Sunlit mother tree, shaded sapling that grows, sugar highway, falling leaves. | `motherTree`, `sun`, `sapling`, `saplingTop`, `highway`, `sugar` |

New topics add worlds with `registerWorld()` (SKILL.md §4). Keep the same building blocks from `pixel/art.ts`:
`drawHypha` (growing, branching, glowing), `drawRoot` (tapered), `drawCanopy` (outlined clusters),
`drawMotes` / `drawFallingLeaves` / `drawBubbles` (ambient life).

## 4. Palette: WAWAN-64 (`pixel/palette.ts`)

Hue-shifted ramps (shadows cool and purple, highlights warm): ink & neutrals, soil & wood, straw & sand, skin,
cloth, greens, sky + forest shade, fungal glow (`#00838F` / `#64FFDA` / `#E0F7FA`), water, sun & sugar,
alarm reds, bitter-shield purples. Every world pixel snaps to it each frame (`PixelStage palette`), so new art
stays on-model. HUD and dialog colors are fixed in the kit and are not snapped.

Color meaning stays consistent across episodes:
- **Cyan glow** = fungi / the network. **Blue** = water. **Gold** = sugar / energy.
- **Red/orange** = danger, alarm, pests. **Purple** = plant defence chemicals.

## 5. Screen layout (180×320 virtual, 1080×1920 output)

| Zone | y (virtual) | Content |
| :- | :- | :- |
| App tabs | 0–27 | Art only. |
| HUD | 28–60 | Zoom badge (lens + ×N + world label) left, "FARMER WAWAN" + chapter dots right. |
| Title | 62–100 | Chapter title window: unfolds in 3 hard steps, folds away after ~3 s. |
| Action | 100–195 | The simulation, leaders, emotes. |
| Dialog | 196–260 | Portrait window (x 4–40), name plate, 2-line text window (x 4–150). |
| App caption | 263–320 | Art only. Keep labels left of x 150 from y 140 down (app buttons). |

## 6. Motion language

- **Dive**: reticle brackets close in (3 steps, tick SFX) → camera 1× → 2× → 5× → 10× (rising blips) → mosaic swap.
- **Pull-out**: the reverse, at the start of the scene that comes back out.
- **Mosaic** between different worlds; **no transition** between scenes in the same world (continuity).
- **Shake** only on impact words, decays in ~0.5 s.
- **Emotes** pop in 2 frames, bob 1 px, soft pop SFX. **Leaders** grow in 3 steps, label kept on screen.
- **Typewriter** dialog: each word types in as it is spoken; the spoken word is gold.
- **Loop**: the last scene clears its title and text in the final frames, so frame 0 follows naturally.
