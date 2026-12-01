import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { C, MONO, UI, clamp } from '../teaser/theme';
import { Texture } from '../teaser/Texture';
import type { GraphSpec } from './types';

const W = 1600;
const H = 760;

const colorOf = (name?: string): string => {
  if (name === 'red') return C.red;
  if (name === 'amber') return C.amber;
  if (name === 'cyan') return C.cyan;
  if (name === 'lime') return C.lime;
  if (name === 'paper') return C.paper;
  return C.amber;
};

const px = (pct: number) => (pct / 100) * W;
const py = (pct: number) => (pct / 100) * H;

const Caption: React.FC<{ text?: string; source?: string; color?: string }> = ({ text, source, color = C.cyan }) => {
  if (!text && !source) return null;
  return (
    <div style={{ position: 'absolute', left: 120, bottom: 52 }}>
      {text ? (
        <div style={{ borderLeft: `2px solid ${color}`, paddingLeft: 14, fontFamily: MONO, fontSize: 16, letterSpacing: '0.22em', color }}>
          {text}
        </div>
      ) : null}
      {source ? (
        <div style={{ marginTop: 10, paddingLeft: 16, fontFamily: MONO, fontSize: 11, letterSpacing: '0.18em', color: 'rgba(248,250,252,0.52)' }}>
          SOURCE / {source}
        </div>
      ) : null}
    </div>
  );
};

const SvgText: React.FC<{ x: number; y: number; children: React.ReactNode; size?: number; color?: string; anchor?: 'start' | 'middle' | 'end'; mono?: boolean; weight?: number; opacity?: number }> = ({
  x, y, children, size = 20, color = C.paper, anchor = 'middle', mono = false, weight = 700, opacity = 1,
}) => (
  <text
    x={x}
    y={y}
    textAnchor={anchor}
    fill={color}
    stroke="rgba(0,0,0,0.88)"
    strokeWidth={5}
    paintOrder="stroke"
    fontFamily={mono ? MONO : UI}
    fontWeight={weight}
    fontSize={size}
    letterSpacing={mono ? '0.12em' : '0.02em'}
    opacity={opacity}
  >
    {children}
  </text>
);

const Box: React.FC<{ x: number; y: number; w: number; h: number; label: string; sub?: string; color?: string; opacity?: number; dashed?: boolean }> = ({
  x, y, w, h, label, sub, color = C.amber, opacity = 1, dashed,
}) => (
  <g opacity={opacity}>
    <rect x={x} y={y} width={w} height={h} rx={2} fill="rgba(245,158,11,0.06)" stroke={color} strokeWidth={1.8} strokeDasharray={dashed ? '8 7' : undefined} />
    <SvgText x={x + w / 2} y={y + h / 2 + (sub ? -3 : 8)} size={24} color={C.paper}>
      {label}
    </SvgText>
    {sub ? (
      <SvgText x={x + w / 2} y={y + h / 2 + 24} size={10} color={color} mono>
        {sub}
      </SvgText>
    ) : null}
  </g>
);

