import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { C, MONO, UI, clamp } from '../teaser/theme';
import { Texture } from '../teaser/Texture';
import { SankeyScene } from '../teaser/SankeyScene';
import type { GraphSpec } from './types';

const W = 1600;
const H = 760;

const Caption: React.FC<{ text?: string; color?: string }> = ({ text, color = C.cyan }) => {
  if (!text) return null;
  return (
    <div
      style={{
        position: 'absolute',
        left: 160,
        bottom: 58,
        fontFamily: MONO,
        fontSize: 16,
        letterSpacing: '0.22em',
        color,
        borderLeft: `2px solid ${color}`,
        paddingLeft: 14,
      }}
    >
      {text}
    </div>
  );
};

const Node: React.FC<{ x: number; y: number; w: number; h: number; label: string; sub?: string; dashed?: boolean; danger?: boolean; pulse?: number }> = ({
  x, y, w, h, label, sub, dashed, danger, pulse = 1,
}) => (
  <g opacity={pulse}>
    <rect
      x={x}
      y={y}
      width={w}
      height={h}
      fill={danger ? 'rgba(220,38,38,0.08)' : 'rgba(245,158,11,0.08)'}
      stroke={danger ? C.red : dashed ? 'rgba(0,255,255,0.55)' : C.amber}
      strokeWidth={1.6}
      strokeDasharray={dashed ? '7 7' : undefined}
    />
    <text
      x={x + w / 2}
      y={y + h / 2 + (sub ? -4 : 7)}
      textAnchor="middle"
      fill={C.paper}
      stroke="rgba(0,0,0,0.86)"
      strokeWidth={5}
      paintOrder="stroke"
      fontFamily={UI}
      fontWeight={700}
      fontSize={24}
      letterSpacing="0.04em"
    >
      {label}
    </text>
    {sub ? (
      <text
        x={x + w / 2}
        y={y + h / 2 + 20}
        textAnchor="middle"
        fill={danger ? C.red : C.amber}
        stroke="rgba(0,0,0,0.86)"
        strokeWidth={3}
        paintOrder="stroke"
        fontFamily={MONO}
        fontSize={10}
        letterSpacing="0.16em"
      >
        {sub}
      </text>
    ) : null}
  </g>
);

const Link: React.FC<{ x0: number; y0: number; x1: number; y1: number; progress: number; broken?: boolean; color?: string }> = ({
  x0, y0, x1, y1, progress, broken, color = C.amber,
}) => {
  const dx = (x1 - x0) * 0.5;
  const d = `M ${x0} ${y0} C ${x0 + dx} ${y0} ${x1 - dx} ${y1} ${x1} ${y1}`;
  const end = broken ? 0.62 : 1;
  return (
    <g>
      <path d={d} fill="none" stroke="rgba(245,158,11,0.16)" strokeWidth={10} strokeLinecap="round" />
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeDashoffset={-progress * 220}
        opacity={progress > 0.02 ? 0.95 : 0}
        style={{ filter: `drop-shadow(0 0 7px ${color})` }}
        pathLength={1}
        strokeDasharray={`${Math.min(1, progress) * end} 1`}
      />
    </g>
  );
};

