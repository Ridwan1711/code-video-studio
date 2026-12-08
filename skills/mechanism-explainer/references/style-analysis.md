# Style analysis: "x-ray slow-motion mechanism explainer"

Reference: a 32 s vertical clip (540x960, 30 fps) that explains how an electric toothbrush works.
This file records what makes that format work, so the skill can reproduce the *format* with our
own look. Do not copy the reference's watermark, handle, title wording or exact art.

## 1. Structure (the part that makes it watchable)
| Time | Beat | What happens |
|------|------|--------------|
| 0–2.5 s | **Hook** | Product at REAL SPEED, doing its job (brush on teeth). Title banner "HOW DOES AN X WORK?" + a red pill with one shocking number ("128 STROKES EVERY SECOND"). |
| 2.5–4 s | **Slow down** | HUD switches to "SLOWING..." and the counter falls. Camera pulls back to the whole object on a stage. A sound word ("POP!", "CLICK!") marks a physical event. |
| 4–6 s | **Myth buster** | Chapter-less card "IT DOESN'T SPIN" while the head swings LEFT / RIGHT (words pop on each side). |
| 6–20 s | **Numbered questions** | `1 WHAT SWINGS IT?` → `2 INSIDE THE MOTOR` → `3 WHAT FEEDS IT?`. Each is a question the viewer is already asking. The camera dives *into* the object; the shell turns to glass (x-ray). Each part gets a callout label with a leader line the moment it is shown. |
| 20–24 s | **All together** | Whole object in x-ray, every label at once, tilted hero angle. |
| 24–30 s | **Speed ramp** | A gauge appears. "x2 FASTER!" again and again (16x slower → 8x → … → REAL SPEED). The counter doubles on every step. Each step has a "x2" pop and a pulse ring on the moving part. |
| 30–32 s | **Loop** | The last frame is the first frame (same camera, same title), so the clip loops seamlessly. |

Rules hidden in this:
- **One continuous camera.** No hard cuts: the camera flies, orbits and dives. Every "scene" is a camera move.
- **Time is a character.** The HUD always tells you how slowed down you are and shows a live counter.
  The motion on screen is truly that speed (a 64x slower swing is visibly slow).
- **Questions, not statements**, as chapter titles. Numbered, so the viewer knows how far along they are.
- **Label only what is on screen right now**, 1–3 labels at a time; labels pop in with a leader line to the part.
- **The x-ray reveal** is the money shot: outer shell fades to frosted glass, inner parts stay solid and colorful.
- **Sound words** (POP!, CLICK!, LEFT/RIGHT, x2) in warm italic colors land on physical events.
- **Short** (30–60 s) and loops.

## 2. Look
- 3D, soft toon shading (2–3 light bands, no texture noise), chunky rounded low-poly parts, saturated part colors:
  copper/orange coils, red + blue magnet halves, yellow battery, teal clamps, yellow gears.
- Glass shells: very transparent, bright fresnel rim, slight blue tint. Inner parts stay opaque.
- Dark navy stage (#1B2040 to #2A3158) with a dim backdrop so the bright parts pop. Soft vignette.
- Motion-blur stand-ins at real speed: spinning parts become blurred discs / ghost copies + arc lines.
- Dotted rotation guides (dashed arcs with arrowheads) around moving joints.

## 3. Interface
- **Top HUD bar** (always on): speed badge (left; red "REAL SPEED", blue "64x SLOWER", gold "x2 FASTER!"),
  a segmented speed meter (middle) and a counter "STROKES A MINUTE 7680" (right, green digits on dark).
- **Title banner**: cream panel, thick dark outline, striped candy border, red keyword, subtitle pill below.
- **Chapter card**: smaller banner with a red numbered circle on its corner.
- **Callouts**: tiny pixel-font tag (cream box, colored side strip) + thin leader line + a dot on the part.
- **Gauge**: semicircle dial with colored zones and the per-second number under it (finale only).
- All UI text is a pixel/retro font, uppercase. The UI sits in the top third; the bottom stays clean.

## 4. Sound (spectrogram)
Continuous bright music bed with a steady rhythmic pulse, plus short transient hits on events.
No obvious long silences. For our Indonesian channel we add a voice-over (the reference relies on text only);
the text banners still carry the story for muted viewers.

## 5. What we do differently (our own identity)
- Hazard-tape (yellow/black) border instead of candy stripes; blueprint-grid floor instead of a brick-wall stage.
- Indonesian UI: "KECEPATAN ASLI", "16x LEBIH LAMBAT", "x2 LEBIH CEPAT!", counter "PUTARAN / MENIT".
- Voice-over + short pixel captions (optional), word-synced: chapters, labels and pops land on narration words.
- Built procedurally in Remotion + React Three Fiber (no 3D files), so every topic is code and renders on the VPS.
