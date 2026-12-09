/**
 * kinetic-type palettes. A MOOD is a short list of SCHEMES (bg + ink + accents that are guaranteed to
 * read on that bg). The stage flips between schemes on beats, so text colors always stay legible.
 * Rule of thumb: one mood per video, at most 3 schemes, one accent per scheme doing the shouting.
 */

export interface KineticScheme {
  /** Background. */
  bg: string;
  /** Default text color (high contrast on bg). */
  ink: string;
  /** Main emphasis color (punch / color swap / underline). */
  accent: string;
  /** Second emphasis color (shake / strike / outline). */
  accent2: string;
  /** Highlighter swipe color. */
  hi: string;
  /** Text color on top of `hi`. */
  onHi: string;
}

export type KineticMood = "punch" | "neon" | "calm" | "mono" | "fresh";

export const KINETIC_PALETTES: Record<KineticMood, KineticScheme[]> = {
  /** Shorts hook: warning-sign yellow, black, one red. */
  punch: [
    { bg: "#FFD60A", ink: "#0B0B0B", accent: "#E11D2E", accent2: "#1D4ED8", hi: "#FFFFFF", onHi: "#0B0B0B" },
    { bg: "#0B0B0B", ink: "#FFFFFF", accent: "#FFD60A", accent2: "#FF3B5C", hi: "#FFD60A", onHi: "#0B0B0B" },
    { bg: "#FFFFFF", ink: "#0B0B0B", accent: "#E11D2E", accent2: "#1D4ED8", hi: "#FFD60A", onHi: "#0B0B0B" },
  ],
  /** Tech / night / "wait, what" facts. */
  neon: [
    { bg: "#0A0A18", ink: "#F4F4FF", accent: "#2DFBD0", accent2: "#FF3D8B", hi: "#7C4DFF", onHi: "#FFFFFF" },
    { bg: "#2D0A5B", ink: "#FFFFFF", accent: "#FFE14D", accent2: "#2DFBD0", hi: "#FF3D8B", onHi: "#FFFFFF" },
    { bg: "#2DFBD0", ink: "#0A0A18", accent: "#7A1FFF", accent2: "#FF2E7E", hi: "#0A0A18", onHi: "#2DFBD0" },
  ],
  /** Quotes, reflection, slower recaps: cream paper + terracotta. */
  calm: [
    { bg: "#F3EBDD", ink: "#25211C", accent: "#D4532B", accent2: "#2E6A5B", hi: "#F4C95D", onHi: "#25211C" },
    { bg: "#2E6A5B", ink: "#F3EBDD", accent: "#F4C95D", accent2: "#F3A68B", hi: "#F3EBDD", onHi: "#25211C" },
    { bg: "#E6D2B5", ink: "#25211C", accent: "#B3361A", accent2: "#2E6A5B", hi: "#FFF3D1", onHi: "#25211C" },
  ],
  /** News / serious statement: black, white, one red. */
  mono: [
    { bg: "#F5F5F2", ink: "#101010", accent: "#E10600", accent2: "#101010", hi: "#101010", onHi: "#F5F5F2" },
    { bg: "#101010", ink: "#F5F5F2", accent: "#FF3B30", accent2: "#F5F5F2", hi: "#F5F5F2", onHi: "#101010" },
    { bg: "#E10600", ink: "#FFFFFF", accent: "#101010", accent2: "#FFFFFF", hi: "#101010", onHi: "#FFFFFF" },
  ],
  /** Health, nature, money-saving tips. */
  fresh: [
    { bg: "#E9FBE5", ink: "#0E2A1F", accent: "#0A9A5E", accent2: "#E8531E", hi: "#FFE066", onHi: "#0E2A1F" },
    { bg: "#0E2A1F", ink: "#E9FBE5", accent: "#7CFFB2", accent2: "#FFE066", hi: "#0A9A5E", onHi: "#FFFFFF" },
    { bg: "#7CFFB2", ink: "#0E2A1F", accent: "#E8431E", accent2: "#0E2A1F", hi: "#FFFFFF", onHi: "#0E2A1F" },
  ],
};

export const KINETIC_MOODS = Object.keys(KINETIC_PALETTES) as KineticMood[];

/** Scheme list for a mood name (unknown -> punch). A custom scheme array is returned as is. */
export function kineticSchemes(mood?: string | KineticScheme[]): KineticScheme[] {
  if (Array.isArray(mood) && mood.length) return mood;
  return KINETIC_PALETTES[(mood as KineticMood) ?? "punch"] ?? KINETIC_PALETTES.punch;
}

/**
 * Display font stack. Inter ExtraBold is the portable default. For the classic condensed poster look
 * load Anton (or Bebas Neue / Archivo Black) with @remotion/google-fonts in the project and pass
 * `font="Anton, Inter, sans-serif" weight={400}` to <KineticStage>.
 */
export const KINETIC_FONT = "'Inter', 'Segoe UI', 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif";
