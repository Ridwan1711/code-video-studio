---
name: directed-motion
description: >-
  Make character and object animation feel DIRECTED, not described: anticipation, squash & stretch,
  poses on twos, smear frames, hit-stop, impact frames, camera push and shake, follow-through, a
  disciplined palette, a painted finish and seamless loops. Use when a scene has an action beat (jump,
  kick, strike, catch, landing, reveal), when motion looks stiff, floaty, linear or "AI", when asked
  for "directed"/"diarahkan", "biar lebih hidup", "kayak animator beneran", or a described-vs-directed
  comparison. Works on top of any code-video-studio style.
---

# Directed motion: decide when, how and where, instead of tweening A to B

A **described** animation does what the prompt literally says: start pose, end pose, linear tween,
default colours. A **directed** one makes decisions: it waits before acting (anticipation), arrives with
weight (easing, squash), stops time on the important frame (hit-stop), tells the eye where to look
(camera, accent colour, impact frame), lets things settle (follow-through) and comes back to frame 0
without a pop (loop). Same idea, same character, completely different video.

Proof in this folder: two Remotion projects that render the SAME action twice, described on top and
directed below, with the techniques named chapter by chapter.

| Example | Action | Directed look |
| :--- | :--- | :--- |
| [`examples/stickman-kick`](./examples/stickman-kick) | Stickman flying kick into a punching bag | Paper + ink + one red. Hit-stop 6 f, 2-frame inverted impact frame, red disc, "BUGH!", smear on the kicking leg, headband follow-through |
| [`examples/chibi-jump`](./examples/chibi-jump) | Chibi jumps, catches a star with his hair tuft, lands, flicks it back | Five-tone dusk palette, yellow only on the star. Crouch anticipation, squash & stretch, hang time, star eyes, landing shake |

Both: 1080x1920, 30 fps, ~34 s, one 120-frame action cycle (frame 120 = frame 0) plus `*Loop` compositions.

## Files

| Path | What it is |
| :--- | :--- |
| [references/principles.md](./references/principles.md) | **Read first.** The beat sheet and every principle with real frame numbers and values |
| [references/painted-look.md](./references/painted-look.md) | Polish: layered painted shading, AO, grain, white-hot lightning, perspective floor, finishing passes, render notes |
| `lib/directing.ts` | Pure helpers: `track` (per-key arrival easing), `onTwos`, `freeze` (hit-stop), `isImpactFrame`, `squashStretch`, `breath`, `drag`, `settle`, `shake`, `pushIn`, `smearPolygon`, `checkLoop`, `loopJump` |
| `lib/lightning.ts`, `lib/Bolt.tsx` | Fractal branching bolt, `restrike()` flicker, an SVG `<Bolt>` for Remotion |
| `examples/*` | Full Remotion projects (`npm install && npm run dev`) |

## Workflow

Use it inside a code-video-studio project (copy `lib/` into `src/directed/`) or start from an example.

1. **One sentence, one moment.** Write the idea ("stickman kicks the bag") and pick the single frame the
   cycle exists for (the foot meets the bag). Everything below points at it.
2. **Palette.** 4-5 colours, one hue family, one accent that appears only at the moment. Write it in
   `palette.ts` with a comment saying where the accent is allowed. No default primaries.
3. **Beat sheet.** In a comment at the top of `motion.ts`, list the frames: idle, anticipation (+ hold),
   release, accelerate into the hit, hit-stop, key moment, gravity, landing, recovery, back to frame 0.
   Calm, then burst, then calm. See principles.md §0.
4. **Key the main track(s)** with `track()`. Holds are two keys with the same value. Choose the arrival
   easing per key: `outCubic` leaving the ground, `inQuad` falling, `inCubic` into a hit.
5. **Body.** One signed `STRETCH` track drives `squashStretch()`, scaled from the contact point.
   Poses `onTwos()`, camera and FX on ones. Add a smear on the 1-2 fastest frames.
6. **Impact.** Hit-stop 4-8 frames, an impact frame (inverted palette or tinted flash) for 1-2 frames,
   contact FX in the accent colour, decaying `shake()`.
7. **Camera.** `pushIn()` around the moment, a `moment` 0..1 track that also drives the vignette.
8. **Follow-through.** Hair, cloth, tails, the target: `drag()` / `velocity()` / `settle()`, all at rest by
   the end of the cycle.
9. **Loop check.** `checkLoop({...tracks}, CYCLE)` returns `[]`; render the `*Loop` composition and watch
   the wrap. Idle periods must divide the cycle.
10. **Polish pass** from painted-look.md: shading on the hero, grain, vignette, floor contact (shadow that
    shrinks with height), flash tint. Then stills at the anticipation, the hit and the landing:
    `npx remotion still src/index.ts <Comp> out/hit.png --frame=<HIT>`.

```ts
import {Key, track, onTwos, squashStretch, shake, pushIn, isImpactFrame, outCubic, inQuad, inCubic, linear} from './directed/directing';

const CYCLE = 120, HIT = 56;
const Y: Key[] = [[0, 0], [34, 0], [56, -300, outCubic], [64, -310], [86, 0, inQuad], [120, 0]];
const STRETCH: Key[] = [[0, 0], [20, 0], [32, -1], [35, -1], [37, 1, linear], [56, 0], [86, 0.6], [88, -1.1, linear], [93, 0.35], [104, 0], [120, 0]];

const f = frame % CYCLE, g = onTwos(f);
const {sx, sy} = squashStretch(track(g, STRETCH));
const cam = {zoom: pushIn(f, {wind: 34, hit: 58, hold: 76, out: 92, end: 120}), ...shake(f, [{at: 88, amp: 16}])};
const invert = isImpactFrame(f, HIT);
```

## Described vs directed comparison videos

The format that sold the idea: split 9:16 screen, top panel the described version (labelled), bottom the
directed one, same action, synced. A title, then one chapter per principle (~4-5 s each) with a short
Indonesian caption naming what changed, then a full-screen directed loop and a closing line.
Both examples are built this way (`Main.tsx` holds the chapters, `Panel.tsx` renders either mode from
`directed()` / `described()` in `motion.ts`). To make a new one, copy an example, replace the character
and the two motion functions, keep `Main.tsx`'s structure.

## QA checklist

- [ ] There is a hold before every big action, and the hit holds 4+ frames.
- [ ] No segment of the main action is linear start-to-end (linear only for 1-2 frame snaps).
- [ ] The accent colour appears only at the moment (and at most one recurring prop).
- [ ] The camera moves at least twice per cycle (push in, ease out) and shakes on contact.
- [ ] Secondary parts lag the body and are at rest at the cycle end.
- [ ] `checkLoop()` is empty and the loop composition shows no pop at the wrap.
- [ ] Stills at anticipation / hit / landing each read as a strong pose on their own (silhouette test).
- [ ] Nothing moves without a cause: particles come from the hit, flashes from the bolt, dust from the feet.

## With the rest of the studio

- Voice-driven scenes: put the key moment ON the spoken word (`HIT = cue("BUGH")`) and build the beat
  sheet backwards from it, so the anticipation starts before the word.
- `anti-slop`'s humanize helpers make many small elements feel hand-placed; this skill is for the one action
  that carries the scene. Use both.
- Kit `Stickman` / `AnimeCharacter` scenes: drive their pose props from `track()` tracks instead of springs
  when the beat needs a hold or a hit-stop; springs cannot hold.
