# Style Blueprint: 2D Vector Stickman & Data Storytelling (`stickman-story`)

> **Reference DNA**: Inspired by narrative personal-finance & life-comparison 2D cartoon explainers (e.g., "Numpang Rumah Mertua vs Ngontrak" with live savings counters, chapter cards, and expressive stickman rigs).

---

## 1. Format & Vector Architecture

- **Output Resolution**: `1920×1080` (16:9 YouTube landscape, default) or `1080×1920` (9:16 vertical), `30 fps`, typically `1–4 minutes`.
- **Rendering Stack**: **Remotion + Pure React SVG** (100% vector, zero blur at any zoom level, ultra-fast CPU rendering).
- **Line Art Rules**:
  - Consistent bold dark ink outline: `stroke="#1E1E24"`, `strokeWidth={3.5}` (scaled relative to `viewBox`), `strokeLinecap="round"`, `strokeLinejoin="round"`.
  - Clean flat color fills with soft subtle gradients for walls/skies/floors.

---

## 2. Expressive 2D Character Rig (Reusable `<Stickman />`)

Build a single parameterized SVG character component driven by props so every scene is fast to author:

- **Body Geometry**:
  - Large round head (`r=34`), oval/capsule torso (`rx=16, ry=32`), simple 2-segment line arms & legs with rounded feet.
  - Distinct color-coded outfits per protagonist (e.g., **Kamu** = Royal Blue `#2563EB`, **Yoga** = Purple `#6D28D9`, **Spouse / In-Law** = Hijab + patterned polka-dot skirt, **Father-in-law** = Peci + striped shirt + glasses).
- **Facial Expression Presets** (`mood` prop):
  - `happy`: Wide open D-mouth + curved smiling eyes `^ ^`
  - `neutral`: Flat mouth + circular eyes with pupils
  - `tired`: Half-lidded drooping eyelids + under-eye bags + flat/frown mouth
  - `shocked`: Wide O-eyes + tiny pupils + open oval mouth
  - `angry`: Steep V-eyebrows + gritted teeth rectangle + red cheek/anger veins
  - `sweating`: Nervous smile + animated falling blue sweat drop
- **Idle & Action Motion**:
  - Subtle breathing squash-and-stretch (`scaleY: 1 + Math.sin(frame * 0.15) * 0.02`).
  - Talking mouth toggle or gentle head bob during narration.
  - Prop attachments in hand slots (broom, baby bundle, mattress, money bag, TV remote).

---

## 3. Signature Visual Components

1. **Rotating Sunburst Background (`<SunburstBg />`)**:
   - Used for chapter cards, bar charts, split-screen comparisons, and CTA endings.
   - 24–32 alternating light/dark radial rays rotating slowly (`frame * 0.25 deg`).
2. **Chapter Transition Card (`<ChapterCard />`)**:
   - Big bold yellow title with black outline (`TAHUN 1`, `TAHUN 2`, `TAHUN 3`) + optional subtitle pill (`biaya tak terduga`).
   - Horizontal **5-dot timeline bar** below where the active year dot glows yellow and scales up.
3. **Persistent Live Comparison HUD (Bottom Corners)**:
   - Runs continuously across the story scenes!
   - Bottom-left: `[TAHUN 1]` badge + pill `[● KAMU  Rp45,7 jt]` (blue dot).
   - Bottom-right: pill `[● YOGA  Rp27,4 jt]` (purple dot).
   - Numbers interpolate smoothly frame-by-frame (`interpolate(globalFrame, ...)`), giving the viewer constant financial tension!
4. **Whiteboard / Checklist Cards (`<InfoCard />`)**:
   - Rounded cream/white rectangle (`rx=20`, bold dark border) with uppercase header (`HITUNGANKU`, `JADWAL KITA`, `NUMPANG DENGAN RENCANA`).
   - Rows animate in one by one with `spring()` + green checkmark badges `✓` or numbered purple circles `① ② ③`.
5. **Animated Bar Chart & Split-Screen**:
   - Side-by-side vertical bars growing with spring physics + live counting Rupiah/Dollar labels + yellow jagged starburst callout (`+36 jt`).
   - Split-screen vertical divider line comparing Outcome A (left) vs Outcome B (right).
6. **Floating Pill Callouts & Speech Bubbles**:
   - Top-center tilted pill (`malam pertama setelah resepsi`, `dinding tipis`, `akhir bulan`) with cream/yellow fill and dark border.
   - Comic speech bubbles (`"Uangnya buat apa aja?"`) popping in with `spring()`.

---

## 4. Transitions & Pacing

- **Whip-Pan / Motion-Blur Slide**: Fast 8–10 frame horizontal slide with subtle horizontal motion blur (`feGaussianBlur stdDeviation="8 0"`) between contrasting scenes (e.g., cutting from Your House → Yoga's Rented Room).
- **Camera Punch-In**: Smooth 15-frame zoom (`scale(1.0 → 1.35)`) onto a character's face or speech bubble for emotional emphasis.
- **Visual Beat Rule**: Change or add at least one visual element every `2–3 seconds` (new pill, expression change, floating hearts/anger lines, calendar page, or bar growth).

---

## 5. Subtitles & Audio

- **Subtitles**: Bottom-center, **2–3 words** per chunk, bold white sans-serif (`Plus Jakarta Sans Bold` / `Inter ExtraBold`, `46–52px` at 1080p) with thick `#000000` outer stroke (`paint-order: stroke fill`), positioned right between the left & right HUD pills.
- **TTS Style**: Calm, empathetic storytelling narrator (moderate pace, clear pauses at emotional turns).
- **BGM**: Minimalist lo-fi / marimba / soft electric piano that shifts mood (upbeat during wedding/planning → tense/melancholic during arguments → warm/hopeful during takeaway & CTA).
- **SFX**: Crisp `pop` for pills/bubbles, `whoosh` for whip-pans, `ding` for checkmarks/counters, `tick` for clocks/calendars.


---

## Kit mapping (use these, don't redraw)

| Blueprint element | Studio-Kit |
| :--- | :--- |
| Character rig | `<Stickman look pose mood legs talking="auto" hold fx label>` |
| Sunburst / chapter card | `<Sunburst>`, `<ChapterCard title subtitle steps active>` |
| Live comparison HUD | `<HudCorner corner="bl"><HudBadge/><HudPill dot/></HudCorner>` + `storyValue()` + `formatJuta()` |
| Whiteboard / checklist | `<InfoCard title rows>` (row `at: cue(...)`) |
| Bar chart / split | `<BarChart bars>`, `<CounterText>` |
| Pills, bubbles, stamps | `<TopBanner>`, `<Pill>`, `<SpeechBubble>`, `<Sticker>` |
| Whip-pan / punch-in | `SceneEnter type="whip"` (automatic), `<Camera keys={punchIn(...)}>` |
| Subtitles | `<Captions />` (automatic in MainVideo) |
