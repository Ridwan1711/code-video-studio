#!/usr/bin/env node
/**
 * Project scaffolder for Code Video Studio.
 * Creates a ready-to-render Remotion workspace in projects/<slug>/
 * pre-configured for pixel-sim, lowpoly-diorama, or stickman-story.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { copyKit } from "./sync_kit.mjs";

const SCRIPTS_DIR = path.dirname(fileURLToPath(import.meta.url));

function parseArgs(argv) {
  const args = { slug: "", style: "stickman-story", out: "projects" };
  for (let i = 2; i < argv.length; i++) {
    const k = argv[i];
    const v = argv[i + 1];
    if (k === "--slug" && v) {
      args.slug = v;
      i++;
    } else if (k === "--style" && v) {
      args.style = v;
      i++;
    } else if (k === "--out" && v) {
      args.out = v;
      i++;
    }
  }
  if (!args.slug) {
    console.error("Usage: node scaffold_project.mjs --slug <name> --style <pixel-sim|lowpoly-diorama|stickman-story|storybook-watercolor> [--out projects]");
    process.exit(1);
  }
  if (!["pixel-sim", "lowpoly-diorama", "stickman-story", "storybook-watercolor", "blender-watercolor"].includes(args.style)) {
    console.error(`Unknown style "${args.style}". Choose: pixel-sim, lowpoly-diorama, stickman-story, storybook-watercolor`);
    process.exit(1);
  }
  return args;
}

const PRESET_META = {
  "pixel-sim": { width: 1080, height: 1920, fps: 30, voice: "id-ID-ArdiNeural", ttsProvider: "edge" },
  "lowpoly-diorama": { width: 1080, height: 1920, fps: 30, voice: "id-ID-ArdiNeural", ttsProvider: "edge" },
  "stickman-story": { width: 1080, height: 1920, fps: 30, voice: "id-ID-ArdiNeural", ttsProvider: "edge" },
  "storybook-watercolor": {
    width: 1080,
    height: 1920,
    fps: 30,
    voice: "bLVjZH2LIDr1ybKr6Fwk",
    ttsProvider: "elevenlabs",
    ttsKeyGroup: "S2",
  },
  "blender-watercolor": {
    width: 1080,
    height: 1920,
    fps: 30,
    voice: "bLVjZH2LIDr1ybKr6Fwk",
    ttsProvider: "elevenlabs",
    ttsKeyGroup: "S2",
  },
};

function write(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, "utf8");
}

function makePackageJson(slug, style, projectDir) {
  const rel = (f) => path.relative(projectDir, path.join(SCRIPTS_DIR, f)).split(path.sep).join("/");
  const syncScript = rel("sync_kit.mjs");
  const deps = {
    react: "^19.0.0",
    "react-dom": "^19.0.0",
    remotion: "^4.0.0",
    "@remotion/cli": "^4.0.0",
    "@remotion/transitions": "^4.0.0",
  };
  if (style === "lowpoly-diorama") {
    deps["three"] = "^0.170.0";
    deps["@types/three"] = "^0.170.0";
    deps["@react-three/fiber"] = "^9.0.0";
    deps["@remotion/three"] = "^4.0.0";
  }
  return JSON.stringify(
    {
      name: slug,
      version: "1.0.0",
      private: true,
      scripts: {
        studio: "remotion studio src/index.ts",
        render: `remotion render src/index.ts MainVideo out/${slug}.mp4 --codec=h264 --crf=18 --pixel-format=yuv420p${
          style === "lowpoly-diorama" ? " --gl=angle" : ""
        }`,
        still: "remotion still src/index.ts MainVideo out/preview.png --frame=30",
        typecheck: "tsc --noEmit",
        "sync-kit": `node ${syncScript} --project .`,
        check: `node ${rel("check_beats.mjs")} --project .`,
        master: `python ${rel("master_audio.py")} --in out/${slug}.mp4`,
        // generated music + SFX are not in git: rebuild any that are missing before studio / render / still
        "restore-audio": `python ${rel("restore_audio.py")} --project . || python3 ${rel("restore_audio.py")} --project .`,
        prestudio: "npm run restore-audio",
        prerender: "npm run restore-audio",
        prestill: "npm run restore-audio",
      },
      dependencies: deps,
      devDependencies: {
        typescript: "^5.7.0",
        "@types/react": "^19.0.0",
      },
    },
    null,
    2
  );
}

const TSCONFIG = JSON.stringify(
  {
    compilerOptions: {
      target: "ES2022",
      module: "ESNext",
      moduleResolution: "bundler",
      jsx: "react-jsx",
      strict: true,
      esModuleInterop: true,
      resolveJsonModule: true,
      skipLibCheck: true,
      noEmit: true,
    },
    include: ["src"],
  },
  null,
  2
);

const REMOTION_CONFIG = `import { Config } from "@remotion/cli/config";

Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
`;

const DEMO_SCENE_BY_STYLE = {
  "pixel-sim": `import React from "react";
import {
  ditherGradient,
  drawPixelChar,
  drawPixelCity,
  drawStars,
  PIXEL_PALETTES,
  PixelPanel,
  PixelStage,
  px,
  useScene,
  useSpeech,
} from "../kit";

/** Starter scene — replace with real scenes (see src/kit/README.md §8). */
export const DemoScene: React.FC = () => {
  const { scene } = useScene();
  const { speaking } = useSpeech();
  return (
    <PixelStage
      draw={(ctx, f, { w, h }) => {
        const ground = Math.round(h * 0.74);
        ditherGradient(ctx, 0, 0, w, ground, [...PIXEL_PALETTES.sunset]);
        drawStars(ctx, f, 0, 0, w, ground * 0.4);
        drawPixelCity(ctx, ground, w);
        px(ctx, 0, ground, w, h - ground, "#2E2538");
        drawPixelChar(ctx, w / 2, ground + 26, "casual", f, { talking: speaking, scale: 2 });
      }}
    >
      <PixelPanel title={scene.id.toUpperCase()} subtitle="PIXEL-SIM" />
    </PixelStage>
  );
};
`,
  "lowpoly-diorama": `import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useScene } from "../kit";

