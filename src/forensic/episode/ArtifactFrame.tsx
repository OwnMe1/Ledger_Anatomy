import React from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { C, MONO, SERIF, clamp } from '../teaser/theme';
import { Texture } from '../teaser/Texture';
import type { ArtifactSpec } from './types';

export const ArtifactFrame: React.FC<{ spec: ArtifactSpec }> = ({ spec }) => {
  const frame = useCurrentFrame();
  const zoom = interpolate(frame, [0, 90], [spec.zoomFrom ?? 1.02, spec.zoomTo ?? 1.09], clamp);
  const drift = interpolate(frame, [0, 90], [0, -18], clamp);
  const overlay = interpolate(frame, [12, 26], [0, 1], clamp);
  const pending = (spec.overlaySource ?? '').includes('PENDING');

  return (
    <AbsoluteFill style={{ backgroundColor: C.black, overflow: 'hidden' }}>
      <AbsoluteFill
        style={{
          transform: `scale(${zoom}) translate(${drift}px, ${drift * 0.4}px)`,
          transformOrigin: '52% 48%',
        }}
      >
        <Img
          src={staticFile(spec.image)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            filter: 'grayscale(0.55) contrast(1.12) brightness(0.72) sepia(0.12)',
          }}
        />
      </AbsoluteFill>
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.10) 35%, rgba(0,0,0,0.72) 100%)',
        }}
      />
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(ellipse at 50% 45%, rgba(245,158,11,0.10), rgba(0,0,0,0) 55%)',
          mixBlendMode: 'screen',
        }}
      />
      <Texture intensity={0.5} />
      <div style={{ position: 'absolute', top: 54, left: 64, display: 'flex', gap: 12, alignItems: 'center' }}>
        <div style={{ background: C.black, border: `1px solid ${C.amber}`, color: C.amber, fontFamily: MONO, fontSize: 11, letterSpacing: '0.2em', padding: '6px 12px' }}>
          ARCHIVE / {spec.label}
        </div>
        <div style={{ background: C.black, border: `1px solid rgba(0,255,255,0.45)`, color: C.cyan, fontFamily: MONO, fontSize: 10, letterSpacing: '0.14em', padding: '6px 10px' }}>
          LICENSED STILL
        </div>
      </div>
      <div style={{ position: 'absolute', top: 54, right: 64, fontFamily: MONO, fontSize: 10, letterSpacing: '0.2em', color: 'rgba(248,250,252,0.6)' }}>
        {spec.source}
      </div>
      {spec.overlay ? (
        <div
          style={{
            position: 'absolute',
            left: 96,
            right: 260,
            bottom: 92,
            opacity: overlay,
            transform: `translateY(${(1 - overlay) * 22}px)`,
          }}
        >
          <div style={{ width: 96, height: 4, background: pending ? C.red : C.amber, boxShadow: `0 0 18px ${pending ? C.red : C.amber}`, marginBottom: 22 }} />
          <div
            style={{
              fontFamily: SERIF,
              fontWeight: 600,
              fontSize: spec.overlay.length > 56 ? 52 : 62,
              lineHeight: 1.12,
              color: C.paper,
              letterSpacing: '-0.01em',
              textShadow: '0 6px 30px rgba(0,0,0,0.9)',
            }}
          >
            “{spec.overlay}”
          </div>
          <div style={{ marginTop: 20, fontFamily: MONO, fontSize: 12, letterSpacing: '0.2em', color: pending ? C.red : C.cyan }}>
            {spec.overlaySource}
          </div>
        </div>
      ) : null}
      <div style={{ position: 'absolute', left: 64, bottom: 42, fontFamily: MONO, fontSize: 10, letterSpacing: '0.24em', color: 'rgba(248,250,252,0.5)' }}>
        LEDGER ANATOMY / ARCHIVE
      </div>
    </AbsoluteFill>
  );
};
