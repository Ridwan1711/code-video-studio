# Style Blueprint: `code-cast` — Developer Tutorial (16:9)

Screencast-style tutorials where the code, the terminal and the rendered result are all
animated in code. First series: **Code to Video** (`projects/code2video-ep*`), reference
episode `projects/code2video-ep1-fungsi-waktu`.

## Look

| Element | Spec |
| :--- | :--- |
| Canvas | 1920×1080, 30 fps, dark navy `CODE_THEME.bg` (#0B1120) + two soft glows + drifting dot grid (`CodeBackdrop`) |
| Branding | `SeriesBadge` top-left (`</>` + series + `EP n`), `ChapterTag` top-right (step number + section name) |
| Code | `CodeEditor` windows, mono font `MONO_FONT`, own deterministic highlighter (`syntax.ts`, no Shiki/async) |
| Accent colors | sky `#38BDF8` (focus), violet `#A78BFA`, amber `#FBBF24` (values / marks), green `#4ADE80` (good), red `#F87171` (bad) |
| Host | `HostCam`: Stickman (hoodie + glasses) in a rounded "webcam" card, bottom-right (x 1630, y 700, size 210–230), lip-syncs with the narration |
| Captions | kit `Captions` `style="clean"`, fontSize 40, bottom 34, maxWords 8 — keep y > 930 free of content |

## Layout grid (1920×1080)

- Top bar y 0–100: badge + chapter tag only.
- Content y 110–910. Two-pane: editor x 70–1080, preview/diagram x 1110–1870 (y 120–660).
- Host cam owns x 1610–1880, y 690–930: nothing important there.
- Bottom y 930–1080: captions.

## Components (`kit/codecast/`)

```tsx
import { CodeStage, CodeEditor, Terminal, PreviewPane, FlowDiagram, HostCam } from "../kit";

<CodeStage series="CODE TO VIDEO" episode={2} chapter="spring()" step={3}>
  <CodeEditor x={70} y={120} w={1010} h={790} title="src/MyVideo.tsx" code={CODE}
    type={[{ lines: [5, 7], at: cue("spring") }]}                 // typed in on the word
    highlight={[{ lines: 5, at: cue("damping"), until: cue("Hasilnya") }]}
    marks={[{ line: 5, match: "damping: 10", at: cue("sepuluh") }]}
    callouts={[{ line: 9, at: cue("detik"), text: "= 2 detik" }]}
    remove={[{ lines: 4, at: cue("hapus") }]} />
  <PreviewPane x={1110} y={120} w={760} h={540} at={cue("lihat")} frame={pf} total={90}>
    <MiniComposition frame={pf} />                                // drawn at 1920×1080, scaled down
  </PreviewPane>
  <Terminal x={200} y={520} w={1360} h={330} entries={[{ at: cue("render"), cmd: "npx remotion render", progress: { dur: 46, total: 150 }, done: "✔ out/video.mp4" }]} />
  <FlowDiagram nodes={[...]} edges={[{ from: "a", to: "b", at: cue("..."), flow: true }]} />
  <HostCam x={1630} y={700} size={230} name="MAS DEV" pose="point" />
</CodeStage>
```

- **Line numbers are 1-based** and refer to the final `code`. Lines in a `type` op are hidden until typed;
  everything else is already on screen. The editor auto-scrolls to the caret / active highlight.
- `remove` = red strike, then the line collapses (diff feel). Pair it with a `type` on the replacement line.
- `marks` box a substring (one box even across tokens). `callouts` pop a pill right after the line.
- `PreviewPane` gets its own preview frame `pf`, usually `(frame - cue("...")) % loop`, so the scrubber
  and the mini composition agree. Reuse the episode's real component inside it: the viewer sees the
  code and its output move together.
- Diagrams: `FlowDiagram` nodes at center x/y; edges clip to boxes, draw in, `flow: true` sends packets.

## Writing the narration

- Tutorials explain, so narration runs ~2.3 words/s. One idea per scene, 10–18 s per scene.
- Say code names in plain words ("use current frame", "Math random"): the screen shows the exact API.
  Anchor cues on those spoken words (`cue("use current frame")`).
- Numbers the way the voice says them ("seratus lima puluh frame") so cues resolve.
- Every scene: show the concept (diagram or analogy) **then** the code **then** the result in the preview.

## Episode skeleton (≈ 3 min)

1. Hook (showreel / end result first) → 2. series title + roadmap → 3. why → 4–5. concept (analogy, diagram)
→ 6–9. code steps with live preview → 10. pitfall / golden rule → 11. render / result → 12. recap + next episode.

## Audio

- TTS: ElevenLabs or edge (`id-ID-ArdiNeural`). A storyboard can pin one ElevenLabs key with
  `"ttsKeyEnv": "ELEVENLAB_API_KEY_3"` (only that key is used, no failover).
- Music: `"music": { "default": "lofi", "base": 0.16, "duck": 0.06 }` (generate_bgm.py `lofi`).
- SFX sparingly: `pop` on reveals, `ding` on the key insight, `kaching` on a finished render.
- Write scenes as TSX (`src/scenes/*.tsx`, registered in `src/scenes/index.ts`); director-mode JSON
  does not cover code windows.

## QA

- Render half-scale stills of the last third of each scene (everything visible) and check: no code
  clipped at the window bottom, nothing under the host cam, captions clear of content.
- `check_beats.mjs` must report `✓ all beats resolve` (sfx cue phrases included).
