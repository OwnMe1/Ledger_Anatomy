import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { C, MONO, UI, clamp } from './theme';

export const StatusCard: React.FC = () => {
  const frame = useCurrentFrame();
  const appear = 15;
  const inverted = frame === appear;
  const grow = interpolate(frame, [appear + 1, appear + 5], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ backgroundColor: inverted ? C.paper : C.black, alignItems: 'center', justifyContent: 'center' }}>
      <div
        style={{
          fontFamily: UI,
          fontWeight: 800,
          fontSize: 148,
          letterSpacing: '0.01em',
          lineHeight: 0.98,
          color: inverted ? C.black : C.paper,
          transform: `scaleY(${inverted ? 1 : grow})`,
          textAlign: 'center',
        }}
      >
        LEDGER
        <br />
        UNRECONCILED.
      </div>
    </AbsoluteFill>
  );
};

export const NumberCard: React.FC = () => {
  const frame = useCurrentFrame();
  const appear = 15;
  const stamp = interpolate(frame, [appear, appear + 3], [0.95, 1], clamp);
  return (
    <AbsoluteFill style={{ backgroundColor: C.black, alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ transform: `scale(${stamp})`, textAlign: 'center' }}>
        <div
          style={{
            fontFamily: UI,
            fontWeight: 800,
            fontSize: 206,
            letterSpacing: '-0.02em',
            lineHeight: 0.9,
            color: C.paper,
          }}
        >
          $265,000,000
        </div>
        <div
          style={{
            fontFamily: UI,
            fontWeight: 700,
            fontSize: 92,
            letterSpacing: '0.18em',
            color: C.paper,
            marginTop: 26,
          }}
        >
          FROZEN
        </div>
      </div>
    </AbsoluteFill>
  );
};

const verdictLines = ['VERDICT:', 'THE LEDGER', 'WAS THE CRIME.'];
const verdictChars = verdictLines.join('');

export const VerdictCard: React.FC = () => {
  const frame = useCurrentFrame();
  const appear = 15;
  const typed = Math.floor(interpolate(frame, [appear, appear + 15], [0, verdictChars.length], clamp));
  let cursor = 0;
  return (
    <AbsoluteFill style={{ backgroundColor: C.black, alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ width: 1540, textAlign: 'left' }}>
        {verdictLines.map((line, i) => {
          const start = cursor;
          cursor += line.length;
          const visible = Math.max(0, Math.min(line.length, typed - start));
          const text = line.slice(0, visible);
          return (
            <div
              key={i}
              style={{
                fontFamily: i === 0 ? MONO : UI,
                fontWeight: i === 0 ? 500 : 800,
                fontSize: i === 0 ? 38 : 142,
                letterSpacing: i === 0 ? '0.32em' : '-0.01em',
                lineHeight: i === 0 ? 1.6 : 1.02,
                color: C.lime,
              }}
            >
              {text}
              {visible > 0 && visible < line.length ? (
                <span style={{ opacity: 0.55 }}>|</span>
              ) : null}
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
