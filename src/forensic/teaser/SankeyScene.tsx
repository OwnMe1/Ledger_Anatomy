import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { C, MONO, UI, clamp, seeded } from './theme';
import { Texture } from './Texture';

const W = 1600;
const H = 780;
const BREAK_X = 1060;
const BREAK_FRAME = 74;

type Node = { id: string; label: string; sub: string; x: number; y: number; w: number; h: number };
type Link = { x0: number; y0: number; x1: number; y1: number; width: number; right?: boolean; seed: number };

const bez = (a: number, b: number, c: number, d: number, t: number) => {
  const mt = 1 - t;
  return mt * mt * mt * a + 3 * mt * mt * t * b + 3 * mt * t * t * c + t * t * t * d;
};

const pointAt = (x0: number, y0: number, x1: number, y1: number, t: number) => {
  const dx = (x1 - x0) * 0.5;
  return [bez(x0, x0 + dx, x1 - dx, x1, t), bez(y0, y0, y1, y1, t)] as const;
};

const pathFor = (x0: number, y0: number, x1: number, y1: number) => {
  const dx = (x1 - x0) * 0.5;
  return `M ${x0} ${y0} C ${x0 + dx} ${y0} ${x1 - dx} ${y1} ${x1} ${y1}`;
};

const tAtX = (x0: number, y0: number, x1: number, y1: number, x: number) => {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 32; i += 1) {
    const mid = (lo + hi) / 2;
    const [px] = pointAt(x0, y0, x1, y1, mid);
    if (px < x) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
};

const leftNodes: Node[] = [
  { id: 'evolve', label: 'EVOLVE', sub: 'PARTNER BANK', x: 120, y: 110, w: 26, h: 104 },
  { id: 'amg', label: 'AMG', sub: 'PARTNER BANK', x: 120, y: 250, w: 26, h: 124 },
  { id: 'lineage', label: 'LINEAGE', sub: 'PARTNER BANK', x: 120, y: 408, w: 26, h: 132 },
  { id: 'american', label: 'AMERICAN', sub: 'PARTNER BANK', x: 120, y: 572, w: 26, h: 86 },
];

const center: Node = { id: 'synapse', label: 'SYNAPSE', sub: 'PROPRIETARY LEDGER', x: 700, y: 196, w: 42, h: 452 };

const rightNodes: Node[] = [
  { id: 'yotta', label: 'YOTTA', sub: 'FINTECH', x: 1330, y: 176, w: 26, h: 156 },
  { id: 'juno', label: 'JUNO', sub: 'FINTECH', x: 1330, y: 392, w: 26, h: 104 },
  { id: 'other', label: 'OTHER APPS', sub: 'FINTECH', x: 1330, y: 548, w: 26, h: 92 },
];

const leftLinks: Link[] = [
  { x0: 146, y0: 160, x1: 700, y1: 246, width: 34, seed: 1 },
  { x0: 146, y0: 310, x1: 700, y1: 330, width: 42, seed: 2 },
  { x0: 146, y0: 470, x1: 700, y1: 414, width: 44, seed: 3 },
  { x0: 146, y0: 612, x1: 700, y1: 492, width: 20, seed: 4 },
];

const rightLinks: Link[] = [
  { x0: 742, y0: 246, x1: 1330, y1: 254, width: 46, right: true, seed: 5 },
  { x0: 742, y0: 380, x1: 1330, y1: 444, width: 24, right: true, seed: 6 },
  { x0: 742, y0: 486, x1: 1330, y1: 594, width: 20, right: true, seed: 7 },
];

const rightBreak = rightLinks.map((l) => {
  const t = tAtX(l.x0, l.y0, l.x1, l.y1, BREAK_X);
  const [bx, by] = pointAt(l.x0, l.y0, l.x1, l.y1, t);
  return { t, bx, by };
});

const NodeBox: React.FC<{ n: Node; frame: number; phase: number; center?: boolean }> = ({ n, frame, phase, center: isCenter }) => {
  const pulse = 0.72 + 0.28 * (0.5 + 0.5 * Math.sin((frame - phase) / 11));
  return (
    <g>
      <rect
        x={n.x - 6}
        y={n.y - 6}
        width={n.w + 12}
        height={n.h + 12}
        fill={C.amber}
        opacity={0.08 * pulse}
        style={{ filter: 'blur(8px)' }}
      />
      <rect
        x={n.x}
        y={n.y}
        width={n.w}
        height={n.h}
        fill={isCenter ? 'rgba(245,158,11,0.16)' : 'rgba(245,158,11,0.09)'}
        stroke={C.amber}
        strokeWidth={1.6}
        opacity={pulse}
      />
      <text
        x={n.x + n.w + 16}
        y={n.y + (isCenter ? n.h / 2 - 8 : n.h / 2 - 4)}
        fill={C.paper}
        stroke="rgba(0,0,0,0.86)"
        strokeWidth={6}
        paintOrder="stroke"
        fontFamily={UI}
        fontWeight={700}
        fontSize={isCenter ? 32 : 25}
        letterSpacing="0.04em"
      >
        {n.label}
      </text>
      <text
        x={n.x + n.w + 17}
        y={n.y + (isCenter ? n.h / 2 + 20 : n.h / 2 + 20)}
        fill={C.amber}
        stroke="rgba(0,0,0,0.86)"
        strokeWidth={4}
        paintOrder="stroke"
        fontFamily={MONO}
        fontSize={11}
        letterSpacing="0.18em"
      >
        {n.sub}
      </text>
    </g>
  );
};

