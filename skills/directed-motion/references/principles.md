# The directing principles, with numbers

Every number below comes from the two working examples (`examples/chibi-jump`, `examples/stickman-kick`),
both a 120-frame cycle at 30 fps (4 s). Scale the frame counts if your cycle is longer, but keep the
ratios: the beats are what make it read.

## 0. Plan the cycle as beats before writing a key

Write the beat sheet first, as frames, in a comment at the top of `motion.ts`:

```text
 0-24   idle (bounce/breath, period divides 120)
24-41   ANTICIPATION   sink, pull back, hold 5 frames
41-51   release        fast out (outQuad / outCubic)
51-56   accelerate     INTO the hit (inCubic)
56-62   HIT-STOP       nothing moves, 6 frames
56-57   IMPACT FRAME   colours invert, 2 frames
62-70   key moment     float, camera at peak
70-83   gravity        inQuad into the floor
83-92   land           squash, dust, small shake
92-120  recover        settle, return to frame 0 pose exactly
```

Rule of thumb for a 4 s cycle: about 1/3 calm, a short sharp middle, 1/3 recovery. **Calm, then burst.**
A piece where everything is busy has no moment.

## 1. Look and palette: decide it, do not accept defaults

- 4-5 colours total. One hue family plus **one accent** that only lives where the eye must go.
  - Paper + ink + one red (stickman): `#EFE6D4 #DDD0B8 #5E574C #17161C` + `#E5372A`, red only at the hit and the headband.
  - Dusk (chibi): five warm tones, yellow reserved for the star.
  - Night storm (Petir v2): violet family `#1E1560 #3B2CA8 #5D4BE0 #9C8CFF`, white-hot, pink `#FF4F9A` accent.
- The "described" version uses software defaults: `#87CEEB` sky, `#00B050` grass, `#0000FF` lines. Pure
  saturated primaries are the single fastest tell of an undirected piece.
- Show the swatches on screen once when you are explaining the piece (the comparison videos do).

## 2. One moment

Pick the ONE frame the whole cycle exists for (the catch, the kick, the strike). Everything else points to it:
the camera peaks there, the accent colour appears there, the vignette tightens there (`moment` 0..1 track
drives all three), and it is held longer than physics would allow (hang time, hit-stop).

## 3. Anticipation

Before any big action, move the opposite way first and **hold**.

- Chibi jump: crouch from frame 20 to 32 (`STRETCH -1`), hold 32-35, then stretch to +1 in 2 frames (`linear`).
- Stickman kick: `CROUCH` at 36, held to 41, arms pulled back; then `LAUNCH` with `outQuad`.
- Petir: the cloud squints, squashes 24%, lifts 30 px and crackles for ~0.9 s before the strike.
- The camera anticipates too: zoom 1 -> 0.95-0.98 just before it pushes in.

## 4. Squash, stretch, and the easing of arrival

- Stretch along the direction of travel on take-off and while falling, squash on contact, overshoot once,
  settle. Chibi values: stretch +1 at take-off, +0.6 falling, -1.1 on landing, +0.35 overshoot.
- Scale from the feet / contact point, not the centre (`translate(0, base) scale() translate(0, -base)`).
- `track()` keys carry the easing of the segment that ARRIVES at them:
  take-off `outCubic` (fast out of the floor, slow into the apex), fall `inQuad` (gravity), the snap of a
  kick `inCubic` (accelerates into the target). Linear between start and end = described.

## 5. Pose on twos + smear frames

- Character poses on twos (`onTwos(f)`), camera and FX on ones. The contrast reads as hand-drawn.
- On the 1-2 fastest frames, replace motion blur with a **smear**: the swept shape of the limb between the
  previous drawing and this one, filled with the limb colour (`smearPolygon(feet, knees)`).
  Stickman: smear on frames 52 and 54 only. Chibi: a stretched body ghost for 2-4 frames on take-off,
  fall and flick. Petir: a one-frame chroma-split column (pink/cyan/white) for the drop.
- Never smear more than ~3 frames in a row; it turns into blur.

## 6. Impact: hit-stop, impact frame, shake

- **Hit-stop:** freeze the pose 4-8 frames on contact (`[HIT, KICK], [HIT+6, KICK]`, or `freeze()`).
- **Impact frame:** 1-2 frames with the palette inverted (paper becomes ink, ink becomes paper, the accent
  stays). Petir uses a full-screen lilac flash at 0.35-0.8 alpha instead.
- **Contact FX:** accent disc behind the contact growing to ~115 px in 3 frames, 26 radial speed lines for
  10 frames, a two-layer starburst, an onomatopoeia ("BUGH!") with a thick paint-order stroke, scaled
  0.6 -> 1.2 -> 1.0.
- **Shake:** exponential decay, `amp * exp(-t / 4)`, x and y on different sines. 16-22 px on the big hit,
  6-8 px on the small ones. The dent / squash on the target lasts the hit-stop then relaxes over 8 frames.

## 7. Where the eye goes: camera and framing

- The camera is part of the acting: pull back on the anticipation, push in with `inCubic` to land exactly on
  the hit (zoom 1.18-1.24), drift during the key moment, ease back with `outQuad`.
- A vignette that tightens with `moment` (0.45 -> 0.9 opacity) and empty space around the subject.
- Speed lines only while travelling fast, horizontal and short; radial only at the hit.

## 8. Follow-through and overlapping action

- Secondary parts read the body's past: hair tuft from velocity (`-v * 0.7`, clamped), headband tails from
  the head position 2, 4, 6, 8 frames ago with fixed segment length (cloth cannot stretch).
- Targets react after the hit-stop, not during: the bag swings `settle()` from frame 62 and is at rest by 120.

## 9. The perfect loop

- Frame `CYCLE` must equal frame 0: every track's first and last key hold the same value (`checkLoop()`).
- Idle oscillations use periods that divide the cycle (12, 20, 24, 30, 40, 60, 120 for 120).
- Anything that left (the star, the bag swing, dust) must come back or finish before the wrap. The described
  version lets the star pop back and the stickman moonwalk to his start: that pop is what a broken loop looks like.
- Check it: render the `*Loop` composition and watch the wrap, or run `loopJump(valueAt, CYCLE)` on y, zoom and
  any swinging angle. `wrapJump` should be no bigger than a normal frame step.

## 10. What to avoid (the "described" tells)

Linear tweens from start to end pose. No holds. Everything moving at once. Default colours. Blurry
grey shapes. Round generic particles. Camera locked off. A loop that pops. Effects with no reason
(glow on everything, sparkles that are not caused by anything). Text explaining what the motion should show.