const NumberGap: React.FC<{ spec: GraphSpec }> = ({ spec }) => {
  const frame = useCurrentFrame();
  const build = interpolate(frame, [0, 22], [0, 1], clamp);
  const gapPulse = 0.55 + 0.45 * Math.cos((2 * Math.PI * frame) / 24);
  return (
    <AbsoluteFill style={{ backgroundColor: C.black, alignItems: 'center', justifyContent: 'center' }}>
      <Texture intensity={0.6} />
      <div style={{ width: W, height: 520, position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 90px' }}>
        <div style={{ textAlign: 'left', opacity: build }}>
          <div style={{ fontFamily: MONO, fontSize: 14, letterSpacing: '0.2em', color: C.cyan, marginBottom: 10 }}>
            {spec.leftLabel}
          </div>
          <div style={{ fontFamily: UI, fontWeight: 800, fontSize: 76, color: C.cyan, letterSpacing: '-0.01em' }}>
            {spec.leftValue}
          </div>
        </div>
        <div style={{ position: 'absolute', left: '50%', top: 120, bottom: 120, width: 3, background: C.red, opacity: 0.18 }} />
        <div style={{ position: 'absolute', left: '38%', right: '38%', top: '50%', borderTop: `3px dashed ${C.red}`, opacity: 0.8 * gapPulse }} />
        <div style={{ position: 'absolute', left: '47%', top: '47%', fontFamily: MONO, fontSize: 12, letterSpacing: '0.18em', color: C.red }}>
          NO MEET
        </div>
        <div style={{ textAlign: 'right', opacity: build }}>
          <div style={{ fontFamily: MONO, fontSize: 14, letterSpacing: '0.2em', color: C.red, marginBottom: 10 }}>
            {spec.rightLabel}
          </div>
          <div style={{ fontFamily: UI, fontWeight: 800, fontSize: 68, color: C.red, letterSpacing: '-0.01em' }}>
            {spec.rightValue}
          </div>
        </div>
      </div>
      <Caption text={spec.caption} color={C.red} />
    </AbsoluteFill>
  );
};

const BlockGraph: React.FC<{ spec: GraphSpec }> = ({ spec }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [0, 28], [0, 1], clamp);
  const variant = spec.variant ?? 'synapse';
  const nodes = [];
  const links = [];
  if (variant === 'synapse') {
    const banks = ['EVOLVE', 'AMG', 'LINEAGE', 'AMERICAN'];
    banks.forEach((b, i) => nodes.push(<Node key={b} x={130} y={110 + i * 130} w={190} h={74} label={b} sub="PARTNER BANK" />));
    nodes.push(<Node key="syn" x={640} y={220} w={250} h={260} label="SYNAPSE" sub="PROPRIETARY LEDGER" />);
    nodes.push(<Node key="ledger" x={640} y={530} w={250} h={86} label="LEDGER" sub="NOT CONNECTED" dashed danger />);
    nodes.push(<Node key="yotta" x={1240} y={170} w={200} h={86} label="YOTTA" sub="FINTECH" />);
    nodes.push(<Node key="juno" x={1240} y={330} w={200} h={86} label="JUNO" sub="FINTECH" />);
    nodes.push(<Node key="other" x={1240} y={490} w={200} h={86} label="OTHER APPS" sub="FINTECH" />);
    banks.forEach((_, i) => links.push(<Link key={`l${i}`} x0={320} y0={147 + i * 130} x1={640} y1={300 + i * 26} progress={p} />));
    links.push(<Link key="r1" x0={890} y0={300} x1={1240} y1={213} progress={p} broken />);
    links.push(<Link key="r2" x0={890} y0={360} x1={1240} y1={373} progress={p} broken />);
    links.push(<Link key="r3" x0={890} y0={420} x1={1240} y1={533} progress={p} broken />);
  } else if (variant === 'charter') {
    nodes.push(<Node key="ev" x={210} y={270} w={230} h={120} label="EVOLVE" sub="CHARTER" />);
    nodes.push(<Node key="sy" x={685} y={270} w={230} h={120} label="SYNAPSE" sub="LEDGER" danger />);
    nodes.push(<Node key="yo" x={1160} y={270} w={230} h={120} label="YOTTA" sub="CUSTOMERS" />);
    links.push(<Link key="a" x0={440} y0={330} x1={685} y1={330} progress={p} broken />);
    links.push(<Link key="b" x0={915} y0={330} x1={1160} y1={330} progress={p} broken />);
  } else if (variant === 'blackbox') {
    nodes.push(<Node key="ev" x={180} y={300} w={220} h={110} label="EVOLVE" sub="DEPOSITS" />);
    nodes.push(<Node key="box" x={670} y={270} w={260} h={170} label="LEDGER" sub="BLACK BOX" dashed danger />);
    nodes.push(<Node key="yo" x={1210} y={300} w={200} h={110} label="APPS" sub="CUSTOMERS" />);
    links.push(<Link key="a" x0={400} y0={355} x1={670} y1={355} progress={p} />);
    links.push(<Link key="b" x0={930} y0={355} x1={1210} y1={355} progress={p} broken />);
  } else {
    nodes.push(<Node key="bank" x={260} y={300} w={250} h={120} label="BANK" sub="CHARTER" />);
    nodes.push(<Node key="ledger" x={1080} y={300} w={250} h={120} label="LEDGER" sub="NOT READABLE" dashed danger />);
    links.push(<Link key="a" x0={510} y0={360} x1={1080} y1={360} progress={p} broken />);
  }
  return (
    <AbsoluteFill style={{ backgroundColor: C.black, alignItems: 'center', justifyContent: 'center' }}>
      <Texture intensity={0.6} />
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        {links}
        {nodes}
      </svg>
      <Caption text={spec.caption} />
    </AbsoluteFill>
  );
};

const Timeline: React.FC<{ spec: GraphSpec }> = ({ spec }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [0, 28], [0, 1], clamp);
  const variant = spec.variant ?? 'origin';
  const labels =
    variant === 'origin'
      ? ['SYNAPSE', 'BAAS CLIENTS', 'CHAPTER 11']
      : variant === 'trustee'
        ? ['BANKRUPTCY', 'TRUSTEE', 'REPORT']
        : variant === 'gone'
          ? ['LAYOFFS', 'NO EXPERTISE', 'REPORT']
          : ['BANKRUPTCY', 'TRUSTEE', 'ESTATE SALE', '???'];
  const breakAt = variant === 'origin' ? 3 : variant === 'trustee' ? 2 : variant === 'gone' ? 3 : 3;
  const xs = labels.map((_, i) => 170 + i * (1260 / Math.max(1, labels.length - 1)));
  return (
    <AbsoluteFill style={{ backgroundColor: C.black, alignItems: 'center', justifyContent: 'center' }}>
      <Texture intensity={0.6} />
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        <line x1={170} y1={380} x2={170 + 1260 * Math.min(1, p)} y2={380} stroke="rgba(245,158,11,0.35)" strokeWidth={3} />
        {xs.map((x, i) => {
          const on = p * labels.length >= i + 1;
          const isBreak = i >= breakAt;
          const pulse = isBreak ? 0.45 + 0.55 * Math.abs(Math.sin((frame + i * 9) / 16)) : 1;
          return (
            <g key={labels[i]} opacity={on ? 1 : 0.18}>
              <circle cx={x} cy={380} r={isBreak ? 16 : 9} fill={isBreak ? 'none' : C.amber} stroke={isBreak ? C.red : C.amber} strokeWidth={2} strokeDasharray={isBreak ? '4 5' : undefined} opacity={pulse} />
              <text x={x} y={430} textAnchor="middle" fill={isBreak ? C.red : C.paper} stroke="rgba(0,0,0,0.86)" strokeWidth={5} paintOrder="stroke" fontFamily={MONO} fontSize={13} letterSpacing="0.14em">
                {labels[i]}
              </text>
            </g>
          );
        })}
      </svg>
      <Caption text={spec.caption} color={C.amber} />
    </AbsoluteFill>
  );
};

