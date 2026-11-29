import React from 'react';
import { Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { C, MONO, SERIF, UI, clamp } from './theme';

export type Highlight = {
  rect: [number, number, number, number];
  color: string;
  pulse?: boolean;
  pulseStart?: number;
};

type Props = {
  image: string;
  nativeW: number;
  nativeH: number;
  width: number;
  highlights?: Highlight[];
  markerStart?: number;
  markerDuration?: number;
  zoomFrom?: number;
  zoomTo?: number;
  duration?: number;
  tag: string;
  caseNumber?: string;
  caption?: { text: string; label: string; color: string };
  defense?: string;
  supertitle?: string;
  supertitleStart?: number;
  tagInline?: boolean;
};

export const DocPanel: React.FC<Props> = ({
  image,
  nativeW,
  nativeH,
  width,
  highlights = [],
  markerStart = 0,
  markerDuration = 9,
  zoomFrom = 1,
  zoomTo = 1,
  duration = 120,
  tag,
  caseNumber = '1:24-bk-10646-MB',
  caption,
  defense,
  supertitle,
  supertitleStart = 6,
  tagInline = false,
}) => {
  const frame = useCurrentFrame();
  const scale = width / nativeW;
  const imageH = nativeH * scale;
  const zoom = interpolate(frame, [0, Math.max(1, duration - 1)], [zoomFrom, zoomTo], clamp);
  const marker = interpolate(frame, [markerStart, markerStart + markerDuration], [0, 1], clamp);
  const superProg = interpolate(frame, [supertitleStart, supertitleStart + 9], [0, 1], clamp);

  return (
    <div style={{ position: 'relative', width, fontFamily: UI }}>
      <div
        style={{
          position: 'absolute',
          top: tagInline ? 8 : -30,
          left: tagInline ? 'auto' : 0,
          right: tagInline ? 8 : 'auto',
          zIndex: 5,
          background: C.black,
          border: `1px solid ${C.cyan}`,
          color: C.cyan,
          fontFamily: MONO,
          fontSize: 11,
          letterSpacing: '0.18em',
          padding: '5px 12px',
        }}
      >
        {tag}
      </div>

      <div
        style={{
          position: 'relative',
          width,
          height: imageH,
          overflow: 'hidden',
          background: C.paper,
          boxShadow: '0 30px 90px rgba(0,0,0,0.75), 0 0 0 1px rgba(0,255,255,0.22)',
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 0,
            transform: `scale(${zoom})`,
            transformOrigin: '50% 45%',
          }}
        >
          <Img
            src={staticFile(image)}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
          />
          {highlights.map((h, i) => {
            const [x, y, w, hh] = h.rect;
            const pulse = h.pulse
              ? 0.72 + 0.28 * Math.cos((2 * Math.PI * Math.max(0, frame - (h.pulseStart ?? markerStart))) / 18)
              : 1;
            return (
              <React.Fragment key={i}>
                <div
                  style={{
                    position: 'absolute',
                    left: x * scale,
                    top: y * scale,
                    width: w * scale * marker,
                    height: hh * scale,
                    background: h.color,
                    opacity: 0.42 * pulse,
                    mixBlendMode: 'multiply',
                  }}
                />
                <div
                  style={{
                    position: 'absolute',
                    left: x * scale,
                    top: (y + hh) * scale - 2,
                    width: w * scale * marker,
                    height: 3,
                    background: h.color,
                    boxShadow: `0 0 14px ${h.color}`,
                  }}
                />
              </React.Fragment>
            );
          })}

        </div>
      </div>

      {caption ? (
        <div
          style={{
            background: C.deep,
            borderLeft: `3px solid ${caption.color}`,
            padding: '14px 22px 16px',
          }}
        >
          <div
            style={{
              fontFamily: MONO,
              fontSize: 10,
              letterSpacing: '0.22em',
              color: caption.color,
              marginBottom: 7,
            }}
          >
            {caption.label}
          </div>
          <div style={{ fontFamily: SERIF, fontSize: 27, lineHeight: 1.28, color: C.paper }}>
            {caption.text}
          </div>
        </div>
      ) : null}

      {defense ? (
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            gap: 18,
            background: C.deep,
            borderLeft: `3px solid ${C.cyan}`,
            padding: '13px 22px 15px',
          }}
        >
          <div style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '0.2em', color: C.cyan }}>
            DEFENSE RESPONSE
          </div>
          <div style={{ fontFamily: MONO, fontSize: 30, color: C.paper }}>{defense}</div>
        </div>
      ) : null}

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderTop: '1px solid rgba(0,255,255,0.25)',
          paddingTop: 8,
          fontFamily: MONO,
          fontSize: 13,
          color: 'rgba(248,250,252,0.72)',
        }}
      >
        <span>
          CASE NO. <span style={{ color: C.cyan }}>{caseNumber}</span>
        </span>
        <span style={{ letterSpacing: '0.12em' }}>LEDGER ANATOMY / DOCUMENT</span>
      </div>

      {supertitle ? (
        <div
          style={{
            marginTop: 14,
            background: C.black,
            borderTop: `2px solid ${C.red}`,
            borderBottom: `1px solid rgba(220,38,38,0.55)`,
            padding: '16px 24px 14px',
            opacity: interpolate(frame, [supertitleStart, supertitleStart + 3], [0, 1], clamp),
          }}
        >
          <div
            style={{
              fontFamily: MONO,
              fontSize: 11,
              letterSpacing: '0.2em',
              color: C.red,
              marginBottom: 8,
            }}
          >
            UI SUPERTITLE - NOT A DOCUMENT QUOTE
          </div>
          <div
            style={{
              fontFamily: UI,
              fontWeight: 800,
              fontSize: 74,
              letterSpacing: '0.01em',
              lineHeight: 1,
              color: C.red,
            }}
          >
            {supertitle}
          </div>
          <div style={{ height: 4, width: `${superProg * 100}%`, background: C.red, marginTop: 10 }} />
        </div>
      ) : null}
    </div>
  );
};

export const documentImages = {
  docket: {
    image: 'documents/synapse-collapse/pages/doc77.png',
    nativeW: 2240,
    nativeH: 1400,
    width: 1500,
  },
  cfpb: {
    image: 'documents/synapse-collapse/pages/cfpb.png',
    nativeW: 2020,
    nativeH: 480,
    width: 1600,
  },
  trustee: {
    image: 'documents/synapse-collapse/pages/trustee.png',
    nativeW: 2140,
    nativeH: 420,
    width: 1600,
  },
  trustee15: {
    image: 'documents/synapse-collapse/pages/trustee15.png',
    nativeW: 2120,
    nativeH: 1340,
    width: 1400,
  },
} as const;
