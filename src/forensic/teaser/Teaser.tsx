import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { C, clamp, seeded } from './theme';
import { DocPanel, documentImages } from './DocScene';
import { SankeyScene } from './SankeyScene';
import { NumberCard, StatusCard, VerdictCard } from './VerdictCards';
import { Texture } from './Texture';
import { DefenseCard } from './DefenseCard';

const F = {
  s1: 0,
  s2: 102,
  s3: 231,
  s4: 327,
  s5: 438,
  s6: 555,
  s7: 669,
  s8: 765,
  end: 810,
} as const;

const docketCaseNo: [number, number, number, number] = [1300.33, 868.23, 331.18, 44.64];
const cfpbQuote: [number, number, number, number] = [447.67, 347.04, 1104.49, 64.66];
const trusteeQuote1: [number, number, number, number] = [428.0, 185.71, 1655.85, 53.14];
const trusteeQuote2: [number, number, number, number] = [428.0, 277.87, 120.0, 53.14];
const trustee15Quote1: [number, number, number, number] = [264.0, 160.0, 1812.0, 64.0];
const trustee15Quote2: [number, number, number, number] = [120.0, 254.72, 118.56, 64.64];

const Scene1: React.FC = () => {
  const frame = useCurrentFrame();
  const shakeX = frame < 6 ? (seeded(frame + 1) - 0.5) * 30 * (1 - frame / 6) : 0;
  const shakeY = frame < 6 ? (seeded(frame + 11) - 0.5) * 22 * (1 - frame / 6) : 0;
  return (
    <AbsoluteFill style={{ backgroundColor: C.black }}>
      <Texture intensity={0.8} />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ transform: `translate(${shakeX}px, ${shakeY}px)` }}>
          <DocPanel
            {...documentImages.docket}
            width={1400}
            highlights={[{ rect: docketCaseNo, color: C.cyan }]}
            markerStart={14}
            zoomFrom={1}
            zoomTo={1.05}
            duration={102}
            tag="RECAP / PROVEN"
          />
        </div>
      </AbsoluteFill>
      {frame === 0 ? <AbsoluteFill style={{ backgroundColor: '#FFFFFF', opacity: 0.82 }} /> : null}
    </AbsoluteFill>
  );
};

const Scene2: React.FC = () => {
  const frame = useCurrentFrame();
  const exit = interpolate(frame, [0, 12], [0, 1], clamp);
  const enter = interpolate(frame, [0, 12], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ backgroundColor: C.black }}>
      <Texture intensity={0.8} />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ transform: `translateY(${-exit * 112}%)`, opacity: 1 - exit * 0.85 }}>
          <DocPanel
            {...documentImages.docket}
            highlights={[{ rect: docketCaseNo, color: C.cyan }]}
            markerStart={0}
            zoomFrom={1}
            zoomTo={1.05}
            duration={12}
            tag="RECAP / PROVEN"
          />
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ transform: `translateY(${(1 - enter) * 115}%)`, opacity: enter }}>
          <DocPanel
            {...documentImages.cfpb}
            highlights={[{ rect: cfpbQuote, color: C.red, pulse: true, pulseStart: 34 }]}
            markerStart={28}
            zoomFrom={1}
            zoomTo={1.08}
            duration={129}
            tag="CFPB / PROVEN"
            caseNumber="1:25-ap-01052-MB / 1:24-bk-10646-MB"
          />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Scene5: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: C.black }}>
      <Texture intensity={0.8} />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
          <DocPanel
            {...documentImages.trustee}
            highlights={[
              { rect: trusteeQuote1, color: C.cyan },
              { rect: trusteeQuote2, color: C.cyan },
            ]}
            markerStart={22}
            zoomFrom={1}
            zoomTo={1.06}
            duration={117}
            tag="TRUSTEE REPORT / PROVEN"
          />
          <DefenseCard />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Scene8: React.FC = () => {
  const frame = useCurrentFrame();
  if (frame >= 44) {
    return <AbsoluteFill style={{ backgroundColor: C.black }} />;
  }
  return (
    <AbsoluteFill style={{ backgroundColor: C.black }}>
      <Texture intensity={0.8} />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
        <DocPanel
          {...documentImages.trustee15}
          highlights={[
            { rect: trustee15Quote1, color: C.red },
            { rect: trustee15Quote2, color: C.red },
          ]}
          markerStart={4}
          zoomFrom={1}
          zoomTo={1.06}
          duration={45}
          tag="TRUSTEE 15TH REPORT / PROVEN"
        />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const Teaser: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: C.black }}>
      <Audio src={staticFile('audio/teaser_final_v2.wav')} />
      <Sequence from={F.s1} durationInFrames={F.s2 - F.s1} name="1 docket">
        <Scene1 />
      </Sequence>
      <Sequence from={F.s2} durationInFrames={F.s3 - F.s2} name="2 cfpb shortfall">
        <Scene2 />
      </Sequence>
      <Sequence from={F.s3} durationInFrames={F.s4 - F.s3} name="3 status card">
        <StatusCard />
      </Sequence>
      <Sequence from={F.s4} durationInFrames={F.s5 - F.s4} name="4 sankey">
        <SankeyScene />
      </Sequence>
      <Sequence from={F.s5} durationInFrames={F.s6 - F.s5} name="5 trustee + defense">
        <Scene5 />
      </Sequence>
      <Sequence from={F.s6} durationInFrames={F.s7 - F.s6} name="6 number card">
        <NumberCard />
      </Sequence>
      <Sequence from={F.s7} durationInFrames={F.s8 - F.s7} name="7 verdict card">
        <VerdictCard />
      </Sequence>
      <Sequence from={F.s8} durationInFrames={F.end - F.s8} name="8 recursion">
        <Scene8 />
      </Sequence>
    </AbsoluteFill>
  );
};
