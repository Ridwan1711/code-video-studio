---
name: motion-breakdown
description: >-
  Make "motion breakdown" Shorts: a dark editorial explainer where one cartoon hero element
  (a drop, a flame, a cloud, a coin...) loops non-stop while bold titles and italic accents explain
  the craft behind it in 7 numbered chapters, each with a small diagram (palette dots, timeline
  scrubber with a keyframe diamond, anticipation/release/settle bars, the 1-frame smear box,
  on-twos frame strip, focus brackets, loop ring, struck-through "avoid" tags). Opens with a
  split-screen "directed vs described" hook, ends with a self-drawing stat card, a director/crew
  recap and a "Comment KEYWORD" CTA. Remotion + React + SVG, procedural, 1080x1920, ~40 s.
---

# Motion Breakdown (directed vs described)

The format, studied frame by frame: [references/style-analysis.md](./references/style-analysis.md).
The whole video is **data** (`src/script.ts`) plus **one hero component**. The library `src/mb`
(source: `lib/mb`) draws every section, diagram, transition and SFX cue.

## Workflow
```bash
# 1. scaffold (template + src/mb + SFX pack + music via code-video-studio scripts + npm install)
node .agents/skills/motion-breakdown/scripts/new_project.mjs --slug breakdown-api
cd projects/breakdown-api
# 2. pick or build the hero (src/mb/heroes/), write the copy in src/script.ts
npx tsc --noEmit
# 3. contact sheet of stills (one bundle, many frames) -> out/stills/sheet.png
node ../../.agents/skills/motion-breakdown/scripts/stills.mjs --project . --frames 60,300,480,700,900,1100
# 4. render + loudness (-14 LUFS)
npm run render && npm run master
```
In a container without Remotion's own Chrome, pass `--browser-executable <chromium>` to
`remotion render` and `--browser <chromium>` to `stills.mjs`.

## The script (`src/script.ts`)
| Key | What it is |
|-----|-----------|
| `hero` | a `HeroDef` (see below). `DROPLET` ships as the example. |
| `hook` | `topTag/bottomTag` (caps tags), `topWord/bottomWord` (vertical italic words), `line` (lands word by word on the divider), `dur`. |
| `claim` | "`pre` ~~`strike`~~`post`" then "`yesPre` *`yesEm`*". |
| `chapters` | `eyebrow` ("Diarahkan artinya"), `introDur`, `chapterDur` (78 = 2.6 s), `items[]`: `{ title, sub?, diagram, sub2?, avoid?, phases?, dur? }`. Diagrams: `palette`, `moment`, `phases`, `smear`, `focus`, `loop`, `avoid`, `none`. Max 7 (the counter reads `NN / 07`). |
| `stat` | optional proof card: `label`, `badge`, `points` (0..1), `axis`, `value` (count-up), `unit` (italic), `sub`. **Only real numbers** (the sample counts its own frames). Never invent views/followers/sales. |
| `studio` | `line`, `directorTag`, `ideaTag`, `prompt` (the one-line idea), `recap`, `crewTag`, `crewPre` + `crewEm`. The recap tags are the chapter titles. |
| `cta` | `ask`, `verb`, `keyword` (typed into the pink bubble), `promise` + `promiseBold`. |
| `audio` | `music` (`bgm/upbeat.wav`, `tense`, `lofi`), `musicVolume`, `sfx` (auto cues: whoosh on cuts, swish on chapters, pops on tags, thud on every hero hit, ticks while the keyword types, ding on the stat badge). |

Copy rules: titles 1–3 words, subs start with "&" or list the phases with "·", one italic word per
statement, Indonesian casual is fine ("Sekarang studio kita yang ngerjain"). Every chapter must be
visible on the hero: if the hero has no anticipation, do not name a chapter "Antisipasi".

## Building a hero (`src/mb/heroes/<Name>.tsx`)
Copy `Droplet.tsx`. A hero is a **pure function of `t`** (seconds in its loop) drawn in a 600 x 900 SVG box
(x -300..300), floor near y 770. Props: `t`, `quality` (`"directed"` | `"described"`), `forceSmear`, `glow`.
Export a `HeroDef`:
- `period` (loop seconds), `moment` (impact time), `anticipation` / `release` / `settle` ranges,
  `smear` (time of the single stretched drawing), `smearBox` (its box in local coords), `centerY`
  (local y that the layout centres), `swatches` (2–4 colours for chapter 01).
- **directed**: grow with back-ease overshoot, idle wobble, anticipation (squash and move against the
  action), fast ease-in release with exactly one smear drawing, a big moment (flash, ring, particles),
  settle; the next cycle starts while the old one settles so the screen is never empty.
- **described**: the same idea flat: grey, linear timing, no squash, no impact. It sells the hook.
- Keep it on screen most of the time; toon shading = gradient body + dark crescent + white highlight
  blobs + accent rim + blurred glow copy. Deterministic randomness only (`rand(seed)`).
Ideas: flame (flicker → flare), cloud (charge → lightning strike), coin (spin → land), seed (sprout),
rocket (crouch → launch), paper plane, bouncing ball, popcorn kernel.

## Library `src/mb`
| Piece | Use |
|-------|-----|
| `Breakdown` / `breakdownFrames` / `sections` / `sfxCues` | the composition, its length, section timing, auto SFX. |
| `type.tsx` | `Rise` (mask push-up), `Words` (word-by-word), `Strike`, `TypeOn`, `Kicker`, `Pill`, `SideWord`, `Em`, styles `TITLE` / `ITALIC` / `CAPS`. |
| `diagrams.tsx` | `Swatches`, `Scrubber` (moment / phases), `SmearBox`, `FrameStrip`, `FocusFrame`, `LoopRing`, `AvoidTags`, `TagCloud`, `StatCard`, `CommentCTA`. |
| `theme.ts` | `PALETTE` (black, ink, accent `#FF2E88`, teal), fonts via `@remotion/google-fonts` (Inter Tight 800, Instrument Serif italic, Inter), `LAYOUT`. Change the accent here for a new series. |
| `anim.ts` | `prog`, `map`, `EASE`, `settle`, `rand`, `onTwos`. |

Need a new section? Write it next to the others in `Breakdown.tsx` with the same tools: local
`useCurrentFrame()`, hero on the global clock (`heroTime(g0 + f)`), text in via `Rise`.

## QA before render
- Stills sheet: titles never collide with the counter, the hero never sits under a title, nothing
  closer than 64 px to the sides, the bottom 250 px stays calm (platform UI).
- Check one frame inside each chapter's first half (diagram visible) and the smear freeze.
- The hero hit lines up with the diamond in the `moment` chapter (same clock).
- After render: `npm run master`, then watch it once with sound.
