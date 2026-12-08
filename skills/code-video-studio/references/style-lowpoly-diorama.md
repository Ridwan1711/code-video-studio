# Style Blueprint: Low-Poly 3D Isometric Diorama (`lowpoly-diorama`)

> **Reference DNA**: Inspired by cozy 3D low-poly isometric floating-island science explainers (e.g., LOMAES Studio "Kasur Rapi, Tungau Senang?").

---

## 1. Format & 3D Engine Architecture

- **Output Resolution**: `1080×1920` or `720×1280` (9:16 vertical), `30 fps`, typically `45–95 seconds`.
- **Rendering Stack**: **Remotion + Three.js (`@remotion/three` + `@react-three/fiber`)**.
  - Render with `npx remotion render ... --gl=angle` (or `--gl=swiftshader` in headless environments).
  - Always use `<ThreeCanvas orthographic={false} camera={{ fov: 28, position: [12, 12, 12] }}>` — a narrow FOV (`24–30°`) from an elevated 45° isometric angle gives that crisp miniature diorama look with subtle perspective depth!
- **Flat-Shaded Faceted Look**:
  - Every mesh uses `MeshStandardMaterial` with `flatShading: true`, `roughness: 0.78`, `metalness: 0.05`.
  - Use low-segment geometries (`IcosahedronGeometry(r, 0|1)` for clouds/particles/sweat drops, `CylinderGeometry(r, r, h, 6)` for floating hexagonal island tiles, `BoxGeometry` for furniture/props).

---

## 2. World Design: Floating Hex-Tile Island

- **Base Stage**: A cluster of 7–19 **hexagonal prisms** (`6-sided cylinders`) with tapered pyramid bottoms (`ConeGeometry(r, h, 6)` flipped upside down) floating in a soft pastel gradient sky (`#C8E6FF → #E8F0FF` for day, `#2A1F4D → #5B4B8A` for night).
- **Ambient Floating Props**: Small satellite hex islands, low-poly icosahedron clouds, geometric diamond particles bobbing gently via `Math.sin(frame * 0.05 + seed)`.
- **Character & Creature Design**:
  - **Humans**: Chunky low-poly proportions (oversized faceted head, simple capsule/box torso, articulated limbs, expressive floating 3D eyebrow/blush/sweat-drop props).
  - **Microscopic Creatures / Mascots** (e.g., dust mites, bacteria): Cute, slightly chubby faceted bodies with large glossy dark eyes + tiny white specular dots so even "gross" topics feel charming and watchable.
- **Cross-Section / Cutaway Mechanics**:
  - Animate props opening like miniature toys: mattress layers sliding up to reveal hidden hex foam cells, bed drawers sliding out, humidity gauges rising with glowing 3D bars, speech/thought clouds popping above the character's head.

---

## 3. Lighting & Mood Presets

| Mood | Sky Top / Bottom | Key Directional Light | Ambient / Hemisphere |
| :--- | :--- | :--- | :--- |
| **Morning / Clean** | `#B8DCFF` → `#EEF6FF` | `#FFF6E5`, intensity `1.8` | Sky `#CFE8FF` / Ground `#B39DDB`, `0.8` |
| **Cozy Evening** | `#7E6BA8` → `#F4B8A8` | `#FFD29D`, intensity `1.5` + warm bedside lamp point light | `#9575CD` / `#4A356B`, `0.7` |
| **Dramatic Reveal** | `#2C2250` → `#5E4B8B` | `#FFE082`, intensity `1.6` | `#7E57C2` / `#1A1333`, `0.6` |

- Enable soft shadows (`castShadow` / `receiveShadow`) with `shadow-mapSize={[1024, 1024]}`.

---

## 4. Camera Choreography & Transitions

- **Deterministic Camera Keyframes**: Animate `camera.position` and `camera.lookAt` using `interpolate()` + `Easing.inOut(Easing.cubic)` or `spring()`.
  - Wide establishing shot of the hex island → punch-in close-up on character reaction → top-down cutaway of the mattress/mechanism → dramatic hero zoom on the microscopic mascot.
- **Signature Transitions**:
  - **Hexagonal / Low-Poly Facet Wipe**: A full-screen SVG grid of pastel hexagons/triangles that scales in (`0 → 1`) and out (`1 → 0`) over 12–16 frames with staggered radial delay between major narrative shifts.

---

## 5. Typography, Banners & Karaoke Captions

- **Top Title Card / Fact Banner** (Safe Zone: `top: 90px`–`220px`):
  - **Hook Title**: Bold geometric sans-serif (`Montserrat ExtraBold` / `Plus Jakarta Sans ExtraBold` / `Fredoka`), ALL CAPS, navy `#2B3A67` with crisp white outer stroke, plus a row of 8–10 tiny colorful pastel dots underneath.
  - **Fact Pill Banner**: Chamfered/hex-cornered white or dark-navy card (`#2B3A67` or `#FFFFFF` with subtle drop shadow) stating the core takeaway in 2–5 words (e.g., `TUNGAU DEBU RUMAH`, `LEMBAP < 50%: TAK BERTAHAN`).
- **Top-Left Channel Watermark**: Small translucent dark pill with icon + studio name.
- **Word-Highlight Karaoke Captions** (Lower-Third: `bottom: 260px`–`320px`, clear of TikTok/Reels UI):
  - Display **2–3 words** at a time in large bold rounded sans-serif (`56–64px`, `fontWeight: 900`).
  - Default word color: Pure white `#FFFFFF` with thick dark outline (`-webkit-text-stroke` or layered `text-shadow`).
  - **Active spoken word**: Highlighted in vibrant **Golden Yellow (`#FFD43B`)** with a subtle `1.0 → 1.08` spring pop synced to `timeline.json` word frames!

---

## 6. Audio & Pacing

- **TTS Style**: Warm, curious, conversational narrator (e.g., `id-ID-ArdiNeural` or `en-US-AndrewNeural`), brisk pacing with 0.15s pauses between visual beats.
- **BGM**: Playful marimba / pizzicato pluck / light acoustic groove ducked to `0.14` volume under voice.
- **SFX**: Soft wooden `pop` on every prop spawn, airy `whoosh` on camera swoops and hex wipes, bubbly `ding` on fact banners.


---

## Kit mapping

The kit has no 3D components yet. Use the kit for everything around the 3D canvas: `<Captions />`, `TopBanner`, `HudCorner`, `useCue()` for camera keyframes and prop spawns, `Sfx`, `Bgm`, `SceneEnter`. If you build reusable Three.js pieces (hex island, low-poly mascot), add them to the kit under `kit/three/` (keep `@remotion/three` imports out of `kit/index.ts` so 2D projects still compile).
