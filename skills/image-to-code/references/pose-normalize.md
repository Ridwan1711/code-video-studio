# Pose normalize: any pose to A-pose / T-pose, then auto-rig

```text
char (any pose) ──repose.py──▶ A/T-pose front (+ back) ──remove_bg──▶ cut-outs ──auto_rig.py──▶ parts.json ──split_parts──▶ VectorRig
                   └ pose_guide.py: mannequin with the character's proportions = the pose reference
```

## Why

A character drawn in a random pose (arms crossed, hand on hip, holding a cup) cannot be rigged
automatically: the arms overlap the body, so every cut line has to be drawn by hand and the hidden area
repainted. In an A-pose or T-pose every limb has its own pixels, the cut lines are straight lines between
joints, and one rig can then play any gesture (wave, point, shrug) through `overrides`. The back view gives
the same character from behind (backpack, tail, cape) with the same proportions and canvas position, so a
scene can turn the character around by swapping the two rigs.

## What we build on (all Apache-2.0)

| Piece | Project | Used for |
| :-- | :-- | :-- |
| Image edit model | [Qwen-Image-Edit-2511](https://huggingface.co/Qwen/Qwen-Image-Edit-2511) | multi-image edit with strong character consistency |
| Pose transfer LoRA | [AnyPose](https://huggingface.co/lilylilith/AnyPose) (base + helper, 0.7 each) | "do the pose of the person in image 2" from a reference picture, no ControlNet |
| Pose model (optional) | [rtmlib](https://github.com/Tau-J/rtmlib) (RTMPose, ONNX, CPU) | `auto_rig.py --detect rtmlib` on realistic characters |
| Alternative | [CharacterGen](https://charactergen.github.io) | anime multi-view A-pose (4 views) + 3D mesh, research code, needs a GPU |

Plain ControlNet OpenPose (SD 1.5 / SDXL + IP-Adapter) also works with the `--openpose` skeleton from
`pose_guide.py`, but it keeps the identity worse than a multi-image edit model: outfits and faces drift.
A newer or stronger multi-image editor can replace Qwen at any time: the prompts and the guide are model
agnostic (the free web mode writes them out for any chat app).

## Step 1, the guide (`pose_guide.py`)

`--heads` is the only measurement to choose: the character's height in head heights. Look at the source:
chibi 2-3, cute 3-4, anime teen 5-6, adult 7-8. The mannequin gets that head size, shoulder width, arm
length and limb thickness (interpolated between chibi and adult), so the edit model does not stretch a
chibi into an adult. Front guides carry face marks (eyes, mouth), back guides a hairline arc, so the model
knows which side faces the camera. The JSON next to the PNG holds the joints and the figure's bbox.

A-pose (arms 45 degrees down) is the default: shoulders deform less, the arms look natural in a video
when they swing, and hand-drawn styles rarely draw T-poses well. Use `--pose t` when the character will
gesture a lot with raised arms, or for a game sprite.

## Step 2, the edit (`repose.py`)

- Front: images `[character, front mannequin]`, AnyPose LoRA on, prompt "make the character in image 1
  do the exact same pose as the mannequin in image 2" plus keep-identity rules, white background.
- Back: images `[new front, back mannequin, original]`, no LoRA (a turn-around, not a pose transfer),
  "turn around, same pose, same size and position", plus `--back "red backpack, fox tail"` details.
- The character is cut out and letterboxed on white at the guide's size first, so both images match.
- `--style` and `--extra` add text: the style if the model drifts ("flat cel shading, thick brown
  outline"), and what was hidden in the source ("white sneakers", "the tail is striped").
- Every result is cut out with `remove_bg.py --mode auto` (`--bg ai` for soft-shaded art).

### Free web mode (no API key)

`--backend auto` (default) uses fal only when `FAL_KEY` is set. Otherwise it writes
`<name>_<pose>_WEB_PROMPT.md`: which files to upload in which order, the prompt (with an extra line telling
the chat app that the gray mannequin is only a pose reference), what to check, and where to save the
result. Chat apps with image editing and a free daily quota: ChatGPT, Gemini, Qwen Chat, and others. The
user saves `<name>_<pose>_front.png` (+ `_back.png`, made from the saved front) and the agent runs the same
command with `--finish`, which cuts the results out exactly like the paid path. Results may come back at
another size (e.g. 1024x1536): `auto_rig.py` maps the guide by the figure, not the canvas, so that is fine.

### Paid mode (PAID API KEY)

Cost and privacy: `--backend fal` sends the image to fal.ai and costs about $0.035 per megapixel (one
1024x1024 view ~ $0.04, front + back ~ $0.08; check fal's page for the current price). Ask the user
before the first paid run, and only send images they own. `--backend comfyui` keeps everything local.

### ComfyUI workflow

Build a Qwen-Image-Edit-2511 workflow (TextEncodeQwenImageEditPlus with up to 3 images, the 2511 model,
optionally the Lightning 4-step LoRA and the two AnyPose LoRAs at 0.7), then "Save (API)". Edit the JSON:

| Placeholder | Put it in |
| :-- | :-- |
| `"{{IMAGE_1}}"`, `"{{IMAGE_2}}"`, `"{{IMAGE_3}}"` | the `image` input of each LoadImage node (image 3 only for the back view) |
| `"{{PROMPT}}"` | the prompt text input (may sit inside a longer string) |
| `"{{SEED}}"` | the sampler's `seed` input (becomes a number) |

`repose.py` uploads the images, queues the prompt, waits and takes the first SaveImage output.

## Step 3, auto-rig (`auto_rig.py`)

1. Map the guide joints onto the cut-out: vertically by the figure's height, horizontally by the torso's
   centre and width (measured on mid-torso rows), so a tail, backpack or cape does not shift them.
2. Arms, hand first: the hand tip is the farthest figure pixel along the arm direction near shoulder
   height (a T-pose hand is the figure's horizontal extreme). A candidate is kept only if a trace from it
   leads back to the shoulder, so a tail or prop reaching further than the hand is skipped. The hand span
   sets the shoulders' horizontal scale. The trace (cross-sections from the hand to the shoulder) clips
   anything attached on one side only (hair hanging under a sleeve); a line fit through its centres is the
   arm axis, the half widths give the arm and hand radius. Elbow at 45 %, wrist at 80 %.
3. Neck = the narrowest row between the head centre and the shoulders, never below the top of the arms.
4. Parts: `body` (everything below the neck, breathes; reaches a band under the chin), `head` (tilts on the
   neck), `arm_X_upper` (capsule shoulder-elbow, swings on the shoulder), `arm_X_lower` (forearm + hand,
   swings on the elbow, child of the upper arm). The body is repainted only in a half-disc behind each
   shoulder (`fill_under` with `within`), so lifting an arm shows torso, not a ghost arm.
5. `_joints.png` shows the joints, the cut outlines, the pivots and a coordinate grid: look at it before `--build`.

The silhouette cannot see an arm that is drawn over hair of the same outline (long twin tails hanging
next to the sleeves, a cape). Then the joints are wrong: read the right ones off the grid in
`_joints.png` and pass them, with the arm thickness, which the silhouette cannot measure either:

```bash
# fix.json: {"neck": [480, 530], "shoulder_l": [272, 639], "hand_l": [25, 694], "shoulder_r": [650, 639], "hand_r": [885, 722]}
python -I $S/auto_rig.py neko_front_nobg.png --pose t --heads 2.4 --joints fix.json --arm-radius 44 --hand-radius 62 \
  --eyes "390,395,48,50;585,395,48,50" --tail "356,1000;300,1035;240,1052;170,1047;130,1015;112,980" --tail-width 104 \
  --out neko_front_parts.json --build public/rig_neko_front
# back view: the tail hangs in front of the body
python -I $S/auto_rig.py neko_back_nobg.png --pose t --heads 2.4 --view back --joints fix_back.json --arm-radius 42 \
  --hand-radius 60 --tail "500,868;525,945;...;803,880" --tail-width 72 --tail-front --out neko_back_parts.json
```

Elbow and wrist follow a fixed shoulder or hand unless given too. `--arm-radius` / `--hand-radius` are
half sizes in px (spread fingers need a bigger hand). `--tail` is the tail's centre line, base first,
`--tail-width` its thickness with the outline plus a few px: too thin leaves a static copy of the tail's
outline behind when it swings. Ears or a backpack: add a part by hand (see `example-cat-parts.json`).

A character sheet (front + back on one image, with a title, labels, colour swatches, a floor shadow):
cut each view out with `remove_bg.py sheet.png front.png --crop x,y,w,h --tol 12`; a lower `--tol` keeps a
pastel outfit that is close to the background colour (a pink hoodie on a pink sheet).

## Animating it

`templates/VectorRig.tsx` plays it. Default motions are idle: tilt 2.4 deg, arms 3-4 deg. Gestures go
through `overrides`, e.g. a wave on a cue word:

```tsx
const k = interpolate(frame, [cue("halo"), cue("halo") + 8], [0, 1], { extrapolateRight: "clamp" });
<VectorRig rig={rig} base="rig_fox_front" t={frame}
  overrides={{ arm_r_upper: `rotate(${-70 * k}deg)`, arm_r_lower: `rotate(${-30 * k + 12 * Math.sin(frame / 3) * k}deg)` }} />
```

In an A-pose the image-right arm points down-right: a negative rotation lifts it, a positive one lifts the
image-left arm. Turn-around: cross-fade or squash `scaleX` 1 to 0 on the front rig, then 0 to 1 on the back rig.

## Limits

- The edit model invents what the source hides (the back, a hand behind the body). Check it against the
  source; fix with `--extra` text or another `--seed`.
- Flat pixel art and very complex poses are weak spots of AnyPose (its card says so). For pixel art, repose
  a clean upscale, then pixelate again.
- Big rotations (more than ~10 deg) show the seams at the shoulder and elbow: like the cat rig, keep idle
  motion small and let big gestures cover the joint.
- Legs are part of the body (no walk cycle yet). For walking, split `leg_l` / `leg_r` by hand from the hips.
- Only re-pose characters the user owns or may use.
