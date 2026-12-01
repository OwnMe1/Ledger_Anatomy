import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { C, MONO, SERIF, UI, clamp } from '../teaser/theme';
import { Texture } from '../teaser/Texture';
import type { DocSpec } from './types';

const colorOf = (name?: string): string => {
  if (name === 'red') return C.red;
  if (name === 'amber') return C.amber;
  if (name === 'lime') return C.lime;
  if (name === 'cyan') return C.cyan;
  return C.amber;
};

const Marked: React.FC<{ text: string; highlight?: string; color: string; marker: number }> = ({ text, highlight, color, marker }) => {
  if (!highlight) return <>{text}</>;
  const idx = text.toLowerCase().indexOf(highlight.toLowerCase());
  if (idx < 0) return <>{text}</>;
  const end = idx + highlight.length;
  return (
    <>
      {text.slice(0, idx)}
      <span style={{ position: 'relative', background: color, color: C.black, padding: '1px 3px', boxShadow: `0 0 0 1px ${color}` }}>
        {text.slice(idx, end)}
        <span
          style={{
            position: 'absolute',
            left: 0,
            bottom: -6,
            height: 3,
            width: `${marker * 100}%`,
            background: color,
            boxShadow: `0 0 12px ${color}`,
          }}
        />
      </span>
      {text.slice(end)}
    </>
  );
};

export const TextDocFrame: React.FC<{ spec: DocSpec }> = ({ spec }) => {
  const frame = useCurrentFrame();
  const body = spec.body ?? [];
  const chars = body.join(' ').length;
  const twoCol = chars > 780;
  const color = colorOf(spec.highlightColor);
  const appear = interpolate(frame, [0, 6], [0, 1], clamp);
  const slide = interpolate(frame, [0, 10], [16, 0], clamp);
  const marker = interpolate(frame, [10, 22], [0, 1], clamp);
  const camera = interpolate(frame, [0, 240], [1, 1.035], clamp);
  const fontSize = chars > 1500 ? 17 : chars > 1050 ? 19 : chars > 650 ? 21 : 24;

  return (
    <AbsoluteFill style={{ backgroundColor: C.black, alignItems: 'center', justifyContent: 'center' }}>
      <Texture intensity={0.5} />
      <div
        style={{
          width: 1540,
          maxHeight: 900,
          overflow: 'hidden',
          background: C.paper,
          boxShadow: '0 40px 120px rgba(0,0,0,0.86), 0 0 0 1px rgba(0,255,255,0.2)',
          opacity: appear,
          transform: `translateY(${slide}px) scale(${camera})`,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '18px 34px', borderBottom: '1px solid rgba(10,10,15,0.18)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ background: C.black, color: C.cyan, fontFamily: MONO, fontSize: 11, letterSpacing: '0.2em', padding: '6px 11px' }}>
              {spec.tag}
            </div>
            <div style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '0.2em', color: 'rgba(10,10,15,0.55)' }}>
              OFFICIAL DOCUMENT
            </div>
          </div>
          <div style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '0.18em', color: 'rgba(10,10,15,0.55)' }}>
            {spec.meta}
          </div>
        </div>
        <div style={{ padding: '26px 34px 18px' }}>
          <div style={{ fontFamily: UI, fontWeight: 700, fontSize: 27, lineHeight: 1.12, color: C.black, letterSpacing: '-0.01em' }}>
            {spec.title}
          </div>
          <div style={{ marginTop: 10, fontFamily: MONO, fontSize: 10, letterSpacing: '0.18em', color: 'rgba(10,10,15,0.55)' }}>
            {spec.status === 'official_statement' ? 'OFFICIAL STATEMENT' : 'PRIMARY SOURCE'} / SOURCE ON FILE
          </div>
        </div>
        <div
          style={{
            padding: '0 34px 18px',
            maxHeight: 610,
            overflow: 'hidden',
            columnCount: twoCol ? 2 : 1,
            columnGap: 42,
            color: 'rgba(10,10,15,0.92)',
            fontFamily: SERIF,
            fontSize,
            lineHeight: 1.42,
          }}
        >
          {body.map((p, i) => (
            <p key={i} style={{ margin: '0 0 14px', breakInside: 'avoid' }}>
              <Marked text={p} highlight={spec.highlight} color={color} marker={marker} />
            </p>
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 34px 16px', borderTop: '1px solid rgba(10,10,15,0.18)' }}>
          <div style={{ fontFamily: MONO, fontSize: 11, letterSpacing: '0.14em', color: 'rgba(10,10,15,0.7)' }}>
            {spec.hudLabel ?? 'SOURCE'} <span style={{ color: C.red }}>{spec.caseNumber}</span>
          </div>
          <div style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '0.18em', color: 'rgba(10,10,15,0.5)' }}>
            LEDGER ANATOMY / DOCUMENT
          </div>
        </div>
      </div>
      {spec.plaque ? (
        <div
          style={{
            position: 'absolute',
            bottom: 30,
            left: 190,
            right: 190,
            background: C.deep,
            borderLeft: `3px solid ${spec.plaqueColor === 'red' ? C.red : C.cyan}`,
            padding: '12px 18px',
            fontFamily: MONO,
            fontSize: 14,
            color: spec.plaqueColor === 'red' ? C.red : C.paper,
          }}
        >
          {spec.plaque}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
