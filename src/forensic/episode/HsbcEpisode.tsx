import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { FontLoader } from '../../fonts';
import { C, MONO } from '../teaser/theme';
import { Texture } from '../teaser/Texture';
import dataJson from './hsbc_v32.json';
import { ArtifactFrame } from './ArtifactFrame';
import { CardFrame } from './Cards';
import { DocFrame } from './PageDoc';
import { StagedDocFrame } from './StagedDocFrame';
import { FrameEntrance } from './FrameEntrance';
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

// Licensed archival still used as a 1-2 s background plate (concept §7 "footage
// accent" slot). No news video is licensed in the library, so an attributed
// Wikimedia still stands in as the plate; the graph itself sits in a 60% HUD
// window on top so the plate never covers the meaning.
const ArchivePlate: React.FC<{ image: string; label?: string; source?: string }> = ({ image, label, source }) => {
  const frame = useCurrentFrame();
  const p = Math.min(1, frame / 150);
  const zoom = 1.06 + 0.08 * p;
  const drift = -20 * p;
  return (
    <AbsoluteFill style={{ backgroundColor: C.black, overflow: 'hidden' }}>
      <AbsoluteFill
        style={{
          transform: `scale(${zoom}) translate(${drift}px, ${drift * 0.4}px)`,
          transformOrigin: '52% 48%',
        }}
      >
        <Img
          src={staticFile(image)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            filter: 'grayscale(0.55) sepia(0.22) contrast(1.12) brightness(0.62)',
          }}
        />
      </AbsoluteFill>
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.18) 40%, rgba(0,0,0,0.72) 100%)',
        }}
      />
      <Texture intensity={0.6} />
      <div style={{ position: 'absolute', top: 54, left: 64, display: 'flex', gap: 12, alignItems: 'center' }}>
        <div style={{ background: C.black, border: `1px solid ${C.amber}`, color: C.amber, fontFamily: MONO, fontSize: 11, letterSpacing: '0.2em', padding: '6px 12px' }}>
          ARCHIVE PLATE / {label ?? 'SOURCE'}
        </div>
        <div style={{ background: C.black, border: '1px solid rgba(0,255,255,0.45)', color: C.cyan, fontFamily: MONO, fontSize: 10, letterSpacing: '0.14em', padding: '6px 10px' }}>
          LICENSED STILL
        </div>
      </div>
      <div style={{ position: 'absolute', top: 54, right: 64, fontFamily: MONO, fontSize: 10, letterSpacing: '0.2em', color: 'rgba(248,250,252,0.65)' }}>
        {source ?? ''}
      </div>
    </AbsoluteFill>
  );
};

const FrameView: React.FC<{ frame: Frame }> = ({ frame }) => {
  const duration = Math.max(1, Math.round((frame.to - frame.from) * data.fps));
  if (frame.type === 'doc' && frame.doc) {
    if (frame.doc.kind === 'text') return <TextDocFrame spec={frame.doc} />;
    if ((frame.doc.stages ?? []).length) return <StagedDocFrame spec={frame.doc} duration={duration} />;
    return <DocFrame spec={frame.doc} duration={duration} />;
  }
  if (frame.type === 'live' && frame.doc) {
    return <DocFrame spec={{ ...frame.doc, live: true }} duration={duration} />;
  }
  if (frame.type === 'card' && frame.card) {
    return <CardFrame spec={frame.card} />;
  }
  if (frame.type === 'graph' && frame.graph) {
    const g = frame.graph;
    if (g.plate) {
      return (
        <AbsoluteFill style={{ backgroundColor: C.black }}>
          <ArchivePlate image={g.plate.image} label={g.plate.label} source={g.plate.source} />
          <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
            <div
              style={{
                width: 1190,
                height: 670,
                position: 'relative',
                overflow: 'hidden',
                border: '1px solid rgba(0,255,255,0.55)',
                boxShadow: '0 30px 90px rgba(0,0,0,0.85), 0 0 0 1px rgba(0,255,255,0.22)',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  width: 1920,
                  height: 1080,
                  transform: 'scale(0.6198)',
                  transformOrigin: '0 0',
                }}
              >
                <HsbcGraph spec={g} />
              </div>
              <div
                style={{
                  position: 'absolute',
                  top: 10,
                  left: 12,
                  fontFamily: MONO,
                  fontSize: 11,
                  letterSpacing: '0.2em',
                  color: C.cyan,
                  background: 'rgba(0,0,0,0.65)',
                  border: `1px solid ${C.cyan}`,
                  padding: '4px 8px',
                }}
              >
                SCHEMATIC / FLOW WINDOW
              </div>
            </div>
          </AbsoluteFill>
        </AbsoluteFill>
      );
    }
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
            <FrameEntrance frame={frame}>
              {duration >= Math.round(data.fps * 2.5) ? (
                <MicroPush duration={duration}>
                  <FrameView frame={frame} />
                </MicroPush>
              ) : (
                <FrameView frame={frame} />
              )}
            </FrameEntrance>
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
