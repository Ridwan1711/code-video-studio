import React, { useId } from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";

export type WatercolorSetId = "farm" | "underground";

/**
 * Lush tropical vegetable garden + rustic bamboo saung hut in Ink & Watercolor SVG,
 * matching Farmer Wawan's profile picture palette and warm storybook atmosphere.
 */
export const FarmBackground: React.FC<{ width?: number; height?: number }> = ({
  width = 1080,
  height = 1920,
}) => {
  const uid = useId().replace(/:/g, "");
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const sway = Math.sin(t * 1.4) * 3.5;
  const cloudX = (frame * 0.35) % (width + 260) - 130;
  const horizonY = height * 0.56;

  return (
    <g>
      <defs>
        <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#cde3df" />
          <stop offset="55%" stopColor="#e8f2ee" />
          <stop offset="100%" stopColor="#f5f8f2" />
        </linearGradient>
        <linearGradient id={`${uid}-meadow`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8ec060" />
          <stop offset="45%" stopColor="#6ea043" />
          <stop offset="100%" stopColor="#4f7c30" />
        </linearGradient>
        <linearGradient id={`${uid}-soil`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#947454" />
          <stop offset="100%" stopColor="#6b5037" />
        </linearGradient>
        <linearGradient id={`${uid}-bamboo`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#9e7f4e" />
          <stop offset="50%" stopColor="#ccb07c" />
          <stop offset="100%" stopColor="#85693d" />
        </linearGradient>
      </defs>

      {/* Misty morning sky */}
      <rect width={width} height={height} fill={`url(#${uid}-sky)`} />

      {/* Soft drifting watercolor clouds */}
      <g opacity={0.65} transform={`translate(${cloudX}, ${height * 0.14})`}>
        <ellipse cx="0" cy="0" rx="120" ry="34" fill="#ffffff" />
        <ellipse cx="65" cy="-16" rx="85" ry="30" fill="#ffffff" />
        <ellipse cx="-60" cy="6" rx="70" ry="24" fill="#ffffff" />
      </g>

      {/* Distant soft-focus tropical tree canopy */}
      <g opacity={0.55}>
        <circle cx={width * 0.12} cy={horizonY - 120} r="170" fill="#89b56c" />
        <circle cx={width * 0.34} cy={horizonY - 90} r="145" fill="#9bc27d" />
        <circle cx={width * 0.78} cy={horizonY - 150} r="195" fill="#7da85f" />
        <circle cx={width * 0.94} cy={horizonY - 95} r="160" fill="#6b974e" />
      </g>

      {/* Banana leaves swaying gently on far left */}
      <g transform={`translate(-20, ${horizonY - 210}) rotate(${sway * 0.6})`} opacity={0.85}>
        <path
          d="M0,180 Q95,90 195,20 Q165,110 80,195 Z"
          fill="#78ad4a"
          stroke="#221a14"
          strokeWidth={2.2}
        />
        <path d="M5,180 Q100,100 188,28" fill="none" stroke="#487529" strokeWidth={2} />
      </g>

      {/* Rolling lush garden hills */}
      <path
        d={`M0,${horizonY} Q${width * 0.25},${horizonY - 48} ${width * 0.55},${horizonY - 10} T${width},${horizonY - 25} L${width},${height} L0,${height} Z`}
        fill={`url(#${uid}-meadow)`}
      />

      {/* Rustic Bamboo Saung Hut (mid-left background, matching profile pic!) */}
      <g transform={`translate(${width * 0.04}, ${horizonY - 220}) scale(1.12)`} stroke="#221a14" strokeLinecap="round" strokeLinejoin="round">
        {/* Back stilts */}
        <rect x="48" y="135" width="12" height="190" fill={`url(#${uid}-bamboo)`} strokeWidth={2.2} />
        <rect x="260" y="135" width="12" height="190" fill={`url(#${uid}-bamboo)`} strokeWidth={2.2} />
        {/* Woven bamboo back wall */}
        <rect x="58" y="150" width="204" height="115" fill="#bfa172" strokeWidth={2} opacity={0.85} />
        <line x1="58" y1="185" x2="262" y2="185" stroke="#7d6138" strokeWidth={1.6} />
        <line x1="58" y1="220" x2="262" y2="220" stroke="#7d6138" strokeWidth={1.6} />
        {/* Raised platform */}
        <rect x="34" y="258" width="252" height="22" rx="4" fill="#a88855" strokeWidth={2.4} />
        {/* Front stilts */}
        <rect x="42" y="128" width="15" height="206" fill={`url(#${uid}-bamboo)`} strokeWidth={2.4} />
        <rect x="155" y="128" width="14" height="206" fill={`url(#${uid}-bamboo)`} strokeWidth={2.4} />
        <rect x="268" y="128" width="15" height="206" fill={`url(#${uid}-bamboo)`} strokeWidth={2.4} />
        {/* Gable thatch roof */}
        <path d="M10,148 L158,52 L314,148 L296,158 L158,76 L24,158 Z" fill="#9c7b4c" strokeWidth={2.8} />
        <path d="M22,144 L158,60 L300,144" fill="none" stroke="#c9ad78" strokeWidth={5} opacity={0.7} />
      </g>

      {/* Midground bamboo garden fence on right */}
      <g transform={`translate(${width * 0.68}, ${horizonY - 60})`} stroke="#221a14" strokeWidth={2} opacity={0.8}>
        <line x1="0" y1="0" x2="0" y2="120" stroke="#9e7f4e" strokeWidth={8} />
        <line x1="90" y1="6" x2="90" y2="125" stroke="#9e7f4e" strokeWidth={8} />
        <line x1="180" y1="2" x2="180" y2="122" stroke="#9e7f4e" strokeWidth={8} />
        <line x1="-20" y1="36" x2="220" y2="42" stroke="#b89863" strokeWidth={7} />
        <line x1="-20" y1="80" x2="220" y2="85" stroke="#b89863" strokeWidth={7} />
      </g>

      {/* Warm farm soil footpath in foreground */}
      <path
        d={`M0,${height * 0.72} Q${width * 0.5},${height * 0.67} ${width},${height * 0.73} L${width},${height} L0,${height} Z`}
        fill={`url(#${uid}-soil)`}
      />

      {/* Lush swaying leafy crop bushes along foreground edges */}
      {[
        { x: width * 0.08, y: height * 0.74, s: 1.1 },
        { x: width * 0.22, y: height * 0.79, s: 0.9 },
        { x: width * 0.84, y: height * 0.75, s: 1.15 },
        { x: width * 0.94, y: height * 0.82, s: 1.0 },
      ].map((b, i) => (
        <g
          key={i}
          transform={`translate(${b.x}, ${b.y}) rotate(${sway * (i % 2 === 0 ? 0.5 : -0.5)}) scale(${b.s})`}
          stroke="#221a14"
          strokeWidth={2.2}
        >
          <ellipse cx="0" cy="0" rx="68" ry="38" fill="#5e9638" />
          <ellipse cx="-26" cy="-14" rx="44" ry="28" fill="#79b449" />
          <ellipse cx="28" cy="-10" rx="42" ry="25" fill="#6ba640" />
        </g>
      ))}
    </g>
  );
};

/**
 * 2D Ink & Watercolor Underground Soil Cutaway ("Let's zoom under the dirt!"):
 * Two trees above ground, rich layered soil strata below, twisting roots, and
 * glowing animated Wood Wide Web fungal filaments with travelling signal pulses.
 */
export const UndergroundBackground: React.FC<{ width?: number; height?: number }> = ({
  width = 1080,
  height = 1920,
}) => {
  const uid = useId().replace(/:/g, "");
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const surfaceY = height * 0.34;
  const pulseProg = (t * 0.55) % 1;

  const leftTreeX = width * 0.24;
  const rightTreeX = width * 0.76;

  return (
    <g>
      <defs>
        <linearGradient id={`${uid}-usky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#cde3df" />
          <stop offset="100%" stopColor="#f2f7f3" />
        </linearGradient>
        <linearGradient id={`${uid}-earth`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7a573a" />
          <stop offset="28%" stopColor="#5c3f29" />
          <stop offset="100%" stopColor="#352317" />
        </linearGradient>
        <filter id={`${uid}-glow`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="6" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Sky above ground */}
      <rect width={width} height={surfaceY + 20} fill={`url(#${uid}-usky)`} />

      {/* Soil cross-section */}
      <rect y={surfaceY} width={width} height={height - surfaceY} fill={`url(#${uid}-earth)`} />

      {/* Soil strata wavy bands */}
      <path
        d={`M0,${surfaceY + 120} Q${width * 0.3},${surfaceY + 95} ${width * 0.6},${surfaceY + 130} T${width},${surfaceY + 110} L${width},${height} L0,${height} Z`}
        fill="#4a3220"
        opacity={0.55}
      />
      <path
        d={`M0,${surfaceY + 420} Q${width * 0.4},${surfaceY + 460} ${width * 0.75},${surfaceY + 400} T${width},${surfaceY + 440} L${width},${height} L0,${height} Z`}
        fill="#2b1c12"
        opacity={0.5}
      />

      {/* Lush grass surface strip */}
      <path
        d={`M0,${surfaceY - 18} Q${width * 0.25},${surfaceY - 30} ${width * 0.5},${surfaceY - 16} T${width},${surfaceY - 22} L${width},${surfaceY + 24} L0,${surfaceY + 24} Z`}
        fill="#6ca342"
        stroke="#221a14"
        strokeWidth={3}
      />

      {/* Two Trees Above + Twisting Roots Below */}
      {[leftTreeX, rightTreeX].map((tx, idx) => (
        <g key={idx} stroke="#221a14" strokeLinecap="round" strokeLinejoin="round">
          {/* Trunk */}
          <path
            d={`M${tx - 34},${surfaceY} L${tx - 24},${surfaceY - 210} L${tx + 24},${surfaceY - 210} L${tx + 34},${surfaceY} Z`}
            fill="#8b623d"
            strokeWidth={3}
          />
          {/* Watercolor canopy */}
          <circle cx={tx} cy={surfaceY - 280} r="115" fill="#6da641" strokeWidth={3} />
          <circle cx={tx - 65} cy={surfaceY - 240} r="75" fill="#7cb84c" strokeWidth={2.6} />
          <circle cx={tx + 65} cy={surfaceY - 245} r="78" fill="#5b9134" strokeWidth={2.6} />

          {/* Underground roots */}
          <g fill="none" stroke="#a6794b" strokeWidth={12}>
            <path d={`M${tx - 16},${surfaceY + 14} Q${tx - 70},${surfaceY + 170} ${tx - 115},${surfaceY + 320}`} />
            <path d={`M${tx},${surfaceY + 14} Q${tx + 10},${surfaceY + 210} ${tx - 20},${surfaceY + 390}`} />
            <path d={`M${tx + 18},${surfaceY + 14} Q${tx + 75},${surfaceY + 180} ${tx + 125},${surfaceY + 330}`} />
          </g>
          <g fill="none" stroke="#221a14" strokeWidth={2.2}>
            <path d={`M${tx - 16},${surfaceY + 14} Q${tx - 70},${surfaceY + 170} ${tx - 115},${surfaceY + 320}`} />
            <path d={`M${tx},${surfaceY + 14} Q${tx + 10},${surfaceY + 210} ${tx - 20},${surfaceY + 390}`} />
            <path d={`M${tx + 18},${surfaceY + 14} Q${tx + 75},${surfaceY + 180} ${tx + 125},${surfaceY + 330}`} />
          </g>
        </g>
      ))}

      {/* Glowing Mycorrhizal "Wood Wide Web" Filaments */}
      <g filter={`url(#${uid}-glow)`} fill="none" stroke="#72f7e1" strokeLinecap="round">
        <path
          d={`M${leftTreeX + 60},${surfaceY + 230} Q${width * 0.5},${surfaceY + 170} ${rightTreeX - 60},${surfaceY + 240}`}
          strokeWidth={5}
          opacity={0.85}
        />
        <path
          d={`M${leftTreeX + 20},${surfaceY + 310} Q${width * 0.5},${surfaceY + 360} ${rightTreeX - 20},${surfaceY + 310}`}
          strokeWidth={6}
          opacity={0.95}
        />
        <path
          d={`M${leftTreeX + 80},${surfaceY + 390} Q${width * 0.5},${surfaceY + 460} ${rightTreeX - 80},${surfaceY + 380}`}
          strokeWidth={4.5}
          opacity={0.8}
        />

        {/* Animated Golden Nutrient / Warning Signal Pulses */}
        {[0, 0.33, 0.66].map((offset, i) => {
          const p = (pulseProg + offset) % 1;
          const px = leftTreeX + 40 + p * (rightTreeX - leftTreeX - 80);
          const py = surfaceY + 230 + i * 75 + Math.sin(p * Math.PI) * (i === 0 ? -30 : 35);
          return <circle key={i} cx={px} cy={py} r={11} fill="#ffd466" stroke="#ffffff" strokeWidth={2.5} />;
        })}
      </g>
    </g>
  );
};
