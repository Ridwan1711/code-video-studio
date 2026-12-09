---
name: anti-slop
description: >-
  Make Animation Studio videos stop feeling AI-generated. Use BEFORE TTS on any storyboard (all series:
  Budi, Fakta-Mitos, Mesin, Farmer Wawan, Code to Video): lint the script for AI phrases and flat
  rhythm, rewrite it in a real Indonesian spoken voice, set TTS delivery (pauses, emotion), and
  humanize motion (uneven stagger, varied entrances, hand wobble). Also the factory QA gate.
---

# Anti-slop: scripts, voice and motion that feel made by a person

"Slop" is the feel of AI output: announcer openers ("Mari kita selami"), brochure words, the same
sentence length ten times, every card popping in on a metronome. Viewers sense it in 3 seconds and swipe.
This skill has four parts, run them in this order.

| # | Part | Where | What you do |
| :-: | :--- | :--- | :--- |
| 1 | **Script humanizer** | [references/indonesian-voice.md](./references/indonesian-voice.md) | Banned phrases, rhythm rules, per-series register, a 9-step rewrite procedure, real before/after examples |
| 2 | **Linter** | `scripts/slop_check.py` | Scores `storyboard.json` 0-100 (higher = more slop). Findings say what to change |
| 3 | **TTS humanizer** | [references/voice-delivery.md](./references/voice-delivery.md) | `...`, `pauseBefore`, emotion per line, fillers; always consistent with the anti-clipping rule |
| 4 | **Visual humanizer** | [references/visual-checklist.md](./references/visual-checklist.md) + kit `core/humanize.ts` | Seeded jitter, uneven stagger, varied entrances, subtle hand wobble |

## Workflow (run before `generate_tts.py`)

```bash
python3 -I .agents/skills/anti-slop/scripts/slop_check.py projects/<slug>          # report
python3 -I .agents/skills/anti-slop/scripts/slop_check.py projects/<slug> --all     # every finding
python3 -I .agents/skills/anti-slop/scripts/slop_check.py projects/<slug> --max-score 40   # exit 1 above 40
```

1. Run the linter. Under about 25 is "human"; 25-55 "mixed"; above 55 "slop" (a publish gate should fail there).
2. Rewrite the flagged lines by hand following `indonesian-voice.md` (never by regex; the fixes in each
   finding say what kind of change is needed). Keep the series voice (your series bible).
3. Place the pauses per `voice-delivery.md`, then run the linter again until it is under your target.
4. Only then generate TTS. Re-running TTS after a script change costs credits.
5. In scenes, use the `humanize` helpers (below) and tick the checklist in `visual-checklist.md`.

What the linter checks (all deterministic, stdlib-only Python 3, Indonesian + English): banned phrases and
hook crutches, sentence-length variance, repeated openers, rule-of-three habit, punctuation and emoji
density, generic hooks, uniform beat spacing, every element using the same `enter` animation, flat TTS
delivery (no `...`/`pauseBefore`/padding anywhere), and packaging (title/caption/hashtags). `--json` prints
machine-readable output. Tests: `python3 -I scripts/test_slop_check.py`.

## Visual helpers (`kit/core/humanize.ts`, exported from the kit)

```tsx
import { humanStagger, humanAt, jitterFrames, handWobble, wobbleTransform, breathe, pickEnters } from "../kit";

const times = humanStagger(5, { seed: "cards", gap: 9 });   // uneven on purpose, not 9, 9, 9, 9
<Pill at={humanAt(cue("tiga"), "pill")} />                  // lands a hair early or late of the word
<g transform={wobbleTransform(frame, { seed: "arrow", amp: 1.5 })}>…</g>
const enters = pickEnters(6, "scene3");                      // varied entrances, no immediate repeats
```

All are pure functions of (frame, seed); no `Math.random()`. Showcase: `AntiSlopCompare` (robotic vs
humanized side by side, `docs/showcase/anti-slop.png`).

## As a publish gate

In our studio a nightly factory (`factory/qa.py`, not part of this repo) runs the linter on every episode before publishing. Above `QA_SLOP_MAX` (default 55) the
episode goes to draft like any other QA problem. `QA_SLOP=warn` only reports, `QA_SLOP=off` skips.

## Measured on the existing episodes (Dec 2026)

Scores of already-published episodes are low, which is the point: the linter is not noisy on good scripts.
budi-ep1 7, budi-ep9 4, budi-ep15 4, fakta-mitos-ep1 6, fakta-mitos-ep5 10, mesin-ep1 6, mesin-ep3 15,
code2video-ep1 8, code2video-ep5 4, tips-anti-burnout 12, wawan-ep1-pixel 9. The bundled
`scripts/fixtures/sloppy.json` scores 100 and `human.json` 0. Typical remaining findings on real
episodes: `flat-delivery` (no `...` or pauses), the Pertama/Kedua/Ketiga ladder and "Tonton sampai habis" in captions.
