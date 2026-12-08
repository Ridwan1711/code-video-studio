# Style Blueprint: 3D Stickman Folktale (`stickman-3d`) — STUDY, not built yet

> **Reference DNA**: Indonesian long-form moral-story channels that animate a
> narrated folktale with 3D "stickman" characters in low-poly village sets
> (studied 2026-12-06 from a 9.5-min episode, "Tiga Nasihat"). Build our own
> cast and sets in this genre; never copy that channel's characters, logo or title card.

Status: **prototype** (2026-12-06), `projects/stickman3d-proto` (one 14 s scene, 9:16).
The 3D pieces live in that project's `src/three/` and are not in the kit yet. The
parked Blender mode (`.agents/skills/farmer-wawan/scripts/`) is a different
approach and stays parked.

### Prototype results

- `src/three/Stick3D.tsx`: smooth sphere head; its texture is the kit `StickFace`
  (all 2D moods, blink, vowel mouths, glasses, mustache, sweat) drawn to a
  1024 px canvas by `svgCanvas.ts`, synchronously, with no delayRender. Egg torso
  with a cloth texture (rags patches, koko buttons, plaid sarong); two-bone IK stick
  limbs; poses `idle hold hug point scratch shrug gesture hips knees` with blending;
  legs `stand walk sit`; inverted-hull ink outline on the head, hair, hat and torso.
- `src/three/Village.tsx`: bamboo hut, thatch roof, bale-bale, fence, round trees,
  palms, clay pots, layered hills with fog, clouds. `textures.ts` makes seeded
  procedural canvas textures (dirt, grass, bamboo, thatch, wood, cloth, sack).
- Lighting: warm key with soft shadows, hemisphere light, plus a fill light that
  follows the camera so backlit faces stay readable.
- Camera: 5 hard cuts on narration words (WIDE, MEDIUM, OTS, CU, ECU with a crash zoom).
  Rule learned: keep the lens off the line between two actors, or it ends up
  inside the near actor's outline hull and the screen turns solid navy.
- Sitting: legs `sit` are posed directly, not by IK. The thighs lie along the seat and
  the shins hang over its front edge, so they never cut through the bench. Place
  the sitter about 0.1 m behind the seat's front edge; `seat` sets the seat height.
- Mustache: kit `Mustache` (2D and 3D) has two halves that widen and flick their
  ends up as the mouth opens, plus a small twitch while talking. Lift stays at
  1.5 head units or less so it never touches glasses (whose bottom is at y = 7).
- Kit additions: `StickFace` (Stickman.tsx) and the caption style `"box"`
  (active word in a yellow/blue rounded box, end-exclusive timing).
- Render on the PC (Ryzen 7 1700), 423 frames at 1080×1920: GPU `--gl=angle`
  at concurrency 4 took 31–38 s. CPU `--gl=swiftshader` at concurrency 2 took 79 s,
  and its frames are identical to the GPU ones. SwiftShader uses more threads than
  the concurrency number, so the VPS (2 vCPU cap) is untested and will be slower.

---

## 1. Measured facts (ffprobe / ffmpeg on the reference)

| Property | Value |
| :-- | :-- |
| Format | 1024×576 (16:9), 24 fps, H.264, about 390 kb/s |
| Length | 9:28 (567.9 s), long-form YouTube |
| Cuts | 98 hard cuts (scene score > 0.30), so a shot lasts about **5.7 s** on average |
| Audio | Narrator over a **continuous music bed**: no gap below -45 dB longer than 0.6 s |
| Structure | Cold open (about 30 s, night scene and the conflict) → black title card → flashback story → payoff → closing wide shot |

The low resolution and 24 fps show the look does not need high fidelity. The
writing, the faces and the cutting carry it.

---

## 2. Why it reads as "upgraded stickman" (the core trick)

It is the 2D stickman rig moved onto 3D primitives. **The face stays 2D.**

- **Head**: a smooth (not faceted) white sphere. The face is a **2D decal texture**
  on the front: dot or line eyes, brows, a small mouth, a mustache. Expressions are
  texture swaps, plus 2D emotion marks on the face: sweat drop, tears, blush, `> <`
  squint, shock eyes. When the head turns, the decal turns with it, so it gets a 3D
  head turn for free.