const Route: React.FC<{ spec: GraphSpec; frame: number; p: number }> = ({ spec, frame, p }) => {
  const pts = spec.data?.points ?? [];
  const coords = pts.map((pt: any) => [px(pt.x), py(pt.y)]);
  const path = coords.length >= 2 ? `M ${coords[0][0]} ${coords[0][1]} C ${coords[0][0] + 260} ${coords[0][1]} ${coords[1][0] - 260} ${coords[1][1]} ${coords[1][0]} ${coords[1][1]}` : '';
  const dash = interpolate(frame, [0, 28], [0, 1], clamp);
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      {[20, 40, 60, 80].map((g) => (
        <line key={g} x1={80} y1={(g / 100) * H} x2={W - 80} y2={(g / 100) * H} stroke="rgba(248,250,252,0.045)" strokeWidth={1} />
      ))}
      {[20, 40, 60, 80].map((g) => (
        <line key={g} x1={(g / 100) * W} y1={70} x2={(g / 100) * W} y2={H - 60} stroke="rgba(248,250,252,0.045)" strokeWidth={1} />
      ))}
      {path ? (
        <>
          <path d={path} fill="none" stroke="rgba(245,158,11,0.18)" strokeWidth={22} strokeLinecap="round" />
          <path
            d={path}
            fill="none"
            stroke={colorOf(spec.data?.path)}
            strokeWidth={4}
            strokeLinecap="round"
            strokeDasharray={`${dash * 1} 1`}
            pathLength={1}
            style={{ filter: 'drop-shadow(0 0 10px rgba(245,158,11,0.7))' }}
          />
        </>
      ) : null}
      {pts.map((pt: any, i: number) => {
        const [x, y] = coords[i];
        return <Box key={i} x={x - 145} y={y - 54} w={290} h={108} label={pt.label} sub={pt.sub} color={colorOf(pt.color)} opacity={interpolate(frame, [i * 4, i * 4 + 10], [0, 1], clamp)} />;
      })}
      {spec.data?.tag ? (
        <g opacity={interpolate(frame, [16, 26], [0, 1], clamp)}>
          <rect x={px(38)} y={py(76)} width={330} height={48} fill="rgba(220,38,38,0.12)" stroke={C.red} strokeWidth={1.6} />
          <SvgText x={px(38) + 165} y={py(76) + 31} size={15} color={C.red} mono>
            {spec.data.tag}
          </SvgText>
        </g>
      ) : null}
    </svg>
  );
};

const Flow: React.FC<{ spec: GraphSpec; frame: number }> = ({ spec, frame }) => {
  const nodes = spec.data?.nodes ?? [];
  const links = spec.data?.links ?? [];
  const byId: Record<string, any> = {};
  nodes.forEach((n: any) => (byId[n.id] = n));
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      {links.map(([a, b]: [string, string], i: number) => {
        const A = byId[a];
        const B = byId[b];
        if (!A || !B) return null;
        const x0 = px(A.x) + 170;
        const y0 = py(A.y);
        const x1 = px(B.x) - 170;
        const y1 = py(B.y);
        const dx = (x1 - x0) * 0.5;
        const d = `M ${x0} ${y0} C ${x0 + dx} ${y0} ${x1 - dx} ${y1} ${x1} ${y1}`;
        const prog = interpolate(frame, [6 + i * 5, 24 + i * 5], [0, 1], clamp);
        return (
          <g key={i}>
            <path d={d} fill="none" stroke="rgba(245,158,11,0.16)" strokeWidth={18} strokeLinecap="round" />
            <path
              d={d}
              fill="none"
              stroke={colorOf(spec.data?.color)}
              strokeWidth={3.4}
              strokeLinecap="round"
              strokeDasharray={`${prog} 1`}
              pathLength={1}
              style={{ filter: 'drop-shadow(0 0 8px rgba(245,158,11,0.6))' }}
            />
            {prog > 0.55 ? (
              <circle cx={x1 - 18} cy={y1} r={6} fill={colorOf(spec.data?.color)} opacity={0.85} />
            ) : null}
          </g>
        );
      })}
      {nodes.map((n: any, i: number) => (
        <Box key={n.id} x={px(n.x) - 170} y={py(n.y) - 56} w={340} h={112} label={n.label} sub={n.sub} color={i === nodes.length - 1 ? C.cyan : C.amber} opacity={interpolate(frame, [i * 3, i * 3 + 9], [0, 1], clamp)} />
      ))}
    </svg>
  );
};

