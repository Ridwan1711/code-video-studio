import { loadFont as loadDisplay } from "@remotion/google-fonts/InterTight";
import { loadFont as loadSerif } from "@remotion/google-fonts/InstrumentSerif";
import { loadFont as loadUi } from "@remotion/google-fonts/Inter";

/**
 * Motion-breakdown look: pure black stage, one hot accent, a heavy tight grotesk for
 * statements and an italic display serif for the "voice" words.
 */
const display = loadDisplay("normal", { weights: ["700", "800"], subsets: ["latin"] });
const serif = loadSerif("italic", { weights: ["400"], subsets: ["latin"] });
const ui = loadUi("normal", { weights: ["500", "600", "700"], subsets: ["latin"] });

export const FONT = {
  display: display.fontFamily, // titles: 800, letter-spacing -0.045em
  serif: serif.fontFamily, // accents: italic 400
  ui: ui.fontFamily, // kickers / labels: 600-700, ALL CAPS, letter-spacing 0.22em
};

export type Palette = {
  bg: string;
  ink: string; // main text
  dim: string; // secondary text
  faint: string; // rules, ticks
  accent: string; // the one hot colour (kickers, italics, rings, pills)
  accent2: string; // second diagram colour (teal in the timeline bars)
  card: string; // stat card top
  cardEnd: string; // stat card bottom
};

export const PALETTE: Palette = {
  bg: "#000000",
  ink: "#F7F5FA",
  dim: "#8C8A99",
  faint: "#2A2833",
  accent: "#FF2E88",
  accent2: "#2EC4C9",
  card: "#151236",
  cardEnd: "#07061A",
};

/** Safe area for 1080x1920: text column left/right margin and the header baseline. */
export const LAYOUT = {
  W: 1080,
  H: 1920,
  margin: 64,
  headerTop: 250,
  heroY: 1040, // centre of the hero element
};
