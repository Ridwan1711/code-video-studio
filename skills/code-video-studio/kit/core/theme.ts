/**
 * Studio-Kit design tokens. Every kit component reads its defaults from here,
 * so a project can restyle the whole video by passing different colors to
 * components instead of rewriting them.
 */

export const INK = "#1E1E24";
export const PIXEL_INK = "#1A1423";

export const FONT = {
  /** Heavy rounded sans for titles, pills, captions (stickman / diorama styles). */
  display:
    "'Segoe UI', 'Plus Jakarta Sans', Inter, system-ui, -apple-system, sans-serif",
  /** Retro bitmap-ish stack for pixel-sim. */
  pixel: "'Press Start 2P', 'Courier New', Consolas, monospace",
  mono: "Consolas, 'Courier New', monospace",
} as const;

export const COLORS = {
  ink: INK,
  white: "#FFFFFF",
  cream: "#F6EFE2",
  paper: "#FFFBEB",
  yellow: "#FACC15",
  yellowLight: "#FEF08A",
  gold: "#F59E0B",
  orange: "#F97316",
  red: "#EF4444",
  redDark: "#B91C1C",
  pink: "#EC4899",
  pinkLight: "#FBCFE8",
  purple: "#A855F7",
  violet: "#6D28D9",
  blue: "#3B82F6",
  blueLight: "#BFDBFE",
  navy: "#1E293B",
  sky: "#7DD3FC",
  skyLight: "#BAE6FD",
  teal: "#0F766E",
  green: "#22C55E",
  greenLight: "#86EFAC",
  greenDark: "#15803D",
  money: "#16A34A",
  slate: "#64748B",
  slateLight: "#CBD5E1",
  slateDark: "#334155",
} as const;

/** Line weights used by vector props (in stage units at 1080p). */
export const STROKE = { thin: 4, base: 6, bold: 8 } as const;

export type MoodKey =
  | "hook"
  | "struggle"
  | "hustle"
  | "success"
  | "calm"
  | "wholesome"
  | "tense"
  | "twist"
  | "sad"
  | "cta"
  | "night";

export interface MoodPalette {
  /** Sky gradient (top -> bottom). */
  sky: [string, string];
  /** Floor / ground band color. */
  floor: string;
  /** Sunburst ray colors (base, ray). */
  burst: [string, string];
  /** Accent for banners/pills in this mood. */
  accent: string;
}

/** Ready-made scene palettes keyed by the storyboard `mood` field. */
export const MOOD_BG: Record<MoodKey, MoodPalette> = {
  hook: { sky: ["#FEF9C3", "#FDE68A"], floor: "#FCD34D", burst: ["#FDE047", "#FACC15"], accent: "#EF4444" },
  struggle: { sky: ["#7DD3FC", "#BAE6FD"], floor: "#475569", burst: ["#94A3B8", "#64748B"], accent: "#FEF08A" },
  hustle: { sky: ["#F6EFE2", "#EFE3CC"], floor: "#D6B98C", burst: ["#60A5FA", "#3B82F6"], accent: "#BFDBFE" },
  success: { sky: ["#ECFDF5", "#D1FAE5"], floor: "#A7F3D0", burst: ["#166534", "#15803D"], accent: "#86EFAC" },
  calm: { sky: ["#E0F2FE", "#F0F9FF"], floor: "#CBD5E1", burst: ["#BAE6FD", "#7DD3FC"], accent: "#93C5FD" },
  wholesome: { sky: ["#FFF1F2", "#FFE4E6"], floor: "#FECDD3", burst: ["#FBCFE8", "#F9A8D4"], accent: "#FBCFE8" },
  tense: { sky: ["#FEE2E2", "#FECACA"], floor: "#FCA5A5", burst: ["#DC2626", "#B91C1C"], accent: "#FCA5A5" },
  twist: { sky: ["#EDE9FE", "#DDD6FE"], floor: "#C4B5FD", burst: ["#7C3AED", "#6D28D9"], accent: "#C4B5FD" },
  sad: { sky: ["#CBD5E1", "#E2E8F0"], floor: "#94A3B8", burst: ["#475569", "#334155"], accent: "#CBD5E1" },
  cta: { sky: ["#DBEAFE", "#BFDBFE"], floor: "#93C5FD", burst: ["#2563EB", "#1D4ED8"], accent: "#FACC15" },
  night: { sky: ["#1E1B4B", "#4C1D95"], floor: "#1E293B", burst: ["#312E81", "#1E1B4B"], accent: "#FACC15" },
};

export const moodPalette = (mood?: string): MoodPalette =>
  (mood && (MOOD_BG as Record<string, MoodPalette>)[mood]) || MOOD_BG.calm;
