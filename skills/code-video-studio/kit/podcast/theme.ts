/** podcast-to-video theme: studio palettes + per-speaker colors. */
export interface PodcastTheme {
  wall: [string, string];
  desk: string;
  deskTop: string;
  shelf: string;
  sign: string;
  ink: string;
  /** Speaker accent colors (lower third, waveform, speaking ring), in order of the speakers list. */
  speaker: string[];
}

export type PodcastMood = "warm" | "night" | "fresh";

export const PODCAST_THEMES: Record<PodcastMood, PodcastTheme> = {
  warm: { wall: ["#F6D9B5", "#E9B98A"], desk: "#7A4A2B", deskTop: "#93603A", shelf: "#B5794A", sign: "#FF6B4A", ink: "#2B1B12", speaker: ["#E4572E", "#2E86AB", "#7A9E3B", "#B565A7"] },
  night: { wall: ["#1D2140", "#2C3266"], desk: "#14172E", deskTop: "#20254A", shelf: "#2A3060", sign: "#35F2C8", ink: "#F2F4FF", speaker: ["#FFB400", "#35F2C8", "#FF5C8A", "#8C7BFF"] },
  fresh: { wall: ["#DDF3E4", "#B9E3C8"], desk: "#2F6B5B", deskTop: "#3F8A74", shelf: "#7BBF9C", sign: "#F4A300", ink: "#12352B", speaker: ["#E8531E", "#1F6FD6", "#9B59B6", "#F4A300"] },
};

export const podcastTheme = (m?: string | PodcastTheme): PodcastTheme => (typeof m === "object" ? m : PODCAST_THEMES[(m as PodcastMood) ?? "warm"] ?? PODCAST_THEMES.warm);

export type PodcastHairStyle = "short" | "bun" | "long" | "hijab" | "cap" | "bald";

export interface HeadLook {
  skin?: string;
  hair?: string;
  hairStyle?: PodcastHairStyle;
  shirt?: string;
  glasses?: boolean;
  headphones?: boolean;
  /** Hijab / cap color when different from hair. */
  cover?: string;
}

export const SKIN_TONES = ["#F2C9A5", "#E0A878", "#C68A5B", "#9D6B45", "#6F4A2F"];
