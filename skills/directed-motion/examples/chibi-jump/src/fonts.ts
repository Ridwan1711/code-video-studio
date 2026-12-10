import {continueRender, delayRender, staticFile} from 'remotion';

const faces: [string, string, string][] = [
	['Inter Display', 'fonts/InterDisplay-Black.otf', '900'],
	['Inter Display', 'fonts/InterDisplay-Bold.otf', '700'],
	['Inter Display', 'fonts/InterDisplay-SemiBold.otf', '600'],
	['JetBrains Mono', 'fonts/JetBrainsMono-Medium.ttf', '500'],
	['JetBrains Mono', 'fonts/JetBrainsMono-Bold.ttf', '700'],
];

let started = false;
export const loadFonts = () => {
	if (started || typeof document === 'undefined') return;
	started = true;
	const handle = delayRender('fonts');
	Promise.all(
		faces.map(([family, file, weight]) => {
			const face = new FontFace(family, `url(${staticFile(file)})`, {weight});
			(document.fonts as unknown as Set<FontFace>).add(face);
			return face.load();
		}),
	)
		.then(() => continueRender(handle))
		.catch((e) => {
			console.error(e);
			continueRender(handle);
		});
};

export const DISPLAY = '"Inter Display", Inter, system-ui, sans-serif';
export const MONO = '"JetBrains Mono", ui-monospace, monospace';
