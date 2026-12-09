---
name: image-to-code
description: >-
  Turn an attached image (AI-generated character, sticker, mascot, logo, chibi card) into code for
  Remotion videos: remove the background, vectorize it into a clean two-layer SVG (palette colour fills +
  crisp line art), and optionally split it into animatable parts (head, ears, arms, tail, body) played by
  a React rig with tilt, wave, swing, twitch, breathing and blinking. Can also re-pose a character from any
  pose into a clean A-pose or T-pose (front, plus a back view for backpacks, tails, capes) and auto-rig it.
  Use whenever the user attaches or points to a picture and wants a cut-out, a transparent PNG, a vector,
  an A/T-pose or turnaround of a character, or wants that art to move in a video.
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

## 3. Best rig: a parts sheet, assembled

The cleanest rig comes from an image model drawing every body part apart (hidden areas filled in, rounded
joint ends), then `assemble_parts.py` putting them together: no seams, so big gestures (waving) work.
Free: hand the user the prompt in [references/parts-sheet-prompt.md](./references/parts-sheet-prompt.md)
for ChatGPT / Gemini, with their character (a clean A/T-pose works best).

```bash
python -I .agents/skills/image-to-code/scripts/assemble_parts.py neko_parts.png --out-dir projects/<slug>/public/rig_neko \
  --eyes "cx,cy,rx,ry;cx,cy,rx,ry"   # eyes in sheet pixels, optional
```

Check `parts_numbered.png` (labels guessed from an exploded T-pose layout) and `assembled_pivots.png`;
fix labels in `labels.json` and rerun with `--labels`. Then play `rig.json` with `VectorRig`.

## 4. Any pose to A-pose / T-pose, then auto-rig

> **The automatic re-pose needs a PAID API key** (`FAL_KEY`, fal.ai, about $0.04 per view). Without it the
> skill switches to the **free web mode**: `repose.py` writes a ready-to-paste prompt and an upload list,
> the user generates the image in ChatGPT, Gemini, Qwen Chat or another chat app on its free daily quota,
> saves it, and `--finish` continues. Never ask for a key or pay without the user's OK.

A character in a random pose (arms crossed, holding something) needs hand-drawn part polygons. Re-posed
into an A-pose or T-pose, every limb has its own pixels and the rig is computed.

```bash
S=.agents/skills/image-to-code/scripts
# 1. re-pose (front, plus back when the back has details); --heads = height in head heights (chibi 2-3, adult 7-8)
python -I $S/repose.py char.png --out-dir out --name fox --pose a --heads 3 --back "small backpack, fox tail"
#    no FAL_KEY -> free web mode: hand out/fox_a_WEB_PROMPT.md to the user (translate the steps into their
#    language, keep the prompt in English), wait until they saved out/fox_a_front.png (+ _back.png), then:
python -I $S/repose.py char.png --out-dir out --name fox --pose a --heads 3 --back "small backpack, fox tail" --finish
# 2. auto-rig each view (check out/fox_front_parts_joints.png), then build the vector parts
python -I $S/auto_rig.py out/fox_a_front_nobg.png --guide out/guide_a_front.json --out out/fox_front_parts.json \
  --eyes "cx,cy,rx,ry;cx,cy,rx,ry" --build projects/<slug>/public/rig_fox_front
python -I $S/auto_rig.py out/fox_a_back_nobg.png --guide out/guide_a_back.json --out out/fox_back_parts.json \
  --build projects/<slug>/public/rig_fox_back
```

| Step | Script | What it does |
| :-- | :-- | :-- |
| Pose guide | `scripts/pose_guide.py` | Gray mannequin in the target pose with the character's proportions (front with face marks, back with a hairline), joints JSON, optional OpenPose skeleton for ControlNet. |
| Re-pose | `scripts/repose.py` | Sends [character, mannequin] to an image-edit model: Qwen-Image-Edit-2511 + AnyPose LoRA (Apache-2.0). Back view = turn-around of the new front. Cuts every result out. Backends: `auto` (default: fal when `FAL_KEY` is set, else web), `web` (**free**: prompt + upload list for a chat app, then `--finish`), `fal` (**PAID API KEY**), `comfyui` (local GPU, your API workflow with placeholders). |
| Auto-rig | `scripts/auto_rig.py` | Snaps the guide joints to the silhouette (neck, arm axis, hand tip, limb radius) and writes a `split_parts.py` spec: body, head, upper arm and forearm per side, with pivots, parents and idle motions. `--build` runs `split_parts.py`. |

Always look at `<out>_joints.png` before `--build`. Hair or a cape over the arms hides them from the
silhouette: fix the joints with `--joints` + `--arm-radius` (read them off its grid), add a tail with
`--tail x,y;x,y;...` (`--tail-front` on a back view). Already have an A/T-pose sheet? Skip `repose.py`:
crop each view with `remove_bg.py --crop` and go straight to `auto_rig.py --pose t|a --heads N`.

Gestures (wave, point) go through `VectorRig` `overrides` on `arm_r_upper` / `arm_r_lower`. Details,
ComfyUI placeholders, how joints are found, animation recipes and limits:
[references/pose-normalize.md](./references/pose-normalize.md).

## Rules

- Check `<name>_preview.png` before using the SVG. Parts of the subject missing: lower `--tol` (e.g. 10);
  background left: raise it (e.g. 22). Busy photo backgrounds need `--bg ai`.
- `--bg ai` needs `rembg` and a one-time model download (~170 MB model, ~250-300 MB with dependencies).
  Do not install it without the user's OK.
- For rigs, render stills at the motion peaks and look at the seams up close before rendering the video.
- `repose.py` with `FAL_KEY` set uploads the image to fal.ai and costs money (about $0.04 per 1024x1024 view
  at the time of writing). Ask the user before the first paid run. No key: give them the free web-mode
  prompt instead of asking them to buy one; the web mode uploads nothing itself.
- Compare the re-posed character with the source (face, outfit, colours, accessories) before rigging. A
  wrong detail: add `--extra "what it should look like"` or try another `--seed`.
- Only convert images the user owns or may use (their own AI generations, their logos). Do not trace
  someone else's character, logo or artwork to pass it off as ours.