const Bars: React.FC<{ spec: GraphSpec; frame: number }> = ({ spec, frame }) => {
  const items = spec.data?.items ?? [];
  const max = spec.data?.max ?? Math.max(...items.map((i: any) => i.value), 1);
  const baseY = 610;
  const bw = items.length > 3 ? 180 : 240;
  const gap = items.length > 3 ? 120 : 200;
  const startX = W / 2 - ((items.length - 1) * (bw + gap)) / 2;
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      <line x1={160} y1={baseY} x2={W - 160} y2={baseY} stroke="rgba(248,250,252,0.22)" strokeWidth={2} />
      {items.map((it: any, i: number) => {
        const x = startX + i * (bw + gap);
        const h = interpolate(frame, [4 + i * 5, 26 + i * 5], [0, (it.value / max) * 430], clamp);
        const color = colorOf(it.color);
        return (
          <g key={i}>
            <rect x={x} y={baseY - h} width={bw} height={h} fill={color} opacity={0.16} stroke={color} strokeWidth={2} />
            <SvgText x={x + bw / 2} y={baseY - h - 18} size={38} color={color}>
              {it.display}
            </SvgText>
            <SvgText x={x + bw / 2} y={baseY + 34} size={12} color={C.paper} mono>
              {it.label}
            </SvgText>
          </g>
        );
      })}
    </svg>
  );
};

const Growth: React.FC<{ spec: GraphSpec; frame: number }> = ({ spec, frame }) => {
  const pts = spec.data?.points ?? [];
  const max = spec.data?.max ?? Math.max(...pts.map((p: any) => p.value), 1);
  const baseY = 600;
  const xs = [380, 1120];
  const p = interpolate(frame, [4, 26], [0, 1], clamp);
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      <line x1={220} y1={baseY} x2={W - 220} y2={baseY} stroke="rgba(248,250,252,0.22)" strokeWidth={2} />
      {pts.map((pt: any, i: number) => {
        const h = (pt.value / max) * 420 * p;
        const x = xs[i] - 130;
        return (
          <g key={i}>
            <rect x={x} y={baseY - h} width={260} height={h} fill="rgba(245,158,11,0.18)" stroke={C.amber} strokeWidth={2} />
            <SvgText x={x + 130} y={baseY - h - 20} size={44} color={C.amber}>
              {pt.display}
            </SvgText>
            <SvgText x={x + 130} y={baseY + 34} size={12} color={C.paper} mono>
              {pt.label}
            </SvgText>
          </g>
        );
      })}
      <path d={`M ${xs[0] + 150} ${baseY - 210} Q ${W / 2} ${baseY - 330} ${xs[1] - 150} ${baseY - 300}`} fill="none" stroke={C.amber} strokeWidth={3} strokeDasharray="10 10" opacity={p} />
      <SvgText x={W / 2} y={baseY - 350} size={13} color={C.amber} mono opacity={p}>
        TENFOLD
      </SvgText>
    </svg>
  );
};

