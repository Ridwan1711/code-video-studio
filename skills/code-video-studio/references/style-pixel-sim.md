# Style Blueprint: Pixel-Art Micro-Simulation (`pixel-sim`)

> **Reference DNA**: Inspired by viral 8-bit biological/anatomical micro-simulations (e.g., ingrown nail cross-section & snake venom bloodstream explainers).

---

## 1. Format & Canvas Architecture

- **Output Resolution**: `720×1280` or `1080×1920` (9:16 vertical), `30 fps`, typically `25–45 seconds` (designed to **loop seamlessly** from Macro → Micro → Macro).
- **Virtual Pixel Grid**: Render all art onto a low-resolution offscreen `<canvas>` at **`180×320`** (4× upscale to `720×1280`, 6× to `1080×1920`) or **`135×240`**.
- **Crisp Upscaling Rule**:
  ```css
  canvas {
    image-rendering: pixelated;
    image-rendering: crisp-edges;
    width: 100%;
    height: 100%;
  }
  ```
  And in Canvas 2D context: `ctx.imageSmoothingEnabled = false`. Never draw sub-pixel anti-aliased coordinates—always `Math.round(x)` and `Math.round(y)`.

---

## 2. Signature 4-Act Narrative Structure

Every `pixel-sim` video follows a tight, visually self-explanatory loop:

1. **Act 1 — Macro Trigger (0–3s)**:
   - Full-frame macro view (e.g., a foot on bathroom tiles, a leg on grass, a tooth, a leaf).
   - An external event occurs (nail clipped crookedly, snake bites leg, cavity forms).
   - A **4-corner target reticle `[   ]`** flashes 2–3 times over the affected area.
2. **Act 2 — Bayer Dither / Pixel Zoom Transition (0.5–1s)**:
   - Crossfade into the microscopic cross-section using an **ordered 4×4 Bayer dithering matrix** dissolve (or stepped pixel zoom-in).
3. **Act 3 — Layered Micro Cross-Section Simulation (18–30s)**:
   - Horizontal anatomical/physical strata stacked vertically:
     - Top: Sky / exterior air / skin surface (epidermis cells drawn as packed rounded pixel blocks)
     - Upper-mid: Dermis / interstitial tissue (soft pink with subtle collagen wave lines)
     - Mid channels: Horizontal **nerve fiber** (yellow segmented myelin sheath with white nodes), **blood vessel** (dark red tube with flowing biconcave red blood cells), **lymph vessel** (pale blue chevron-valved tube)
     - Bottom: Subcutaneous fat cells (golden hexagonal/polygonal blocks) or striated muscle fibers
   - **Procedural Agent Simulation** (deterministic per-frame):
     - Pathogens / Venom / Bacteria: bright contrasting lime-green triangles or yellow-green clusters spreading outward via deterministic flow fields.
     - Body Response: Mast cells releasing red histamine dots, neutrophils/macrophages squeezing through capillary walls (`diapedesis`), pus pockets expanding, red blood cells turning blue/spiky when clotted, nerve impulses (`white pulse`) getting blocked (`red X`).
     - Intervention / Cure: Nail lifted, IV antivenom Y-shaped antibodies entering bloodstream and locking onto venom particles, platelets forming a fibrin web, tissue cells regenerating.
   - **Completion Stamp**: Green circle with crisp pixel checkmark `✓` + sparkle cross-stars (`+`).
4. **Act 4 — Zoom Out & Seamless Loop (2–3s)**:
   - Reverse Bayer dither back to Macro View.
   - Redness fades, `+` sparkles pop, `HEALED` callout appears, and the scene resets cleanly to Frame 0 for infinite looping.

---

## 3. HUD, Callouts & Typography