- **Hat = identity**: caping (yellow cone), peci + round glasses (the boss), red
  headband, conical rice hat, kerudung, gray granny bun. One silhouette per character.
- **Torso**: a capsule or egg with a cloth texture (plain, patched, **batik** for the
  rich man) and a small collar disc.
- **Limbs**: thin black cylinders with one bend (elbow / knee). No hands, no feet.
  Held props attach to the end of the arm. Two-bone IK at most.
- **Outline**: a thin dark-navy outline **on characters only** (inverted hull or a
  post-process). Sets have no outline, which separates the actors from the background.

Our existing SVG `Stickman` moods (`happy`, `neutral`, `tired`, `shocked`, `angry`,
`sweating`) map one-to-one onto face decals. That is the reuse path.

---

## 3. Sets and lighting

- **Low-poly props with simple textures**: wood-grain planks, brick, bamboo weave,
  sand/dirt noise, flat water with a sparkle texture. Trees are faceted green blobs.
  Sacks, pots and money bags are low-poly lumps.
- **Sky**: gradient plus layered low-poly hills with distance haze. Night has a moon
  sprite with glow and stars.
- **Lights tell the time and mood**: warm point lights indoors (oil lamp, orange wall
  falloff), blue moonlight at night, flat daylight outside. Soft shadow maps, no GI.
- **Weather**: rain streak particles plus a dim grade for tense beats.
- About 6 reusable sets carry a 9-minute story: village house, bamboo hut, harbor and
  pier, rice warehouse, the boss's office, forest path, market stall, inn.

---

## 4. Camera language (this is most of the "production value")

Shot mix seen in the sampled frames:

- Wide establishing shot of the set at every location change.
- Medium two-shot and **over-the-shoulder** with a big blurred head in the foreground.
- **Close-up and extreme close-up** on faces for every emotional beat (most frequent).
- Insert shots of props: coins in a drawer, a money pot, a bundle, food on a plate.
- Unusual angles for variety: a low POV of walking legs and a sandal breaking, top-down
  on people sitting, a view through a window from outside.
- One **split-screen comparison** (two close-ups with a `=` badge) for "then vs now".
- Motion is gentle: slow push-ins and small pans. Cuts do the work, not camera moves.

Rule of thumb: cut every 4–7 s, and never hold a wide shot while a feeling is spoken.

---

## 5. Animation

- Mostly held poses with blinks, small brow wobble and a breathing bob.
- Talking is minimal (narrator-driven). Dialogue lines get a few mouth swaps.
- Walk cycle: stick legs swing with a knee bend; the body bobs.
- Gestures: arm raise, point, hug a prop, hold a box.
- Prop physics is faked: a pot drops onto a table, a bundle changes hands.

---

## 6. Captions and title

- 2–4 words at a time, white bold rounded sans with a dark outline, low-center.
- **Active word in a rounded box, alternating yellow and blue fill.** Our kit
  `<Captions />` already does almost exactly this; only the boxed-highlight variant is new.
- Title card: black screen, small logo, chalky display font. 2–3 s, after the cold open.

---

## 7. Fit with our pipeline (assessment, not a decision)

| Option | Fit | Cost |
| :-- | :-- | :-- |
| **Remotion + `@remotion/three` (R3F)** with primitive characters and a decal face drawn from the existing 2D mood system | Keeps storyboard.json, beats, TTS, captions, MusicBed and the factory flow. Primitives are fast to generate from JSON, so Grok can author them. | WebGL. Fine on the PC (`--gl=angle`). On the VPS it needs `--gl=swiftshader` (CPU), and the VPS profile warns against that. It needs a benchmark at 720p/24 fps before any factory use. |
| Blender EEVEE (the parked draft) | Nicer shadows and materials | GPU only, so PC only; Meshy rigs lack faces; owner parked it. |

`projects/budi-500jt-lowpoly` already uses R3F, but its faceted block heads with dot
eyes lack expression. That explains why that attempt read as "weak 3D". The difference
from the reference is the smooth head plus the 2D face decal, the character outline,
textured and lit sets, and close-up-heavy cutting.