const EstateGap: React.FC<{ spec: GraphSpec }> = ({ spec }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [0, 24], [0, 1], clamp);
  const leftH = 110 * p;
  const rightH = 520 * p;
  const pulse = 0.55 + 0.45 * Math.cos((2 * Math.PI * frame) / 22);
  return (
    <AbsoluteFill style={{ backgroundColor: C.black, alignItems: 'center', justifyContent: 'center' }}>
      <Texture intensity={0.6} />
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        <line x1={160} y1={610} x2={1440} y2={610} stroke="rgba(248,250,252,0.22)" strokeWidth={2} />
        <rect x={300} y={610 - leftH} width={170} height={leftH} fill="rgba(245,158,11,0.22)" stroke={C.amber} strokeWidth={2} />
        <text x={385} y={650} textAnchor="middle" fill={C.amber} fontFamily={MONO} fontSize={13} letterSpacing="0.16em">ESTATE ASSETS</text>
        <text x={385} y={680} textAnchor="middle" fill="rgba(245,158,11,0.65)" fontFamily={MONO} fontSize={11} letterSpacing="0.14em">NO NUMBER</text>
        <rect x={1090} y={610 - rightH} width={220} height={rightH} fill="rgba(0,255,255,0.14)" stroke={C.cyan} strokeWidth={2} />
        <text x={1200} y={650} textAnchor="middle" fill={C.cyan} fontFamily={MONO} fontSize={13} letterSpacing="0.16em">REMAINING</text>
        <text x={1200} y={690} textAnchor="middle" fill={C.cyan} fontFamily={UI} fontWeight={800} fontSize={28} letterSpacing="0.02em">$265,000,000</text>
        <line x1={800} y1={250} x2={800} y2={610} stroke={C.red} strokeWidth={3} opacity={0.8 * pulse} strokeDasharray="10 10" />
        <text x={800} y={225} textAnchor="middle" fill={C.red} fontFamily={MONO} fontSize={12} letterSpacing="0.18em">THE GAP</text>
      </svg>
      <Caption text={spec.caption} color={C.red} />
    </AbsoluteFill>
  );
};