- **Font**: Crisp bitmap/pixel font (`Press Start 2P`, `Silkscreen`, or custom 5×7 pixel bitmap renderer) in **ALL CAPS**.
- **Time Progression Badge (Top-Left)**:
  - Compact rectangular pill with 1px black border and colored fill (e.g., red `#E53935` or blue `#1E88E5` or dark translucent).
  - Labels: `>> SEC`, `0 SEC`, `>> MIN`, `>> HR`, `> SLOW`, `> DAY 4`, `>> WEEK`.
- **Series / Progress Header (Top-Center, Optional)**:
  - Small pixel label (e.g., `8BIT EDUCATION`) with 4–5 tiny square progress dots underneath, lighting up one by one per phase.
- **Leader-Line Callouts**:
  - Single 1px crisp diagonal/vertical line (white with 1px black drop-shadow) pointing from a specific cell/agent to a floating uppercase label (`VENOM`, `BLOOD`, `LYMPH`, `NERVE`, `HISTAMINE`, `ANTIVENOM`, `BACTERIA`, `PUS`, `HEALING`).
  - Appear for `1.5–2.5s` right when the phenomenon starts, then vanish cleanly.

---

## 4. Color Palette & Shading Rules

- **Strict 16–32 color indexed palette** per video so it looks authentically retro (SNES / GBA / Game Boy Color era):
  - **Outlines**: Deep dark plum/brown `#2B1B17` or `#1A1A2E` (avoid harsh pure `#000000` on organic tissue; reserve `#000000` for UI borders).
  - **Organic Tissue**: Warm pinks `#F4A6A6`, `#E07A8B`, `#C85A6E`, `#8B1E2B` (blood vessel).
  - **Contrast Agents**: Toxic lime `#76FF03` (venom/bacteria), electric cyan `#4FC3F7` (lymph/antivenom), warning yellow `#FFD54F` (nerve/pus).
- **Dithering**: Use 2×2 checkerboard dithering for smooth pixel gradients (e.g., sky, shadow falloff, inflammation redness).

---

## 5. Audio Design (Optional TTS + 8-Bit Chiptune)

- **Two valid modes**:
  1. **Pure Visual + Chiptune Mode** (closest to reference samples): Driving 8-bit chiptune loop + crisp retro square/noise SFX (`blip_8bit`, `alert_8bit`, `pop`, `heal_chime`) on every biological event. Zero narration needed—labels tell the story.
  2. **Narrated Explainer Mode**: Add TTS narration + compact bottom-third pixel-bordered caption box while keeping chiptune BGM ducked to `0.12`.

---

## 6. Remotion Implementation Pattern

```tsx
// Deterministic low-res pixel canvas inside Remotion
export const PixelCanvas: React.FC<{
  width?: number;
  height?: number;
  draw: (ctx: CanvasRenderingContext2D, frame: number, fps: number) => void;
}> = ({ width = 180, height = 320, draw }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, width, height);
    draw(ctx, frame, fps);
  }, [frame, fps, width, height, draw]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      style={{ width: '100%', height: '100%', imageRendering: 'pixelated' }}
    />
  );
};
```


---

## Kit mapping (use these, don't redraw)

| Blueprint element | Studio-Kit |
| :--- | :--- |
| Low-res canvas + Bayer fade | `<PixelStage draw fadeIn>` (180x320 / 320x180), `bayerFade()` |
| Strata / sky / dithering | `px`, `ditherBand`, `ditherGradient`, `PIXEL_PALETTES` |
| Sprites & characters | `drawSprite(ctx, asciiRows, palette, x, y)`, `drawPixelChar(...)` |
| Reticle, coins, hearts, check | `drawReticle`, `drawPixelCoin`, `drawPixelHeart`, `drawPixelSparkle`, `drawPixelCheck` |
| Weather / city / stars | `drawPixelRain`, `drawPixelCity`, `drawStars` |
| Time badge / series dots | `<PixelBadge>`, `<PixelProgress>` |
| Leader-line callouts | `<LeaderCallout from to label at={cue(...)}>` |
| Narrated caption box | `<Captions style="pixel" />` (automatic in pixel MainVideo) |
