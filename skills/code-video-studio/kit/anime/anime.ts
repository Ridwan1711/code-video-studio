/**
 * anime-cel: palette, color math, cast presets and the expression table.
 * Pure data + pure functions, no React. Everything here is deterministic.
 */

/* ------------------------------------------------------------------ */
/* Color math (cel shading wants a cool, slightly purple shadow tone)  */
/* ------------------------------------------------------------------ */

const clamp255 = (v: number) => Math.max(0, Math.min(255, Math.round(v)));

export function hexToRgb(hex: string): [number, number, number] {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export const rgbToHex = (r: number, g: number, b: number) =>
  `#${[r, g, b].map((v) => clamp255(v).toString(16).padStart(2, "0")).join("")}`;

/** Linear mix of two #hex colors, t = 0 -> a, 1 -> b. */
export function mix(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  return rgbToHex(ar + (br - ar) * t, ag + (bg - ag) * t, ab + (bb - ab) * t);
}

/** Cel shadow tone of a base color: darker and shifted toward violet. */
export const shadeOf = (c: string, k = 0.3) => mix(mix(c, "#000000", k * 0.45), "#3A2A78", k * 0.7);
/** Highlight tone (hair sheen, rim). */
export const lightOf = (c: string, k = 0.38) => mix(c, "#FFFFFF", k);

/* ------------------------------------------------------------------ */
/* Palette                                                              */
/* ------------------------------------------------------------------ */

export const ANIME = {
  ink: "#1B1426",
  inkSoft: "#3A2F4D",
  white: "#FFFDF8",
  paper: "#FFF8EC",
  mouth: "#7B2A3A",
  tongue: "#F08A94",
  blush: "#FF8FA3",
  vein: "#E8332E",
  tear: "#8FD3FF",
  sweat: "#9ADBFF",
  gold: "#FFC93C",
  /** Skin tones: [base]; shade/rim are derived. */
  skin: {
    sawo: "#E6AE82", // sawo matang, default for Budi
    tan: "#D49A6A",
    light: "#F3CBA6",
    pale: "#F8DCC4",
    dark: "#B87A52",
  },
  /** Hair base colors. */
  hair: {
    black: "#241C38",
    brown: "#5A3A2A",
    chestnut: "#7A4A30",
    navy: "#26335E",
    violet: "#4B3A8E",
    grey: "#9AA0B2",
    pink: "#E86AA6",
    teal: "#1F8A8A",
  },
  eye: {
    brown: "#7A4A2A",
    amber: "#C47A1E",
    violet: "#7A4FD0",
    blue: "#3A7BD5",
    green: "#2F9E6B",
    teal: "#1FA3A3",
  },
} as const;

/** Scene palettes keyed by the storyboard `mood` (same keys as MOOD_BG). */
export interface AnimeMoodPalette {
  sky: [string, string];
  /** Wall / backdrop tone for rooms. */
  wall: string;
  floor: string;
  /** Rim light color for characters. */
  rim: string;
  /** Light shafts / glow color. */
  glow: string;
  accent: string;
  /** Character shadow strength 0..1. */
  shadow: number;
}

export const ANIME_MOODS: Record<string, AnimeMoodPalette> = {
  hook: { sky: ["#FFD9A8", "#FFF1D6"], wall: "#FFE7C2", floor: "#D9A56B", rim: "#FFF2C8", glow: "#FFE28A", accent: "#FF5A4E", shadow: 0.9 },
  struggle: { sky: ["#A9C6E8", "#DCE8F5"], wall: "#C9D6E6", floor: "#8E9BB0", rim: "#E9F2FF", glow: "#FFFFFF", accent: "#FFD94A", shadow: 1 },
  hustle: { sky: ["#FFE7B8", "#FFF6E3"], wall: "#F7E3C0", floor: "#CFA46C", rim: "#FFF0CF", glow: "#FFD27A", accent: "#4D9BFF", shadow: 0.9 },
  success: { sky: ["#C8F0D8", "#F0FFF5"], wall: "#D9F5E3", floor: "#9ED8B4", rim: "#F3FFE8", glow: "#FFF3A8", accent: "#2FBF71", shadow: 0.85 },
  calm: { sky: ["#BFE1FF", "#F2F9FF"], wall: "#DCEBFA", floor: "#B7C6D9", rim: "#FFFFFF", glow: "#FFFFFF", accent: "#6FA8FF", shadow: 0.9 },
  wholesome: { sky: ["#FFD3E0", "#FFF0F4"], wall: "#FFE3EA", floor: "#E7B5C1", rim: "#FFF3F7", glow: "#FFD9E6", accent: "#FF7DA6", shadow: 0.8 },
  tense: { sky: ["#F2A29A", "#FFD9CF"], wall: "#F5B9AE", floor: "#B8645A", rim: "#FFD3C4", glow: "#FF8A7A", accent: "#E8332E", shadow: 1 },
  twist: { sky: ["#C9B5F5", "#F1E8FF"], wall: "#D8C9F7", floor: "#9E88D6", rim: "#F1E6FF", glow: "#E6D2FF", accent: "#8A4FFF", shadow: 1 },
  sad: { sky: ["#9FB0C8", "#D8E0EC"], wall: "#B8C4D6", floor: "#7F8CA3", rim: "#DCE6FA", glow: "#C7D6EE", accent: "#6F86B8", shadow: 1 },
  cta: { sky: ["#BCD8FF", "#EAF3FF"], wall: "#D3E4FF", floor: "#9CBCEB", rim: "#FFFFFF", glow: "#FFFFFF", accent: "#FFC93C", shadow: 0.9 },
  night: { sky: ["#1F1B4E", "#5B3A9A"], wall: "#2B2760", floor: "#1B1840", rim: "#9DB8FF", glow: "#7C8CFF", accent: "#FFC93C", shadow: 1 },
  sunset: { sky: ["#FF8E72", "#FFD7A0"], wall: "#F4B58C", floor: "#9B5F4A", rim: "#FFE2A8", glow: "#FFC070", accent: "#FF5A4E", shadow: 1 },
};

export const animeMood = (mood?: string): AnimeMoodPalette => (mood && ANIME_MOODS[mood]) || ANIME_MOODS.calm;

/* ------------------------------------------------------------------ */
/* Character types                                                      */
/* ------------------------------------------------------------------ */

export type HairStyle = "short" | "spiky" | "bob" | "long" | "ponytail" | "hijab" | "none";
export type OutfitKind = "tee" | "workshirt" | "blouse" | "hoodie" | "blazer";
export type HatKind = "none" | "hardhat" | "peci" | "cap";

/** Poses share names with the stickman Actor where a bust shot can show them. */
export type AnimePose =
  | "idle"
  | "wave"
  | "point"
  | "pointUp"
  | "celebrate"
  | "cheer"
  | "offer"
  | "present"
  | "hold"
  | "think"
  | "shrug"
  | "facepalm"
  | "crossed"
  | "hips"
  | "scared";

export type AnimeExpression =
  | "neutral"
  | "happy"
  | "joy"
  | "deadpan"
  | "sparkle"
  | "smug"
  | "angry"
  | "shocked"
  | "chibi"
  | "sad"
  | "crying"
  | "blush"
  | "nervous"
  | "confused"
  | "tired"
  | "sleepy"
  | "love";

export type AnimeFx = "sweat" | "anger" | "sparkles" | "hearts" | "question" | "exclaim" | "blush" | "gloom" | "tears";

/** Stickman Actor mood names (and aliases) -> anime expression. */
export const MOOD_TO_EXPRESSION: Record<string, AnimeExpression> = {
  happy: "happy",
  neutral: "neutral",
  smug: "smug",
  sad: "sad",
  tired: "tired",
  shocked: "shocked",
  angry: "angry",
  nervous: "nervous",
  excited: "sparkle",
  peaceful: "joy",
  love: "love",
  crying: "crying",
  sleepy: "sleepy",
  confused: "confused",
  idea: "sparkle",
  holy: "joy",
  sweating: "nervous",
  // anime-native names pass through
  joy: "joy",
  deadpan: "deadpan",
  sparkle: "sparkle",
  chibi: "chibi",
  blush: "blush",
};

export const toExpression = (m?: string): AnimeExpression => (m && MOOD_TO_EXPRESSION[m]) || "neutral";

export type EyeMode = "round" | "dot" | "sparkle" | "shock" | "joy" | "squeeze" | "heart" | "chibi";
export type RestMouthKind = "smile" | "grin" | "flat" | "frown" | "smirk" | "cat" | "wavy" | "gasp" | "teeth" | "wail" | "pout";

export interface ExpressionDef {
  eyes: EyeMode;
  /** Upper lid cover 0..1 (0 open). */
  lid?: number;
  /** Lid slant: + = angry (inner corner lower), - = sad. */
  lidTilt?: number;
  /** Eyebrow raise (px, negative = up) and tilt (deg, + = angry). */
  brow: { raise: number; tilt: number; asym?: number };
  mouth: RestMouthKind;
  /** Talking mouth openness multiplier. */
  talk?: number;
  blush?: number;
  fx?: AnimeFx[];
  /** Eye gaze overrides. */
  gaze?: [number, number];
}

export const EXPRESSIONS: Record<AnimeExpression, ExpressionDef> = {
  neutral: { eyes: "round", brow: { raise: 0, tilt: 0 }, mouth: "smile", blush: 0.15 },
  happy: { eyes: "round", brow: { raise: -6, tilt: -4 }, mouth: "grin", blush: 0.4, talk: 1 },
  joy: { eyes: "joy", brow: { raise: -8, tilt: -6 }, mouth: "grin", blush: 0.5, talk: 1 },
  deadpan: { eyes: "dot", brow: { raise: 8, tilt: 0 }, mouth: "flat", blush: 0, talk: 0.55 },
  sparkle: { eyes: "sparkle", brow: { raise: -10, tilt: -8 }, mouth: "grin", blush: 0.5, fx: ["sparkles"], talk: 1.1 },
  smug: { eyes: "round", lid: 0.38, brow: { raise: 0, tilt: 8, asym: 10 }, mouth: "smirk", blush: 0.1, talk: 0.8 },
  angry: { eyes: "round", lid: 0.2, lidTilt: 0.26, brow: { raise: 6, tilt: 24 }, mouth: "teeth", blush: 0, fx: ["anger"], talk: 1 },
  shocked: { eyes: "shock", brow: { raise: -18, tilt: -6 }, mouth: "gasp", blush: 0, talk: 1.2, fx: ["exclaim"] },
  chibi: { eyes: "chibi", brow: { raise: -16, tilt: 0 }, mouth: "wail", blush: 0, fx: ["gloom", "sweat"], talk: 1.3 },
  sad: { eyes: "round", lid: 0.12, lidTilt: -0.22, brow: { raise: -2, tilt: -18 }, mouth: "frown", blush: 0.1, talk: 0.8 },
  crying: { eyes: "squeeze", brow: { raise: 0, tilt: -22 }, mouth: "wail", blush: 0.55, fx: ["tears"], talk: 1.1 },
  blush: { eyes: "round", brow: { raise: -2, tilt: -10 }, mouth: "cat", blush: 1, gaze: [-1, 0.6], talk: 0.8 },
  nervous: { eyes: "round", brow: { raise: -4, tilt: -14 }, mouth: "wavy", blush: 0.1, fx: ["sweat"], talk: 0.9 },
  confused: { eyes: "round", brow: { raise: -4, tilt: 0, asym: -14 }, mouth: "pout", blush: 0.1, fx: ["question"], talk: 0.8 },
  tired: { eyes: "round", lid: 0.5, brow: { raise: 6, tilt: -8 }, mouth: "flat", blush: 0, talk: 0.7 },
  sleepy: { eyes: "round", lid: 0.7, brow: { raise: 4, tilt: -6 }, mouth: "pout", blush: 0.15, talk: 0.6 },
  love: { eyes: "heart", brow: { raise: -8, tilt: -10 }, mouth: "cat", blush: 0.9, fx: ["hearts"], talk: 0.9 },
};

/* ------------------------------------------------------------------ */
/* Recurring cast presets (Budi series)                                 */
/* ------------------------------------------------------------------ */

export interface AnimeLook {
  hair: HairStyle;
  hairColor: string;
  skin: string;
  eyeColor: string;
  outfit: OutfitKind;
  outfitColor: string;
  /** Collar / trim / hat color. */
  accent: string;
  hat?: HatKind;
  hatColor?: string;
  mustache?: boolean;
  label?: string;
}

export const ANIME_CAST = {
  budi: {
    hair: "spiky", hairColor: ANIME.hair.black, skin: ANIME.skin.sawo, eyeColor: ANIME.eye.amber,
    outfit: "workshirt", outfitColor: "#F97316", accent: "#FFC93C", hat: "hardhat", hatColor: "#FFC93C", label: "BUDI",
  },
  rina: {
    hair: "hijab", hairColor: "#F06BA8", skin: ANIME.skin.light, eyeColor: ANIME.eye.violet,
    outfit: "blouse", outfitColor: "#F472B6", accent: "#FFE3EE", label: "BU RINA",
  },
  dedi: {
    hair: "spiky", hairColor: ANIME.hair.violet, skin: ANIME.skin.tan, eyeColor: ANIME.eye.blue,
    outfit: "hoodie", outfitColor: "#A06BF0", accent: "#E4D4FF", label: "DEDI",
  },
  ujang: {
    hair: "short", hairColor: ANIME.hair.black, skin: ANIME.skin.dark, eyeColor: ANIME.eye.brown,
    outfit: "tee", outfitColor: "#2FA85A", accent: "#E7FFE9", hat: "peci", hatColor: "#1E2230", mustache: true, label: "MANG UJANG",
  },
  andi: {
    hair: "short", hairColor: ANIME.hair.navy, skin: ANIME.skin.sawo, eyeColor: ANIME.eye.blue,
    outfit: "tee", outfitColor: "#3FB4F2", accent: "#E4F6FF", label: "ANDI",
  },
  lilis: {
    hair: "hijab", hairColor: "#16A39A", skin: ANIME.skin.light, eyeColor: ANIME.eye.teal,
    outfit: "blouse", outfitColor: "#26B5A8", accent: "#DFFAF5", label: "BU LILIS",
  },
  haris: {
    hair: "short", hairColor: ANIME.hair.brown, skin: ANIME.skin.tan, eyeColor: ANIME.eye.brown,
    outfit: "tee", outfitColor: "#EA7A2C", accent: "#FFE9D2", hat: "cap", hatColor: "#8A3E1A", mustache: true, label: "PAK HARIS",
  },
} satisfies Record<string, AnimeLook>;

export type AnimeCastName = keyof typeof ANIME_CAST;

export const DEFAULT_LOOK: AnimeLook = {
  hair: "short", hairColor: ANIME.hair.black, skin: ANIME.skin.sawo, eyeColor: ANIME.eye.brown,
  outfit: "tee", outfitColor: "#5B8DEF", accent: "#FFFFFF", hat: "none",
};

/* ------------------------------------------------------------------ */
/* Mouth shapes for lip flap                                            */
/* ------------------------------------------------------------------ */

/** The five open shapes (plus closed) a talking mouth cycles through. */
export type MouthShape = "closed" | "a" | "i" | "u" | "e" | "o";

/** Mouth shape for a vowel; consonant-only syllables fall back to "e". */
export const shapeForVowel = (v: string): MouthShape =>
  v === "a" ? "a" : v === "i" ? "i" : v === "u" ? "u" : v === "o" ? "o" : "e";

/** Deterministic small hash in [0,1) for per-feature phase offsets. */
export const hash01 = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
