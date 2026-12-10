import React from 'react';
import {Composition} from 'remotion';
import {Main, TOTAL} from './Main';
import {Panel} from './Panel';
import {CYCLE} from './motion';
import {useCurrentFrame} from 'remotion';

const LoopOnly: React.FC<{mode: 'asal' | 'senja'}> = ({mode}) => {
	const f = useCurrentFrame();
	return <Panel mode={mode} frame={f} w={1080} h={1920} k={1.55} gy={1560} id={`solo-${mode}`} />;
};

export const RemotionRoot: React.FC = () => (
	<>
		<Composition id="Wawan" component={Main} durationInFrames={TOTAL} fps={30} width={1080} height={1920} />
		<Composition id="WawanDirectedLoop" component={LoopOnly} defaultProps={{mode: 'senja' as const}} durationInFrames={CYCLE} fps={30} width={1080} height={1920} />
		<Composition id="WawanTanpaDirectedLoop" component={LoopOnly} defaultProps={{mode: 'asal' as const}} durationInFrames={CYCLE} fps={30} width={1080} height={1920} />
	</>
);
