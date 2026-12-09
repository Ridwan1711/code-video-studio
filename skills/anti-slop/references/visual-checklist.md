# Visual checklist: motion that does not feel templated

Run through this after the scenes are written and before the final render. The linter already
catches two of these automatically (uniform beat spacing, every element using the same `enter`).

## 1. Timing

- [ ] Elements do not all land exactly on the spoken word: use `humanAt(cue("word"), "<seed>")` (3 frames early to 2 late) for 1 in 3 reveals; keep the key punchline exactly on the word.
- [ ] Lists of 3+ items use `humanStagger` (uneven gaps), not a fixed `at + i * 8`.
- [ ] No scene where every beat is evenly spaced (the linter reports `uniform-beats`).
- [ ] At least one held moment per scene: nothing moves for 0.4 s after a reveal.

## 2. Entrances

- [ ] Not every element uses the same `enter`. Use `pickEnters(n, seed)` or pick on purpose: `stamp` for verdicts, `rise` for people, `slideL/R` for contrast pairs, `pop` for small things.
- [ ] Max 60 % of elements share the default `pop` (the linter reports the top share).
- [ ] The first element of the scene enters differently from the last.

## 3. Motion quality

- [ ] Hand-drawn things (arrows, underlines, circles) get `handWobble` or a seeded wobble: dead-straight lines are a tell.
- [ ] Idle characters breathe (`breathe(frame, seed)` on scale 1.0 to 1.012) and blink on their own seed.
- [ ] Two characters never share the same idle phase: give each its own `seed`.
- [ ] Camera: at most one move per scene, ease in and out, never a constant-speed zoom.
- [ ] No more than one particle burst or shake per 5 seconds.

## 4. Look

- [ ] One accent color per scene, not a rainbow of default palette entries.
- [ ] Text sizes come in 3 steps at most, and the biggest one is used once per scene.
- [ ] Empty space is intentional (no element fills every corner).
- [ ] Backgrounds differ between scenes, but share one palette family.

## 5. Sound

- [ ] SFX are not on every beat. Silence is a beat too; skip 1 in 3 reveals.
- [ ] The same SFX does not repeat 3 times within 10 seconds (vary pitch or pick another).
- [ ] Music ducks under the voice (`duck` 0.05-0.08) and mutes on a punchline (`musicMute`).

## 6. Final pass

- [ ] Watch the first 3 seconds with the sound off: does something change at 0.5 s?
- [ ] Watch one scene and guess when the next element will appear. If you can, add variance.
- [ ] `python3 -I .agents/skills/anti-slop/scripts/slop_check.py projects/<slug>` is under 25.
