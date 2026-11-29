import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';

export const Texture: React.FC<{ intensity?: number }> = ({ intensity = 1 }) => {
  const frame = useCurrentFrame();
  const y = (frame * 2.2) % 1080;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', opacity: intensity }}>
      <AbsoluteFill
        style={{
          backgroundImage:
            'repeating-linear-gradient(0deg, rgba(248,250,252,0.028) 0px, rgba(248,250,252,0.028) 1px, transparent 1px, transparent 4px)',
        }}
      />
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(ellipse at 50% 45%, rgba(0,255,255,0.045), rgba(0,0,0,0) 62%)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: y,
          height: 1,
          background:
            'linear-gradient(90deg, transparent, rgba(0,255,255,0.14), transparent)',
        }}
      />
    </AbsoluteFill>
  );
};