/** Starter scene — replace with real scenes. */
export const DemoScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { scene } = useScene();
  const bob = Math.sin(frame * 0.08) * 0.15;

  return (
    <AbsoluteFill style={{ background: "linear-gradient(180deg, #B8DCFF 0%, #EEF6FF 100%)" }}>
      <ThreeCanvas width={1080} height={1920} camera={{ fov: 28, position: [9, 8, 9] }} shadows>
        <ambientLight intensity={0.75} />
        <directionalLight position={[6, 12, 6]} intensity={1.7} castShadow />
        <group position={[0, bob, 0]} rotation={[0, frame * 0.008, 0]}>
          <mesh position={[0, -0.5, 0]} receiveShadow>
            <cylinderGeometry args={[2.6, 2.2, 0.8, 6]} />
            <meshStandardMaterial color="#8D6E63" flatShading roughness={0.8} />
          </mesh>
          <mesh position={[0, -1.7, 0]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[2.2, 1.6, 6]} />
            <meshStandardMaterial color="#6D4C41" flatShading roughness={0.85} />
          </mesh>
          <mesh position={[0, 0, 0]} receiveShadow>
            <cylinderGeometry args={[2.65, 2.6, 0.25, 6]} />
            <meshStandardMaterial color="#81C784" flatShading roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.75, 0]} castShadow>
            <icosahedronGeometry args={[0.7, 0]} />
            <meshStandardMaterial color="#FF8A65" flatShading roughness={0.7} />
          </mesh>
        </group>
      </ThreeCanvas>
      <div
        style={{
          position: "absolute",
          top: 110,
          left: 64,
          right: 64,
          textAlign: "center",
          fontFamily: "system-ui, sans-serif",
          fontWeight: 900,
          fontSize: 56,
          color: "#2B3A67",
          WebkitTextStroke: "2px #FFFFFF",
          paintOrder: "stroke fill",
        }}
      >
        {scene.id.toUpperCase()}
      </div>
    </AbsoluteFill>
  );
};
`,
  "stickman-story": `import React from "react";
import { Ground, SkyGradient, Stage, Sticker, Stickman, TopBanner, useCue, useScene } from "../kit";

/**
 * Starter scene — replace with real scenes (see src/kit/README.md).
 * Pattern: Stage (SVG) for the world, HTML HUD on top, timings from useCue().
 */
