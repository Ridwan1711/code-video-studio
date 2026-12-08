# Farmer Wawan pixel pack (`src/wawan/`)

Every scene of a Wawan episode is `<WawanScene>` reading the scene's `pixel` block from `storyboard.json`.
No scene code. The pack is vendored into each episode by `scripts/sync_pack.mjs` (frozen copy) and imports the
Studio-Kit from `../kit`.

| File | What |
| :- | :- |
| `WawanScene.tsx` | The template: world + camera (dive / pull-out) + HUD + dialog + emotes + leaders + SFX |
| `worlds.ts` | World registry (`farm`, `underground`, `micro-cell`, `mother-tree`) with named anchors |
| `sprites.ts` | Wawan field sprite (poses, faces, lip-sync) and 32×33 dialog portrait |
| `art.ts` | `wobblyPath`, `drawHypha`, `drawRoot`, `drawCanopy`, `drawMotes`, `drawFallingLeaves`, `drawBubbles`, `pxCircle`, `pxLine`, `drawSparkle` |
| `palette.ts` | `WAWAN_PALETTE` (64 colors, locked on every world pixel) |

## The `pixel` block

```jsonc
"pixel": {
  "world": "underground",                    // required: a registered world
  "opts": { "mode": "warning", "shieldOn": "fill" },   // world options; "<x>On": phrase -> "<x>At": frame
  "mag": 10, "magLabel": "SOIL",             // optional: override the world's badge base / label

  // camera: at most one of these
  "dive":    { "from": "farm", "target": "boots", "on": "zoom", "pose": "point", "fromOpts": {}, "lockColor": "#FFD54F" },
  "pullOut": { "target": "highway", "at": 2 },

  "enter": "mosaic", "exit": "mosaic",       // "mosaic" | "bayer" | "none" (default none)

  "poses":   [{ "pose": "wave" }, { "pose": "talk", "on": "Look", "offset": -3 }],      // wave talk hold_greens happy point surprised
  "faces":   [{ "face": "surprised", "on": "Nope", "dur": 16 }, { "face": "happy", "on": "secret" }],  // normal happy surprised
  "titles":  [{ "text": "THE WOOD WIDE WEB", "sub": "NATURE'S WI-FI", "at": 4, "dur": 88, "fill": "#0F2C38", "color": "#64FFDA" }],
  "leaders": [{ "label": "WATER", "anchor": "water", "dir": "ul", "on": "link", "until": { "on": "trees" }, "color": "#29B6F6" }],
  "emotes":  [{ "kind": "!!", "on": "bugs", "anchor": "bugs", "dur": 40 }],              // ! ? ♥ … !! +
  "shake":   [{ "on": "chomp", "amp": 3, "decay": 14, "sfx": "thud" }],
  "loopOut": true                            // last scene only
}
```

**Timing** (on every element): `{ "on": "phrase", "nth": 2, "offset": 6 }` or `{ "at": 12 | "start" | "swap" | "settle" | "end" }`.
Phrases match narration words (case and punctuation ignored, `"zoom*"` = prefix). `swap` = the dive's world
swap; `settle` = camera done (swap + 10 after a dive, ~24 after a pull-out, else 4).

**Defaults**: titles start at `settle` and last 85 frames (`hold: true` keeps them; `until` ends them on a cue).
Leaders stay until `until` or the scene end; `to` comes from `dir` (`ur ul dr dl r l u d`) when not given.
Emotes sit on `anchor` (default `wawanHead`), last 30 frames, play a soft `pop` (`"sfx": false` to mute).
Pose defaults to `hold_greens`, face to `normal`; a face with `dur` ends by itself, otherwise at the next face.

**Dive**: `at` = max(12, cue of `on`). Reticle lock-on starts 12 frames earlier, zoom steps every 6 frames
(1 → 2 → 5 → 10), the world swaps 4 frames after the deepest step under a mosaic. The badge shows
`from.base.mag × zoom`, then the main world's base. **Pull-out**: starts at 10× on `target` and steps out from `at`.

## Worlds and anchors

| World | Base | Anchors | Options |
| :- | :- | :- | :- |
| `farm` | 1× FARM | boots, soil, wawanFeet, wawanHead, forest, crops, sun | `teaserAt/On` (x-ray web in the soil), `sparkleAt/On`, `forest` (false hides it), `showWawan` |
| `underground` | 10× SOIL | web, rootJunction, wifi, leftTree, rightTree, leftRoot, water, sugar, bugs, shield | `mode` grow / wifi / warning, `surfaceY` (120), `growAt`, `shieldAt/On`, `alert` |
| `micro-cell` | 100× CELL | cell, nucleus, arbuscule, hypha, water, sugar | |
| `mother-tree` | 10× FOREST | motherTree, sun, sapling, saplingTop, highway, sugar | `growFrames` (180) |

Wawan's field sprite is drawn by worlds that support an actor (`farm`). Elsewhere he is in the dialog portrait.

## A new world

```ts
// src/scenes/worlds.ts (episode) or pixel/worlds.ts (reusable)
import { drawHypha, registerWorld, wobblyPath } from "../wawan";
import { ditherGradient, px } from "../kit";

registerWorld("leaf-stomata", {
  base: { mag: 100, label: "LEAF" },
  anchors: () => ({ pore: { x: 90, y: 150 }, guardCell: { x: 70, y: 150 } }),
  draw: (ctx, s) => {
    // s.t = global frame (ambient motion), s.f = scene frame, s.local = frames since this world appeared
    ditherGradient(ctx, 0, 0, s.w, s.h, ["#2E6B1E", "#4A8228", "#5C993A"]);
    // ...
  },
});
```

Rules: integer pixel coordinates (`px`, `pxCircle`, `pxLine`), no `Math.random` (use `random()` from remotion
with a string seed), keep subjects between y 100 and 195 and left of x 150 below y 140 (HUD / dialog / app UI).
Any color works: the palette lock snaps it to WAWAN-64.
