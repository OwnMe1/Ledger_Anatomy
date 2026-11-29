import React from 'react';
import { Composition } from 'remotion';
import { ForensicPlaceholder } from './Placeholder';
import { Teaser } from './teaser/Teaser';

export const ForensicRoot: React.FC = () => (
  <>
    <Composition
      id="TeaserSynapse"
      component={Teaser}
      durationInFrames={810}
      fps={30}
      width={1920}
      height={1080}
    />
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
