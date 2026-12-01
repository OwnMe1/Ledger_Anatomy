import React from 'react';
import { Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { C, MONO, clamp } from '../teaser/theme';
import type { DocSpec, InsetSpec, Rect } from './types';

const PANEL_W = 1560;
const PANEL_H = 860;
const PT_W = 612;
const PT_H = 792;

const colorOf = (name: string): string => {
  if (name === 'red') return C.red;
  if (name === 'amber') return C.amber;
  if (name === 'lime') return C.lime;
  if (name === 'paper') return C.paper;
  if (name === 'pureRed') return C.pureRed;
  return C.cyan;
};

type ViewProps = {
  image: string;
  nativeW: number;
  nativeH: number;
  focusFrom: Rect;
  focusTo: Rect;
  zoomFrom: number;
  zoomTo: number;
  highlights: DocSpec['highlights'];
  duration: number;
  width: number;
  height: number;
  markerStart?: number;
  ocr?: boolean;
  cameraDurationFrames?: number;
};

export const PageView: React.FC<ViewProps> = ({
  image,
  nativeW,
  nativeH,
  focusFrom,
  focusTo,
  zoomFrom,
  zoomTo,
  highlights,
  duration,
  width,
  height,
  markerStart = 9,
  ocr = true,
  cameraDurationFrames,
}) => {
  const frame = useCurrentFrame();
  const cam = Math.max(1, Math.min(duration - 1, cameraDurationFrames ?? duration - 1));
  const p = interpolate(frame, [0, cam], [0, 1], clamp);
  const fx0 = interpolate(p, [0, 1], [focusFrom[0], focusTo[0]], clamp);
  const fy0 = interpolate(p, [0, 1], [focusFrom[1], focusTo[1]], clamp);
  const fx1 = interpolate(p, [0, 1], [focusFrom[2], focusTo[2]], clamp);
  const fy1 = interpolate(p, [0, 1], [focusFrom[3], focusTo[3]], clamp);
  const zoom = interpolate(p, [0, 1], [zoomFrom, zoomTo], clamp);
  const px = nativeW / PT_W;
  const py = nativeH / PT_H;
  const fw = Math.max(24, (fx1 - fx0) * px);
  const fh = Math.max(24, (fy1 - fy0) * py);
  const scale = Math.min(width / fw, height / fh) * zoom;
  const cx = ((fx0 + fx1) / 2) * px;
  const cy = ((fy0 + fy1) / 2) * py;
  const tx = width / 2 - cx * scale;
  const ty = height / 2 - cy * scale;
  const marker = interpolate(frame, [markerStart, markerStart + 9], [0, 1], clamp);
  const beam = interpolate(frame, [0, Math.max(1, duration)], [0, 1], clamp);

  return (
    <div
      style={{
        position: 'relative',
        width,
        height,
        overflow: 'hidden',
        background: C.paper,
        boxShadow: '0 30px 90px rgba(0,0,0,0.8), 0 0 0 1px rgba(0,255,255,0.22)',
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: nativeW,
          height: nativeH,
          transform: `translate(${tx}px, ${ty}px) scale(${scale})`,
          transformOrigin: '0 0',
        }}
      >
        <Img src={staticFile(image)} style={{ width: nativeW, height: nativeH, display: 'block' }} />
        {highlights.map((h, i) => {
          const pulse = h.pulse ? 0.65 + 0.35 * Math.cos((2 * Math.PI * Math.max(0, frame - markerStart)) / 18) : 1;
          const [x0, y0, x1, y1] = h.rect;
          const w = x1 - x0;
          const hh = y1 - y0;
          return (
            <React.Fragment key={i}>
              <div
                style={{
                  position: 'absolute',
                  left: x0 * px,
                  top: y0 * py,
                  width: w * px * marker,
                  height: hh * py,
                  background: colorOf(h.color),
                  opacity: 0.38 * pulse,
                  mixBlendMode: 'multiply',
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  left: x0 * px,
                  top: y1 * py - 2,
                  width: w * px * marker,
                  height: 3,
                  background: colorOf(h.color),
                  boxShadow: `0 0 14px ${colorOf(h.color)}`,
                }}
              />
            </React.Fragment>
          );
        })}
      </div>
      {ocr ? (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: `${beam * 100}%`,
            height: 2,
            background: 'linear-gradient(90deg, rgba(0,255,255,0), rgba(0,255,255,0.55), rgba(0,255,255,0))',
            opacity: 0.5,
            mixBlendMode: 'screen',
          }}
        />
      ) : null}
    </div>
  );
};

