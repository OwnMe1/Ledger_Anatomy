import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { FontLoader } from '../../fonts';
import { C } from '../teaser/theme';
import dataJson from './hsbc.json';
import { ArtifactFrame } from './ArtifactFrame';
import { CardFrame } from './Cards';
import { DocFrame } from './PageDoc';
import { HsbcGraph } from './HsbcGraph';
import { TextDocFrame } from './TextDocFrame';
import { TypeFrame } from './TypeFrame';
import type { EpisodeData, Frame } from './types';

const data = dataJson as unknown as EpisodeData;

// Inside-frame micro-dynamics (pilot v3.0 density rule): when a retimed frame
// runs long, a slow 1.00 -> 1.04 camera push and a small vertical drift keep the
// shot alive. No new frame is added; the motion lives inside the existing cut.
const MicroPush: React.FC<{ duration: number; children: React.ReactNode }> = ({ duration, children }) => {
  const frame = useCurrentFrame();
  const span = Math.max(1, duration - 1);
  const p = Math.min(1, Math.max(0, frame / span));
  const scale = interpolate(p, [0, 1], [1.0, 1.04]);
  const drift = interpolate(p, [0, 1], [0, -10]);
  return (
    <AbsoluteFill style={{ transform: `scale(${scale}) translateY(${drift}px)` }}>
      {children}
    </AbsoluteFill>
  );
};

const FrameView: React.FC<{ frame: Frame }> = ({ frame }) => {
  const duration = Math.max(1, Math.round((frame.to - frame.from) * data.fps));
  if (frame.type === 'doc' && frame.doc) {
    if (frame.doc.kind === 'text') return <TextDocFrame spec={frame.doc} />;
    return <DocFrame spec={frame.doc} duration={duration} />;
  }
  if (frame.type === 'live' && frame.doc) {
    return <DocFrame spec={{ ...frame.doc, live: true }} duration={duration} />;
  }
  if (frame.type === 'card' && frame.card) {
    return <CardFrame spec={frame.card} />;
  }
  if (frame.type === 'graph' && frame.graph) {
    return <HsbcGraph spec={frame.graph} />;
  }
  if (frame.type === 'type' && frame.typeSpec) {
    return <TypeFrame spec={frame.typeSpec} />;
  }
  if (frame.type === 'artifact' && frame.artifact) {
    return <ArtifactFrame spec={frame.artifact} />;
  }
  return null;
};

export const HsbcEpisode: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: C.black }}>
      <FontLoader />
      <Audio src={staticFile('audio/hsbc_episode_final.wav')} />
      {data.frames.map((frame) => {
        const from = Math.round(frame.from * data.fps);
        const duration = Math.max(1, Math.round((frame.to - frame.from) * data.fps));
        return (
          <Sequence key={frame.id} from={from} durationInFrames={duration} name={frame.id}>
            {duration >= Math.round(data.fps * 2.5) ? (
              <MicroPush duration={duration}>
                <FrameView frame={frame} />
              </MicroPush>
            ) : (
              <FrameView frame={frame} />
            )}
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
