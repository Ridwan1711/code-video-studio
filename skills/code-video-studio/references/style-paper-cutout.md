# Style Blueprint: `paper-cutout` — Stop-Motion Cut Paper

Construction-paper pieces on a kraft tabletop, shot like stop-motion: torn edges, soft drop
shadows, everything held "on twos" with a tiny boil. Warm, handmade, folk-tale mood. Showcase:
`projects/_kit-showcase/src/showcase/PaperCutout.tsx` (still: `docs/showcase/paper-cutout.png`).

## 1. Format & engine

- Pure Remotion SVG, no 3D. Default `1080×1920` (9:16), works at `1920×1080` too. `30 fps`.
- Motion runs on `usePaperFrame()` (held on twos = 12 fps feel). Audio, captions and lip-sync
  stay on the real frame, so timing never drifts.
- Scenes are TSX (`src/scenes/*.tsx`). Director-mode JSON does not cover paper pieces yet.

## 2. World & characters

- **Set** = layers glued on top of each other: backing sheet (`PaperShape` with `rectPoints`),
  `PaperHills`, `PaperSun`, `PaperCloud`, `PaperPalm`, `PaperHouse`, `PaperWaves`, then a
  foreground strip (sand, floor, table) and the characters.
- **Characters** = `PaperPuppet`: split-pin puppet (head, torso, two-part arms, legs) with poses
  `idle | wave | point | shrug | cheer | think`, `walking`, `flip`, hats
  `none | peci | caping | kerudung`, `talk` (mouth flaps on spoken words, `talk="BUDI"` for one
  speaker) and a name chip (`name`).
- Every piece gets its own `seed` (torn edge + boil). Same seed = same piece across scenes.

## 3. Palette & mood

| Key | Hex | Use |
| :--- | :--- | :--- |
| `kraft` / `cardboard` | #C9A36B / #B8925E | Table, backing board |
| `sky` / `sea` / `night` | #9CC9D9 / #3C7DA6 / #2E3557 | Day sky, water, night scenes |
| `leaf` / `leafDark` | #5E8C4A / #3F6B35 | Hills, trees |
| `terracotta` / `brick` | #C8553D / #9C3D2E | Roofs, accents, "bad" |
| `mustard` | #E0A526 | Sun, highlights, "good" |
| `cream` / `white` | #F3E6C8 / #FBF6EA | Notes, labels, sand |
| `rose` / `plum` / `teal` | #D9787A / #6B4569 / #2F8C8C | Clothes, secondary accents |
| `ink` | #2B2320 | Text, eyes, outlines |

Mood: day = `sky` sheet + `mustard` sun; night = `night` sheet, `PaperHouse lit`, `boil` lower
(0.6). Keep 3–4 colors per scene; real paper never has gradients.

## 4. Camera & transitions

- Camera is a locked-off tabletop. Move pieces, not the camera. For a push-in, scale the whole
  `<g>` slowly (≤ 8% per scene) on the paper frame.
- Entrances (`enter`): `drop` (placed from above), `rise` (slid up from below the set), `slide-left`
  / `slide-right`, `flip` (card turned over), `pop`. Stagger pieces 3–6 frames apart: a hand
  places one thing at a time.
- Scene change: new backing sheet `drop`s over the old one, or the kit `StoryVideo` wipe.

## 5. Typography & captions

- Titles: `PaperLabel` (ransom-note letters on colored chips, landing one by one).
- Captions: kit `Captions` (default style) as `PaperStage overlay`. Use `emphasis` for key words.
- 9:16 safe zones: keep characters and labels between y 140 and y 1500; captions own y 1560+.
  Nothing important in the right 140 px below y 900 (app buttons).

## 6. Sound

- Music: `generate_bgm.py` `lofi` (calm tales) or `upbeat` (comedy), low (base 0.16, duck 0.06).
- SFX (`generate_sfx.py`): `swish` when a piece is placed, `pop` on labels, `stamp` on a title,
  `ding` on the key insight. Keep big `whoosh` hits out: the set is small and handmade.

## 7. Do / Don't

- Do: give each piece depth (`depth` 2–12), bigger depth = closer to the camera.
- Do: keep `rough` 3–6; 0 only for scissor-cut geometric pieces.
- Don't: use smooth tweens on the real frame for paper pieces (breaks the stop-motion feel).
- Don't: `Math.random()`. All randomness comes from `seed`.
- Don't: put text inside the torn shapes at small sizes; use `PaperLabel` or captions.

## 8. Storyboard example

```json
{
  "title": "Siti dan Rencana Besar",
  "style": "paper-cutout",
  "fps": 30, "width": 1080, "height": 1920,
  "music": { "default": "lofi", "base": 0.16, "duck": 0.06 },
  "scenes": [
    {
      "id": "scene_01_kampung",
      "mood": "hook",
      "narration": "Dulu, di kampung pinggir laut, Siti selalu bangun sebelum matahari.",
      "visual": "Kraft board, sky sheet drops in, sun rises on 'matahari', palm + stilt house, Siti waves on 'Siti'.",
      "sfx": [{ "sfx": "pop", "on": "Siti", "offset": -2, "volume": 0.4 }]
    }
  ]
}
```

```tsx
<PaperStage background="kraft" overlay={<Captions emphasis={["Siti"]} />}>
  <PaperShape seed="sky" points={rectPoints(40, 40, 1000, 1180)} fill="sky" depth={4} enter="none" />
  <PaperSun x={790} y={330} r={95} at={cue("matahari")} />
  <PaperLabel text="KAMPUNG LAUT" x={540} y={150} size={74} at={cue("kampung")} />
  <PaperHills top={900} colors={["leafDark", "leaf"]} at={2} />
  <PaperHouse seed="house" x={700} y={1150} w={330} at={cue("Siti")} lit />
  <PaperPuppet seed="siti" x={330} y={1480} hat="kerudung" shirt="mustard" pose="wave" talk at={cue("Siti")} name="SITI" />
</PaperStage>
```