const WhoPays: React.FC<{ spec: GraphSpec; flash?: boolean }> = ({ spec, flash }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [0, flash ? 8 : 24], [0, 1], clamp);
  const pulse = 0.55 + 0.45 * Math.cos((2 * Math.PI * frame) / 20);
  const candidates = [
    { label: 'BANK', sub: 'CHARTER', x: 220, y: 170, side: 'left' as const },
    { label: 'ESTATE', sub: 'CHAPTER 11', x: 220, y: 470, side: 'left' as const },
    { label: 'APPS', sub: 'YOTTA / JUNO', x: 1180, y: 320, side: 'right' as const },
  ];
  const cx = 780;
  const cy = 380;
  const bez = (a: number, b: number, c: number, d: number, t: number) => {
    const mt = 1 - t;
    return mt * mt * mt * a + 3 * mt * mt * t * b + 3 * mt * t * t * c + t * t * t * d;
  };
  return (
    <AbsoluteFill style={{ backgroundColor: C.black, alignItems: 'center', justifyContent: 'center' }}>
      <Texture intensity={0.6} />
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        {candidates.map((c, i) => {
          const x0 = c.side === 'left' ? c.x + 210 : c.x;
          const y0 = c.y + 55;
          const dx = (cx - x0) * 0.5;
          const t = 0.58;
          const bx = bez(x0, x0 + dx, cx - dx, cx, t);
          const by = bez(y0, y0, cy, cy, t);
          const bdx = (bx - x0) * 0.5;
          const d = `M ${x0} ${y0} C ${x0 + bdx} ${y0} ${bx - bdx} ${by} ${bx} ${by}`;
          return (
            <g key={c.label}>
              <Node x={c.x} y={c.y} w={210} h={110} label={c.label} sub={c.sub} danger={c.label === 'ESTATE'} />
              <path d={d} fill="none" stroke="rgba(245,158,11,0.18)" strokeWidth={9} strokeLinecap="round" opacity={p} />
              <path d={d} fill="none" stroke={C.amber} strokeWidth={2.4} strokeLinecap="round" strokeDasharray="12 16" strokeDashoffset={-frame * 2.2} opacity={p} style={{ filter: 'drop-shadow(0 0 7px rgba(245,158,11,0.55))' }} />
              <circle cx={bx} cy={by} r={6} fill={C.red} opacity={p * pulse} style={{ filter: 'drop-shadow(0 0 8px rgba(220,38,38,0.9))' }} />
              <line x1={bx - 12} y1={by - 12} x2={bx + 12} y2={by + 12} stroke={C.red} strokeWidth={2} opacity={p * 0.8} />
              <line x1={bx - 12} y1={by + 12} x2={bx + 12} y2={by - 12} stroke={C.red} strokeWidth={2} opacity={p * 0.8} />
            </g>
          );
        })}
        <rect x={690} y={300} width={180} height={160} fill="rgba(0,0,0,0.4)" stroke={C.red} strokeWidth={2} strokeDasharray="8 8" opacity={pulse} />
        <text x={780} y={375} textAnchor="middle" fill={C.paper} stroke="rgba(0,0,0,0.86)" strokeWidth={5} paintOrder="stroke" fontFamily={UI} fontWeight={800} fontSize={24}>WHO</text>
        <text x={780} y={405} textAnchor="middle" fill={C.paper} stroke="rgba(0,0,0,0.86)" strokeWidth={5} paintOrder="stroke" fontFamily={UI} fontWeight={800} fontSize={24}>PAYS</text>
        <text x={780} y={500} textAnchor="middle" fill={C.red} fontFamily={MONO} fontSize={14} letterSpacing="0.22em">{spec.label ?? 'UNPAID'}</text>
        {Array.from({ length: 18 }).map((_, i) => {
          const t = (i / 18 + frame / 50) % 1;
          const x = 780 + Math.sin(i * 3.1) * 320 * t;
          const y = 380 + Math.cos(i * 2.7) * 220 * t;
          const op = Math.max(0, 0.55 - t);
          return <circle key={i} cx={x} cy={y} r={3} fill={C.red} opacity={op} />;
        })}
      </svg>
      <Caption text={spec.caption} color={C.red} />
    </AbsoluteFill>
  );
};

