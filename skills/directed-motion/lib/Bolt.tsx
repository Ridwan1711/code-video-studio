import React from 'react';
import {toPath} from './directing';
import {BOLT_STROKES, BRANCH_WIDTH, bolt} from './lightning';

/**
 * SVG lightning bolt for Remotion. `a` is brightness 0..1 (feed it restrike(dt)).
 *   <Bolt id="b1" seed={11} from={{x: 540, y: 1100}} to={{x: 560, y: 1700}} a={restrike((frame - HIT) / fps)} />
 */
export const Bolt: React.FC<{
	id: string;
	seed: number;
	from: {x: number; y: number};
	to: {x: number; y: number};
	a: number;
	scale?: number;
	branches?: number;
}> = ({id, seed, from, to, a, scale = 1, branches = 3}) => {
	if (a <= 0.01) return null;
	const b = bolt(seed, from.x, from.y, to.x, to.y, branches);
	const all: [string, number][] = [[toPath(b.main, false), 1], ...b.branches.map((p): [string, number] => [toPath(p, false), BRANCH_WIDTH])];
	return (
		<g style={{mixBlendMode: 'screen'}} opacity={a} fill="none" strokeLinecap="round" strokeLinejoin="round">
			<defs>
				<filter id={`${id}-glow`} x="-50%" y="-10%" width="200%" height="120%">
					<feGaussianBlur stdDeviation={BOLT_STROKES[0].blur * 0.5 * scale} />
				</filter>
			</defs>
			{BOLT_STROKES.map((s, k) => (
				<g key={k} filter={s.blur ? `url(#${id}-glow)` : undefined}>
					{all.map(([d, w], i) => (
						<path key={i} d={d} stroke={s.color} strokeWidth={s.width * w * scale + (k === 2 ? 0.8 : 0)} />
					))}
				</g>
			))}
		</g>
	);
};
