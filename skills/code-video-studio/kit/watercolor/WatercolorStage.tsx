import React from "react";
import { AbsoluteFill, OffthreadVideo, staticFile, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { FarmerWawan, type WawanMood, type WawanPose } from "./FarmerWawan";
import { FarmBackground, UndergroundBackground, type WatercolorSetId } from "./WatercolorSets";

export interface WatercolorStageProps {
  /** Optional pre-rendered 3D Blender clip under public/ (e.g. "blender/scene_01.mp4"). When set, uses 3D Blender Mode instead of pure 2D SVG. */
  videoSrc?: string;
  /** Which watercolor SVG world to render behind Farmer Wawan (2D SVG mode). */
  set?: WatercolorSetId;
  /** Whether to show Farmer Wawan in this scene. */
  showWawan?: boolean;
  /** Farmer Wawan pose & mood. */
  pose?: WawanPose;
  mood?: WawanMood;
  /** Show kangkung bundle in Wawan's left hand. */
  showKangkung?: boolean;
  /** Override Wawan position/scale (defaults adapt to 9:16 vs 16:9). */
  wawanX?: number;
  wawanY?: number;
  wawanScale?: number;
  /** Optional botanical field-note pill banner shown at the top safe zone. */
  fieldNote?: string;
  /** Optional subtitle/scientific term under the field note. */
  subNote?: string;
  /** Opacity of the cold-press watercolor paper grain overlay (0–0.22). */
  paperGrain?: number;
  /** Extra SVG elements rendered inside the main SVG stage (e.g. custom science diagrams). */
  svgChildren?: React.ReactNode;
  /** Extra HTML overlays rendered above the paper grain. */
  children?: React.ReactNode;
}

/**
 * WatercolorStage — 100% pure-code Ink & Watercolor Storybook stage in Remotion
 * (zero Blender required). Combines painterly SVG backgrounds, the rigged
 * `<FarmerWawan />` SVG puppet (from wawan.svg), cold-press watercolor paper
 * grain, sunlit vignette, and hand-inked botanical field-note banners.
 */
export const WatercolorStage: React.FC<WatercolorStageProps> = ({
  videoSrc,
  set = "farm",
  showWawan = true,
  pose = "explain",
  mood = "happy",
  showKangkung = true,
  wawanX,
  wawanY,
  wawanScale,
  fieldNote,
  subNote,
  paperGrain = 0.09,
  svgChildren,
  children,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();

  const isVertical = height >= width;
  const notePop = spring({ frame, fps, config: { damping: 14, stiffness: 140 } });
  const noteY = interpolate(notePop, [0, 1], [-24, 0]);

  // Subtle storybook camera breathe (1.0 -> 1.03 gentle push-in)
  const camScale = 1 + Math.min(0.035, (frame / (fps * 8)) * 0.035);

  const defaultX = set === "underground" ? (isVertical ? width * 0.22 : width * 0.18) : width * 0.5;
  const defaultY = set === "underground" ? height * 0.96 : isVertical ? height * 0.87 : height * 0.97;
  const defaultScale = set === "underground" ? (isVertical ? 0.92 : 0.78) : isVertical ? 1.52 : 1.12;

  return (
    <AbsoluteFill style={{ backgroundColor: "#F2F7F3", overflow: "hidden" }}>
      {/* 1. Either 3D Blender Cinema Mode (videoSrc) OR Pure-SVG Ink & Watercolor Mode */}
      {videoSrc ? (
        <AbsoluteFill>
          <OffthreadVideo
            src={staticFile(videoSrc)}
            muted
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        </AbsoluteFill>
      ) : (
        <AbsoluteFill style={{ transform: `scale(${camScale})`, transformOrigin: "50% 45%" }}>
          <svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid slice">
            {set === "underground" ? (
              <UndergroundBackground width={width} height={height} />
            ) : (
              <FarmBackground width={width} height={height} />
            )}

            {svgChildren}

            {showWawan && (
              <FarmerWawan
                x={wawanX ?? defaultX}
                y={wawanY ?? defaultY}
                scale={wawanScale ?? defaultScale}
                pose={pose}
                mood={mood}
                showKangkung={showKangkung}
              />
            )}
          </svg>
        </AbsoluteFill>
      )}

      {/* 2. Subtle cold-press watercolor paper grain */}
      {paperGrain > 0 && (
        <AbsoluteFill style={{ pointerEvents: "none", mixBlendMode: "multiply", opacity: paperGrain }}>
          <svg width="100%" height="100%" preserveAspectRatio="none">
            <filter id="watercolor-paper-grain">
              <feTurbulence type="fractalNoise" baseFrequency="0.65" numOctaves="3" seed="7" />
              <feColorMatrix type="saturate" values="0" />
            </filter>
            <rect width="100%" height="100%" filter="url(#watercolor-paper-grain)" />
          </svg>
        </AbsoluteFill>
      )}

      {/* 3. Soft sunlit storybook vignette */}
      <AbsoluteFill
        style={{
          pointerEvents: "none",
          background:
            "radial-gradient(ellipse at center, rgba(251,246,233,0) 62%, rgba(34,26,20,0.20) 100%)",
        }}
      />

      {/* 4. Botanical Field-Journal Top Callout Card */}
      {fieldNote && (
        <div
          style={{
            position: "absolute",
            top: isVertical ? 96 : 44,
            left: 0,
            right: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            opacity: notePop,
            transform: `translateY(${noteY}px) rotate(-0.8deg)`,
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              backgroundColor: "#FBF6E9",
              border: "4px solid #221A14",
              borderRadius: 20,
              padding: "14px 30px",
              boxShadow: "6px 6px 0px rgba(34, 26, 20, 0.28)",
              maxWidth: "86%",
              textAlign: "center",
            }}
          >
            <div
              style={{
                fontFamily: '"Fredoka", "Nunito", "Comic Sans MS", sans-serif',
                fontWeight: 800,
                fontSize: isVertical ? 40 : 34,
                letterSpacing: 1,
                color: "#221A14",
                lineHeight: 1.15,
              }}
            >
              {fieldNote}
            </div>
            {subNote && (
              <div
                style={{
                  marginTop: 4,
                  fontFamily: '"Nunito", sans-serif',
                  fontWeight: 700,
                  fontSize: isVertical ? 24 : 20,
                  color: "#4B7A34",
                }}
              >
                {subNote}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. Extra HTML overlays */}
      {children}
    </AbsoluteFill>
  );
};
