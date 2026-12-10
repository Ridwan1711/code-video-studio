import { loadFont as loadCaption } from "@remotion/google-fonts/Montserrat";
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";

const caption = loadCaption("normal", { weights: ["800", "900"], subsets: ["latin"] });
const mono = loadMono("normal", { weights: ["700", "800"], subsets: ["latin"] });

export const FONT = {
  caption: caption.fontFamily, // one-word captions, big numbers: 900
  mono: mono.fontFamily, // the time HUD
};

/** Sunny autumn diorama. Change these for another season / place. */
export const COLORS = {
  skyTop: "#2F78E8",
  skyHorizon: "#BFE3FF",
  fog: "#CFE6F7",
  grass: "#79B04A",
  grassDark: "#5E9638",
  road: "#B59B7A",
  roadDark: "#8F7656",
  trunk: "#5A3E2B",
  leaves: ["#F2A531", "#E7782C", "#F6C744", "#D9572B", "#9DBB3E"],
  house: "#F1E3C8",
  roof: "#B4432F",
  wood: "#8A5A36",
  metal: "#5D6673",
  ink: "#16141A", // outlines and stick limbs
  hud: "#FFD23F", // HUD + big numbers yellow
  hudInk: "#0E1530",
  caption: "#FFFFFF",
  highlight: "#FFD23F",
  rehearsalGrey: "#B9BCC2",
  rehearsalFloor: "#8E9197",
  missing: "#FF2BD6", // "missing texture" magenta
};

export const SIZE = { W: 1080, H: 1920 };
