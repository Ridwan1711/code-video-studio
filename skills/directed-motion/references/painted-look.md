# Polish: the painted look (lessons from the Petir v2 critique)

The first storm-cloud piece had good timing but lost to another studio's version on looks. The lesson
the creator agreed with: **polish wins, not "anime style"**. A simple face is fine. What closed the gap:

| Problem in v1 | Fix in v2 | How |
| :--- | :--- | :--- |
| Flat vector blobs | Layered painted shading | Each puff: base fill, 3 soft radial discs offset up-left (lit side, lighter each), one darker disc low-right (core shadow) |
| Shapes merge into one mass | Ambient occlusion between forms | Before painting each puff, darken what is already there with a radial gradient (`source-atop`), ~55% alpha of the darkest tone |
| Clean digital edges | Ink line on the shadow side only + a painted glint | Partial ellipse stroke on the lower arc, a short white arc on the lit side |
| Plastic surface | Grain and dry-brush flecks | ~5000 1.4 px dots at 0-9% alpha (light and dark), a dozen short arcs in a darker tone |
| Thick yellow zigzag bolt | Thin, white-hot, branching lightning | `lib/lightning.ts`: midpoint displacement, 3 forks, glow + lilac + white core, additive |
| Bolt fades out | Restrike flicker | `restrike(dt)`: 1, 0.12, 0.95, 0.25, 0.8, then exponential decay |
| Character floats in a void | Perspective floor | An ellipse ring squashed to 18% height + a glowing pool under the subject that brightens with the strike |
| Light comes from nowhere | Lit from inside | A second pre-rendered "lit" version of the character, cross-faded by the strike brightness |
| Rainbow of accents | One hue family | Violet ramp + white-hot + one pink accent, nothing else |
| Busy idle | Calm idle | 5 px sine bob, 0.8% breath, blink every 3.4 s. Save the energy for the burst |

## Pre-render the expensive parts

Painted shading is too slow to redo every frame. Paint the character once into an offscreen canvas at
2x (or once as an SVG `<filter>`/`<pattern>`), then draw that image each frame with transforms for
squash, lean and lift. Paint two versions when lighting changes (normal and lit) and cross-fade.

In Remotion SVG the same idea: build the shading as static `<defs>` (gradients, a turbulence grain
filter) and only animate transforms and opacities. Keep per-frame work to transforms.

## Finishing passes (whole frame)

1. Background: near-black with one soft radial glow low in the frame (where the floor is).
2. Full-screen flash on impact: tinted, not pure white (`rgba(236,228,255, 0.35-0.8)`), one or two frames.
3. Vignette: radial, transparent to ~70% black at the corners.
4. Film grain: a 256 px noise tile, `screen` at 4% alpha, offset by a seeded random every frame.
5. Fade from black over the first 0.3 s so the first frame is not a hard cut (except in seamless loops).

## Render pipeline notes

- Remotion: `npx remotion render src/index.ts <Comp> out/x.mp4 --crf=24 --concurrency=4`
  (add `--browser-executable=/usr/bin/google-chrome` in a sandbox with Chrome but no download). About 2 minutes for 34 s.
- Canvas page (no Remotion): expose `window.renderAt(t)`, drive it with Playwright, grab a JPEG of the canvas
  per frame, pipe to ffmpeg. Re-encode with `-crf 26 -tune grain`, otherwise grain makes the file ~100 MB.