export const DemoScene: React.FC = () => {
  const { scene, meta } = useScene();
  const cue = useCue();
  const words = scene.words;
  const midWord = words[Math.floor(words.length / 2)]?.text ?? "";
  const callouts = Array.isArray(meta?.callouts) ? (meta?.callouts as string[]) : [];
  return (
    <>
      <Stage>
        <SkyGradient top="#F6EFE2" bottom="#EFE3CC" />
        <Ground y={760} />
        <Stickman x={560} y={790} scale={1.3} look="casual" pose="wave" mood="happy" talking="auto" label="KAMU" />
        <Sticker x={1300} y={420} text={callouts[0] ?? scene.id.toUpperCase()} at={midWord ? cue(midWord) : 20} />
      </Stage>
      <TopBanner text={scene.id.replace("_", " ")} />
    </>
  );
};
`,
  "storybook-watercolor": `import React from "react";
import { WatercolorStage, useScene, type WatercolorSetId, type WawanMood, type WawanPose } from "../kit";

/**
 * Default scene for storybook-watercolor (Farmer Wawan, 100% pure SVG — no Blender).
 * Reads set ("farm" | "underground"), pose, mood, and callouts directly from storyboard.json.
 */
export const DemoScene: React.FC = () => {
  const { meta } = useScene();
  const callouts = Array.isArray(meta?.callouts) ? (meta.callouts as string[]) : [];
  const set = (meta?.set as WatercolorSetId) ?? "farm";
  const pose = (meta?.pose as WawanPose) ?? "explain";
  const mood = (meta?.mood === "hook" ? "curious" : "happy") as WawanMood;
  return (
    <WatercolorStage
      set={set}
      pose={pose}
      mood={mood}
      fieldNote={callouts[0]}
      subNote={callouts[1]}
    />
  );
};
`,
  "blender-watercolor": `import React from "react";
import { WatercolorStage, useScene, type WatercolorSetId, type WawanPose } from "../kit";

export const DemoScene: React.FC = () => {
  const { meta } = useScene();
  const callouts = Array.isArray(meta?.callouts) ? (meta.callouts as string[]) : [];
  return (
    <WatercolorStage
      set={(meta?.set as WatercolorSetId) ?? "farm"}
      pose={(meta?.pose as WawanPose) ?? "explain"}
      fieldNote={callouts[0]}
      subNote={callouts[1]}
    />
  );
};
`,
};

const SCENES_INDEX = `import type React from "react";
import { DemoScene } from "./DemoScene";

/**
 * Hand-written TSX scenes, by storyboard id (they win over director mode):
 *   scene_02: Scene02Gembel,
 * Scenes not listed here render AutoScene when the storyboard scene has
 * "elements" / "chapter" (no code needed), otherwise FallbackScene.
 */
export const SCENES: Record<string, React.FC> = {};

export const FallbackScene: React.FC = DemoScene;
`;

function makeMainVideo(style) {
  const transition =
    style === "pixel-sim"
      ? "none"
      : style === "lowpoly-diorama"
      ? "zoom"
      : style === "storybook-watercolor" || style === "blender-watercolor"
      ? "fade"
      : "whip";
  const captions = style === "pixel-sim" ? '{ style: "pixel" }' : "{}";
  return `import React from "react";
import timeline from "../public/audio/timeline.json";
import storyboard from "../storyboard.json";
import { StoryVideo, type SceneMeta, type Timeline } from "./kit";
import { FallbackScene, SCENES } from "./scenes";

const TL = timeline as unknown as Timeline;
const SB = storyboard as unknown as { scenes: SceneMeta[] } & Record<string, unknown>;

/**
 * The whole video. StoryVideo wires voice, SFX (sfxCues + beats), captions,
 * transitions and beats for every scene. A scene renders:
 *   1. SCENES[id] if you wrote a TSX component for it (src/scenes/index.ts)
 *   2. AutoScene if the storyboard scene has "elements" (director mode, no code)
 *   3. FallbackScene otherwise
 * Persistent HUD: pass overlay={<MyHud />} (see src/kit/README.md section 6).
 */
export const MainVideo: React.FC = () => (
  <StoryVideo
    timeline={TL}
    storyboard={SB}
    scenes={SCENES}
    fallback={FallbackScene}
    transition="${transition}"
    captions={${captions}}
  />
);
`;
}

function makeRoot(meta) {
  return `import React from "react";
