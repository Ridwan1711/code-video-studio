# 8BIT EDUCATION — Visual & Audio Bible (`360×640` Virtual Grid)

## 1. Screen Safe-Zone Coordinate Budget (`360×640`)

- `y = 0..42`: Top social-app tab margin (sky/background art only; no labels).
- `y = 46..82`: **Persistent `8BIT EDUCATION` Header + 5 Progress Squares (`cx = 180`)** and **Top-Left Mode Badge (`x = 12, y = 63`)**.
- `y = 88..608`: **Active Simulation & Callout Safe Zone** (`x = 8..352`).
- `y = 609..640`: Bottom margin (soil/background continuation only; no text labels).

## 2. Non-Crossing Leader-Line Callout Rules

1. Never allow two active `drawEduCallout` diagonal lines to intersect on simultaneous frames.
2. Never place `from` directly on the center `(cx, cy)` of a labeled token (`H2O`, `C6`, `NIT`, `CA2+`) — offset `from` onto the token's rim (e.g. `(cx + 9, cy - 8)`) so both the micro-formula inside the badge and the yellow `5×5` target box stay legible.
3. Keep at most `3` simultaneous callouts on screen per phase, spaced vertically by at least `36` virtual pixels.

## 3. Built-In Molecular & Physiological Tokens (`drawToken`)

| `TokenKind` | Visual | Scientific Use |
| :--- | :--- | :--- |
| `"H2O"` | Sky-blue shaded disc (`#0288D1`) with `H2O` | Osmosis, xylem sap, turgor pressure shift, photolysis |
| `"MIN"` | Emerald diamond (`#26A69A`) with `+` | Soil minerals (N, P, K, Mg) |
| `"CO2"` | Violet-indigo disc (`#7E57C2`) with `CO2` | Stomata gas intake, respiration |
| `"O2"` | Effervescent cyan bubble (`#00BCD4`) with `O2` | Photosynthesis oxygen release |
| `"PHOTON"` | Glowing golden star-packet (`#FFD54F`) | Sunlight rays & chlorophyll excitation |
| `"ATP"` | Electric yellow bolt (`#FFD600`) | Cellular energy transfer |
| `"GLUCOSE"` | Golden hexagon crystal (`#FFB300`) with `C6` | Sugar synthesis & phloem sap |
| `"CA2"` | Electric mint-cyan disc (`#00E5FF`) with `CA` | Mechanoreceptor calcium signaling (Venus flytrap memory!) |
| `"POS"` / `"NEG"` | Red `(+)` / Blue `(-)` discs (`#E53935` / `#039BE5`) | Action potentials, membrane voltage, static charge |
| `"ACID"` | Crimson-amber droplet disc (`#F4511E`) with `H+` | Digestive proton pump / stomach acidification |
| `"ENZYME"` | Lime-chartreuse Pac-disc (`#7CB342`) with `EZ` | Protease / chitinase digestive enzymes |
| `"NITROGEN"` | Radiant emerald hexagon (`#00C853`) with `N+` | Digested amino-acid / nitrogen nutrients |

## 4. Built-In 22 Procedural 8-Bit SFX (`synth_8bit_audio.py`)

- **UI & Transitions**: `mode_switch`, `reticle_tick`, `reticle_lock`, `dither_dive`, `dither_out`, `callout_pop`
- **Fluids & Gases**: `water_blip`, `mineral_clink`, `xylem_pump`, `stomata_open`, `co2_zip`, `o2_bubble`, `acid_fizz`, `enzyme_drop`
- **Energy & Electricity**: `photon_hit`, `photolysis_zap`, `action_zap`
- **Biomechanics & Creatures**: `fly_buzz`, `hair_bend`, `snap_shut`
- **Synthesis & Growth**: `glucose_craft`, `bloom_fanfare`
- **Touch & Reflex** (theme `mimosa-reflex`): `poke_boop`, `fold_zip` (chain with rising `pitch` for domino effects), `pest_boing`

Token `"K_ION"`: orange disc (`#FB8C00`) with `K+` (potassium ion, used for turgor/osmosis scenes).

Themes: `botany-major`, `bog-hunt`, `mimosa-reflex`, `storm-minor` (all 128 BPM, 16 bars = 30.000s).
