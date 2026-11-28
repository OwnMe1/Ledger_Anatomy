import React from 'react';
import { Composition } from 'remotion';
import { ForensicPlaceholder } from './Placeholder';

export const ForensicRoot: React.FC = () => (
	<>
		<Composition
			id="ForensicLedgerPlaceholder"
			component={ForensicPlaceholder}
			durationInFrames={120}
			fps={60}
			width={1920}
			height={1080}
		/>
	</>
);
