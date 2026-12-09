/**
 * Studio-Kit — shared building blocks for Code Video Studio projects.
 *
 * SOURCE OF TRUTH: .agents/skills/code-video-studio/kit/
 * Projects get a vendored copy in src/kit/ (scaffold_project.mjs / sync_kit.mjs).
 * Do not edit src/kit/ inside a project: improve the kit source, then sync.
 *
 * Catalog with examples: kit/README.md
 */
export const KIT_VERSION = "1.4.0";

// core
export * from "./core/theme";
export * from "./core/motion";
export * from "./core/timeline"; // also re-exports ./core/words
export * from "./core/beats";
export * from "./core/format";
export * from "./core/text";
export * from "./core/Place";

// stage
export * from "./stage/Stage";
export * from "./stage/Camera";
export * from "./stage/SceneEnter";
export * from "./stage/Atmosphere";

// audio + captions
export * from "./audio/Audio";
export * from "./captions/Captions";

// characters
export * from "./characters/Stickman";
export * from "./characters/HeldItems";
export * from "./characters/Actor";

// props
export * from "./props/backgrounds";
export * from "./props/locales";
export * from "./props/objects";
export * from "./props/cards";
export * from "./props/particles";

// hud
export * from "./hud/Hud";

// director mode / whole video
export * from "./scene/AutoScene";
export * from "./scene/StoryVideo";

// pixel-sim
export * from "./pixel/engine";
export * from "./pixel/PixelStage";
export * from "./pixel/overlays";
export * from "./pixel/font";
export * from "./pixel/PixelText";
export * from "./pixel/camera";
export * from "./pixel/sprite";
export * from "./pixel/hud";
export * from "./pixel/dialog";
export * from "./pixel/palette";

// storybook-watercolor (Farmer Wawan pure-SVG puppet & sets)
export * from "./watercolor/FarmerWawan";
export * from "./watercolor/WatercolorSets";
export * from "./watercolor/WatercolorStage";

// code-cast (developer tutorials: editor, terminal, preview, flow diagrams, host cam)
export * from "./codecast";

// paper-cutout (stop-motion cut paper: torn shapes, scenery, split-pin puppets, cut-letter titles)
export * from "./paper";

// whiteboard-doodle (marker draw-on strokes, handwriting, doodle icons & charts)
export * from "./sketch";

// anti-slop (seeded timing jitter, uneven stagger, hand wobble)
export * from "./core/humanize";

// kinetic-type (kinetic typography: words land on the voice, emphasis, rolling numbers, color flips)
export * from "./kinetic";

// anime-cel (cel-shaded anime characters, expressions, lip flap, manga effects, backdrops)
export * from "./anime";

// data-explainer (sourced charts: LineChart, ComparisonBars, PieDonut, StatCard, IndonesiaMap, SourceCard, RupiahText)
export * from "./data";

// kids-story (dongeng + sing-along: friendly critters, kids backdrop, bouncing-ball lyrics, moral card)
export * from "./kids";

// podcast-to-video (two-speaker set, talking heads, auto camera cuts, lower thirds, waveform)
export * from "./podcast";
