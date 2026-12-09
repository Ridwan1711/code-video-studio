/**
 * data-explainer themes. One theme = paper/ink/grid + a colorblind-safe categorical set + one
 * single-hue sequential ramp for choropleths. Rule: ONE accent doing the talking, everything else muted.
 */
export interface DataTheme {
  bg: string;
  panel: string;
  ink: string;
  muted: string;
  grid: string;
  /** The color that carries the message (highlighted bar, headline line, hot province). */
  accent: string;
  /** Rise / good. */
  good: string;
  /** Fall / bad. */
  bad: string;
  /** Categorical series (Okabe-Ito based, readable for color-blind viewers), accent first. */
  series: string[];
  /** Sequential ramp, low -> high (single hue). */
  ramp: [string, string];
  /** Province without data. */
  noData: string;
}

export type DataThemeName = "paper" | "night";

export const DATA_THEMES: Record<DataThemeName, DataTheme> = {
  paper: {
    bg: "#F6F1E7",
    panel: "#FFFFFF",
    ink: "#1B1F2A",
    muted: "#6B7280",
    grid: "#DDD6C6",
    accent: "#D8431F",
    good: "#0E8F5B",
    bad: "#D8431F",
    series: ["#D8431F", "#1F6FD6", "#0E8F5B", "#E69F00", "#7A4FD1", "#56B4E9"],
    ramp: ["#E6F0FA", "#0B3F8F"],
    noData: "#D9D4C7",
  },
  night: {
    bg: "#0E1320",
    panel: "#18203A",
    ink: "#F2F5FF",
    muted: "#8C97B5",
    grid: "#2A3556",
    accent: "#FFB400",
    good: "#3DDC97",
    bad: "#FF5A5F",
    series: ["#FFB400", "#4DA3FF", "#3DDC97", "#FF7AB6", "#B28DFF", "#56D8E8"],
    ramp: ["#1B2E57", "#7FD1FF"],
    noData: "#2A3556",
  },
};

export const dataTheme = (name?: string | DataTheme): DataTheme =>
  typeof name === "object" ? name : DATA_THEMES[(name as DataThemeName) ?? "paper"] ?? DATA_THEMES.paper;

const hex = (c: string): [number, number, number] => {
  const h = c.replace("#", "");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
};

/** Linear mix of two #rrggbb colors, t in 0..1. */
export function mixColor(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hex(a);
  const [r2, g2, b2] = hex(b);
  const k = Math.max(0, Math.min(1, t));
  const ch = (x: number, y: number) => Math.round(x + (y - x) * k).toString(16).padStart(2, "0");
  return `#${ch(r1, r2)}${ch(g1, g2)}${ch(b1, b2)}`;
}

/** Readable text color (ink or white) on top of a fill. */
export function onColor(fill: string): string {
  const [r, g, b] = hex(fill);
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#101828" : "#FFFFFF";
}
