---
name: time-freeze-3d
description: >-
  Make "time-freeze" Shorts in a cel-shaded 3D diorama: a cartoon 3D stickman narrator walks and
  talks through a frozen moment (explosion, flying ball, hanging leaves, shockwave rings) while a time
  HUD pill shows JALAN / BERHENTI / MUNDUR / MELAMBAT with a world-time counter; one-word pop
  captions, a grey "untextured rehearsal" reveal that snaps back to colour, slamming yellow count-up
  numbers and a typed comment-box CTA. Remotion + React Three Fiber, fully procedural (no 3D files),
  1080x1920. Use for hooks, behind-the-scenes, "how this video was made", product/feature reveals.
---

# Time-freeze 3D world

Format breakdown (from the reference): [references/style-analysis.md](./references/style-analysis.md).
A video = `src/script.ts` (time keys, camera keys, actor keys, lines, numbers, CTA, SFX) +
`src/world/Scene.tsx` (what lives on world time). The library `src/tf` (source: `lib/tf`) draws the
village, sky, narrator, effects, HUD, captions and finishing.

## Workflow
```bash
# 1. scaffold (template + src/tf + SFX packs + music + npm install)
node .agents/skills/time-freeze-3d/scripts/new_project.mjs --slug tf-ep1-jam-pasir
cd projects/tf-ep1-jam-pasir
# 2. narration in storyboard.json, then voice + word timings (optional but recommended)
npm run tts            # code-video-studio generate_tts.py -> public/audio/timeline.json
# 3. edit src/script.ts + src/world/Scene.tsx
npx tsc --noEmit
node ../../.agents/skills/time-freeze-3d/scripts/stills.mjs --project . --frames 10,40,150,300,500,800 --gl angle
# 4. render + loudness
npm run render && npm run master
```
No GPU (cloud/VPS)? render with `--gl=swangle --concurrency=1` (CPU). With swangle, concurrency above 1
produced tiled, corrupted frames in testing (stills were fine), so keep it at 1 and check a contact sheet of the MP4
(`ffmpeg -i out/x.mp4 -vf "fps=1,scale=180:-1,tile=10x3" sheet.png`) before publishing.

With a voice: `import timeline from "../public/audio/timeline.json"` and set
`words: wordsFromTimeline(timeline, ["stop", "kode"])`, `voice: voiceClips(timeline)`, then move the
time/camera/actor keys onto the word frames (`words.find(w => w.text.startsWith("Stop")).from`).
Without a voice, `lines` are spread automatically (about 3 words per second).

## The two clocks (the core idea)
- **Real time** = the frame. The narrator, camera, captions and HUD use it.
- **World time** = `clock.t(f)`, from `time.keys`: `{ at, mode: "run" | "stop" | "rewind" | "slip", rate?, ease?, set? }`.
  `start` is the world time at frame 0 (use a negative start so the event happens a few frames in).
- Anything physical in `Scene.tsx` must be a pure function of world `t` (`ballistic(from, v, t)`,
  `<Burst t>`, `<Projectile t>`, `<Leaves t>`). Then freeze, rewind and slip need no extra code.
- Change the mode exactly on the caption word that names it ("Stop!", "Mau mundur?").

## Script keys
| Key | Meaning |
|-----|---------|
| `camera[]` | `{ at, pos, look, fov, dur (0 = cut), shake, push, roll }`. Keep the narrator's head above the caption line (~1230 px) and the HUD (top 200–300 px) clear. Fast moves get a blur automatically. |
| `actor[]` | `{ at, pose, expr, to: [x, z], walk (frames), rotY }`. Poses: `idle, talk, point, pointCam, wave, shrug, cheer, present, think, touch` (+ auto walk cycle while moving). Expressions: `neutral, happy, smug, shock, grin, wink`. Mouth flaps while a caption word is active. |
| `lines[]` | `{ at, text, hl: ["word"] }` one-word captions; `hl` words turn yellow. |
| `rehearsal` | frame ranges drawn as the grey untextured world (`missing` props get the magenta checker; add `<Dummy>`s in `Scene.tsx`). |
| `numbers[]` | `{ at, to, value, label, sub }` slam-in yellow count-ups. **Real numbers only** (the sample counts its own frames). |
| `cta` | `{ at, keyword, note }` comment box that types the keyword. |
| `hud` | `labels` (default JALAN / BERHENTI / MUNDUR / MELAMBAT), `hidden` ranges (hide it under big numbers). |
| `flashes`, `sfx`, `music`, `voice` | white flashes; SFX by file name in `public/sfx` (`boom, tape_stop, tape_start, rewind, freeze_hit, whoosh_big` + the code-video-studio pack); music bed; TTS clips. |
| `look` | narrator colours `{ hoodie, beanie, stripe }`. Keep one narrator per series. |

## Library `src/tf`
| File | Pieces |
|------|--------|
| `world.tsx` | `SkyAndLight` (gradient dome, fog, sun + shadows), `Village` (road, trees, houses, kiosk, fences, lamps, hills, clouds), `Ground`, `Tree`, `House`, `Kiosk`, `Fence`, `LampPost`, `Hills`, `Cloud`, `Dummy`. Build a new set by composing these in a new component. |
| `Stickman3D.tsx` | `Stickman3D`, `POSES`, `walkPose`, `blendPose`, `actorAt` (the key track). Face = canvas texture on the head (eyes, brows, mouth per expression). |
| `fx.tsx` | `Projectile` (ball + trail + shockwave rings), `Burst` (toon explosion puffs + rocks), `Leaves`, `ballistic`. |
| `toon.tsx` | `Toon` material (3-band ramp), `TM` (toon mesh + ink hull outline), `Look` (rehearsal switch), `canvasTex`, `checker`. |
| `camera.tsx` | `CameraRig`, `cameraAt` (eased keys, handheld noise, push-in, roll). |
| `overlay.tsx` | `TimeHud`, `WordCaption`, `wordTrack`, `wordsFromTimeline`, `voiceClips`, `BigNumber`, `CommentBar`, `Flash`, `RewindFx`, `Vignette`, `gradeFilter`. |
| `Film.tsx` | `FilmVideo` (picture + audio) / `Film` (picture). |

## Writing the narration
- Hook word first ("Stop!") on the freeze; 1–4 word sentences; talk to the viewer ("Pernah lihat...?").
- One gag per 2 s: freeze, walk to the frozen object, point, rewind, replay, rehearsal reveal, colour snap.
- The rehearsal line names what is missing ("Tanpa warna. Tanpa tekstur."), the snap line is a cheer.
- End on the CTA with the HUD going MELAMBAT → JALAN so the frozen object finally flies (loopable).

## QA
- Stills sheet: the narrator's face is never behind a tree or under the HUD/number; the frozen
  object is in frame during the freeze talk; captions never sit on the face.
- Check one frame per time mode (counter stops on BERHENTI, runs back on MUNDUR).
- Keep props out of the first 2 units in front of the camera (big blurry foreground shapes).
