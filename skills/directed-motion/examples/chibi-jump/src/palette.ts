export type Palette = {
	skyTop: string;
	skyMid: string;
	skyLow: string;
	hill: string;
	ground: string;
	hoodie: string;
	hoodieShade: string;
	skin: string;
	hair: string;
	ink: string;
	cheek: string;
	star: string;
	light: string;
};

/** Directed: 5 core colours of a dusk, everything else is a tint/shade of them. */
export const SENJA: Palette = {
	skyTop: '#1E1B3A', // malam
	skyMid: '#4B3A6E', // ungu senja
	skyLow: '#F2766B', // koral
	hill: '#3A2D5A',
	ground: '#241F44',
	hoodie: '#F2766B',
	hoodieShade: '#C9525A',
	skin: '#FFE3C8',
	hair: '#2A2347',
	ink: '#2A2347',
	cheek: '#FF9C8A',
	star: '#FFD45C', // emas: satu-satunya warna kuning, jadi mata langsung ke situ
	light: '#FFF1DC', // krem
};

/** Undirected: whatever colour was default in the software. */
export const ASAL: Palette = {
	skyTop: '#D9D9D9',
	skyMid: '#D9D9D9',
	skyLow: '#D9D9D9',
	hill: '#00B050',
	ground: '#00B050',
	hoodie: '#FF0000',
	hoodieShade: '#FF0000',
	skin: '#FFCC99',
	hair: '#000000',
	ink: '#000000',
	cheek: '#FF66CC',
	star: '#FFFF00',
	light: '#FFFFFF',
};

export const SWATCHES = ['#1E1B3A', '#4B3A6E', '#F2766B', '#FFF1DC', '#FFD45C'];
