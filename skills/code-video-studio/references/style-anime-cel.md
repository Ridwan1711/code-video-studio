# Style Blueprint: `anime-cel` — 2D Anime Cel-Shaded (9:16)

Original anime-inspired characters in pure SVG: big expressive eyes, clumped hair with secondary
motion, hard-edged two-tone cel shading with a thin rim light, clean variable-width outlines, a
mouth that flaps on the real word timings, and manga effects (focus lines, screentone, impact frame,
comic panels). Best for comedy (Budi series), dialogue drama, reaction bits and podcast-style
conversations. Showcase: `projects/_kit-showcase/src/showcase/AnimeCel.tsx` (composition
`AnimeScene`, real two-speaker timings + voice from budi-ep9; still `docs/showcase/anime-cel.png`).

## 1. Format & engine

- Pure Remotion SVG inside the kit `Stage`. Default `1080×1920` (9:16), works at `1920×1080`. `30 fps`.
- Characters are full figures with a big head (scale 1 ≈ 630 px tall, head ≈ 290 px wide). Feet at
  `(x, y)`: put them on the backdrop floor line (`H * floor`, default 0.78; the demo uses 0.72 so the
  name tags clear the captions).
- Everything is a pure function of the frame (blink, hair sway, lip flap are seeded), no `Math.random()`.
- All designs are **original**: no existing character, franchise or logo is imitated.

## 2. Characters (`AnimeCharacter`, `AnimeActor`)

| Part | Options |
| :--- | :--- |
| Cast presets (`look="budi"`) | `budi` (spiky hair, orange workshirt, yellow hardhat), `rina` (pink hijab, blouse), `dedi`, `ujang` (peci, mustache), `andi`, `lilis`, `haris` (cap, mustache). Same names as the stickman `LOOKS`, so a series keeps its cast. |
| Custom look | `{ hair: "short"\|"spiky"\|"bob"\|"long"\|"ponytail"\|"hijab"\|"none", hairColor, skin, eyeColor, outfit: "tee"\|"workshirt"\|"blouse"\|"hoodie"\|"blazer", outfitColor, accent, hat: "none"\|"hardhat"\|"peci"\|"cap", mustache, label }` |
| Poses | `idle wave point pointUp celebrate cheer offer present hold think shrug facepalm crossed hips scared` (same names as the stickman `Actor`; arms blend over 7 frames) |
| Expressions | `neutral happy joy deadpan sparkle smug angry shocked chibi sad crying blush nervous confused tired sleepy love` |
| Stickman mood aliases | `excited→sparkle`, `peaceful→joy`, `sweating→nervous`, `idea→sparkle`... (so existing beats keep working) |
| Fx | `sweat anger sparkles hearts question exclaim blush gloom tears` (the expression adds its own; `fx` adds more) |

Face rules: layered eyes (iris, pupil, two highlights), blink every ~3 s (different per `seed`), brow
raise/tilt per expression. **Lip flap** (`useLipFlap`): shapes `closed a i u e o` from the vowels of the
spoken word, held on twos, opening follows the audio `envelope` if present. `talking="auto"` moves on any
word, `{ speaker: "budi" }` only on that speaker's words (dialogue scenes), `narrator: true` for narration.

## 3. Palette & mood

Scene `mood` picks the palette (`ANIME_MOODS`: hook, struggle, hustle, success, calm, wholesome, tense,
twist, sad, cta, night, sunset): sky gradient, wall, floor, rim light, glow, accent. Cel shadow tone is the
base color shifted toward violet (`shadeOf`), highlights `lightOf`. One light source, upper left.

| Mood | Feel | Use |
| :--- | :--- | :--- |
| `hustle` / `hook` | warm peach | setup, cheerful scenes |
| `tense` / `twist` | salmon red / violet | the problem, the reveal |
| `success` / `wholesome` | mint / pink | payoff |
| `sad` / `night` | grey blue / deep violet | low points |

## 4. Backdrops & effects

- `AnimeBackdrop kind="sky"|"room"|"street"` (soft gradient + cel clouds, window with light shafts, building row).
- `FocusLines` (`kind="focus"` radial or `"speed"` parallel, drawn on twos), `Halftone` (screentone with
  fade direction), `ImpactFrame` (2 white, 2 black frames with burst lines + an SFX word, then a settle),
  `PanelSplit` (comic panels with slanted gutters, each slams in on its `at`).
- Layer order (back to front): backdrop → halftone → focus lines → characters → impact frame → captions.

## 5. Camera & transitions

- Locked shot; emotion is carried by expression + effects. Zoom for drama with the kit `SceneCamera` beat
  (`camera: { zoom: 1.3, on: "rina" }`), at most once per scene.
- Scene changes: `PanelSplit` for "meanwhile", an `ImpactFrame` as the hard cut into a reveal.

## 6. Typography & captions

- Kit `Captions style="clean"` fontSize 48–52, bottom area. 9:16 safe zones: keep faces between y 300 and
  y 1300, name tags/feet above y 1480, nothing important in the right 11 %.
- Sound-effect words (`HAH?!`, `DUAR!`) only inside an `ImpactFrame text=...`, in the display font.

## 7. Sound

- Comedy stings: `rimshot` on a punchline, `scratch` on a record-scratch reaction, `boing`/`thud` on the
  impact frame, `sad_trombone` for the fail. Music `upbeat` low (base 0.14), duck under voices.

## 8. Do / Don't

- Do: one big reaction per scene (expression + impact frame + focus lines), the rest stays calm.
- Do: change expression on the spoken word (`expressionAt` = that frame so fx pop in).
- Don't: more than 2 characters in 9:16 (heads are big), and don't put them closer than ~60 px.
- Don't: stack `FocusLines` over faces for long: draw them behind the characters.
- Don't: recolor the cast per episode; use `look` overrides only for costume gags.

## 9. Storyboard JSON (two-person dialogue)

```json
{
  "title": "Tiga Jumat Belum Kebayar",
  "style": "anime-cel",
  "fps": 30, "width": 1080, "height": 1920,
  "scenes": [
    {
      "id": "scene_02",
      "mood": "hustle",
      "lines": [
        { "speaker": "rina", "text": "Delapan ratus ribu itu bayaran sebulan buat empat rumah." },
        { "speaker": "budi", "text": "Sebulan itu empat Jumat, Bu. Tiga Jumat ini belum kebayar." }
      ],
      "elements": [
        { "id": "bg", "type": "AnimeBackdrop", "kind": "room", "floor": 0.72 },
        { "id": "budi", "type": "AnimeActor", "x": 270, "y": 1390, "scale": 1.3, "turn": 0.35 },
        { "id": "rina", "type": "AnimeActor", "x": 750, "y": 1390, "scale": 1.3, "turn": -0.35 },
        { "id": "hit", "type": "ImpactFrame", "at": 366, "text": "HAH?!" }
      ],
      "beats": [
        { "on": "Delapan", "actor": "rina", "mood": "smug", "pose": "hips" },
        { "on": "kebayar", "actor": "budi", "mood": "nervous", "pose": "shrug" },
        { "on": "Buka", "actor": "rina", "mood": "angry", "pose": "point" }
      ]
    }
  ]
}
```

`AnimeActor` takes the same beats as the stickman `Actor` (`mood`, `pose`, `fx`, `facing`, `walkTo` for `x`).
