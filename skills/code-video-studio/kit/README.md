# Studio-Kit — component catalog

Shared building blocks for every Code Video Studio project. **Build scenes by
composing these. Do not redraw a stickman, pill, sticker, caption or HUD
by hand.** If something is missing, add it to the kit as a *generic* prop
(see "Extending the kit") and sync. Do not hard-code it into one scene.

- Source of truth: `.agents/skills/code-video-studio/kit/`
- Each project has a frozen copy in `src/kit/` (made by `scaffold_project.mjs`).
  To pull kit updates into a project on purpose:
  `node .agents/skills/code-video-studio/scripts/sync_kit.mjs --project projects/<slug>`
- Import everything from one place: `import { Stage, Stickman, useCue } from "../kit";`
- Visual reference: render `projects/_kit-showcase` (Looks, Poses, Moods,
  LegsAndFx, Objects, Cards, Chapter, StoryScene, VerticalScene, PixelScene).
- End-to-end example written only in JSON: `projects/demo-dialog-bank/storyboard.json`
  (dialogue with 3 voices, beats, camera, HUD, chapter card).

---

## 0. Director mode: whole scenes in storyboard JSON (no TSX)

`StoryVideo` (the scaffolded `MainVideo`) renders any storyboard scene that has
`elements` with `AutoScene`. Most scenes need no code at all:

```json
{
  "id": "scene_03",
  "narration": "Hari kedua, Budi bikin agensi, Gembel Corp! Saldo tembus dua puluh juta!",
  "mood": "hustle",
  "set": "room",
  "banner": "hari ke-2: naik pangkat jadi manager",
  "narrator": "budi",
  "elements": [
    { "id": "budi", "type": "Actor", "x": 480, "y": 790, "scale": 1.3, "look": "rags", "label": "BUDI" },
    { "id": "sign", "type": "Signboard", "x": 1180, "y": 250, "title": "PT. GEMBEL CORP" },
    { "id": "crew", "type": "Actor", "x": 1000, "y": 790, "repeat": 3, "dx": 230, "stagger": 6, "look": "rags", "pose": "celebrate" },
    { "id": "saldo", "type": "Sticker", "x": 1560, "y": 470, "top": "SALDO", "text": "Rp20 jt" },
    { "id": "cash", "type": "Burst", "x": 1560, "y": 470, "kind": "bill" }
  ],
  "beats": [
    { "on": "agensi", "actor": "budi", "look": "boss", "mood": "smug" },
    { "on": "Gembel Corp", "show": ["sign", "crew"], "enter": "drop", "sfx": "whoosh", "actor": "budi", "pose": "point" },
    { "on": "dua puluh juta", "show": ["saldo", "cash"], "sfx": "ding", "shake": true, "set": { "saldo": 20 },
      "camera": { "focus": "budi", "zoom": 1.3, "hold": 40 } }
  ]
}
```

- **set**: `room`, `street`, `sunburst`, `sky` (default), `night`, `beam`, `plain`, or
  `{ "type": "room", "wall": "#E0F2FE", "floorY": 760, "window": false }`. Colors default to the scene `mood` palette.
  Everyday locations (props/locales.tsx, any aspect ratio, split into parallax layers):
  `warung` (`"sign": "WARUNG MANG UJANG"`), `gang` (komplek alley), `teras` (house porch, `"number": "B-12"`, `"door"`),
  `pasar` (market stalls), `kos` / `kamar` (small rented room, `"poster": "SEMANGAT!"`). All take `floorY`, `floor`, `wall`.
  Tall pieces stay between floorY-700 and floorY, so cards in the upper half stay readable.
- **elements** (drawn back to front): `Actor` plus any SVG prop name (`Sticker Pill TitleCard InfoCard
  SpeechBubble Meter BarChart CounterText Signboard MoneyBag MoneyBill Coin Heart Sparkle GiftBox
  Lightbulb TrafficLight Calendar Phone House Car Tree Arrow Counter Sun Cloud`) and the effects `Burst Rain FloatUp`.
  All props of that component work as JSON keys. An element shown by a beat starts hidden.
  `repeat`/`dx`/`dy`/`stagger` make copies (`crew.0`...). `"line": 1` shows the element while dialogue line 1 is spoken
  (a `SpeechBubble` with `line` takes its text from the line).
