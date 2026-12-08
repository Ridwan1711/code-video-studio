---
name: mechanism-explainer
description: >-
  Make "how does X work" videos in the x-ray slow-motion style: a 3D toon object on a dark stage,
  one continuous camera that dives inside, a game HUD that shows how slowed down time is
  ("16x LEBIH LAMBAT") with a live counter, numbered question chapters, pixel-font callout labels,
  sound words (WUSSH!, KLIK!), a speed-ramp finale with a gauge, and a seamless loop.
  Built in Remotion + React Three Fiber, procedurally (no 3D files). Use for machines, devices,
  power plants, engines, anything with moving parts. Indonesian voice-over + captions.
---

# Mechanism Explainer (x-ray slow-mo)

Worked examples:
- `projects/mesin-ep1-generator-air` ("Bagaimana air jadi listrik?", 67 s): one big machine, camera tour.
- `projects/mesin-ep2-setrika` ("Bagaimana setrika bikin baju licin?", 97 s): molecule-scale dive
  (cotton fibres on the shirt), x-ray of a small device, a history "time machine" shelf, moving labels.
Reference breakdown of the format: `references/style-analysis.md`.

## The format (keep these rules)
1. **Hook (0–7 s)**: the whole object at **KECEPATAN ASLI** doing its job, title banner
   "BAGAIMANA ... ?" with one red keyword, a red pill with one shocking number, then
   "Kita pelanin, terus kita bongkar" and the HUD ramps to **16x LEBIH LAMBAT**.
2. **3–4 numbered questions** (chapter cards `1 DARI MANA TENAGANYA?` ...). Questions, not statements.
   Each one is a camera move *into* the object; the shell turns to glass (x-ray) for that part.
3. **Label only what is on screen** right now, 1–3 labels at a time, popping in on the word that names them.
4. **Sound words** on physical events (gate opens, water hits, current flows, switch clicks).
5. **"SEMUANYA BARENG"**: wide x-ray hero shot, all labels, the gauge appears and every
   narration beat doubles the speed (x2 LEBIH CEPAT!) until KECEPATAN ASLI.
6. **Loop**: the last 40 frames fly back to the hook camera and the title returns, so the
   last frame matches frame 0.
7. 55–75 s (over 60 s for TikTok rewards), 1080x1920, 30 fps. No watermark/handle in the video.

## Workflow
```bash
# 1. scaffold (template + src/mx + src/kit + SFX pack + music, npm install)
node .agents/skills/mechanism-explainer/scripts/new_project.mjs --slug mesin-ep2-kulkas --title "Bagaimana Kulkas Bikin Dingin"
cd projects/mesin-ep2-kulkas
# 2. narration -> storyboard.json scenes (s1_hook, s2_..., one scene per question, last = "Jadi, ...")
npm run tts            # ElevenLabs eleven_v4 (keys from the repo .env); prints timeline words
# 3. model the mechanism in src/world/*.tsx, put shared coordinates in src/world/layout.ts
# 4. cue everything in src/script.ts (camera, speed, chapters, callouts, pops, gauge, sfx)
npx tsc --noEmit
node ../../.agents/skills/mechanism-explainer/scripts/stills.mjs --project . --frames 0,300,600,900 --scale 0.4
# 5. render + loudness
npm run render && npm run master     # -> out/<slug>_master.mp4 at -14 LUFS
```
List the narration words with frames (to pick cues):
`python -c "import json;t=json.load(open('public/audio/timeline.json',encoding='utf-8'));[print(s['id'],s['startFrame'],' '.join(w['text'] for w in s['words'])) for s in t['scenes']]"`

**Script writing tips**: hook sentence ≤ 12 words, then the number; each chapter opens with
"Pertama/Kedua/Ketiga, <question>?"; short casual sentences; the finale lists the chain
("air jatuh, turbin muter, magnet muter, listrik ngalir") because each item is a x2 speed step.
Check facts (rpm, voltage, temperatures) and keep numbers real; hedge with "bisa"/"sekitar".

