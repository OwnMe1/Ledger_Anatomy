import React from 'react';
import { Audio, Sequence, staticFile } from 'remotion';

export const V28_START_SEC = 101.217;
export const V28_IMPACT_SEC = 103.717;
export const V28_FPS = 60;
export const V28_DURATION = 334;
export const V28_IMPACT_FRAME = Math.round((V28_IMPACT_SEC - V28_START_SEC) * V28_FPS);

export const V28Audio: React.FC = () => (
	<>
		<Audio src={staticFile('full_audio.wav')} startFrom={Math.round(V28_START_SEC * V28_FPS)} />
		<Sequence from={V28_IMPACT_FRAME - 72} durationInFrames={72} name="riser">
			<Audio src={staticFile('audio_bank/sfx_riser.mp3')} volume={0.4} />
		</Sequence>
		<Sequence from={V28_IMPACT_FRAME} durationInFrames={260} name="impact">
			<Audio src={staticFile('audio_bank/sfx_impact_metal.mp3')} volume={0.72} />
		</Sequence>
		<Sequence from={V28_IMPACT_FRAME} durationInFrames={150} name="sub-drop">
			<Audio src={staticFile('audio_bank/sfx_subdrop.wav')} volume={0.72} />
		</Sequence>
	</>
);
