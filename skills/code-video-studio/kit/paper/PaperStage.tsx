import React, { createContext, useContext } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { onTwos, paperColor } from "./paper";

interface PaperCtx {
  /** Stop-motion step (2 = on twos). 1 = smooth. */
  step: number;
  /** Global boil amount multiplier (0 = perfectly still cutouts). */
  boil: number;
}

const PaperContext = createContext<PaperCtx>({ step: 2, boil: 1 });

/** Frame to animate paper pieces with (held "on twos" inside a PaperStage). */
export const usePaperFrame = (): number => {
  const frame = useCurrentFrame();
  const { step } = useContext(PaperContext);
  return onTwos(frame, step);
};

export const usePaperBoil = (): number => useContext(PaperContext).boil;

export interface PaperStageProps {
  /** Backing sheet color (palette key or CSS color). */
  background?: string;
  /** Strength of the paper-fibre texture overlay (0–0.5). */
  grain?: number;
  /** Corner darkening (0–0.6), like a desk lamp over a tabletop set. */
  vignette?: number;
  /** Stop-motion step: 2 = on twos (default), 3 = choppier, 1 = smooth. */
  step?: number;
  /** Boil multiplier for every PaperShape inside (0 disables jitter). */
  boil?: number;
  /** SVG pieces (PaperShape, scenery...) in a viewBox of the video size. */
  children?: React.ReactNode;
  /** HTML overlays drawn above the texture (captions, titles). */
  overlay?: React.ReactNode;
}

/**
 * PaperStage: a tabletop cut-paper set. One SVG the size of the video,
 * with a fibre texture + soft lamp vignette on top, and stop-motion timing
 * shared through context so every piece moves on the same twos.
 */
export const PaperStage: React.FC<PaperStageProps> = ({
  background = "kraft",
  grain = 0.22,
  vignette = 0.35,
  step = 2,
  boil = 1,
  children,
  overlay,
}) => {
  const { width, height } = useVideoConfig();
  const frame = useCurrentFrame();
  // The texture "boils" too (seed changes every 4 frames), which sells the stop-motion look.
  const grainSeed = Math.floor(frame / 4) % 3;
  return (
    <PaperContext.Provider value={{ step, boil }}>
      <AbsoluteFill style={{ background: paperColor(background), overflow: "hidden" }}>
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: "absolute", inset: 0 }}>
          <defs>
            <filter id="paper-shadow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="5" />
            </filter>
          </defs>
          {children}
        </svg>
        {/* paper fibre texture */}
        <svg width={width} height={height} style={{ position: "absolute", inset: 0, mixBlendMode: "multiply", opacity: grain, pointerEvents: "none" }}>
          <filter id={`paper-grain-${grainSeed}`}>
            <feTurbulence type="fractalNoise" baseFrequency="0.85 0.6" numOctaves={3} seed={grainSeed + 3} />
            <feColorMatrix type="saturate" values="0" />
            <feComponentTransfer>
              <feFuncA type="linear" slope="0.9" />
            </feComponentTransfer>
          </filter>
          <rect width="100%" height="100%" filter={`url(#paper-grain-${grainSeed})`} />
        </svg>
        <AbsoluteFill
          style={{
            background: `radial-gradient(ellipse at 50% 42%, rgba(0,0,0,0) 45%, rgba(40,24,10,${vignette}) 100%)`,
            pointerEvents: "none",
          }}
        />
        {overlay}
      </AbsoluteFill>
    </PaperContext.Provider>
  );
};