export const Inset: React.FC<{ spec: InsetSpec; duration: number }> = ({ spec, duration }) => {
  return (
    <div style={{ width: 600 }}>
      <div
        style={{
          background: C.black,
          border: `1px solid ${C.cyan}`,
          color: C.cyan,
          fontFamily: MONO,
          fontSize: 10,
          letterSpacing: '0.16em',
          padding: '5px 10px',
          marginBottom: 6,
        }}
      >
        {spec.tag}
      </div>
      <div style={{ position: 'relative', border: `1px solid rgba(0,255,255,0.45)`, boxShadow: '0 18px 50px rgba(0,0,0,0.8)' }}>
        <PageView
          image={spec.image}
          nativeW={1836}
          nativeH={2376}
          focusFrom={spec.focusFrom}
          focusTo={spec.focusTo}
          zoomFrom={1}
          zoomTo={1.04}
          highlights={spec.highlights}
          duration={duration}
          width={600}
          height={780}
          ocr={false}
        />
        <div
          style={{
            position: 'absolute',
            right: 0,
            top: 0,
            bottom: 0,
            width: 72,
            background: 'linear-gradient(to right, rgba(0,0,0,0), #000)',
            pointerEvents: 'none',
          }}
        />
      </div>
      {spec.plaque ? (
        <div
          style={{
            background: C.deep,
            borderLeft: `3px solid ${C.cyan}`,
            color: C.paper,
            fontFamily: MONO,
            fontSize: 14,
            lineHeight: 1.35,
            padding: '9px 11px',
          }}
        >
          {spec.plaque}
        </div>
      ) : null}
      <div style={{ fontFamily: MONO, fontSize: 11, letterSpacing: '0.12em', color: 'rgba(248,250,252,0.65)', marginTop: 5 }}>
        CASE NO. <span style={{ color: C.cyan }}>{spec.caseNumber}</span>
      </div>
    </div>
  );
};

