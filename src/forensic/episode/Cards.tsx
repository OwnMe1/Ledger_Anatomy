import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { C, MONO, SERIF, UI, clamp } from '../teaser/theme';
import type { CardSpec } from './types';

const appear = 15;

const invertIf = (frame: number) => frame === appear;

const SourceHud: React.FC<{ source?: string; inverted?: boolean }> = ({ source, inverted }) => {
  if (!source) return null;
  return (
    <div
      style={{
        position: 'absolute',
        left: 64,
        bottom: 46,
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        fontFamily: MONO,
        fontSize: 12,
        letterSpacing: '0.16em',
        color: inverted ? C.black : C.cyan,
        border: `1px solid ${inverted ? C.black : C.cyan}`,
        padding: '6px 12px',
        background: inverted ? 'rgba(248,250,252,0)' : 'rgba(0,0,0,0.6)',
      }}
    >
      <span style={{ opacity: 0.6 }}>SOURCE</span>
      <span>{source}</span>
    </div>
  );
};

const VerdictLabel: React.FC<{ inverted?: boolean }> = ({ inverted }) => (
  <div
    style={{
      position: 'absolute',
      top: 50,
      right: 64,
      fontFamily: MONO,
      fontSize: 11,
      letterSpacing: '0.28em',
      color: inverted ? C.black : 'rgba(248,250,252,0.55)',
    }}
  >
    VERDICT CARD / SILENT
  </div>
);

export const CardFrame: React.FC<{ spec: CardSpec }> = ({ spec }) => {
  const frame = useCurrentFrame();
  const inverted = invertIf(frame);

  if (spec.kind === 'status') {
    const grow = interpolate(frame, [appear + 1, appear + 5], [0, 1], clamp);
    return (
      <AbsoluteFill
        style={{
          backgroundColor: inverted ? C.paper : C.black,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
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
          {(spec.lines ?? ['LEDGER', 'UNRECONCILED.']).map((line, i) => (
            <React.Fragment key={i}>
              {line}
              {i === 0 ? <br /> : null}
            </React.Fragment>
          ))}
          {spec.sub ? (
            <div style={{ fontFamily: MONO, fontSize: 34, letterSpacing: '0.24em', color: inverted ? C.black : C.cyan, marginTop: 34 }}>
              {spec.sub}
            </div>
          ) : null}
        </div>
        <VerdictLabel inverted={inverted} />
        <SourceHud source={spec.source} inverted={inverted} />
      </AbsoluteFill>
    );
  }

  if (spec.kind === 'number') {
    const stamp = interpolate(frame, [appear, appear + 3], [0.95, 1], clamp);
    return (
      <AbsoluteFill style={{ backgroundColor: inverted ? C.paper : C.black, alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ transform: `scale(${stamp})`, textAlign: 'center', opacity: frame >= appear ? 1 : 0 }}>
          <div
            style={{
              fontFamily: UI,
              fontWeight: 800,
              fontSize: (spec.value ?? '').length > 18 ? 118 : 188,
              letterSpacing: '-0.02em',
              lineHeight: 0.9,
              color: inverted ? C.black : C.paper,
            }}
          >
            {spec.value}
          </div>
          <div
            style={{
              fontFamily: UI,
              fontWeight: 700,
              fontSize: 74,
              letterSpacing: '0.16em',
              color: inverted ? C.black : C.paper,
              marginTop: 26,
            }}
          >
            {spec.sub}
          </div>
        </div>
        <VerdictLabel inverted={inverted} />
        <SourceHud source={spec.source} inverted={inverted} />
      </AbsoluteFill>
    );
  }

  if (spec.kind === 'docline') {
    const marker = interpolate(frame, [appear, appear + 9], [0, 1], clamp);
    return (
      <AbsoluteFill style={{ backgroundColor: C.black, alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ width: 1480, background: C.paper, padding: '58px 64px 50px', boxShadow: '0 40px 120px rgba(0,0,0,0.85)', opacity: frame >= appear ? 1 : 0 }}>
          <div style={{ fontFamily: MONO, fontSize: 12, letterSpacing: '0.18em', color: C.red, marginBottom: 26 }}>
            DOCUMENT LINE / {spec.source}
          </div>
          <div style={{ position: 'relative', fontFamily: SERIF, fontSize: 54, lineHeight: 1.3, color: C.black }}>
            “{spec.text}”
            <div
              style={{
                position: 'absolute',
                left: 0,
                bottom: -12,
                height: 7,
                width: `${marker * 100}%`,
                background: C.red,
                boxShadow: `0 0 16px ${C.red}`,
              }}
            />
          </div>
          <div style={{ marginTop: 36, fontFamily: MONO, fontSize: 12, letterSpacing: '0.16em', color: 'rgba(10,10,15,0.6)' }}>
            SOURCE / {spec.source}
          </div>
        </div>
        <VerdictLabel />
        <SourceHud source={spec.source} />
      </AbsoluteFill>
    );
  }

  const lines = spec.lines ?? ['VERDICT:', 'THE LEDGER', 'WAS THE CRIME.'];
  const chars = lines.join('');
  const typed = Math.floor(interpolate(frame, [appear, appear + 15], [0, chars.length], clamp));
  let cursor = 0;
  return (
    <AbsoluteFill style={{ backgroundColor: C.black, alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ width: 1540, textAlign: 'left' }}>
        {lines.map((line, i) => {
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
              {visible > 0 && visible < line.length ? <span style={{ opacity: 0.55 }}>|</span> : null}
            </div>
          );
        })}
      </div>
      <VerdictLabel />
      <SourceHud source={spec.source} />
    </AbsoluteFill>
  );
};