export const SankeyScene: React.FC = () => {
  const frame = useCurrentFrame();
  const zoom = interpolate(frame, [0, 110], [1.05, 1.0], clamp);
  const build = interpolate(frame, [0, 26], [0, W], clamp);
  const breakP = interpolate(frame, [BREAK_FRAME, BREAK_FRAME + 10], [0, 1], clamp);
  const dt = Math.max(0, (frame - BREAK_FRAME) / 30);

  return (
    <AbsoluteFill style={{ backgroundColor: C.black }}>
      <Texture intensity={0.7} />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ width: W, height: H, transform: `scale(${zoom})`, transformOrigin: '50% 50%' }}>
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
            <defs>
              <clipPath id="sankey-build">
                <rect x={0} y={0} width={build} height={H} />
              </clipPath>
              <radialGradient id="break-glow">
                <stop offset="0%" stopColor={C.pureRed} stopOpacity={0.55} />
                <stop offset="100%" stopColor={C.pureRed} stopOpacity={0} />
              </radialGradient>
            </defs>

            <g opacity={0.55}>
              {Array.from({ length: 17 }).map((_, i) => (
                <line key={i} x1={0} x2={W} y1={i * 48} y2={i * 48} stroke="rgba(245,158,11,0.06)" strokeWidth={1} />
              ))}
            </g>

            <g clipPath="url(#sankey-build)">
              {leftLinks.map((l) => (
                <g key={`l-${l.seed}`}>
                  <path d={pathFor(l.x0, l.y0, l.x1, l.y1)} fill="none" stroke="rgba(245,158,11,0.24)" strokeWidth={l.width} strokeLinecap="round" />
                  <path d={pathFor(l.x0, l.y0, l.x1, l.y1)} fill="none" stroke={C.amber} strokeWidth={2.2} strokeLinecap="round" strokeDasharray="16 22" strokeDashoffset={-frame * 2.4} style={{ filter: 'drop-shadow(0 0 7px rgba(245,158,11,0.55))' }} />
                </g>
              ))}

              {rightLinks.map((l, i) => {
                const b = rightBreak[i];
                const aPath = pathFor(l.x0, l.y0, b.bx, b.by);
                const bPath = pathFor(b.bx, b.by, l.x1, l.y1);
                return (
                  <g key={`r-${l.seed}`}>
                    <path d={aPath} fill="none" stroke="rgba(245,158,11,0.24)" strokeWidth={l.width} strokeLinecap="round" />
                    <path d={aPath} fill="none" stroke={C.amber} strokeWidth={2.2} strokeLinecap="round" strokeDasharray="16 22" strokeDashoffset={-frame * 2.4} style={{ filter: 'drop-shadow(0 0 7px rgba(245,158,11,0.55))' }} />
                    <path d={bPath} fill="none" stroke="rgba(245,158,11,0.24)" strokeWidth={l.width} strokeLinecap="round" opacity={1 - breakP} />
                    <path d={bPath} fill="none" stroke={C.amber} strokeWidth={2.2} strokeLinecap="round" strokeDasharray="16 22" strokeDashoffset={-frame * 2.4} opacity={1 - breakP} />
                  </g>
                );
              })}
            </g>

            {leftNodes.map((n, i) => (
              <NodeBox key={n.id} n={n} frame={frame} phase={i * 4} />
            ))}
            <NodeBox n={center} frame={frame} phase={6} center />

            {rightNodes.map((n, i) => (
              <NodeBox key={n.id} n={n} frame={frame} phase={i * 5 + 2} />
            ))}

            {rightLinks.map((l, i) => {
              const b = rightBreak[i];
              return (
                <g key={`p-${l.seed}`}>
                  {Array.from({ length: 5 }).map((_, j) => {
                    const u0 = ((frame - 12) / 62 + j / 5 + i * 0.11) % 1;
                    const u = u0 < 0 ? u0 + 1 : u0;
                    const [px, py] = pointAt(l.x0, l.y0, l.x1, l.y1, u);
                    const past = u > b.t;
                    const scatter = past && frame >= BREAK_FRAME;
                    const sx = scatter ? b.bx + (seeded(l.seed * 31 + j) * 2 - 1) * 260 * dt : px;
                    const sy = scatter ? b.by + (seeded(l.seed * 37 + j + 9) * 2 - 1) * 210 * dt : py;
                    const edge = u < 0.06 ? u / 0.06 : u > 0.94 ? (1 - u) / 0.06 : 1;
                    const op = scatter ? Math.max(0, 1 - dt * 2.1) : Math.max(0, edge) * 0.9;
                    return (
                      <circle
                        key={j}
                        cx={sx}
                        cy={sy}
                        r={scatter ? 4.5 : 3.4}
                        fill={scatter ? C.pureRed : '#FFD48A'}
                        opacity={op}
                        style={{ filter: scatter ? 'drop-shadow(0 0 6px rgba(255,0,0,0.8))' : 'drop-shadow(0 0 5px rgba(245,158,11,0.8))' }}
                      />
                    );
                  })}
                </g>
              );
            })}

            {breakP > 0 ? (
              <g opacity={breakP}>
                <circle cx={BREAK_X} cy={400} r={170} fill="url(#break-glow)" />
                <path
                  d={`M ${BREAK_X} 210 L ${BREAK_X - 9} 300 L ${BREAK_X + 7} 380 L ${BREAK_X - 6} 470 L ${BREAK_X + 8} 560 L ${BREAK_X} 650`}
                  stroke={C.red}
                  strokeWidth={3}
                  fill="none"
                  style={{ filter: 'drop-shadow(0 0 12px rgba(220,38,38,0.9))' }}
                />
                <text x={BREAK_X + 18} y={224} fill={C.red} stroke="rgba(0,0,0,0.86)" strokeWidth={4} paintOrder="stroke" fontFamily={MONO} fontSize={12} letterSpacing="0.2em">
                  FLOW BROKEN
                </text>
              </g>
            ) : null}
          </svg>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
