import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { C, MONO, SERIF, UI, clamp } from '../teaser/theme';
import { Texture } from '../teaser/Texture';
import type { TypeSpec } from './types';

const accentOf = (name?: string): string => {
  if (name === 'amber') return C.amber;
  if (name === 'red') return C.red;
  if (name === 'cyan') return C.cyan;
  if (name === 'lime') return C.lime;
  return C.paper;
};

export const TypeFrame: React.FC<{ spec: TypeSpec }> = ({ spec }) => {
  const frame = useCurrentFrame();
  const invert = Boolean(spec.invert) && (frame === 2 || frame === 3);
  const appear = interpolate(frame, [0, 4], [0, 1], clamp);
  const lift = interpolate(frame, [0, 8], [0.985, 1], clamp);
  const accent = accentOf(spec.accent);
  const longest = Math.max(...spec.lines.map((l) => l.length), 1);
  const base = spec.final ? 104 : spec.big ? (longest > 14 ? 128 : 190) : longest > 34 ? 76 : longest > 24 ? 92 : 112;
  const fadeOut = spec.final ? interpolate(frame, [30, 58], [1, 0.15], clamp) : 1;
  const rule = interpolate(frame, [2, 16], [0, 1], clamp);
  const pulse = 1 + 0.008 * Math.sin(frame / 15);
  const sweep = ((frame % 75) / 75) * 100;

  if (spec.final) {
    return (
      <AbsoluteFill style={{ backgroundColor: C.black, alignItems: 'center', justifyContent: 'center' }}>
        <Texture intensity={0.55} />
        <div style={{ opacity: fadeOut, textAlign: 'center' }}>
          <div style={{ fontFamily: MONO, fontSize: 13, letterSpacing: '0.42em', color: C.amber, marginBottom: 26 }}>
            THE FORENSIC LEDGER
          </div>
          <div
            style={{
              fontFamily: UI,
              fontWeight: 800,
              fontSize: 104,
              letterSpacing: '-0.01em',
              color: C.paper,
              lineHeight: 1,
            }}
          >
            LEDGER ANATOMY.
          </div>
          <div
            style={{
              width: 520 * rule,
              height: 2,
              background: C.amber,
              margin: '34px auto 0',
              boxShadow: `0 0 18px ${C.amber}`,
            }}
          />
        </div>
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill
      style={{
        backgroundColor: invert ? C.paper : C.black,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Texture intensity={invert ? 0 : 0.5} />
      {spec.hud ? (
        <div
          style={{
            position: 'absolute',
            top: 54,
            left: 64,
            fontFamily: MONO,
            fontSize: 12,
            letterSpacing: '0.18em',
            color: invert ? C.black : C.cyan,
            border: `1px solid ${invert ? C.black : C.cyan}`,
            padding: '6px 12px',
            background: invert ? 'rgba(248,250,252,0.0)' : 'rgba(0,0,0,0.6)',
            opacity: appear,
          }}
        >
          SOURCE / {spec.hud}
        </div>
      ) : null}
      <div style={{ position: 'absolute', top: 54, right: 64, fontFamily: MONO, fontSize: 11, letterSpacing: '0.28em', color: invert ? 'rgba(0,0,0,0.55)' : 'rgba(248,250,252,0.45)', opacity: appear }}>
        LEDGER ANATOMY / TYPE
      </div>
      <div
        style={{
          width: 1540,
          textAlign: 'center',
          opacity: appear * fadeOut,
          transform: `translateY(${(1 - lift) * 30}px) scale(${lift * pulse})`,
        }}
      >
        <div style={{ width: 120 * rule, height: 2, background: accent, margin: '0 auto 34px', boxShadow: `0 0 16px ${accent}` }} />
        {spec.lines.map((line, i) => (
          <div
            key={i}
            style={{
              fontFamily: spec.big ? UI : SERIF,
              fontWeight: spec.big ? 800 : 600,
              fontSize: base,
              letterSpacing: spec.big ? '-0.03em' : '-0.01em',
              lineHeight: spec.big ? 0.9 : 1.04,
              color: invert ? C.black : spec.big ? C.amber : C.paper,
              textTransform: 'none',
            }}
          >
            {line}
          </div>
        ))}
        {spec.big ? (
          <div style={{ fontFamily: MONO, fontSize: 14, letterSpacing: '0.36em', color: invert ? C.black : 'rgba(248,250,252,0.6)', marginTop: 34 }}>
            LEDGER ANATOMY / FIGURE
          </div>
        ) : null}
        {spec.lines.some((l) => l.includes('?')) ? (
          <div style={{ fontFamily: MONO, fontSize: 12, letterSpacing: '0.34em', color: invert ? C.black : C.cyan, marginTop: 38 }}>
            QUESTION / 0:00
          </div>
        ) : null}
      </div>
      <div
        style={{
          position: 'absolute',
          left: 190,
          right: 190,
          bottom: 86,
          height: 1,
          background: `linear-gradient(90deg, transparent, ${accent}, transparent)`,
          opacity: invert ? 0 : 0.22,
          transform: `translateX(${sweep - 50}%)`,
        }}
      />
    </AbsoluteFill>
  );
};
