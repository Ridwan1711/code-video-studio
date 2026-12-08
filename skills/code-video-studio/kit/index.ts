/**
 * Studio-Kit — shared building blocks for Code Video Studio projects.
 *
 * SOURCE OF TRUTH: .agents/skills/code-video-studio/kit/
 * Projects get a vendored copy in src/kit/ (scaffold_project.mjs / sync_kit.mjs).
 * Do not edit src/kit/ inside a project: improve the kit source, then sync.
 *
 * Catalog with examples: kit/README.md
 */
export const KIT_VERSION = "1.3.0";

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
