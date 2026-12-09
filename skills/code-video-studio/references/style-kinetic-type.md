# Style Blueprint: `kinetic-type` — Kinetic Typography (9:16)

Big bold words that land exactly on the spoken word, on flat color. No characters, no scenery:
the text is the picture. Best for Shorts hooks, fakta/mitos verdicts, quotes, punchy recaps and
intros. Showcase: `projects/_kit-showcase/src/showcase/KineticType.tsx` (composition `KineticScene`,
real voice timings from fakta-mitos ep1; still `docs/showcase/kinetic-type.png`).

## 1. Format & engine

- Pure Remotion HTML/CSS. Default `1080×1920` (9:16), works at `1920×1080`. `30 fps`.
- Everything hangs off the narration's word timings (`useScene().scene.words`). A word starts
  animating `lead` (default 3) frames before it is spoken so the impact lands on the voice.
- Text is measured with the kit's real-font measuring (`core/text.ts`) and shrunk to fit the safe
  area: it never overflows, whatever the sentence.

## 2. How a scene is built

`KineticStage` (flat color world, palette, flips, hit-shake) wraps `KineticText` (the plan):

1. Words are grouped into **phrases** at sentence ends, commas and pauses (`groupPhrases`).
2. Each phrase gets a **layout**, varied automatically so no two neighbours look the same:
   `stack` (lines, alternating alignment) · `center` · `split` (two halves) · `diagonal` · `giant`
   (one huge word + small rest). `layout="auto"` picks; set a fixed one to override.
3. **Emphasis** words get a treatment: `punch` (slam + ring), `color`, `highlight` (marker swipe),
   `underline` (drawn line), `strike`, `shake`, `outline` (outline fills in). Plain strings in
   `emphasis` get treatments handed out in rotation (`kinds`); pass `{ word, kind, color }` to pin one.
4. **Numbers** roll: "20", "Rp20", "3,5%" become `RollingNumber` odometers; `digits` also converts
   spoken numbers ("seratus", "tujuh") into rolling digits.
5. **Flips** change the background (and text colors by luminance) on beats: `{ at: "MITOS", scheme: 1 }`.

## 3. Palette & mood (`mood` on the stage)

| Mood | Background pair | Use |
| :--- | :--- | :--- |
| `punch` | warning yellow `#FFD60A` / black / white + one red | Shorts hooks, fakta-mitos (default) |
| `neon` | night `#0A0A18` / violet / mint | Tech, "wait, what" facts |
| `calm` | cream `#F3EBDD` / terracotta / forest | Quotes, reflection, slow recaps |
| `mono` | off-white / black / one red | News, serious statements |
| `fresh` | mint `#E9FBE5` / green / orange | Health, nature, saving tips |

Each mood has 3 schemes (bg, ink, accent, accent2, highlight). Max one accent color per phrase.
Pass your own `KineticScheme[]` for a brand palette.

## 4. Safe zones (9:16)

`kineticSafe(W, H)`: left 7 %, right 11 % (action buttons), top 12 %, bottom 77 % of the height.
All text lives inside it; nothing important below y ≈ 1480 (caption + app UI). On 16:9 it is a
6 % margin box. `showSafe` on the stage draws it while you tune.

## 5. Typography

- Font: heavy grotesk (`KINETIC_FONT`: Inter → Segoe UI → Plus Jakarta Sans → system), weight 900,
  tracking −0.03 em, UPPERCASE (`uppercase={false}` to keep case).
- Body up to 330 px at 1080 wide (`maxSize`), shrinks to fit. Giant word ≈ 60 % of the width.
- Punctuation `"minimal"`: keeps `?` and `!`, drops commas and dots.
- Captions are off by default: the text already is the caption. Add the kit `Captions` as
  `KineticStage overlay` only if the text is a stylised reduction of the narration.

## 6. Sound

- `sfx` on `KineticText`: `swish` (soft whoosh) on every phrase change, `stamp` on every hit
  (punch / shake / giant). Needs the wavs from `generate_sfx.py`; volume 0.4 default.
- Music: `lofi` (calm) or `upbeat`/`tense` (hooks), base 0.14, duck 0.05. Voice first.

## 7. Do / Don't

- Do: one idea per phrase. Cap each phrase at ~5 words; the grouping already splits long ones.
- Do: 1–2 emphasis words per phrase at most; the verdict word ("MITOS", "GRATIS") gets `punch`.
- Do: flip the background on the turn of the argument (question → verdict), not on every phrase.
- Don't: emphasize everything (it cancels out) or mix more than one accent color per phrase.
- Don't: put kinetic text over busy footage without a flat color plate behind it.
- Don't: `Math.random()`; slam angles and tilts come from the phrase index.

## 8. Storyboard JSON (director mode)

```json
{
  "title": "HP Basah Dimasukin ke Beras?",
  "style": "kinetic-type",
  "fps": 30, "width": 1080, "height": 1920,
  "kinetic": { "mood": "punch", "layout": "auto", "sfx": true },
  "scenes": [
    {
      "id": "scene_01_hook",
      "narration": "HP kamu nyemplung air, terus langsung dikubur di dalam beras? Stop! Kebiasaan sejuta umat ini, fakta... atau malah mitos?",
      "kinetic": {
        "emphasis": ["sejuta", { "word": "Stop", "kind": "shake" }, "mitos"],
        "flips": [{ "at": "Stop", "scheme": 1 }, { "at": "mitos", "scheme": 2 }]
      }
    }
  ]
}
```

`kinetic` on the root is the default for every scene; the scene's own `kinetic` overrides it.

## 9. TSX

```tsx
<KineticStage mood="punch" flips={[{ at: "MITOS", scheme: 1 }]}>
  <KineticText emphasis={["sejuta", { word: "Apple", kind: "highlight" }]} digits sfx />
</KineticStage>
```