const Timeline: React.FC<{ spec: GraphSpec; frame: number }> = ({ spec, frame }) => {
  const pts = spec.data?.points ?? [];
  const band = spec.data?.band;
  const y = 390;
  const p = interpolate(frame, [0, 30], [0, 1], clamp);
  const xOf = (v: number) => 150 + (v / 100) * 1300;
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      <line x1={150} y1={y} x2={xOf(100 * p)} y2={y} stroke="rgba(245,158,11,0.4)" strokeWidth={3} />
      {band ? (
        <g opacity={p}>
          <rect x={xOf(band.from)} y={y - 90} width={xOf(band.to) - xOf(band.from)} height={180} fill="rgba(220,38,38,0.09)" stroke={colorOf(band.color)} strokeWidth={1.5} strokeDasharray="8 8" />
          <SvgText x={(xOf(band.from) + xOf(band.to)) / 2} y={y - 112} size={15} color={colorOf(band.color)} mono>
            {band.label}
          </SvgText>
        </g>
      ) : null}
      {pts.map((pt: any, i: number) => {
        const on = p * 100 >= pt.x - 1;
        const color = pt.red ? C.red : C.amber;
        return (
          <g key={i} opacity={on ? 1 : 0.18}>
            <circle cx={xOf(pt.x)} cy={y} r={pt.red ? 17 : 10} fill={pt.red ? 'none' : color} stroke={color} strokeWidth={2} strokeDasharray={pt.red ? '4 5' : undefined} />
            <SvgText x={xOf(pt.x)} y={y + 48} size={14} color={pt.red ? C.red : C.paper} mono>
              {pt.label}
            </SvgText>
            {pt.sub ? (
              <SvgText x={xOf(pt.x)} y={y + 70} size={10} color={color} mono>
                {pt.sub}
              </SvgText>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
};

const Scale: React.FC<{ spec: GraphSpec; frame: number }> = ({ spec, frame }) => {
  const p = interpolate(frame, [4, 26], [0, 1], clamp);
  const bars = 46;
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      <g opacity={p}>
        {Array.from({ length: bars }).map((_, i) => (
          <rect key={i} x={160 + i * 16} y={170} width={9} height={420} fill="rgba(0,255,255,0.20)" />
        ))}
        <rect x={160} y={170} width={bars * 16} height={420} fill="none" stroke={C.cyan} strokeWidth={2} />
        <SvgText x={160 + (bars * 16) / 2} y={130} size={54} color={C.cyan}>
          {spec.data?.big?.display}
        </SvgText>
        <SvgText x={160 + (bars * 16) / 2} y={650} size={12} color={C.cyan} mono>
          {spec.data?.big?.label}
        </SvgText>
      </g>
      <g opacity={interpolate(frame, [14, 28], [0, 1], clamp)}>
        <rect x={160} y={690} width={Math.max(4, bars * 16 * 0.012)} height={22} fill={C.red} />
        <SvgText x={190 + bars * 16} y={707} size={30} color={C.red} anchor="start">
          {spec.data?.small?.display}
        </SvgText>
        <SvgText x={190 + bars * 16} y={732} size={10} color={C.red} anchor="start" mono>
          {spec.data?.small?.label}
        </SvgText>
      </g>
    </svg>
  );
};

const Stacked: React.FC<{ spec: GraphSpec; frame: number }> = ({ spec, frame }) => {
  const segs = spec.data?.segments ?? [];
  const total = segs.reduce((a: number, s: any) => a + s.value, 0) || 1;
  const p = interpolate(frame, [4, 28], [0, 1], clamp);
  let x = 160;
  const y = 330;
  const width = 1280;
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      <line x1={160} y1={y - 30} x2={W - 160} y2={y - 30} stroke="rgba(248,250,252,0.18)" strokeWidth={1} />
      {segs.map((s: any, i: number) => {
        const w = (s.value / total) * width * p;
        const color = colorOf(s.color);
        const el = (
          <g key={i}>
            <rect x={x} y={y} width={w} height={92} fill={color} opacity={0.18} stroke={color} strokeWidth={2} />
            <SvgText x={x + w / 2} y={y + 38} size={26} color={color}>
              {s.display}
            </SvgText>
            <SvgText x={x + w / 2} y={y + 70} size={10} color={color} mono>
              {s.label}
            </SvgText>
          </g>
        );
        x += w;
        return el;
      })}
      <SvgText x={W / 2} y={y + 170} size={62} color={C.paper}>
        {spec.data?.total}
      </SvgText>
      <SvgText x={W / 2} y={y + 202} size={12} color={C.amber} mono>
        APPROXIMATE TOTAL
      </SvgText>
    </svg>
  );
};

const Compare: React.FC<{ spec: GraphSpec; frame: number }> = ({ spec, frame }) => {
  const p = interpolate(frame, [4, 26], [0, 1], clamp);
  const left = spec.data?.left;
  const right = spec.data?.right;
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      <line x1={160} y1={620} x2={W - 160} y2={620} stroke="rgba(248,250,252,0.22)" strokeWidth={2} />
      <rect x={300} y={620 - 470 * p} width={300} height={470 * p} fill="rgba(0,255,255,0.13)" stroke={C.cyan} strokeWidth={2} />
      <SvgText x={450} y={620 - 470 * p - 22} size={48} color={C.cyan}>
        {left?.display}
      </SvgText>
      <SvgText x={450} y={660} size={12} color={C.cyan} mono>
        {left?.label}
      </SvgText>
      <rect x={1000} y={620 - 130 * p} width={300} height={130 * p} fill="rgba(220,38,38,0.16)" stroke={C.red} strokeWidth={2} />
      <SvgText x={1150} y={620 - 130 * p - 22} size={48} color={C.red}>
        {right?.display}
      </SvgText>
      <SvgText x={1150} y={660} size={12} color={C.red} mono>
        {right?.label}
      </SvgText>
      <line x1={800} y1={130} x2={800} y2={620} stroke={C.red} strokeWidth={2} strokeDasharray="10 10" opacity={0.6 * p} />
    </svg>
  );
};

const Percent: React.FC<{ spec: GraphSpec; frame: number }> = ({ spec, frame }) => {
  const p = interpolate(frame, [4, 30], [0, 1], clamp);
  const val = (spec.data?.value ?? 0) * p;
  const r = 190;
  const cx = W / 2;
  const cy = 360;
  const circ = 2 * Math.PI * r;
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(248,250,252,0.14)" strokeWidth={26} />
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke={C.amber}
        strokeWidth={26}
        strokeLinecap="round"
        strokeDasharray={`${(val / 100) * circ} ${circ}`}
        transform={`rotate(-90 ${cx} ${cy})`}
        style={{ filter: 'drop-shadow(0 0 12px rgba(245,158,11,0.7))' }}
      />
      <SvgText x={cx} y={cy + 30} size={104} color={C.amber}>
        {val.toFixed(2)}%
      </SvgText>
      <SvgText x={cx} y={cy + 84} size={12} color={C.paper} mono>
        {spec.data?.label}
      </SvgText>
    </svg>
  );
};

const Context: React.FC<{ spec: GraphSpec; frame: number }> = ({ spec, frame }) => {
  const items = spec.data?.items ?? [];
  const p = interpolate(frame, [4, 26], [0, 1], clamp);
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      <line x1={200} y1={610} x2={W - 200} y2={610} stroke="rgba(248,250,252,0.2)" strokeWidth={2} />
      {items.map((it: any, i: number) => {
        const x = 320 + i * 360;
        const h = (it.value / 100) * 400 * p;
        const color = it.highlight ? C.red : 'rgba(248,250,252,0.35)';
        return (
          <g key={i}>
            <rect x={x} y={610 - h} width={200} height={h} fill={color} opacity={it.highlight ? 0.22 : 0.08} stroke={color} strokeWidth={2} />
            <SvgText x={x + 100} y={610 - h - 20} size={it.highlight ? 34 : 18} color={color}>
              {it.display}
            </SvgText>
            <SvgText x={x + 100} y={644} size={11} color={color} mono>
              {it.label}
            </SvgText>
          </g>
        );
      })}
    </svg>
  );
};

const Checklist: React.FC<{ spec: GraphSpec; frame: number }> = ({ spec, frame }) => {
  const items = spec.data?.items ?? [];
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      {items.map((it: any, i: number) => {
        const y = 170 + i * 120;
        const on = interpolate(frame, [8 + i * 6, 16 + i * 6], [0, 1], clamp);
        return (
          <g key={i}>
            <rect x={240} y={y - 34} width={62} height={62} fill="none" stroke={C.paper} strokeWidth={2} opacity={0.5} />
            <path d={`M ${252} ${y - 2} L ${290} ${y + 18}`} stroke={C.red} strokeWidth={5} opacity={on} />
            <path d={`M ${290} ${y - 2} L ${252} ${y + 18}`} stroke={C.red} strokeWidth={5} opacity={on} />
            <SvgText x={350} y={y + 10} size={30} color={C.paper} anchor="start">
              {it.label}
            </SvgText>
            <SvgText x={1200} y={y + 10} size={12} color={C.red} anchor="end" mono opacity={on}>
              FAILED
            </SvgText>
          </g>
        );
      })}
    </svg>
  );
};

