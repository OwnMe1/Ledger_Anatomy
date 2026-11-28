import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile } from 'remotion';
import { FontLoader } from './fonts';
import { Shot1, Shot2, Shot3, Shot4, Shot5, Shot6 } from './trailer/TrailerShotsA';
import { Shot7, Shot8, Shot9, Shot10, Shot11, Tail } from './trailer/TrailerShotsB';

export const TrailerV1: React.FC = () => (
	<AbsoluteFill style={{ backgroundColor: '#050811' }}>
		<FontLoader />
		<Audio src={staticFile('trailer/full_audio.wav')} />
		<Sequence from={0} durationInFrames={72} name="Shot 1 — Approach">
			<Shot1 />
		</Sequence>
		<Sequence from={72} durationInFrames={48} name="Shot 2 — Compression">
			<Shot2 />
		</Sequence>
		<Sequence from={120} durationInFrames={54} name="Shot 3 — Overdrive">
			<Shot3 />
		</Sequence>
		<Sequence from={174} durationInFrames={36} name="Shot 4 — Silence">
			<Shot4 />
		</Sequence>
		<Sequence from={210} durationInFrames={48} name="Shot 5 — Release">
			<Shot5 />
		</Sequence>
		<Sequence from={258} durationInFrames={72} name="Shot 6 — Three Hits">
			<Shot6 />
		</Sequence>
		<Sequence from={330} durationInFrames={54} name="Shot 7 — Kingfisher">
			<Shot7 />
		</Sequence>
		<Sequence from={384} durationInFrames={66} name="Shot 8 — Deformation">
			<Shot8 />
		</Sequence>
		<Sequence from={450} durationInFrames={54} name="Shot 9 — Cabin">
			<Shot9 />
		</Sequence>
		<Sequence from={504} durationInFrames={66} name="Shot 10 — Village">
			<Shot10 />
		</Sequence>
		<Sequence from={570} durationInFrames={90} name="Shot 11 — Recursion">
			<Shot11 />
		</Sequence>
		<Sequence from={660} durationInFrames={90} name="Tail">
			<Tail />
		</Sequence>
	</AbsoluteFill>
);
