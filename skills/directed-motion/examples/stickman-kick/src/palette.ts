export type Palette = {
	bg: string;
	bg2: string;
	ground: string;
	line: string; // the figure
	lineBack: string; // limbs on the far side
	bag: string;
	bagBand: string;
	rope: string;
	accent: string; // the only loud colour
	paper: string;
};

/** Directed: paper and ink, plus ONE red that only lives where the hit is (and the headband). */
export const TINTA: Palette = {
	bg: '#EFE6D4', // kertas
	bg2: '#DDD0B8',
	ground: '#17161C',
	line: '#17161C', // tinta
	lineBack: '#5E574C',
	bag: '#26242C',
	bagBand: '#EFE6D4',
	rope: '#5E574C',
	accent: '#E5372A', // merah: benturan
	paper: '#FFF8EC',
};

/** Impact frame: everything flips for two frames. Red stays red. */
export const TINTA_BALIK: Palette = {
	...TINTA,
	bg: '#17161C',
	bg2: '#17161C',
	ground: '#EFE6D4',
	line: '#EFE6D4',
	lineBack: '#EFE6D4',
	bag: '#EFE6D4',
	bagBand: '#17161C',
	rope: '#EFE6D4',
};

/** Described: whatever the software gave us. */
export const DEFAULT: Palette = {
	bg: '#87CEEB',
	bg2: '#87CEEB',
	ground: '#00B050',
	line: '#0000FF',
	lineBack: '#0000FF',
	bag: '#8B4513',
	bagBand: '#FFFF00',
	rope: '#000000',
	accent: '#FF0000',
	paper: '#FFFFFF',
};

export const SWATCHES = ['#EFE6D4', '#DDD0B8', '#5E574C', '#17161C', '#E5372A'];