## Library `src/mx` (source: `lib/mx`, refresh a project with `npm run sync-mx`)
| Piece | What it does |
|-------|--------------|
| `<Explainer timeline script world>` | Whole video: one ThreeCanvas, camera rig, stage (navy + blueprint grid, lights, shadows), HUD, title, chapters, callouts, pops, gauge, captions, voice/music/SFX. |
| `useMx()` | Inside the world: `{ f, t, slow, cue, spin(rpm), span(from, to), pose }`. `t` is **mechanism time** (real seconds; slows with the HUD). Move everything from `t` or `spin()`, never from raw frames, so slow motion is real. |
| Cues | `"word"`, `"word#2"`, `"s3/word"`, `"word+6"`, `"word>"` (word end), `"s3"` (scene start), `"end-40"`. Matching ignores case and punctuation; prefix match is the fallback (`"sudu"` hits "sudu-sudu"). |
| `counter` | Default `real / slow`. Or `value: (f, slow) => string` + `label: (f) => [a, b]` for a temperature, a year ("MESIN WAKTU" history chapters), etc. |
| `speed` keys | `{ at, slow, ramp }`; slow 1 = real. Badge text is automatic: KECEPATAN ASLI / MELAMBAT... / 16x LEBIH LAMBAT / x2 LEBIH CEPAT!. Counter = `real / slow`. |
| `camera` keys | `{ at, dur, pos, look, fov, drift }`: at `at` fly to the pose over `dur` frames, then hold with a gentle drift. Keys must not overlap. First and last key = same pose with `drift: 0` (loop). |
| `callouts` | `{ text, at: V3 or (f, t) => V3, from, to, dx, dy, color }`: projected from 3D each frame (use the function form for parts that move); boxes flip/slide to stay on screen; hidden when the anchor is off screen. |
| Materials | `Toon` (4-band toon), `Glass` (fresnel x-ray), `XRay x={0..1}` (solid→glass crossfade of one geometry), `Glow` (unlit), `canvasTexture`. |
| Parts | `Gear`, `Coil`, `Shaft` (with a stripe so rotation reads), `FlowPipe` (fluid stripes moving inside a glass pipe, `fill` 0..1), `FlowDots` (water/electrons along a path), `GuideArc` (dashed rotation arrow), `SpinBlur` (motion disc at real speed), `BoltRing`. |
| HUD | `TopHud`, `TitleBanner`, `ChapterCard`, `Callout`, `Pop`, `Gauge`, `CaptionBar`, `PixelText` (kit 5x7 font as SVG). |

## Camera lessons (from the first episode)
- Portrait is narrow: at vertical fov 50 the horizontal fov is only ~29°. For wide shots move the
  camera far back (20+ units for a 25-unit diorama) instead of raising fov past ~55.
- Lay the scene out **along the depth axis** (back → front) so a high front camera stacks it vertically
  (reservoir top of frame, house bottom). Spread sideways only a little.
- Never fly through or right next to buildings/cables: check the stills for big blurry shapes
  in the foreground; side views (x negative) are often clear.
- Close-ups: 2–4 units from the part, fov 40–46. Put the part slightly below centre (title card
  and HUD own the top 330 px, captions the bottom 320 px).
- Make shells glass (`XRay`) a few frames *before* the camera arrives, and solid again for the loop.

- Tiny subjects (fibres, molecules, chips): build them in their own units, scale the group down
  (e.g. 0.035) and place it on the surface; the camera rig shrinks the near plane with distance, so
  a camera 0.3 units away works. Put the camera above-oblique so the interesting motion happens
  in the screen plane (kinks sideways, not up/down), and make anything that comes between camera
  and subject glass (`XRay`).
- When the next key is far away, add a waypoint so the camera does not fly through the object
  it was just looking at.
- A history chapter = a shelf/row of models; the camera dollies along it, one key per item,
  the HUD counter shows the year (`label: "MESIN WAKTU"` on the speed key).

## Look rules
- Saturated part colours on the navy stage: copper `#E8894A`, magnet red `#E5484D` / blue `#3D7BF2`,
  gold `#F5B83D`, teal `#3AC0B0`, steel `#9AA4BD`, water `#3C8DF0`. Glass stays light blue.
- Make rotation readable: a coloured stripe/blade, a dashed `GuideArc`, bolt rings.
- At real speed, spinning parts get `SpinBlur` (spin().blur) instead of strobing.

## Performance
PC (GPU, `--gl=angle`): 67 s renders in about 2 minutes, 97 s in about 3. The VPS (CPU, swiftshader) is untested
for this style; expect it to be several times slower. Keep geometry procedural and modest (no
per-frame geometry rebuilds except `FlowPipe` fill).