const Counter: React.FC<{ spec: GraphSpec; frame: number }> = ({ spec, frame }) => {
  const from = spec.data?.from ?? 0;
  const to = spec.data?.to ?? 0;
  const p = interpolate(frame, [4, 30], [0, 1], clamp);
  const val = Math.round(from + (to - from) * p);
  const display = to >= 1000 ? val.toLocaleString('en-US') : String(val);
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      <SvgText x={W / 2} y={370} size={190} color={to >= 1000 ? C.red : C.amber}>
        {display}
      </SvgText>
      <SvgText x={W / 2} y={440} size={16} color={C.paper} mono>
        {spec.data?.label}
      </SvgText>
      <rect x={W / 2 - 300} y={500} width={600 * p} height={6} fill={to >= 1000 ? C.red : C.amber} opacity={0.7} />
    </svg>
  );
};

const Funnel: React.FC<{ spec: GraphSpec; frame: number }> = ({ spec, frame }) => {
  const levels = spec.data?.levels ?? [];
  const p = interpolate(frame, [4, 28], [0, 1], clamp);
  const cx = W / 2;
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      {levels.map((l: any, i: number) => {
        const topW = 900 - i * 210;
        const botW = 900 - (i + 1) * 210;
        const y = 160 + i * 170;
        const h = 140;
        const color = i === 0 ? C.cyan : i === 1 ? C.red : C.amber;
        const points = `${cx - topW / 2},${y} ${cx + topW / 2},${y} ${cx + botW / 2},${y + h} ${cx - botW / 2},${y + h}`;
        return (
          <g key={i} opacity={p}>
            <polygon points={points} fill={color} opacity={0.13} stroke={color} strokeWidth={2} />
            <SvgText x={cx} y={y + 58} size={40} color={color}>
              {l.display}
            </SvgText>
            <SvgText x={cx} y={y + 92} size={11} color={C.paper} mono>
              {l.label}
            </SvgText>
          </g>
        );
      })}
    </svg>
  );
};

