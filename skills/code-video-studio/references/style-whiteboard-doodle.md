# Style Blueprint: `whiteboard-doodle` — Marker Explainer

A hand draws the idea while the voice explains it: marker strokes that draw on, handwriting
that writes itself left to right, highlighter swipes, doodle people, arrows and hatched bar
charts. Clear, friendly, "teacher at the whiteboard". Showcase:
`projects/_kit-showcase/src/showcase/Whiteboard.tsx` (still: `docs/showcase/whiteboard-doodle.png`).

## 1. Format & engine

- Pure Remotion SVG. Default `1920×1080` (16:9 explainers), works at `1080×1920`. `30 fps`.
- Every stroke is a seeded, hand-wobbled polyline drawn on by length (`partial()`), so the pen
  tip position is known without DOM measuring and renders are reproducible.
- Scenes are TSX (`src/scenes/*.tsx`). Director-mode JSON does not cover sketch elements yet.

## 2. Boards & elements

- `SketchStage board=` `whiteboard` (default) | `notebook` (ruled paper) | `chalk` (green board,
  chalk ink + texture) | `kraft` (brown paper). `ink` overrides the default stroke color.
- Primitives: `SketchStrokes` (any polylines), `SketchLine`, `SketchRect`, `SketchCircle`,
  `SketchArrow` (`bend`), `SketchUnderline` (`double`), `SketchCheck`, `SketchCross`, `SketchStar`.
- People: `SketchPerson arms="down" | "up" | "point"` (stick figure, the narrator's stand-in).
- Text: `SketchText` (written on at `speed` frames per char, `pen` shows the marker, `tilt`),
  `SketchHighlight` (draw it **before** the text it sits behind).
- Data: `SketchBars` (axes first, then each bar hatched in, `stagger` between bars).
- Shared timing props on every element: `at`, `dur`, `color`, `width`, `wobble`, `pen`,
  `eraseAt` (fade out to clear the board), `seed`.

## 3. Palette & mood

| Key | Hex | Use |
| :--- | :--- | :--- |
| `ink` | #1F2430 | Default marker, text, axes |
| `blue` | #2F6FD6 | "You" / the viewer, neutral emphasis |
| `red` | #E0433A | Warnings, "wrong", circles around the answer |
| `green` | #2E9E5B | "Right", ticks, growth |
| `orange` | #F08A24 | Arrows, motion, stars |
| `purple` | #7A4FD0 | Second series in a chart |
| `highlight` / `highlightPink` / `highlightGreen` | #FFE45C / #FF9EC4 / #9FF0B5 | Highlighter swipes |
| `chalkInk` | #F4F1E8 | Default ink on `chalk` |

Mood: max two accent colors per scene besides `ink`. Red only for the one thing that matters.

## 4. Camera & transitions

- Camera is fixed: the board fills the frame. Build up the drawing as the narration goes.
- Clear the board between ideas with `eraseAt` on everything (a wipe), then start fresh.
- Scene transitions: the kit `StoryVideo` default fade, or a full erase.

## 5. Typography & captions

- Font `SKETCH_FONT`: Patrick Hand is embedded in the kit (`kit/sketch/patrickHandFont.ts`, OFL, latin subset) and
  registered automatically when the sketch module loads, so no install or download is needed on the PC or the VPS.
  Caveat / Kalam / Comic Neue / Comic Sans are only fallbacks if the embedded font fails to load.
- Headings 64–80 px, labels 40–56 px. Keep `speed` 1.2–2 frames per char: readable but alive.
- Captions: kit `Captions style="clean"` (fontSize 40–44) as `SketchStage overlay`.
- 16:9 layout: title y 80–200, content y 220–880. Captions own the centered band x 480–1440,
  y 900+: keep it empty. The bottom corners may hold one short label (e.g. the takeaway).
  9:16: content y 140–1500, captions 1560+, right 140 px below y 900 kept free.

## 6. Sound

- Music: `generate_bgm.py` `lofi` (base 0.14, duck 0.05). Explainers need a quiet bed.
- SFX (`generate_sfx.py`): `scratch` softly under long strokes, `pop` on icons, `ding` on the
  check mark / key insight, `kaching` for money results.

## 7. Do / Don't

- Do: draw in the order the voice speaks. Every element's `at` is a `cue("word")`.
- Do: let the hand (`pen`) appear on 1–2 elements per scene, not everything.
- Don't: fill the board edge to edge; leave 80 px margins and white space around the chart.
- Don't: put text where captions go, or circles that cover two things (aim at the one answer).
- Don't: `Math.random()`. All wobble comes from `seed`.

## 8. Storyboard example

```json
{
  "title": "Bunga Majemuk dalam 10 Detik",
  "style": "whiteboard-doodle",
  "fps": 30, "width": 1920, "height": 1080,
  "music": { "default": "lofi", "base": 0.14, "duck": 0.05 },
  "scenes": [
    {
      "id": "scene_01_bunga",
      "mood": "explain",
      "narration": "Bayangin kamu nabung seratus ribu tiap bulan. Tahun pertama, kecil. Tahun kelima? Bunganya ikut berbunga. Inilah bunga majemuk.",
      "visual": "Title written on, stick figure points at a 5-bar chart that hatches in, red circle on year 5, check + BUNGA MAJEMUK.",
      "sfx": [{ "sfx": "ding", "on": "Inilah", "offset": -2, "volume": 0.4 }]
    }
  ]
}
```

```tsx
<SketchStage board="whiteboard" overlay={<Captions style="clean" fontSize={44} />}>
  <SketchText text="Nabung 100rb / bulan" x={100} y={140} size={76} at={2} pen />
  <SketchUnderline x={100} y={170} w={600} at={30} color="blue" />
  <SketchPerson x={260} y={800} h={300} arms="point" at={cue("kamu")} pen />
  <SketchBars x={760} y={800} w={900} h={520} values={[12, 26, 42, 61, 84]}
    labels={["th1", "th2", "th3", "th4", "th5"]} at={cue("Tahun pertama")} stagger={8} />
  <SketchCircle cx={1570} cy={360} rx={95} ry={120} at={cue("kelima")} color="red" pen />
  <SketchText text="BUNGA MAJEMUK" x={300} y={1010} size={64} align="center" at={cue("Inilah")} weight={800} />
</SketchStage>
```
