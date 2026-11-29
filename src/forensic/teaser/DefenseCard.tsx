import React from 'react';
import { Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { C, MONO, clamp } from './theme';

const NATIVE_W = 2000;
const NATIVE_H = 880;
const WIDTH = 900;
const HIGHLIGHT = { x: 57.56, y: 212.6, w: 828.0, h: 53.1 };

export const DefenseCard: React.FC = () => {
  const frame = useCurrentFrame();
  const appear = interpolate(frame, [8, 18], [0, 1], clamp);
  const scale = WIDTH / NATIVE_W;
  return (
    <div
      style={{
        width: WIDTH,
        background: C.paper,
        color: '#000000',
        border: '1px solid rgba(0,0,0,0.28)',
        boxShadow: '0 18px 50px rgba(0,0,0,0.65)',
        opacity: appear,
        transform: `translateY(${(1 - appear) * 16}px)`,
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '9px 14px',
          borderBottom: '1px solid #000000',
          fontFamily: MONO,
          fontSize: 11,
          letterSpacing: '0.14em',
        }}
      >
        <span>DEFENSE RESPONSE</span>
        <span>3:24-cv-06456-TLT</span>
      </div>
      <div style={{ position: 'relative', width: WIDTH, height: NATIVE_H * scale, overflow: 'hidden' }}>
        <Img
          src={staticFile('documents/synapse-collapse/pages/evolve_mtd.png')}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
        />
        <div
          style={{
            position: 'absolute',
            left: HIGHLIGHT.x * scale,
            top: HIGHLIGHT.y * scale,
            width: HIGHLIGHT.w * scale,
            height: HIGHLIGHT.h * scale,
            background: C.cyan,
            opacity: 0.46,
            mixBlendMode: 'multiply',
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: HIGHLIGHT.x * scale,
            top: (HIGHLIGHT.y + HIGHLIGHT.h) * scale - 2,
            width: HIGHLIGHT.w * scale,
            height: 3,
            background: C.cyan,
            boxShadow: `0 0 12px ${C.cyan}`,
          }}
        />
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          gap: 14,
          padding: '10px 14px 12px',
          borderTop: '1px solid #000000',
        }}
      >
        <span style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '0.18em', color: 'rgba(0,0,0,0.6)' }}>
          POSITION
        </span>
        <span style={{ fontFamily: MONO, fontSize: 27, letterSpacing: '-0.01em' }}>
          Evolve denies theft.
        </span>
      </div>
    </div>
  );
};