- **chapter scene**: `{ "chapter": { "title": "PLOT TWIST", "subtitle": "...", "steps": 7, "active": 2 }, "durationSec": 1.8 }`.
- Per scene: `"transition": "flash"`, `"captions": false`, `"hud": false`, `"narrator": "budi"`.
- Root storyboard: `"narrator"`, `"speakerColors": { "budi": "#60A5FA" }`, `"hud": [...]` (see §6).
- **Recurring cast:** an `Actor` whose id is a cast preset (`budi`, `rina`, `dedi`, `ujang`; `LOOKS` in Stickman.tsx,
  name tags in `CAST_LABELS` in Actor.tsx) gets that look and name tag when you leave out `look` / `label`.
- **Text never leaves its card:** widths are measured with the real font in the renderer (`core/text.ts`), cards are
  capped at the stage width, and with a fixed `width` the title / rows / badges shrink to fit (down to 50%).
- **Cover:** `"publish": { "coverFrame": 54 }` shows frame 54 as the first frame of the video (TikTok's default cover).

Hand-written TSX scenes still win: register them in `src/scenes/index.ts`. Mix freely.

**Before rendering run** `node .agents/skills/code-video-studio/scripts/check_beats.mjs --project projects/<slug>`:
it prints every beat with its frame and flags phrases not in the narration (with the closest match),
unknown element/actor ids and missing SFX files.

## 0a. Finish: sound + 2.5D look (storyboard root)

```json
"autoSfx": true,
"music": { "default": "upbeat", "base": 0.24, "duck": 0.1 },
"look": { "depth": true, "drift": 1, "grain": 0.05, "vignette": 0.22, "grade": 1, "boil": 0 }
```

- **music**: MusicBed picks a track per scene by mood (or scene `"music": "tense" | "none"`), crossfades and ducks under narration.
  Tracks come from `public/bgm/<style>.wav` (generate_bgm.py).
- **autoSfx**: stamp for stickers, kaching for money/bills and rising `set` values, boing for `hop`, thud for `drop`, pop otherwise.
- **look.depth**: parallax. The set is split into layers (sky 0.2, skyline 0.55, wall 0.82, floor/actors 1). An element can set `"depth": 1.2`
  for foreground or `0.6` for background. **look.drift**: slow breathing push-in + pan per scene (parallax makes it feel 3D).
- **look.grain / vignette / grade**: grain texture, dark edges, mood color grade (soft-light). The grain is static by default
  (paper texture, nearly free for the codec). `"grainFps": 12` makes it moving film grain, but files get ~6x bigger. **look.boil**: hand-drawn line wobble (1.5–2.5).
- Beat `"impact": true` (or `{x,y,color}`): manga speed lines + flash centered on the shown element.
- A scene can override: `"look": { "boil": 2 }`.

TSX equivalents: `<Camera parallax drift={1}>` + `<Depth z={0.4}>…</Depth>`, `<Atmosphere />`, `<Grain />`, `<Vignette />`,
`<Grade mood />`, `<BoilFilter amount={2}>`, `<ImpactLines at={cue("...")} />`, `<MusicBed timeline storyboard />`.

## 0b. Beats reference

| key | meaning |
|---|---|
| `on` | phrase in the narration (`nth`, `edge: "end"`, `offset`, default offset -2 so pops land ON the word) |
| `at` / `after` + `offset` / `line` | fixed frame / another beat id / start of dialogue line N |
| `id` | name this beat (for `after`) |
| `show`, `hide`, `enter` | element visibility (+ entrance: pop stamp drop rise slideL slideR fade grow) |
| `sfx`, `volume` | sound(s) from `public/sfx` |
| `camera` | `{ focus: "<element id>" or x,y, zoom, dur, hold }` or `"wide"` |
| `shake` | `true` or intensity |
| `impact` | manga speed lines + white flash (`true` or `{ x, y, color }`) |
| `set` | story values for the persistent HUD: `{ "saldo": 520 }` |
| `actor` + `pose mood look legs fx facing hold holdText lookAt` | change an Actor from this beat on (poses blend, the body squashes & stretches) |
| `actor` + `walkTo`, `dur`, `run` | walk (or run) to x, legs and facing automatic |
| `actor` + `hop` | a little jump reaction |

In TSX: `useBeats()` → `{ list, frame(id), showAt(el), hideAt(el), actor(name, frame, base), cameraKeys(focus), shakes() }`.
Any kit prop takes `beat="sign"` to follow show/hide beats. `<SceneCamera focus={...}>` applies camera/shake beats.
`<BeatSfx />` (already in StoryVideo) plays beat sounds.

---

## 1. Timing: everything hangs off the narration

MainVideo wraps each scene in `<SceneProvider scene meta index>`, so inside a scene:

```tsx
const cue = useCue();                       // scene-local frame of a spoken phrase
cue("Gembel Corp")                          // first word start
cue("dua puluh juta", { edge: "end" })      // last word end
cue("budi", { nth: 2, offset: -3 })         // 2nd "Budi", 3 frames early
cue("tobat*")                               // prefix match (tobat, tobatnya)
cue("xyz", { fallback: 90 })                // not found -> 90 (+ console warning)
const { speaking, word, level, vowel, speaker, energy } = useSpeech();   // narration state now
useSpeech("budi")                            // only words spoken by budi (dialogue scenes)
```

**Rule:** never hard-code `const approveFrame = 285`. Use `at={cue("approved")}`.
Matching ignores case and punctuation.

Global helpers (MainVideo / persistent HUD): `activeSceneAt(timeline, frame)`,
`activeSceneIndex`, `storyValue(timeline, metas, frame, "balance")`.
`storyValue` reads `balanceStart` / `balanceEnd` from the storyboard scene and,
if `balanceAt: "dua puluh juta"` is set, changes the value exactly on that phrase.

## 2. Placement + entrances (every SVG prop)

All props take `PlaceProps`:

| prop | meaning |
|---|---|
| `x, y, scale, rotate` | position in stage px (SVG viewBox = video size) |
| `at` | scene-local frame it appears (nothing renders before) |
| `enter` | `pop` (default when `at` set), `stamp`, `drop`, `rise`, `slideL`, `slideR`, `fade`, `grow`, `none` |
| `exitAt`, `exit` | leave at frame: `pop`, `fade`, `drop` |
| `float` | idle bob amplitude px |
| `seed` | de-syncs idle motion between copies |

Wrap custom SVG the same way: `<Place x={..} y={..} at={cue("..")}>...</Place>`.

## 3. Stage, camera, transitions

```tsx
<Camera keys={punchIn(cue("cerdas"), 480, 520, 1.3, 40)} shakes={[{ at: cue("APPROVED") }]}>
  <Stage bg="#F6EFE2">           {/* SVG, viewBox = video size */}
    <SkyGradient top="#7DD3FC" bottom="#E0F2FE" />
    ...
  </Stage>
</Camera>
```

- `Stage`, `SkyGradient`, `useStage()` → `{W,H,cx,cy,vertical}`, `useSafeArea()` (Shorts/Reels UI margins), `useSvgId()`
- `Camera keys=[{at, zoom, x, y, dur, ease}]`: each key starts at `at` and arrives `dur` frames later (default 15). `{at, zoom: 1}` returns to wide. `punchIn(at, x, y, zoom, hold)` is a 2-key shortcut.
- `SceneEnter type="whip" | "slideUp" | "zoom" | "iris" | "fade" | "flash" | "none"`. MainVideo already wraps scenes with it.

## 4. Characters

**Use `<Actor name="budi" ...>` in scenes.** It is a Stickman driven by beats (pose/mood/look changes,
walkTo, hop) that talks only on its own lines. In single-voice narration it talks when it is the
scene narrator (`"narrator": "budi"`) or when you pass `narrator`. Use plain `<Stickman>` for extras.

Living-character behavior (automatic):
- **Lip-sync**: the mouth opens as loud as the voice (`envelope` from analyze_audio.py), shaped by the vowel
  (round for o/u, wide for i/e, open for a). Without an envelope it falls back to per-syllable flaps.
- **Gestures**: while talking in the idle pose the free hand lifts on loud syllables and the head nods. `gestures={false}` turns it off.
- **Pose blending**: `poseFrom` + `poseAt` (Actor fills these in) swing the arms into the new pose with a little overshoot.
- **Reactions**: `reactAt` = squash & stretch on state changes. `hopAt` = jump.
- **Eyes**: `lookAt="left"|"right"|"up"|"down"|"viewer"|{x,y}`. Without it there are idle glances every few seconds. `idle={false}` = no glances or sway.

```tsx
<Stickman x={480} y={790} scale={1.3}
  look="boss" pose="point" mood="smug" talking="auto" label="BUDI"
  legs="stand" facing="right" hold="moneybag" holdText="500JT" fx="sparkles"
  at={cue("Kenalin")} enter="slideR" />
```

Origin = feet. Height ≈ 360 × scale.

- **look**: `casual rags office boss banker koko hijab student worker hoodie elder king`,
  or custom `{ base: "casual", shirt: "#0EA5E9", hair: "bun", hat: "cap", eyewear: "glasses", tie, skirt, mustache, blush, halo }`.
  `color` overrides the shirt only.
- **pose** (2-bone IK arms): `idle wave point pointUp celebrate cheer offer hold think shrug facepalm crossed hips present scared`.
  Custom: `handR={{x,y}}` / `handL` in body coords (shoulders at ±34,-195).
- **legs**: `stand walk run jump` (cycles animate on their own; arms swing when pose is idle).
- **mood**: `happy neutral smug sad tired shocked angry nervous excited peaceful love crying sleepy confused`
  (aliases: `idea`, `holy`, `sweating`). Some moods add FX on their own (nervous → sweat, angry → anger,
  confused → ?, shocked → !, love → hearts, sleepy → zzz). Turn this off with `autoFx={false}`.
- **fx**: `sweat anger sparkles hearts question exclaim zzz idea dizzy` (single or array).
- **talking**: `"auto"` = lip-sync-lite, flaps per syllable only while narration is speaking.
  Give it to the character who "says" the line. `true` = always flapping.
- **hold / holdLeft**: `cup phone money moneybag sign briefcase mic mug book flag` or any SVG node. `holdText` labels sign/flag/moneybag.
- Switching outfits/poses mid-scene: prefer beats (`{ "on": "agensi", "actor": "budi", "look": "boss" }`).
  In TSX: `look={frame < cue("agensi") ? "rags" : "boss"}`.
- `talking`: `true` | `"auto"` (any narration) | `{ speaker: "budi", narrator?: true }`.

## 5. Props (SVG)

Backgrounds: `Sunburst{colorA,colorB,rays,speed}`, `Ground{y,color}`, `Street{y,scroll}`,
`Skyline{baseY,seed,colors}`, `Room{floorY,wall,floor,window,picture}`, `Sun`, `Cloud{drift}`,
`LightBeam{x,bottomY,at}`.

Objects (origin = center unless noted): `TrafficLight{state}` (bottom), `Lightbulb{label}`,
`MoneyBill{value}`, `MoneyBag{label,sub}`, `Coin`, `Heart{beating}`, `Sparkle`, `GiftBox`,
`Signboard{title,subtitle}`, `Counter{width,height}` (top), `Arrow{dx,dy,curve,drawFrames}`,
`Calendar{day,month}`, `Phone{text}`, `House` (bottom), `Car` (bottom), `Tree` (bottom).

Cards (auto-size from text):
- `Pill{text,bg,color,fontSize}`
- `Sticker{text,top,bg,color}`: tilted stamp, `stamp` entrance by default
- `TitleCard{kicker,title,sub,titleColor}`
- `InfoCard{title, rows:[string | {text,badge,color,icon:"check"|"cross"|"dot"|n, at}]}`: rows pop in staggered. Put `at: cue(...)` on a row to sync it to a word.
- `SpeechBubble{text,tail:"left"|"right"|"bottomLeft"|"bottomRight"|"none",thought}`
- `Meter{label,from,to,duration}`, `BarChart{bars:[{label,value,display,color}]}` (origin = baseline), `CounterText{from,to,format}`

Particles: `Burst{x,y,at,kind:"confetti"|"star"|"coin"|"bill"|"heart"}`, `Rain{kind,count,speed,area}`,
`FloatUp{x,y,kind}`.

## 6. HUD (HTML, screen space)

Persistent HUD without code: storyboard root `"hud"`. Values change on beats with `"set"`:

```json
"hud": [
  { "corner": "bl", "items": [
    { "badge": true, "text": "HARI 7" },
    { "text": "SALDO: {value}", "value": "saldo", "initial": 20, "format": "juta", "dot": "#22C55E" } ] },
  { "corner": "br", "items": [ { "text": "😂 FIKSI HUMOR", "bg": "#1E293B", "color": "#FFFFFF" } ] }
]
```
`format`: `juta`, `rupiah`, `int`, `percent`, `raw`. In TSX: `beatValue(timeline, storyboard.scenes, frame, "saldo", 0)`.

`HudCorner{corner:"tl"|"tr"|"bl"|"br"|"tc"|"bc"}` holds `HudBadge{text}` / `HudPill{text,dot}`.
Also: `TopBanner{text,bg,at}`, `ProgressDots{count,active}`,
`ChapterCard{title,subtitle,steps,active}` (full screen), `Watermark{text,icon}`.
Money: `formatRupiah(20000)` → `Rp20 rb`, `formatJuta(11.94)` → `Rp11,9 jt`, `formatID(1234567)` → `1.234.567`.

## 7. Captions & audio

- `<Captions />` uses the scene words. Chunks break on punctuation, pauses and length.
  Options: `style="bold"|"pixel"|"clean"`, `maxWords`, `maxChars`, `emphasis={["juta","Rp*"]}`, `highlightColor`, `bottom`, `fontSize`,
  `speakerColors` (dialogue, defaults to storyboard `speakerColors`).
- `<SceneVoice />`, `<Sfx name="ding" at={cue("approved")} />`, `<SceneSfxCues cues={meta.sfxCues} />`.
- `<Bgm src="audio/bgm.mp3" timeline={timeline} />` at the MainVideo root ducks under narration on its own.

Storyboard `sfxCues` accept `"pop"` or `{ "sfx": "ding", "on": "dua puluh juta" }`. Beats with `sfx` are usually cleaner.

**Timing accuracy:** `generate_tts.py` runs `analyze_audio.py` at the end. For providers without native word
timestamps (Gemini, OpenAI, custom audio) it re-times words to the real pauses in the audio. Tested against
edge-tts ground truth, the mean error drops from 9–18 frames to about 2.3 frames. It also writes the lip-sync
`envelope`. Re-run it by hand after replacing audio: `python .agents/skills/code-video-studio/scripts/analyze_audio.py --timeline projects/<slug>/public/audio/timeline.json`.

## 8. Pixel-sim

```tsx
<PixelStage draw={(ctx, f, { w, h }) => {
  ditherGradient(ctx, 0, 0, w, 200, [...PIXEL_PALETTES.sunset]);
  drawPixelCity(ctx, 236, w);
  drawPixelChar(ctx, 90, 262, "gembel", f, { talking: true, scale: 2 });
}}>
  <PixelPanel title="HARI 1" subtitle="TITIK TERENDAH" />
  <LeaderCallout from={{ x: 128, y: 214 }} to={{ x: 150, y: 180 }} label="coin" at={cue("koin")} />
  <Captions style="pixel" />
</PixelStage>
```

Engine: `px`, `ditherBand`, `ditherGradient`, `bayerFade`, `drawSprite(ctx, asciiRows, palette, x, y, {scale, flip})`,
`drawPixelChar`, `drawPixelCoin`, `drawPixelHeart`, `drawPixelSparkle`, `drawReticle`, `drawPixelCheck`,
`drawStars`, `drawPixelRain`, `drawPixelCity`, `PIXEL_PALETTES`. Overlays: `PixelPanel`, `PixelBadge`,
`PixelProgress`, `LeaderCallout` (canvas coords → screen).

**Rules that keep pixels crisp**
- Render pixel videos at **1080×1920** (exact 6× of 180×320). 720×1280 is 4×.
- Never wrap a `PixelStage` in CSS `scale()`: fractional scaling blurs pixels and makes them uneven.
  Zoom with `camera` (integer zoom only: 1, 2, 4, 5, 10, 20 on 180×320).
- Text uses the built-in 5×7 bitmap font (`pixel/font.ts`), never a web font. `FONT.pixel` is only a fallback.

**PixelStage v2** (`draw` → `camera` → `shakeAt` → `mosaic` → `overlay`):

```tsx
const dive = { x: 96, y: 222, lockAt: 0, at: 12 };            // world point, first zoom step
const swap = diveSwapFrame(dive);                               // 1× → 2× → 5× → 10×, then swap worlds
<PixelStage
  draw={(ctx, f, s) => (f < swap ? drawFarm(ctx, f, s) : drawSoil(ctx, f - swap, s))}
  camera={(f) => (f < swap ? diveCamera(dive)(f) : undefined)}
  mosaic={mosaicPulse(swap)}                                    // SNES mosaic through the swap
  shakeAt={impulseShake([cue("chomping")], 3, 14)}              // kicks and decays, virtual px
  enter="mosaic" exit="mosaic"                                  // scene-to-scene transitions
  overlay={(ctx, f) => {                                        // screen space: never zoomed or shaken
    drawLockOn(ctx, f, dive);
    drawZoomBadge(ctx, f, { mag: 10, label: "SOIL" });
    drawLeader(ctx, f, { from, to, label: "FUNGAL THREADS", at: cue("threads") });
    drawEmote(ctx, "!", x, headY, f, cue("Nope"));
    drawDialogBox(ctx, f, { words: scene.words, name: "WAWAN", maxLines: 2, portrait: (c, x, y) => drawFace(c, x, y) });
  }}
/>
```

- `camera.ts`: `diveCamera`, `pullOutCamera`, `zoomSteps`, `diveSwapFrame`, `diveStepFrames`, `lockOnStepFrames`,
  `drawLockOn`, `mosaicPulse`, `mosaicEnter/Exit`, `impulseShake`, `validZoom`.
- `hud.ts`: `drawPixelBox` (RPG window), `drawPixelPanel` (title window, unfolds in 3 hard steps), `drawZoomBadge`,
  `drawProgressDots`, `drawLeader`, `drawEmote` (`! ? ♥ … !! +`), `drawPixelLine`, `SAFE` (app UI safe zones).
- `dialog.ts`: `drawDialogBox` — talking-portrait window + name plate + text typed word by word from timeline
  words (replaces captions: set `captions={false}` in MainVideo). `buildDialogPages` packs clauses into pages.
- `font.ts` / `PixelText`: `drawPixelText`, `measurePixelText`, `wrapPixelText`, `<PixelText>` for HTML overlays.
- `sprite.ts`: `drawOutlined` (paint a sprite at native size, add a 1-sprite-pixel outline, blit at integer scale).
- `palette.ts`: `<PixelStage palette={[...hex]}>` snaps every world pixel to a fixed palette each frame
  (`quantizeCanvas`, `nearestPaletteColor`). Series keep their look consistent; the overlay is not touched.
  Avoid big translucent overlays under a palette lock: draw shade with palette colors instead.
- `Sfx` takes `pitch` (e.g. rising `blip_8bit` per zoom step).
- Safe zones on 180×320: y 0–27 and 263–320 are covered by app UI; keep labels left of x 150 from y 140 down.

## 8b. Code-cast (developer tutorials, 16:9)

`CodeStage{series,episode,chapter,step}` (backdrop + `SeriesBadge` + `ChapterTag`), `CodeEditor` (typing,
`highlight`, `marks`, `callouts`, `remove`), `Terminal{entries:[{at,cmd,out,progress,done}]}`,
`PreviewPane{size,frame,total}` (children drawn at full size, scaled), `FlowDiagram{nodes,edges}`,
`HostCam` (Stickman in a webcam card), `AppWindow` (bare window chrome), `tokenizeLine` / `CODE_THEME` / `MONO_FONT`.
All HTML, screen space, pure functions of the frame. Blueprint: `references/style-code-cast.md`.

## 9. Motion helpers

`springAt(frame, at, fps, "pop"|"snappy"|"bouncy"|"soft"|"stamp")`, `tween(frame,[a,b],[from,to],easing)`,
`keyframes(frame, [[f,v],...])`, `float`, `wiggle`, `pulse`, `shakeAt`, `stagger`, `isBlinking`, `rand(key,min,max)`.
All are pure functions of frame. Never use `Math.random()` or CSS transitions.

## Extending the kit

1. Edit or add the file under `.agents/skills/code-video-studio/kit/` and export it from `index.ts`.
2. Keep it generic: props in, no story-specific text. Accept `PlaceProps` for SVG props.
3. Add it to `projects/_kit-showcase` and render a still to check it.
4. `sync_kit.mjs --project projects/_kit-showcase`, run `npx tsc --noEmit`, then update this README.
5. Bump `KIT_VERSION` in `index.ts` for breaking changes.
