---
name: image-to-code
description: >-
  Turn an attached image (AI-generated character, sticker, mascot, logo, chibi card) into code for
  Remotion videos: remove the background, vectorize it into a clean two-layer SVG (palette colour fills +
  crisp line art), and optionally split it into animatable parts (head, ears, arms, tail, body) played by
  a React rig with tilt, wave, swing, twitch, breathing and blinking. Use whenever the user attaches or
  points to a picture and wants a cut-out, a transparent PNG, a vector, or wants that art to move in a video.
---

# Image to code: cut-out, vector, animated rig

```text
image ──remove_bg──▶ RGBA cut-out ──vectorize──▶ two-layer SVG ──split_parts──▶ part SVGs + rig.json ──VectorRig──▶ Remotion
```

Tested on AI chibi cards (cat girl, bunny boy, witch, fox boy, panda girl, dragon boy, chef girl, dog explorer):
about 90 % likeness at viewing size, ~10 s per 440x500 character on CPU, no GPU, no paid service.
Requirements: `numpy`, `opencv-python`, `vtracer` (`python -m pip install vtracer`, MIT/Apache-2.0, ~1 MB).

## 1. Cut-out + vector (one command)

```bash
python -I .agents/skills/image-to-code/scripts/image_to_vector.py <image> --out-dir <dir> --name cat
# one cell of a character sheet:
python -I .agents/skills/image-to-code/scripts/image_to_vector.py sheet.png --out-dir out --name cat --crop 62,45,440,500
```

Writes `<name>_nobg.png` (RGBA), `<name>_preview.png` (checkerboard: check the mask first), `<name>.svg`
(`<g id="color">` + `<g id="lines">`, source pixel size) and `<name>.json` (report).

| Step | Script | What it does |
| :-- | :-- | :-- |
| Remove background | `scripts/remove_bg.py` | `auto` (default, OpenCV, no download): learns background colours from the border, floods them in from the edge (line art stops the flood), refines with GrabCut, keeps the main subject, drops sparkles/paws/frames. `ai`: rembg `isnet-anime`, only if already installed. `none`: keep as is. |
| Vectorize | `scripts/vectorize.py` | Upscales to ~1800 px, pulls the dark ink out as its own layer (clean line art in the sampled ink colour), palette-reduces the colours in Lab with hue weighted up (keeps pink blush apart from beige skin), traces both with VTracer, merges into one SVG. |

Show it in Remotion: copy the SVG to the project's `public/` and use `<Img src={staticFile("chars/cat.svg")} />`.

## 2. Animated rig (optional)

```bash
python -I .agents/skills/image-to-code/scripts/split_parts.py parts.json --out-dir projects/<slug>/public/rig_cat
```

`parts.json` lists the parts back to front: polygon, pivot, parent, motion, plus the blink eyes. Start from
[references/example-cat-parts.json](./references/example-cat-parts.json) (cat girl: tail, body, two ears, head,
waving arm). The script cuts the RGBA into parts, repaints what hides behind moving parts, vectorizes every
part with one shared palette, and writes `<part>.svg` + `rig.json`.

Play it with [templates/VectorRig.tsx](./templates/VectorRig.tsx): copy it into the project's `src/`, import the
`rig.json`, render `<VectorRig rig={rig} base="rig_cat" t={frame} />`. Motions: `tilt`, `swing`, `wave`,
`twitch`, `breathe`; `overrides` lets a scene beat pose a part (e.g. point the arm on a cue word).

Depth, tuning, seam rules and limits: [references/pipeline.md](./references/pipeline.md).

## Rules

- Check `<name>_preview.png` before using the SVG. Parts of the subject missing: lower `--tol` (e.g. 10);
  background left: raise it (e.g. 22). Busy photo backgrounds need `--bg ai`.
- `--bg ai` needs `rembg` and a one-time model download (~170 MB model, ~250-300 MB with dependencies).
  Do not install it without the user's OK.
- For rigs, render stills at the motion peaks and look at the seams up close before rendering the video.
- Only convert images the user owns or may use (their own AI generations, their logos). Do not trace
  someone else's character, logo or artwork to pass it off as ours.
