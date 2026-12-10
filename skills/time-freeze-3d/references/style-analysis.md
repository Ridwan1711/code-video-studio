# Style analysis: "time-freeze 3D stickman world"

Source: one vertical reference clip (540x960, 30 fps, 37 s), studied from still frames (1 per second
plus full-resolution frames around the key beats). The audio was not analysed, but the one-word captions
show it is narrated to camera by the character. Rebuild the *format* with our own character, set and
copy: do not copy the reference's character design (aviator cap, goggles, scarf), its war setting,
logos, product cards or numbers.

## 1. Structure
| Time | Beat | What happens |
|------|------|--------------|
| 0–1 s | **Chaos hook** | A loud event mid-air (explosion + flying projectile + leaves + debris), the narrator mid-run in shock. HUD `▶ RUNNING 0.25s` ticks. |
| ~0.7 s | **Freeze** | First word "Freeze!". HUD flips to `❚❚ STOPPED 0.68s` and the counter stops. Everything in the world hangs in the air; only the narrator moves. |
| 1–8 s | **Walk-and-talk in frozen time** | Narrator strolls through the frozen scene, smug, talking to camera; shockwave rings and the projectile hang beside him. The camera keeps moving (orbit, dolly) so the freeze reads as 3D. |
| ~8 s | **Time tricks** | `◀◀ REWIND` (the world runs backwards), "turn gravity" gags, different places (a train, a castle) with the same HUD. |
| 10–13 s | **Rehearsal world** | Hard cut to a grey untextured world: grey placeholder dummies, magenta/black "missing texture" checkers, grid floor. "I keep this style." Then the colour snaps back. |
| 13–28 s | **Proof** | Huge yellow count-ups with black outline slam in (orders, countries, views), product cards and review cards fly through the frame, everything shakes. |
| 28–37 s | **CTA** | Back to the frozen scene; `SLIPPING 0.60s` (time creeps), a social comment box at the bottom types the keyword, then time runs and the projectile flies on. |

## 2. Look
- A cel-shaded low-poly diorama in golden-hour sun: blue sky with big toon clouds, autumn trees in
  orange/yellow/green clumps, a dirt road leading into depth, fences, houses, poles. Strong cast shadows.
- The narrator is a cartoon stickman in 3D: a big round white head with a drawn face (huge expressive
  eyes, thick brows, open mouth while talking), clothes as simple solids, ink-black stick limbs, round
  mitten hands, chunky shoes. Ink outlines everywhere.
- Heavy depth of field / motion blur on fast moves, constant flying leaves and small debris.
- Frozen-time accents: white shockwave rings around the projectile, a speed trail, a slight colour
  cool-down while time is stopped.

## 3. Interface
- **Time HUD pill** top-centre: dark navy, yellow outline, monospace caps: icon (▶ / ❚❚ / ◀◀) + state
  (RUNNING / STOPPED / REWIND / SLIPPING) + world-time seconds with two decimals.
- **One-word captions**: heavy rounded sans (Montserrat-like 900), white with a thick black stroke and a
  hard drop shadow, key words in yellow, at ~65 % of the frame height, each word pops in.
- **Big numbers**: yellow 900 weight with black stroke, slightly rotated, slam in with a shake, a white
  caps label under them and a tiny source line.
- **Comment box** CTA at the bottom: avatar, typed keyword, "Post" button.

## 4. Rules hidden in it
- Two clocks: the world clock (frozen / rewound) and the narrator's real time. Everything physical must
  be a function of world time, so freezing is free.
- The HUD makes the time state readable in a split second; change it exactly on the caption word.
- Every 1–2 s something changes: a camera move, a time state, a gag, a number.
- The grey rehearsal beat is the "how it's made" reveal; the colour snap back is a reward.