export const DocFrame: React.FC<{ spec: DocSpec; duration: number }> = ({ spec, duration }) => {
  const frame = useCurrentFrame();
  const hasInset = Boolean(spec.inset);
  const cursorX = 760 + Math.sin(frame / 14) * 90;
  const cursorY = 430 + Math.cos(frame / 17) * 34;
  const mainW = hasInset ? 1180 : PANEL_W;
  const mainH = hasInset ? 780 : PANEL_H;
  return (
    <React.Fragment>
      {spec.live ? (
        <React.Fragment>
          <div
            style={{
              position: 'absolute',
              left: hasInset ? 58 : 180,
              top: hasInset ? 108 : 66,
              width: hasInset ? 1804 : PANEL_W,
              height: 34,
              background: '#0A0A0F',
              border: '1px solid rgba(0,255,255,0.45)',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '0 12px',
              fontFamily: MONO,
              fontSize: 10,
              letterSpacing: '0.16em',
              color: C.cyan,
            }}
          >
            <span style={{ width: 8, height: 8, borderRadius: 8, background: C.red }} />
            <span style={{ width: 8, height: 8, borderRadius: 8, background: C.amber }} />
            <span style={{ width: 8, height: 8, borderRadius: 8, background: C.lime }} />
            <span style={{ marginLeft: 10 }}>LIVE / SCREENSHOT — SENATE PSI EXHIBIT</span>
          </div>
          <div
            style={{
              position: 'absolute',
              left: cursorX,
              top: cursorY,
              width: 0,
              height: 0,
              borderLeft: '12px solid transparent',
              borderRight: '4px solid transparent',
              borderTop: '18px solid #F8FAFC',
              filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.9))',
              zIndex: 20,
              transform: 'rotate(-18deg)',
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: cursorX + 14,
              top: cursorY + 16,
              width: 26,
              height: 26,
              borderRadius: 26,
              border: `2px solid ${C.cyan}`,
              opacity: 0.5 + 0.5 * Math.abs(Math.sin(frame / 9)),
              zIndex: 19,
            }}
          />
        </React.Fragment>
      ) : null}
      <div
        style={{
          position: 'absolute',
          left: hasInset ? 58 : 180,
          top: hasInset ? 138 : 96,
          width: hasInset ? 1804 : PANEL_W,
          display: 'flex',
          gap: hasInset ? 40 : 0,
          alignItems: 'flex-start',
        }}
      >
        <div style={{ position: 'relative', width: mainW }}>
          {!spec.live ? (
          <div
            style={{
              position: 'absolute',
              top: -28,
              left: 0,
              zIndex: 6,
              background: C.black,
              border: `1px solid ${C.cyan}`,
              color: C.cyan,
              fontFamily: MONO,
              fontSize: 11,
              letterSpacing: '0.18em',
              padding: '5px 12px',
            }}
          >
            {spec.tag}
          </div>
          ) : null}
          {spec.pageLabel ? (
            <div
              style={{
                position: 'absolute',
                top: -28,
                right: 0,
                zIndex: 6,
                background: C.black,
                border: `1px solid rgba(0,255,255,0.5)`,
                color: C.cyan,
                fontFamily: MONO,
                fontSize: 10,
                letterSpacing: '0.14em',
                padding: '5px 10px',
              }}
            >
              {spec.pageLabel}
            </div>
          ) : null}
          <PageView
            image={spec.image}
            nativeW={spec.nativeW}
            nativeH={spec.nativeH}
            focusFrom={spec.focusFrom}
            focusTo={spec.focusTo}
            zoomFrom={spec.zoomFrom}
            zoomTo={spec.zoomTo}
            highlights={spec.highlights}
            duration={duration}
            width={mainW}
            height={mainH}
            ocr={spec.ocr !== false}
            cameraDurationFrames={spec.cameraDuration ? Math.round(spec.cameraDuration * 30) : undefined}
          />
          {spec.callout ? (
            <div
              style={{
                position: 'absolute',
                right: 0,
                bottom: 14,
                background: C.black,
                border: `1px solid ${C.amber}`,
                color: C.amber,
                fontFamily: MONO,
                fontSize: 11,
                letterSpacing: '0.1em',
                padding: '6px 10px',
                maxWidth: mainW - 20,
              }}
            >
              {spec.callout}
            </div>
          ) : null}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderTop: '1px solid rgba(0,255,255,0.25)',
              paddingTop: 8,
              marginTop: 8,
              fontFamily: MONO,
              fontSize: 12,
              color: 'rgba(248,250,252,0.72)',
            }}
          >
            <span>
              {spec.hudLabel ?? 'CASE NO.'} <span style={{ color: C.cyan }}>{spec.caseNumber}</span>
            </span>
            <span style={{ letterSpacing: '0.12em' }}>LEDGER ANATOMY / DOCUMENT</span>
          </div>
          {spec.plaque ? (
            <div
              style={{
                marginTop: 10,
                background: C.deep,
                borderLeft: `3px solid ${spec.plaqueColor === 'red' ? C.red : C.cyan}`,
                padding: '12px 18px 13px',
              }}
            >
              <div
                style={{
                  fontFamily: MONO,
                  fontSize: 10,
                  letterSpacing: '0.2em',
                  color: spec.plaqueColor === 'red' ? C.red : C.cyan,
                  marginBottom: 5,
                }}
              >
                {spec.plaqueLabel ? spec.plaqueLabel : spec.plaqueColor === 'red' ? 'DEFENSE RESPONSE' : 'DEFENSE POSITION'}
              </div>
              <div style={{ fontFamily: MONO, fontSize: 20, lineHeight: 1.25, color: C.paper }}>{spec.plaque}</div>
            </div>
          ) : null}
        </div>
        {spec.inset ? <Inset spec={spec.inset} duration={duration} /> : null}
      </div>
    </React.Fragment>
  );
};
