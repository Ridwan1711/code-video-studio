/**
 * kids-story theme: warm, soft, high-contrast-enough for small screens. No pure black (soft brown ink),
 * no neon, no red/white strobing. Pastel scenery, saturated characters.
 */
export const KIDS = {
  ink: "#4A2F23",
  inkSoft: "#7A5A4B",
  cream: "#FFF6E3",
  card: "#FFFFFF",
  sunny: "#FFD84D",
  orange: "#FF9F43",
  coral: "#FF7B6B",
  pink: "#FFB3C7",
  grape: "#9B7BEA",
  sky: ["#9FE2FF", "#E4F7FF"] as [string, string],
  evening: ["#FFB88C", "#FFE6C7"] as [string, string],
  night: ["#3C3F8F", "#8A8FE0"] as [string, string],
  grass: ["#8EDB6A", "#5FC45A"] as [string, string],
  leaf: "#3FA34D",
  /** Karaoke: not-yet-sung text, and sung text. */
  lyricIdle: "#9C7F6E",
  lyricSung: "#FF6F59",
} as const;

export type KidsTime = "day" | "evening" | "night";

export const kidsSky = (t: KidsTime = "day"): [string, string] => (t === "night" ? [...KIDS.night] as [string, string] : t === "evening" ? [...KIDS.evening] as [string, string] : [...KIDS.sky] as [string, string]);
