# image-to-code: how it works, tuning, limits

## Why not just run a tracer?

Tracing a painted anime image directly (VTracer presets, Potrace, Inkscape) gives lumpy, thick outlines,
loses thin details (fangs, lashes, the nose dot) and turns soft shading into noise. Tested on a chibi card
(440x500), the presets scored roughly like this against the original:

| Variant | Paths | Result |
| :-- | --: | :-- |
| VTracer default, 1x | 711 | close at small size, rough at zoom |
| `photo` preset, 3x | 687 | jagged edges, fang lost, rough wink line |
| `poster` preset, 3x smoothed | 4300 | heavy, noisy |
| palette 40 colours, 3x | 1464 | right colours, but thick lumpy outlines |
| watershed | 36 | too simple, eye detail gone |
| palette 32 via `max_colors` | 1418 | skin shifted pink (wrong) |
| **this pipeline: ink layer + palette layer, 4x** | ~1200-1700 + ~30-85 | crisp line art, fang and lashes kept, colours right |

## Step 1, background (`remove_bg.py --mode auto`)

1. Sample a band 2 % wide around the border, k-means it (k=4) in Lab: those are the background colours
   (a card's fill, its frame, the page). Clusters under 3 % of the band are ignored.
2. A pixel is a background candidate if it is within `--tol` delta-E (default 16) of one of them.
3. Background = candidates connected to the image edge (4-connected). The character's outline is not a
   candidate, so the flood stops there even when the hoodie is the same pink as the card.
4. GrabCut refines it (sure background = eroded flood, sure foreground = deep inside the rest).
5. Keep the biggest part and any part at least 8 % of it (`--keep-ratio`): drops sparkles, paw prints,
   stars, the card frame. Small enclosed holes (< 0.15 % of the subject) are filled; real gaps (between an
   arm and the body) stay transparent because they touch the flood.
6. Alpha is feathered by 1 px.

Works best on flat, pastel or gradient backgrounds, which is what AI character art and stickers usually have.
For photos or busy scenes use `--mode ai` (rembg, model `isnet-anime` for anime art, `u2net` / `birefnet-general`
for photos). It needs `python -m pip install rembg` plus a model download on first use, so ask the user first.

## Step 2, vector (`vectorize.py`)

1. Upscale with Lanczos so the longest side is about 1800 px (4x for a 440 px card). Tracing at higher
   resolution gives smoother curves; the SVG is scaled back to source size.
2. **Ink layer.** Ink = pixels more than `--line-strength` (14) L-units darker than a Gaussian-blurred
   neighbourhood and with L < 150 (8-bit Lab). Transparent area counts as white paper so the silhouette
   outline is found. Opened with a 3x3 kernel, specks under 60 px (at 4x) dropped. Traced with VTracer in
   binary mode, recoloured to the median ink colour darkened 15 % (brown for warm art, purple-black for the
   witch, green-black for the dragon).
3. **Colour layer.** Bilateral filter (keeps edges, flattens airbrush noise), then k-means over opaque
   pixels with the a/b axes x1.8, so hue differences (pink blush vs beige skin shadow) win over small
   lightness differences. Cluster colours are the plain-Lab mean of their members. Traced stacked + spline,
   `filter_speckle = 2.5 x scale` so eye highlights survive.
4. Merge: `<svg width=w height=h viewBox="0 0 w h"><g transform="scale(1/s)"><g id="color"/><g id="lines"/></g></svg>`.

## Tuning

| Symptom | Change |
| :-- | :-- |
| Lines too thick / blotchy | raise `--line-strength` (16-20) |
| Thin lines missing (lashes, whiskers) | lower `--line-strength` (10-12) |
| Colour banding on soft gradients | `--colors 64` (bigger file) |
| File too big for many characters | `--colors 32`; or `--no-lines` for small background props |
| Background left around the subject | `remove_bg --tol 20-24` |
| Parts of the subject cut away | `remove_bg --tol 10-12`, or `--no-grabcut` |

## Limits

- Soft airbrush gradients (blush, glows) become a few flat steps: a cel look, not a painting. About 90 %
  similar at viewing size; zoomed in you can see the steps.
- One character SVG is ~1.3-1.5 MB and ~1200-1700 paths. Fine for a few on screen; for a crowd, use
  `--colors 32` or render the SVG to a high-res PNG.
- The SVG is one picture. To animate it, split it into parts (step 3 below).

## Step 3, parts and rig (`split_parts.py`)

Spec (see `example-cat-parts.json`), coordinates in cut-out pixels, parts listed back to front:

| Key | Meaning |
| :-- | :-- |
| `poly` | outline of the part's layer (may reach under a neighbour, e.g. an ear base under the hood) |
| `cut` | outline other parts remove when they `subtract` this one (default `poly`); keep it on the visible edge |
| `subtract` | parts removed from this layer; `{"name": "x", "inset": 6}` keeps a 6 px band of own pixels on the seam |
| `fill_under` | upper parts whose hidden area is repainted into this layer (OpenCV inpaint, snapped to the palette) |
| `parent` | transform chain: ears ride the head, head/arm/tail ride the body |
| `pivot`, `motion` | rotation centre; `tilt`, `swing`, `wave`, `twitch` (amp in degrees), `breathe` (amp = scale) |
| `blink` | eye ellipses on a part; the lid colour is sampled at `skin_at`, the lash uses the ink colour |

Lessons from the cat rig: put seams on natural edges (chin and hood line, not across the hoodie); give
ears a `poly` that continues under the hood and a `cut` on the hood edge; hug fingers tightly in the arm
polygon; let a tail's `poly` run under the body but its `cut` stop before the body edge, with no `inset`
(an inset there leaves a static copy of the tail outline). Keep rotations small (tilt 2-3 deg, wave
4-6 deg, twitch 4 deg): a big swing shows the repainted area behind it, which is softer than the art.
Check close-ups at the motion extremes (render stills at the peak frames) before rendering the video.

## Verify

Render the SVG next to the source in the kit showcase (dev compositions `DevGrid` / `TraceZoom` take
paths under `public/`) and look at it at 1x and 3x before using it in an episode.