import { Composition } from "remotion";
import timeline from "../public/audio/timeline.json";
import { MainVideo } from "./MainVideo";

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="MainVideo"
      component={MainVideo}
      durationInFrames={Math.max(30, timeline.totalFrames)}
      fps={timeline.fps || ${meta.fps}}
      width={${meta.width}}
      height={${meta.height}}
    />
  );
};
`;
}

const INDEX_TS = `import { registerRoot } from "remotion";
import { RemotionRoot } from "./Root";

registerRoot(RemotionRoot);
`;

function makeStarterStoryboard(slug, style, meta) {
  const director =
    style === "stickman-story"
      ? {
          set: "room",
          banner: "contoh adegan mode sutradara",
          narrator: "kamu",
          elements: [
            { id: "kamu", type: "Actor", x: 560, y: 790, scale: 1.3, look: "casual", label: "KAMU" },
            { id: "hook", type: "Sticker", x: 1300, y: 420, text: "FULL KODE!" },
            { id: "confetti", type: "Burst", x: 1300, y: 420, kind: "confetti" },
          ],
          beats: [
            { on: "Halo", actor: "kamu", pose: "wave" },
            { on: "kode", show: ["hook", "confetti"], sfx: "pop" },
            { on: "TTS", actor: "kamu", pose: "celebrate", mood: "excited", hop: true },
          ],
        }
      : {};
  return JSON.stringify(
    {
      title: slug,
      style,
      fps: meta.fps,
      width: meta.width,
      height: meta.height,
      ttsProvider: meta.ttsProvider || "edge",
      ttsKeyGroup: meta.ttsKeyGroup,
      voice: meta.voice,
      autoSfx: true,
      music: { default: style === "pixel-sim" ? "chiptune" : "upbeat" },
      look: style === "stickman-story" ? { grain: 0.05, vignette: 0.22, depth: true } : undefined,
      scenes: [
        {
          id: "scene_01",
          narration: "Halo! Ini adalah contoh adegan pertama yang dirender sepenuhnya dengan kode dan TTS.",
          visualBeat: "Opening hook scene with animated hero visual",
          callouts: ["HOOK"],
          mood: "hook",
          ...director,
        },
        {
          id: "scene_02",
          narration: "Setiap kata tersinkronisasi otomatis dengan frame animasi dan subtitle karaoke.",
          visualBeat: "Main explanation beat with live callout",
          callouts: ["SYNCED TTS"],
          sfxCues: [{ sfx: "ding", on: "frame" }],
          mood: "informative",
        },
      ],
    },
    null,
    2
  );
}

const STARTER_TIMELINE = JSON.stringify(
  {
    fps: 30,
    provider: "placeholder",
    voice: "",
    totalDurationSec: 4,
    totalFrames: 120,
    scenes: [
      {
        id: "scene_01",
        audioFile: null,
        narration: "",
        durationSec: 4,
        paddingFrames: 0,
        startFrame: 0,
        durationFrames: 120,
        words: [],
      },
    ],
  },
  null,
  2
);

const args = parseArgs(process.argv);
const meta = PRESET_META[args.style];
const projectDir = path.resolve(args.out, args.slug);

if (fs.existsSync(projectDir)) {
  console.error(`Project directory already exists: ${projectDir}`);
  process.exit(1);
}

write(path.join(projectDir, "package.json"), makePackageJson(args.slug, args.style, projectDir));
write(path.join(projectDir, "tsconfig.json"), TSCONFIG);
write(path.join(projectDir, "remotion.config.ts"), REMOTION_CONFIG);
write(path.join(projectDir, "storyboard.json"), makeStarterStoryboard(args.slug, args.style, meta));
write(path.join(projectDir, "public/audio/timeline.json"), STARTER_TIMELINE);
write(path.join(projectDir, "src/index.ts"), INDEX_TS);
write(path.join(projectDir, "src/Root.tsx"), makeRoot(meta));
write(path.join(projectDir, "src/MainVideo.tsx"), makeMainVideo(args.style));
write(path.join(projectDir, "src/scenes/DemoScene.tsx"), DEMO_SCENE_BY_STYLE[args.style]);
write(path.join(projectDir, "src/scenes/index.ts"), SCENES_INDEX);
const kit = copyKit(projectDir);

console.log(`Scaffolded [${args.style}] project at ${projectDir}`);
console.log(`Studio-Kit copied to src/kit (${kit.added.length} files). Catalog: src/kit/README.md`);