const SankeyGraph: React.FC<{ spec: GraphSpec }> = ({ spec }) => {
  return (
    <AbsoluteFill>
      <SankeyScene />
      <div style={{ position: 'absolute', left: 130, top: 100, fontFamily: MONO, fontSize: 13, letterSpacing: '0.2em', color: C.cyan }}>
        $265,000,000 REMAINING
      </div>
      <div style={{ position: 'absolute', left: 130, top: 128, fontFamily: MONO, fontSize: 13, letterSpacing: '0.2em', color: C.red }}>
        $60–90M MISSING
      </div>
      {spec.showWhoPays ? (
        <div style={{ position: 'absolute', left: 120, bottom: 120, border: `2px dashed ${C.red}`, padding: '18px 26px', fontFamily: UI, fontWeight: 800, fontSize: 28, color: C.paper }}>
          WHO PAYS
          <div style={{ fontFamily: MONO, fontSize: 12, letterSpacing: '0.2em', color: C.red, marginTop: 8 }}>UNPAID</div>
        </div>
      ) : null}
      {spec.variant === 'absence' ? (
        <div style={{ position: 'absolute', left: 130, top: 160, fontFamily: MONO, fontSize: 13, letterSpacing: '0.2em', color: C.red }}>
          OWNERSHIP: NOT RECORDED
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

export const GraphFrame: React.FC<{ spec: GraphSpec }> = ({ spec }) => {
  if (spec.kind === 'numberGap') return <NumberGap spec={spec} />;
  if (spec.kind === 'block') return <BlockGraph spec={spec} />;
  if (spec.kind === 'timeline') return <Timeline spec={spec} />;
  if (spec.kind === 'estateGap') return <EstateGap spec={spec} />;
  if (spec.kind === 'whoPays') return <WhoPays spec={spec} />;
  if (spec.kind === 'flash') return <WhoPays spec={spec} flash />;
  return <SankeyGraph spec={spec} />;
};
