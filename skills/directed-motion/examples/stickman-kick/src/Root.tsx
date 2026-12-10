import React from 'react';
import {Composition, useCurrentFrame} from 'remotion';
import {Main, TOTAL} from './Main';
import {Panel} from './Panel';
import {CYCLE} from './motion';

const LoopOnly: React.FC<{mode: 'described' | 'directed'}> = ({mode}) => {
	const f = useCurrentFrame();
	return <Panel mode={mode} frame={f} w={1080} h={1920} k={2.5} id={`solo-${mode}`} />;
};

export const RemotionRoot: React.FC = () => (
	<>
		<Composition id="Stickman" component={Main} durationInFrames={TOTAL} fps={30} width={1080} height={1920} />
		<Composition id="StickmanDirectedLoop" component={LoopOnly} defaultProps={{mode: 'directed' as const}} durationInFrames={CYCLE} fps={30} width={1080} height={1920} />
		<Composition id="StickmanDescribedLoop" component={LoopOnly} defaultProps={{mode: 'described' as const}} durationInFrames={CYCLE} fps={30} width={1080} height={1920} />
	</>
);