const Sum: React.FC<{ spec: GraphSpec; frame: number }> = ({ spec, frame }) => {
  const p = interpolate(frame, [4, 26], [0, 1], clamp);
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      <SvgText x={W / 2} y={300} size={28} color={C.paper} mono>
        {spec.data?.equation}
      </SvgText>
      <SvgText x={W / 2} y={420} size={120} color={C.amber}>
        {spec.data?.total}
      </SvgText>
      <rect x={W / 2 - 360} y={470} width={720 * p} height={4} fill={C.amber} opacity={0.8} />
      <SvgText x={W / 2} y={520} size={13} color={C.amber} mono>
        APPROXIMATE TOTAL
      </SvgText>
    </svg>
  );
};

const Clocks: React.FC<{ spec: GraphSpec; frame: number }> = ({ spec, frame }) => {
  const rows = spec.data?.rows ?? [];
  const p = interpolate(frame, [4, 26], [0, 1], clamp);
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      {rows.map((r: any, i: number) => {
        const y = 240 + i * 190;
        const x0 = 180 + (r.start / 100) * 1240;
        const x1 = 180 + (r.end / 100) * 1240;
        const color = colorOf(r.color);
        return (
          <g key={i}>
            <line x1={180} y1={y} x2={W - 180} y2={y} stroke="rgba(248,250,252,0.14)" strokeWidth={2} />
            <rect x={x0} y={y - 22} width={(x1 - x0) * p} height={44} fill={color} opacity={0.18} stroke={color} strokeWidth={2} />
            <SvgText x={180} y={y - 44} size={12} color={color} anchor="start" mono>
              {r.label}
            </SvgText>
            <SvgText x={x1 + 14} y={y + 6} size={13} color={color} anchor="start" mono>
              {r.end > 90 ? 'REMAINED' : 'ENDS'}
            </SvgText>
          </g>
        );
      })}
    </svg>
  );
};

