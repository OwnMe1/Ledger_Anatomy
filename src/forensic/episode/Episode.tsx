import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile } from 'remotion';
import { FontLoader } from '../../fonts';
import { C } from '../teaser/theme';
import dataJson from './episode.json';
import { CardFrame } from './Cards';
import { DocFrame } from './PageDoc';
import { GraphFrame } from './Graphs';
import type { EpisodeData, Frame } from './types';

const data = dataJson as unknown as EpisodeData;

const FrameView: React.FC<{ frame: Frame }> = ({ frame }) => {
  const duration = Math.max(1, Math.round((frame.to - frame.from) * data.fps));
  if (frame.type === 'doc' && frame.doc) {
    return <DocFrame spec={frame.doc} duration={duration} />;
  }
  if (frame.type === 'card' && frame.card) {
    return <CardFrame spec={frame.card} />;
  }
  if (frame.type === 'graph' && frame.graph) {
    return <GraphFrame spec={frame.graph} />;
  }
  return null;
};

export const Episode: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: C.black }}>
      <FontLoader />
      <Audio src={staticFile('audio/episode_final.wav')} />
      {data.frames.map((frame) => {
        const from = Math.round(frame.from * data.fps);
        const duration = Math.max(1, Math.round((frame.to - frame.from) * data.fps));
        return (
          <Sequence key={frame.id} from={from} durationInFrames={duration} name={frame.id}>
            <FrameView frame={frame} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
