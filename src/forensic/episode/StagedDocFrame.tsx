import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { C, MONO, SERIF } from '../teaser/theme';
import { Inset, PageView } from './PageDoc';
import type { DocSpec, DocStage, Rect } from './types';

const WIDE: Rect = [0, 0, 612, 792];

const pickStage = (stages: DocStage[], t: number): DocStage => {
  let stage: DocStage = stages[0] ?? { at: 0, mode: 'wide' };
  for (const s of stages) {
    if (t + 1e-6 >= s.at) stage = s;
  }
  return stage;
};

const Hud: React.FC<{ spec: DocSpec }> = ({ spec }) => (
  <div
    style={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      borderTop: '1px solid rgba(0,255,255,0.35)',
      paddingTop: 8,
      marginTop: 8,
      fontFamily: MONO,
      fontSize: 12,
      color: 'rgba(248,250,252,0.75)',
    }}
  >
    <span>
      {spec.hudLabel ?? 'CASE NO.'} <span style={{ color: C.cyan }}>{spec.caseNumber}</span>
    </span>
    <span style={{ letterSpacing: '0.12em' }}>LEDGER ANATOMY / DOCUMENT</span>
  </div>
);

const Extracted: React.FC<{ spec: DocSpec; stage: DocStage }> = ({ spec, stage }) => (
  <AbsoluteFill style={{ backgroundColor: C.paper }}>
    <div style={{ position: 'absolute', top: 54, left: 64, fontFamily: MONO, fontSize: 12, letterSpacing: '0.22em', color: C.cyan }}>
      EXTRACTED LINE / {spec.tag}
    </div>
    <div style={{ position: 'absolute', top: 54, right: 64, fontFamily: MONO, fontSize: 11, letterSpacing: '0.22em', color: 'rgba(0,0,0,0.45)' }}>
      {stage.mode.toUpperCase()} / LADDER
    </div>
    <div style={{ position: 'absolute', left: 150, right: 150, top: '50%', transform: 'translateY(-50%)' }}>
      <div style={{ fontFamily: SERIF, fontSize: 84, lineHeight: 1.18, color: C.black }}>
        “{stage.text}”
      </div>
      <div style={{ height: 8, width: '58%', background: C.red, marginTop: 34, boxShadow: `0 0 18px ${C.red}` }} />
    </div>
    <div style={{ position: 'absolute', left: 64, bottom: 46, display: 'flex', gap: 14, alignItems: 'center', fontFamily: MONO, fontSize: 12, letterSpacing: '0.16em', color: C.black }}>
      <span style={{ border: `1px solid ${C.black}`, padding: '6px 12px' }}>
        {(spec.hudLabel ?? 'CASE NO.')} {spec.caseNumber}
      </span>
      <span style={{ opacity: 0.55 }}>SOURCE / {spec.tag}</span>
    </div>
  </AbsoluteFill>
);

export const StagedDocFrame: React.FC<{ spec: DocSpec; duration: number }> = ({ spec, duration }) => {
  const frame = useCurrentFrame();
  const t = frame / 30;
  const stages = spec.stages ?? [];
  const stage = pickStage(stages, t);

  if (stage.mode === 'type') {
    return <Extracted spec={spec} stage={stage} />;
  }

  const hasInset = Boolean(spec.inset) && (stage.mode === 'wide' || stage.mode === 'return');
  const mainW = hasInset ? 1180 : 1560;
  const mainH = hasInset ? 780 : 860;
  const left = hasInset ? 58 : 180;
  const top = hasInset ? 138 : 110;
  const wide = stage.mode === 'wide' || stage.mode === 'return';
  const focusFrom = wide ? WIDE : spec.focusFrom;
  const focusTo = wide ? WIDE : spec.focusTo;
  const highlights = wide ? [] : spec.highlights;

  return (
    <AbsoluteFill style={{ backgroundColor: C.black }}>
      <div style={{ position: 'absolute', left, top, width: hasInset ? 1804 : mainW, display: 'flex', gap: 40, alignItems: 'flex-start' }}>
        <div style={{ position: 'relative', width: mainW }}>
          <div style={{ position: 'absolute', top: -30, left: 0, zIndex: 6, background: C.black, border: `1px solid ${C.cyan}`, color: C.cyan, fontFamily: MONO, fontSize: 11, letterSpacing: '0.18em', padding: '5px 12px' }}>
            {spec.tag} / {stage.mode.toUpperCase()}
          </div>
          <PageView
            image={spec.image}
            nativeW={spec.nativeW}
            nativeH={spec.nativeH}
            focusFrom={focusFrom}
            focusTo={focusTo}
            zoomFrom={1}
            zoomTo={1}
            highlights={highlights}
            duration={duration}
            width={mainW}
            height={mainH}
            ocr={!wide}
          />
          <Hud spec={spec} />
          {spec.plaque ? (
            <div style={{ marginTop: 10, background: C.deep, borderLeft: `3px solid ${spec.plaqueColor === 'red' ? C.red : C.cyan}`, padding: '10px 16px' }}>
              <div style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '0.2em', color: spec.plaqueColor === 'red' ? C.red : C.cyan, marginBottom: 4 }}>
                {spec.plaqueLabel ?? (spec.plaqueColor === 'red' ? 'DEFENSE RESPONSE' : 'SOURCE NOTE')}
              </div>
              <div style={{ fontFamily: MONO, fontSize: 17, lineHeight: 1.25, color: C.paper }}>{spec.plaque}</div>
            </div>
          ) : null}
        </div>
        {hasInset && spec.inset ? <Inset spec={spec.inset} duration={duration} /> : null}
      </div>
    </AbsoluteFill>
  );
};