const Tiles: React.FC<{ spec: GraphSpec; frame: number }> = ({ spec, frame }) => {
  const tiles = spec.data?.tiles ?? [];
  const cols = tiles.length > 4 ? 3 : 2;
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      {tiles.map((t: any, i: number) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const w = cols === 3 ? 420 : 520;
        const x = W / 2 + (col - (cols - 1) / 2) * (w + 46) - w / 2;
        const y = 180 + row * 230;
        const on = interpolate(frame, [4 + i * 5, 16 + i * 5], [0, 1], clamp);
        const color = i === 0 ? C.amber : i === 1 ? C.cyan : i === 2 ? C.red : C.lime;
        return (
          <g key={i} opacity={on}>
            <rect x={x} y={y} width={w} height={170} fill={color} opacity={0.08} stroke={color} strokeWidth={2} />
            <SvgText x={x + w / 2} y={y + 86} size={t.value.length > 6 ? 34 : 54} color={color}>
              {t.value}
            </SvgText>
            <SvgText x={x + w / 2} y={y + 128} size={11} color={C.paper} mono>
              {t.label}
            </SvgText>
          </g>
        );
      })}
    </svg>
  );
};

export const HsbcGraph: React.FC<{ spec: GraphSpec }> = ({ spec }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [0, 26], [0, 1], clamp);
  const body = () => {
    switch (spec.kind) {
      case 'route':
        return <Route spec={spec} frame={frame} p={p} />;
      case 'flow':
        return <Flow spec={spec} frame={frame} />;
      case 'bars':
        return <Bars spec={spec} frame={frame} />;
      case 'growth':
        return <Growth spec={spec} frame={frame} />;
      case 'timeline':
        return <Timeline spec={spec} frame={frame} />;
      case 'blocks':
        return <Flow spec={{ ...spec, data: { ...spec.data, color: 'cyan' } }} frame={frame} />;
      case 'scale':
        return <Scale spec={spec} frame={frame} />;
      case 'stacked':
        return <Stacked spec={spec} frame={frame} />;
      case 'compare':
        return <Compare spec={spec} frame={frame} />;
      case 'percent':
        return <Percent spec={spec} frame={frame} />;
      case 'context':
        return <Context spec={spec} frame={frame} />;
      case 'checklist':
        return <Checklist spec={spec} frame={frame} />;
      case 'counter':
        return <Counter spec={spec} frame={frame} />;
      case 'funnel':
        return <Funnel spec={spec} frame={frame} />;
      case 'sum':
        return <Sum spec={spec} frame={frame} />;
      case 'clocks':
        return <Clocks spec={spec} frame={frame} />;
      case 'tiles':
        return <Tiles spec={spec} frame={frame} />;
      default:
        return null;
    }
  };
  return (
    <AbsoluteFill style={{ backgroundColor: C.black, alignItems: 'center', justifyContent: 'center' }}>
      <Texture intensity={0.6} />
      {body()}
      <div
        style={{
          position: 'absolute',
          left: 90,
          right: 90,
          top: `${((frame % 75) / 75) * 100}%`,
          height: 1,
          background: 'linear-gradient(90deg, transparent, rgba(0,255,255,0.22), transparent)',
          opacity: 0.35,
        }}
      />
      <Caption text={spec.caption} source={spec.source} color={spec.kind === 'percent' || spec.kind === 'sum' ? C.amber : C.cyan} />
    </AbsoluteFill>
  );
};
