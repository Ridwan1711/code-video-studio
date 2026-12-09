# Parts sheet: let an image model draw the puppet parts, then assemble them

Cutting a finished picture into parts (`split_parts.py`, `auto_rig.py`) leaves holes where one part hid
another: the sleeve over the hair, the neck under the hood. An image model can instead draw every part
apart, with the hidden areas filled in and rounded joint ends, like a paper cut-out puppet.
`assemble_parts.py` then finds the parts, puts them together and writes the rig. No seams, so the rig can
take big gestures (waving, pointing) and not just idle motion.

Tested on a chibi neko girl (Gemini): 11 of 11 parts found and labelled, assembled with no manual step,
waving at 80 deg with no visible joint.

## 1. Prompt (free, in ChatGPT / Gemini / Qwen Chat)

Upload the character, best a clean front A-pose or T-pose (`repose.py` makes one), and paste the prompt.
Change the part list to the character: drop the twin-tails for short hair, add ears, wings or a backpack.

```text
Using the attached character, create a 2D animation PARTS SHEET for cut-out rigging. Keep the exact same
art style, colors, line weight and proportions.

Draw each part SEPARATELY on a plain flat white background, evenly spaced, not touching or overlapping,
front view, no labels or text, no shadows. Arrange them like an exploded T-pose: the head at the top
centre, hair pieces beside the head, the torso in the middle below it, each arm to the left and right of
the torso at shoulder height (upper arm next to the torso, forearm + hand further out), the legs below
the torso, the tail at the bottom:
1. Head with hood and ears (no twin-tails), with a short neck stub at the bottom
2. Left twin-tail hair piece
3. Right twin-tail hair piece
4. Torso with clothes, no arms, no head; a short rounded neck stub on top and short rounded thigh stubs at the bottom
5. Left upper arm (sleeve), shoulder to elbow
6. Left forearm + hand, elbow to fingertips
7. Right upper arm
8. Right forearm + hand
9. Left leg with sock and shoe
10. Right leg with sock and shoe
11. Tail, fully visible

Important: draw the hidden areas fully (the arms under the hair, the shoulder tops, the neck). Each
joint end (shoulder, elbow, hip, neck, tail base) must be ROUNDED and extended slightly, so the parts can
overlap and rotate without gaps. Arms horizontal as in a T-pose. Same scale for all parts.
```

Check the result: same face, colours and outfit; every part complete and not touching another; the
same scale. Save it as e.g. `neko_parts.png`.

## 2. Assemble

```bash
python -I .agents/skills/image-to-code/scripts/assemble_parts.py neko_parts.png --out-dir projects/<slug>/public/rig_neko \
  --eyes "1060,482,54,50;1277,482,54,50"     # optional blink: eye ellipses in SHEET pixels
```

Look at `parts_numbered.png` (labels) and `assembled_pivots.png` (the put-together puppet and its pivots).
A wrong label: edit `labels.json` (labels: head, torso, hair_l, hair_r, arm_l_upper, arm_l_lower,
arm_r_upper, arm_r_lower, leg_l, leg_r, tail, ignore) and rerun with `--labels <out>/labels.json`.

How it joins the parts: the head's lowest point sits on the torso's collar; each hair piece is turned
inward (`--hair-angle`, default 26°) so it hangs beside the body, and its flat inner edge is tucked
behind the hood (`--hair-tuck` 0.2 of head width, `--hair-y` 0.7 of head height); each upper arm's inner
rounded end is centred on the torso's shoulder cap, each forearm's inner end on the upper arm's outer end;
each leg's top end on a thigh stub, drawn over the torso's own stubs but cut just under the shorts' hem;
the tail's thinner end goes behind the hips. Because the rounded ends share a centre with the pivot, a
rotation never opens a gap.

Image models tend to draw the arm pieces too long. `--arm-span` (default 2.6, fingertip span in torso
widths; chibi 2.4-2.8, `0` keeps the drawn length) shortens them: each piece slides under its parent and
whatever would poke out past the joint is trimmed.

Layers back to front: tail, hair, forearms, upper arms, torso, legs, head. Compare `assembled_pivots.png`
with the character's own T-pose art: hair flaring out → raise `--hair-angle`; arms too long → lower
`--arm-span`.

## 3. Animate

`rig.json` + one SVG per part (`--no-svg` for PNG layers) play in `templates/VectorRig.tsx` as usual.
Idle: breathing torso, head tilt, hair and tail sway, small arm swing, blink. Gestures with `overrides`:

```tsx
// wave with the image-right arm, from frame 40
const k = interpolate(frame, [40, 52], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
<VectorRig rig={rig} base="rig_neko" t={frame} overrides={k > 0 ? {
  arm_r_upper: `rotate(${-42 * k}deg)`,
  arm_r_lower: `rotate(${(-22 + 14 * Math.sin(frame / 3.2)) * k}deg)`,
} : {}} />
```

Negative rotation lifts an image-right arm, positive lifts an image-left arm. Keep the hand beside the
face, not over it: the head is the top layer, so a forearm raised too steeply disappears behind it.

## Limits

- The layout guess expects the exploded T-pose arrangement above. Any other layout works with a
  hand-made `labels.json`.
- Legs have no knee and arms no wrist joint (the model draws them in one piece). Extra pieces (ears,
  wings, a backpack, thigh + shin) are not placed automatically yet: add them by hand.
- Only the front view. A back view needs its own sheet (same prompt, "back view").
