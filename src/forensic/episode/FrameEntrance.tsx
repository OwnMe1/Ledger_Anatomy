import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { C } from '../teaser/theme';
import type { Frame } from './types';

const DUR: Record<string, number> = { doc: 4, graph: 3, artifact: 3, live: 3 };

export const FrameEntrance: React.FC<{ frame: Frame; children: React.ReactNode }> = ({ frame, children }) => {
  const f = useCurrentFrame();
  const n = DUR[frame.type] ?? 0;
  if (!n || f >= n) return <>{children}</>;
  const p = f / n;

  if (frame.type === 'doc') {
    return (
      <AbsoluteFill style={{ overflow: 'hidden' }}>
        <AbsoluteFill style={{ clipPath: `inset(0 ${(1 - p) * 100}% 0 0)` }}>{children}</AbsoluteFill>
        <div
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: `${p * 100}%`,
            width: 2,
            background: C.cyan,
            boxShadow: `0 0 26px ${C.cyan}`,
            opacity: 0.85,
          }}
        />
      </AbsoluteFill>
    );
  }

  const scale = 1.02 - 0.02 * p;
  return (
    <AbsoluteFill style={{ opacity: 0.35 + 0.65 * p, transform: `scale(${scale})`, transformOrigin: '50% 50%' }}>
      {children}
    </AbsoluteFill>
  );
};
