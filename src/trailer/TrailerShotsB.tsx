import React from 'react';
import { AbsoluteFill, Easing, useCurrentFrame } from 'remotion';
import {
	CornerTicks,
	GlowDefs,
	H,
	HudTag,
	Kicker,
	Micro,
	PAL,
	Panel,
	W,
	alpha,
	clamp01,
	glowId,
	iso,
	lerp,
	makeProjector,
	seeded,
	ShotShell,
	V3,
} from './kit2d';
import { TopRail } from './TrailerShotsA';

const HEAD = "'Space Grotesk','Inter',sans-serif";
const easeIn = Easing.in(Easing.cubic);
const easeInOut = Easing.inOut(Easing.cubic);

/* ================================== SHOT 7 ================================== */
const Kingfisher: React.FC = () => (
	<g>
		{/* tail */}
		<path d="M-14,-112 L-34,-186 L-2,-150 L18,-188 L22,-110 Z" fill="#0d5f72" stroke="#7fe6f5" strokeWidth="1.2" />
		{/* swept wings */}
		<path d="M-18,10 C-78,-26 -138,-88 -170,-154 C-110,-96 -56,-46 -8,6 Z" fill="#0b4e60" stroke="#59d7ea" strokeWidth="1.3" />
		<path d="M18,10 C78,-26 138,-88 170,-154 C110,-96 56,-46 8,6 Z" fill="#0b4e60" stroke="#59d7ea" strokeWidth="1.3" />
		<path d="M-34,22 C-90,-6 -128,-46 -152,-92" fill="none" stroke="#2aa8bd" strokeWidth="1" opacity="0.7" />
		<path d="M34,22 C90,-6 128,-46 152,-92" fill="none" stroke="#2aa8bd" strokeWidth="1" opacity="0.7" />
		<path d="M-52,2 C-96,-22 -118,-50 -132,-78" fill="none" stroke="#2aa8bd" strokeWidth="1" opacity="0.5" />
		<path d="M52,2 C96,-22 118,-50 132,-78" fill="none" stroke="#2aa8bd" strokeWidth="1" opacity="0.5" />
		{/* body */}
		<path d="M-4,-118 C38,-96 46,-18 30,42 C20,88 -18,92 -28,44 C-44,-18 -36,-96 -4,-118 Z" fill="#1a93a8" stroke="#8ff0ff" strokeWidth="2.2" />
		{/* chest */}
		<path d="M-4,8 C20,20 24,62 12,90 C4,106 -10,102 -16,86 C-28,58 -22,22 -4,8 Z" fill="#FB923C" opacity="0.95" />
		{/* throat */}
		<path d="M-14,52 C-4,60 4,60 14,52 L10,70 C0,76 -8,76 -12,70 Z" fill="#F8FAFC" opacity="0.8" />
		{/* head */}
		<circle cx="0" cy="72" r="31" fill="#1a93a8" stroke="#8ff0ff" strokeWidth="2" />
		{/* crest */}
		<path d="M-22,52 C-12,38 12,38 22,52 L16,62 C6,52 -6,52 -16,62 Z" fill="#0d5f72" />
		{/* beak */}
		<path d="M-9,96 L9,96 L3,214 L-2,214 Z" fill="#0a2a33" stroke="#8ff0ff" strokeWidth="1.1" />
		<line x1="0" y1="100" x2="1" y2="208" stroke="#8ff0ff" strokeWidth="0.8" opacity="0.5" />
		{/* eye */}
		<circle cx="12" cy="67" r="6" fill="#ffffff" />
		<circle cx="13" cy="67" r="2.4" fill="#04121a" />
	</g>
);

export const Shot7: React.FC = () => {
	const frame = useCurrentFrame();
	const dive = clamp01(frame / 40);
	const pen = clamp01((frame - 24) / 16);
	const bx = lerp(1420, 980, clamp01(frame / 46));
	const by = lerp(100, 860, dive);
	const angle = lerp(-12, 64, clamp01(frame / 40));
	const scale = lerp(1.35, 0.95, clamp01(frame / 54));
	const surfaceY = 660;
	const gapX = bx;
	const gapW = 4 + pen * 92;
	const ripple = Array.from({ length: 3 }, (_, i) => {
		const t = clamp01((frame - 26 - i * 5) / 28);
		return { rx: 14 + t * (180 + i * 46), op: t > 0 ? (1 - t) * 0.6 : 0 };
	});
	const depthMark = 800;
	return (
		<ShotShell>
			<svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0 }}>
				<GlowDefs prefix="s7" bloom={5} />
				<defs>
					<linearGradient id="s7-sky" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0%" stopColor="#03060d" />
						<stop offset="64%" stopColor="#071a26" />
						<stop offset="100%" stopColor="#0a2c3a" />
					</linearGradient>
					<linearGradient id="s7-water" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0%" stopColor="#0b2b3b" />
						<stop offset="100%" stopColor="#02060c" />
					</linearGradient>
					<mask id="s7-gap">
						<rect x="0" y="630" width={W} height="450" fill="#ffffff" />
						<polygon
							points={`${gapX - gapW},${surfaceY} ${gapX + gapW},${surfaceY} ${gapX + gapW * 2.1},${surfaceY + 330} ${gapX - gapW * 2.1},${surfaceY + 330}`}
							fill="#000000"
						/>
					</mask>
				</defs>
				<rect width={W} height={H} fill="url(#s7-sky)" />
				<circle cx={1160} cy={230} r={520} fill={glowId('s7', 'cyan')} opacity={0.18} style={{ mixBlendMode: 'screen' }} />
				<rect x="0" y={surfaceY} width={W} height={H - surfaceY} fill="url(#s7-water)" />
				<g stroke="rgba(0,255,255,0.1)" strokeWidth={1}>
					{[0.18, 0.36, 0.54, 0.72, 0.9].map((t, i) => {
						const y = surfaceY + t * (H - surfaceY);
						return <line key={i} x1={0} y1={y} x2={W} y2={y} opacity={0.6 - t * 0.5} />;
					})}
				</g>
				{/* dark parting wedge */}
				<polygon
					points={`${gapX - gapW},${surfaceY} ${gapX + gapW},${surfaceY} ${gapX + gapW * 2.1},${surfaceY + 330} ${gapX - gapW * 2.1},${surfaceY + 330}`}
					fill="#020810"
					opacity={0.92}
				/>
				<g mask="url(#s7-gap)">
					<rect x="0" y={surfaceY - 12} width={W} height={26} fill="rgba(0,255,255,0.12)" />
					<line x1="0" y1={surfaceY} x2={W} y2={surfaceY} stroke={PAL.cyan} strokeWidth={2.4} opacity={0.75} filter="url(#s7-bloom)" />
					<line x1="0" y1={surfaceY + 9} x2={W} y2={surfaceY + 9} stroke={PAL.white} strokeWidth={1} opacity={0.35} />
				</g>
				<g fill="none" stroke={PAL.cyan}>
					<path d={`M${gapX - gapW},${surfaceY} L${gapX - gapW * 1.5},${surfaceY + 90}`} strokeWidth={1.4} opacity={0.35} />
					<path d={`M${gapX + gapW},${surfaceY} L${gapX + gapW * 1.5},${surfaceY + 90}`} strokeWidth={1.4} opacity={0.35} />
					<path d={`M${gapX - gapW},${surfaceY} L${gapX - gapW - 34},${surfaceY - 8}`} strokeWidth={1.4} opacity={0.5} />
					<path d={`M${gapX + gapW},${surfaceY} L${gapX + gapW + 34},${surfaceY - 8}`} strokeWidth={1.4} opacity={0.5} />
					{ripple.map((r, i) => (
						<ellipse key={i} cx={gapX} cy={surfaceY} rx={r.rx} ry={r.rx * 0.16} strokeWidth={1.8} opacity={r.op} />
					))}
				</g>
				{/* bird */}
				<circle cx={bx} cy={by} r={210} fill={glowId('s7', 'cyan')} opacity={0.25} style={{ mixBlendMode: 'screen' }} />
				<g transform={`translate(${bx} ${by}) rotate(${angle}) scale(${scale})`}>
					<Kingfisher />
				</g>
				<rect x="0" y={surfaceY} width={W} height={H - surfaceY} fill="rgba(2,14,22,0.3)" />
				{/* depth ruler */}
				<g stroke="rgba(0,255,255,0.25)" strokeWidth={1}>
					<line x1={1680} y1={250} x2={1680} y2={1000} />
					{Array.from({ length: 9 }, (_, i) => {
						const y = 300 + i * 80;
						return <line key={i} x1={1670} y1={y} x2={1696} y2={y} />;
					})}
				</g>
				<g stroke={PAL.amber} strokeWidth={2}>
					<line x1={1662} y1={depthMark} x2={1712} y2={depthMark} />
				</g>
				<circle cx={gapX} cy={depthMark} r={3} fill={PAL.amber} />
			</svg>

			<TopRail code="S07 / DIVE PROFILE" right="15 M" />
			<div style={{ position: 'absolute', left: 60, top: 130 }}>
				<Kicker color={PAL.faint}>KINGFISHER / ENTRY</Kicker>
				<div style={{ fontFamily: HEAD, fontWeight: 700, fontSize: 48, color: PAL.white, marginTop: 6, letterSpacing: '0.02em' }}>
					NO SPLASH
				</div>
				<Micro size={10} color={PAL.cyan} style={{ display: 'block', marginTop: 6 }}>SURFACE TENSION / WATER PARTS</Micro>
			</div>
			<Panel style={{ right: 54, top: 460, width: 300, padding: '14px 18px' }}>
				<div style={{ display: 'flex', justifyContent: 'space-between' }}>
					<Kicker color={PAL.dim}>DEPTH</Kicker>
					<Micro color={PAL.amber}>15.0 M</Micro>
				</div>
				<div style={{ marginTop: 10, height: 6, background: 'rgba(251,146,60,0.12)' }}>
					<div style={{ width: `${38 + pen * 50}%`, height: '100%', background: PAL.amber, boxShadow: `0 0 12px ${PAL.amber}` }} />
				</div>
				<Micro size={9} color={PAL.faint} style={{ display: 'block', marginTop: 10 }}>DIVE ANGLE 64° / VELOCITY 28 M/S</Micro>
			</Panel>
			<path d={`M${gapX + 50},${surfaceY + 10} L${gapX + 190},${surfaceY - 24}`} stroke="rgba(0,255,255,0.45)" strokeWidth={1} fill="none" />
			<HudTag label="ENTRY POINT" value="15 M" style={{ left: gapX + 200, top: surfaceY - 70 }} />
		</ShotShell>
	);
};

/* ================================== SHOT 8 ================================== */
export const Shot8: React.FC = () => {
	const frame = useCurrentFrame();
	const p = clamp01(frame / 65);
	const front = 1560 - easeIn(p) * 1780;
	const amp = 82 * easeIn(p);
	const cy = 560;
	const top: Array<[number, number]> = [];
	const bottom: Array<[number, number]> = [];
	const seamX = [-160, 120, 400, 700, 1000, 1300, 1560];
	for (let x = -220; x <= 1600; x += 22) {
		const u = clamp01((x + 200) / 1800);
		const h = 26 + Math.pow(1 - u, 1.75) * 330;
		const env = Math.exp(-Math.pow((x - front) / 210, 2));
		const buckle = amp * env * (0.55 + 0.45 * Math.sin((x - front) / 46));
		top.push([x, cy - h + buckle]);
		bottom.push([x, cy + h - buckle * 0.8]);
	}
	const poly = [...top, ...bottom.slice().reverse()].map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
	const topPath = top.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
	const bottomPath = bottom.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
	const waveX = front;
	const waveY = cy;
	const cracks = Array.from({ length: 7 }, (_, i) => {
		const baseX = clamp01(easeIn(p) * 1.2 - i * 0.07);
		const x0 = 360 + seeded(i) * 1160;
		const y0 = cy - 160 + seeded(i + 3) * 320;
		const a = -0.7 + seeded(i + 6) * 1.4;
		const len = (60 + seeded(i + 9) * 220) * baseX;
		return {
			d: `M${x0},${y0} L${x0 + Math.cos(a) * len},${y0 + Math.sin(a) * len} L${x0 + Math.cos(a + 0.6) * len * 1.3},${y0 + Math.sin(a + 0.6) * len * 1.3}`,
			op: baseX * 0.9,
		};
	});
	const seams = seamX.map((x) => {
		const u = clamp01((x + 200) / 1800);
		const h = 26 + Math.pow(1 - u, 1.75) * 330;
		const env = Math.exp(-Math.pow((x - front) / 210, 2));
		const buckle = amp * env * (0.55 + 0.45 * Math.sin((x - front) / 46));
		return { x, y0: cy - h + buckle, y1: cy + h - buckle * 0.8 };
	});
	const shake = p > 0.7 ? (p - 0.7) * 8 : 0;
	const sx = Math.sin(frame * 2.7) * shake;
	const sy = Math.cos(frame * 2.1) * shake * 0.6;

	return (
		<ShotShell>
			<AbsoluteFill style={{ transform: `translate(${sx.toFixed(2)}px, ${sy.toFixed(2)}px)` }}>
				<svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0 }}>
					<GlowDefs prefix="s8" bloom={6} />
					<defs>
						<linearGradient id="s8-metal" x1="0" y1="0" x2="0" y2="1">
							<stop offset="0%" stopColor="#1b3348" />
							<stop offset="42%" stopColor="#0b1826" />
							<stop offset="100%" stopColor="#03070d" />
						</linearGradient>
					</defs>
					<rect width={W} height={H} fill="#04070d" />
					<circle cx={waveX} cy={waveY} r={520} fill={glowId('s8', 'mag')} opacity={0.12 + p * 0.2} style={{ mixBlendMode: 'screen' }} />
					<g stroke={PAL.cyan} fill="none">
						{Array.from({ length: 18 }, (_, i) => {
							const y = 120 + i * 48;
							const x1 = 0 - seeded(i) * 200;
							return <line key={i} x1={x1} y1={y} x2={x1 + 520 + p * 380} y2={y - 40} strokeWidth={1} opacity={0.05 + seeded(i + 3) * 0.05} />;
						})}
					</g>
					<polygon points={poly} fill="url(#s8-metal)" stroke={PAL.cyan} strokeOpacity={0.4} strokeWidth={1.4} />
					<path d={topPath} fill="none" stroke={PAL.cyan} strokeWidth={2.4} opacity={0.7} filter="url(#s8-bloom)" />
					<path d={bottomPath} fill="none" stroke={PAL.cyan} strokeWidth={1.4} opacity={0.35} />
					<g stroke="rgba(0,255,255,0.18)" fill="none">
						{seams.map((s, i) => (
							<line key={i} x1={s.x} y1={s.y0} x2={s.x} y2={s.y1} strokeWidth={1} />
						))}
					</g>
					<g fill="none">
						{cracks.map((c, i) => (
							<path key={i} d={c.d} stroke={i % 2 ? PAL.red : PAL.amber} strokeWidth={2} opacity={c.op} filter="url(#s8-bloom)" />
						))}
					</g>
					<circle cx={front} cy={cy} r={180} fill={glowId('s8', 'red')} opacity={0.2 + p * 0.3} style={{ mixBlendMode: 'screen' }} />
					<line x1={front} y1={cy - 250} x2={front} y2={cy + 250} stroke={PAL.red} strokeWidth={1.2} opacity={0.35} strokeDasharray="4 6" />
				</svg>

				<TopRail code="S08 / SKIN DEFORMATION" right="22 M" color={PAL.red} />
				<Panel style={{ left: 48, top: 110, width: 340, padding: '14px 18px', borderColor: 'rgba(255,0,0,0.35)' }}>
					<Kicker color={PAL.red}>STRUCTURAL FAILURE</Kicker>
					<div style={{ fontFamily: HEAD, fontWeight: 700, fontSize: 26, color: PAL.white, marginTop: 6 }}>SKIN DEFORMATION</div>
					<div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12 }}>
						<Micro size={9} color={PAL.faint}>STRAIN</Micro>
						<Micro size={10} color={PAL.red}>{(p * 18.6).toFixed(1)}%</Micro>
					</div>
					<div style={{ marginTop: 6, height: 5, background: 'rgba(255,0,0,0.12)' }}>
						<div style={{ width: `${p * 88}%`, height: '100%', background: PAL.red, boxShadow: `0 0 10px ${PAL.red}` }} />
					</div>
				</Panel>
				<HudTag label="DEFORMATION FRONT" value={`${(p * 22).toFixed(1)} M`} color={PAL.amber} style={{ left: front + 60, top: 210 }} />
				<div style={{ position: 'absolute', right: 54, bottom: 44, textAlign: 'right' }}>
					<Kicker color={PAL.faint}>ALFA-X / NOSE</Kicker>
					<Micro size={11} color={PAL.dim} style={{ display: 'block', marginTop: 4 }}>PAINT FAILURE / PANEL 06</Micro>
				</div>
			</AbsoluteFill>
		</ShotShell>
	);
};

/* ================================== SHOT 9 ================================== */
export const Shot9: React.FC = () => {
	const frame = useCurrentFrame();
	const zoom = 1 + 0.03 * easeInOut(clamp01(frame / 53));
	const flicker = Math.sin(frame * 0.8) > 0.88 ? 0.4 : 1;
	const VPX = 1010;
	const VPY = 500;
	const near = { l: 80, r: 1840, t: 104, b: 1000 };
	const far = { l: 836, r: 1184, t: 438, b: 646 };
	const L = (a: number, b: number, t: number) => a + (b - a) * t;
	const wallPoint = (side: 'left' | 'right', u: number, v: number): [number, number] => {
		const xNear = side === 'left' ? near.l : near.r;
		const xFar = side === 'left' ? far.l : far.r;
		const x = L(xNear, xFar, u);
		const top = L(near.t, far.t, u);
		const bot = L(near.b, far.b, u);
		return [x, L(bot, top, v)];
	};
	const windows = (side: 'left' | 'right') =>
		Array.from({ length: 5 }, (_, i) => {
			const u0 = i / 5 + 0.035;
			const u1 = (i + 1) / 5 - 0.035;
			const p = (u: number, v: number) => wallPoint(side, u, v);
			const pts = [p(u0, 0.64), p(u1, 0.64), p(u1, 0.38), p(u0, 0.38)].map((q) => q.join(',')).join(' ');
			return <polygon key={`${side}-${i}`} points={pts} fill="rgba(0,255,255,0.2)" stroke="rgba(0,255,255,0.55)" strokeWidth={1.1} />;
		});
	const ceilStrips = [0.32, 0.5, 0.68].map((frac, i) => {
		const x0 = L(near.l, near.r, frac);
		const x1 = L(far.l, far.r, frac);
		return (
			<line
				key={i}
				x1={x0}
				y1={near.t + 6}
				x2={x1}
				y2={far.t + 4}
				stroke={PAL.cyan}
				strokeWidth={i === 1 ? 3 : 1.6}
			 opacity={(i === 1 ? 0.6 : 0.35) * flicker}
				filter={i === 1 ? 'url(#s9-bloom)' : undefined}
			/>
		);
	});
	const floorLines = [0.2, 0.35, 0.5, 0.65, 0.8].map((frac, i) => {
		const x0 = L(near.l, near.r, frac);
		const x1 = L(far.l, far.r, frac);
		return <line key={i} x1={x0} y1={near.b} x2={x1} y2={far.b} stroke={PAL.cyan} strokeWidth={1} opacity={frac === 0.5 ? 0.2 : 0.07} />;
	});
	const floorSeams = [0.18, 0.36, 0.54, 0.72, 0.9].map((u, i) => {
		const xl = L(near.l, far.l, u);
		const xr = L(near.r, far.r, u);
		const y = L(near.b, far.b, u);
		return <line key={i} x1={xl} y1={y} x2={xr} y2={y} stroke={PAL.cyan} strokeWidth={0.8} opacity={0.05} />;
	});
	const seatRows = Array.from({ length: 3 }, (_, r) => {
		const y = 566 + r * 24;
		const half = 118 + r * 44;
		const sw = 30 + r * 8;
		const sh = 44 + r * 10;
		return Array.from({ length: 4 }, (_, k) => {
			const x = VPX - half + k * ((half * 2) / 3);
			return (
				<g key={`${r}-${k}`}>
					<rect x={x - sw / 2} y={y} width={sw} height={sh} rx={4} fill="#0b1a26" stroke="rgba(251,146,60,0.55)" strokeWidth={1.2} />
					<rect x={x - sw / 2} y={y} width={sw} height={7} rx={3} fill={PAL.amber} opacity={0.5} />
					<rect x={x - sw / 2 + 3} y={y + 9} width={sw - 6} height={sh - 16} fill="rgba(0,255,255,0.05)" />
				</g>
			);
		});
	});
	return (
		<ShotShell>
			<AbsoluteFill style={{ transform: `translate(960px, 540px) scale(${zoom.toFixed(4)}) translate(-960px, -540px)` }}>
				<svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0 }}>
					<GlowDefs prefix="s9" bloom={5} />
					<defs>
						<linearGradient id="s9-floor" x1="0" y1="0" x2="0" y2="1">
							<stop offset="0%" stopColor="#0e2b3e" />
							<stop offset="60%" stopColor="#081b2a" />
							<stop offset="100%" stopColor="#040b12" />
						</linearGradient>
						<linearGradient id="s9-ceil" x1="0" y1="0" x2="0" y2="1">
							<stop offset="0%" stopColor="#050c15" />
							<stop offset="100%" stopColor="#0b1f2f" />
						</linearGradient>
					</defs>
					<rect width={W} height={H} fill="#04070d" />
					<circle cx={VPX} cy={VPY} r={420} fill={glowId('s9', 'cyan')} opacity={0.12} style={{ mixBlendMode: 'screen' }} />
					{/* floor / ceiling / walls */}
					<polygon points={`${near.l},${near.b} ${near.r},${near.b} ${far.r},${far.b} ${far.l},${far.b}`} fill="url(#s9-floor)" />
					<polygon points={`${near.l},${near.t} ${near.r},${near.t} ${far.r},${far.t} ${far.l},${far.t}`} fill="url(#s9-ceil)" />
					<polygon points={`${near.l},${near.t} ${far.l},${far.t} ${far.l},${far.b} ${near.l},${near.b}`} fill="#06121d" />
					<polygon points={`${near.r},${near.t} ${far.r},${far.t} ${far.r},${far.b} ${near.r},${near.b}`} fill="#071521" />
					<g>{windows('left')}{windows('right')}</g>
					<g stroke="rgba(0,255,255,0.18)" fill="none" strokeWidth={1}>
						<line x1={near.l} y1={near.t} x2={far.l} y2={far.t} />
						<line x1={near.l} y1={near.b} x2={far.l} y2={far.b} />
						<line x1={near.r} y1={near.t} x2={far.r} y2={far.t} />
						<line x1={near.r} y1={near.b} x2={far.r} y2={far.b} />
						<line x1={far.l} y1={far.t} x2={far.r} y2={far.t} />
						<line x1={far.l} y1={far.b} x2={far.r} y2={far.b} />
						{[0.25, 0.5, 0.75].map((u, i) => {
							const a = wallPoint('left', u, 0);
							const b = wallPoint('left', u, 1);
							const c = wallPoint('right', u, 0);
							const d = wallPoint('right', u, 1);
							return (
								<g key={i}>
									<line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} opacity={0.55} />
									<line x1={c[0]} y1={c[1]} x2={d[0]} y2={d[1]} opacity={0.55} />
								</g>
							);
						})}
					</g>
					<ellipse cx={VPX} cy={720} rx={520} ry={180} fill={glowId('s9', 'cyan')} opacity={0.08} style={{ mixBlendMode: 'screen' }} />
					<g>{floorLines}{floorSeams}</g>
					{/* far wall + door */}
					<polygon points={`${far.l},${far.t} ${far.r},${far.t} ${far.r},${far.b} ${far.l},${far.b}`} fill="#03070d" stroke="rgba(0,255,255,0.2)" strokeWidth={1} />
					<rect x={VPX - 62} y={far.t + 44} width={124} height={far.b - far.t - 72} fill="rgba(0,255,255,0.13)" stroke={PAL.cyan} strokeWidth={1.2} />
					<line x1={VPX - 62} y1={far.t + 44} x2={VPX + 62} y2={far.b - 28} stroke="rgba(0,255,255,0.25)" strokeWidth={1} />
					{/* seats */}
					{seatRows}
					<g>{ceilStrips}</g>
					{/* aisle */}
					<line x1={VPX} y1={near.b} x2={VPX} y2={far.b} stroke={PAL.cyan} strokeWidth={1} strokeDasharray="10 14" opacity={0.18} />
					<circle cx={VPX} cy={600} r={230} fill={glowId('s9', 'cyan')} opacity={0.1} style={{ mixBlendMode: 'screen' }} />
				</svg>

				<TopRail code="S09 / CABIN ALFA-X" right="EMPTY" />
				<div style={{ position: 'absolute', left: 60, top: 130 }}>
					<Kicker color={PAL.faint}>INTERIOR / CAR 04</Kicker>
					<div style={{ fontFamily: HEAD, fontWeight: 700, fontSize: 44, color: PAL.white, marginTop: 4 }}>THREE ROWS</div>
				</div>
				<Panel style={{ right: 56, bottom: 54, width: 300, padding: '14px 18px' }}>
					<div style={{ display: 'flex', justifyContent: 'space-between' }}>
						<Kicker color={PAL.dim}>OCCUPANCY</Kicker>
						<Micro color={PAL.cyan}>0</Micro>
					</div>
					<div style={{ fontFamily: HEAD, fontWeight: 700, fontSize: 30, color: PAL.cyan, marginTop: 4 }}>EMPTY</div>
					<Micro size={9} color={PAL.faint} style={{ display: 'block', marginTop: 8 }}>SEATS 03 / CARGO 0 / CREW 0</Micro>
					<CornerTicks color="rgba(0,255,255,0.28)" />
				</Panel>
				<HudTag label="SEATS" value="03 ROWS" style={{ left: VPX + 190, top: 660 }} />
				<path d={`M${VPX + 120},660 L${VPX + 60},620 L${VPX + 26},610`} stroke="rgba(0,255,255,0.45)" strokeWidth={1} fill="none" />
			</AbsoluteFill>
		</ShotShell>
	);
};

/* ================================== SHOT 10 ================================== */
const P10 = iso(1320, 300, 30);
const isoPoly10 = (pts: Array<[number, number, number]>) => pts.map(([x, y, z]) => P10(x, y, z).join(',')).join(' ');

const House: React.FC<{ x: number; z: number; w: number; d: number; h: number; accent?: string }> = ({ x, z, w, d, h, accent = PAL.cyan }) => {
	const top = isoPoly10([[x, h, z], [x + w, h, z], [x + w, h, z + d], [x, h, z + d]]);
	const right = isoPoly10([[x + w, 0, z], [x + w, h, z], [x + w, h, z + d], [x + w, 0, z + d]]);
	const left = isoPoly10([[x, 0, z + d], [x, h, z + d], [x + w, h, z + d], [x + w, 0, z + d]]);
	const roof = h + 1.4;
	const roofFront = isoPoly10([[x, h, z + d], [x + w, h, z + d], [x + w, roof, z + d / 2], [x, roof, z + d / 2]]);
	const roofBack = isoPoly10([[x, h, z], [x + w, h, z], [x + w, roof, z + d / 2], [x, roof, z + d / 2]]);
	const win1 = isoPoly10([[x + w + 0.01, 1.05, z + 0.9], [x + w + 0.01, 2.1, z + 0.9], [x + w + 0.01, 2.1, z + 2.2], [x + w + 0.01, 1.05, z + 2.2]]);
	const win2 = isoPoly10([[x + 1.0, 1.05, z + d + 0.01], [x + 2.0, 1.05, z + d + 0.01], [x + 2.0, 2.1, z + d + 0.01], [x + 1.0, 2.1, z + d + 0.01]]);
	return (
		<g>
			<polygon points={left} fill="#0a1724" stroke="rgba(0,255,255,0.2)" strokeWidth={1.2} />
			<polygon points={right} fill="#081420" stroke="rgba(0,255,255,0.22)" strokeWidth={1.2} />
			<polygon points={top} fill="#0e2130" stroke="rgba(0,255,255,0.22)" strokeWidth={1.2} />
			<polygon points={roofBack} fill="#0b1a28" stroke="rgba(0,255,255,0.24)" strokeWidth={1.1} />
			<polygon points={roofFront} fill="#143246" stroke="rgba(0,255,255,0.32)" strokeWidth={1.2} />
			<polygon points={win1} fill={alpha(accent, 0.42)} stroke={accent} strokeWidth={1.3} style={{ filter: 'drop-shadow(0 0 6px rgba(0,255,255,0.35))' }} />
			<polygon points={win2} fill={alpha(accent, 0.38)} stroke={accent} strokeWidth={1.3} />
		</g>
	);
};

export const Shot10: React.FC = () => {
	const frame = useCurrentFrame();
	const drift = -12 * clamp01(frame / 65);
	const pulse = 0.5 + 0.22 * Math.sin(frame / 9);
	const jitter = Math.sin(frame * 7.1) * 2.1;
	const houses = [
		{ x: -8, z: 24, w: 5.2, d: 4.0, h: 3.2 },
		{ x: -2, z: 18, w: 4.4, d: 3.6, h: 2.8 },
		{ x: 5, z: 21, w: 5.0, d: 4.2, h: 3.4 },
		{ x: 2, z: 27, w: 4.4, d: 3.4, h: 2.7 },
		{ x: 10, z: 20, w: 4.6, d: 3.8, h: 3.0 },
		{ x: 16, z: 24, w: 4.2, d: 3.2, h: 2.6 },
		{ x: 9, z: 30, w: 4.6, d: 3.6, h: 2.8 },
	];
	const portal = { x: 1300, y: 300 };
	const winCenter = P10(11.5, 1.6, 23.81);
	const poleWorld = [
		{ x: -6, z: 29 },
		{ x: 6, z: 27 },
		{ x: 16, z: 25 },
	];
	const poles = poleWorld.map((p) => {
		const g = P10(p.x, 0, p.z);
		return { x: g[0], y: g[1] };
	});
	const ground = isoPoly10([[-14, 0, 12], [30, 0, 12], [30, 0, 34], [-14, 0, 34]]);
	const road = isoPoly10([[2, 0.02, 26.5], [26, 0.02, 26.5], [26, 0.02, 28.5], [2, 0.02, 28.5]]);
	return (
		<ShotShell>
			<AbsoluteFill style={{ transform: `translate(${drift.toFixed(2)}px, 0px)` }}>
				<svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0 }}>
					<GlowDefs prefix="s10" bloom={6} />
					<defs>
						<linearGradient id="s10-sky" x1="0" y1="0" x2="0" y2="1">
							<stop offset="0%" stopColor="#03060d" />
							<stop offset="65%" stopColor="#07141f" />
							<stop offset="100%" stopColor="#0a1c28" />
						</linearGradient>
					</defs>
					<rect width={W} height={H} fill="url(#s10-sky)" />
					<circle cx={portal.x} cy={portal.y} r={520} fill={glowId('s10', 'mag')} opacity={0.24 + pulse * 0.18} style={{ mixBlendMode: 'screen' }} />
					{/* distant ridge */}
					<polygon
						points="0,470 120,300 270,380 430,220 610,350 780,250 950,380 1120,260 1300,370 1480,240 1660,350 1820,280 1920,330 1920,620 0,620"
						fill="#07131e"
						stroke="rgba(0,255,255,0.2)"
						strokeWidth={1.3}
					/>
					<polygon
						points="0,560 220,470 430,540 640,440 880,540 1120,460 1360,540 1600,470 1920,540 1920,700 0,700"
						fill="#081723"
						stroke="rgba(0,255,255,0.1)"
						strokeWidth={1}
					/>
					{/* portal */}
					<ellipse cx={portal.x} cy={portal.y} rx={78} ry={92} fill="none" stroke={PAL.mag} strokeWidth={3} opacity={pulse} filter="url(#s10-bloom)" />
					<ellipse cx={portal.x} cy={portal.y} rx={42} ry={54} fill={alpha(PAL.mag, 0.28)} />
					<ellipse cx={portal.x} cy={portal.y} rx={160} ry={160} fill="none" stroke={PAL.cyan} strokeWidth={1} opacity={0.16 + pulse * 0.1} />
					{/* beam / hum */}
					<polygon points={`${portal.x - 30},${portal.y + 60} ${portal.x + 30},${portal.y + 60} ${portal.x + 260},900 ${portal.x - 260},900`} fill={alpha(PAL.cyan, 0.035)} />
					{/* ground */}
					<polygon points={ground} fill="#050c15" />
					<polygon points={road} fill="#0a1826" stroke="rgba(0,255,255,0.16)" strokeWidth={1} />
					<g stroke={PAL.cyan} fill="none">
						{Array.from({ length: 16 }, (_, i) => {
							const x = -10 + i * 2.8;
							return <line key={`gx-${i}`} x1={P10(x, 0.01, 12)[0]} y1={P10(x, 0.01, 12)[1]} x2={P10(x, 0.01, 34)[0]} y2={P10(x, 0.01, 34)[1]} strokeWidth={0.8} opacity={0.05} />;
						})}
						{Array.from({ length: 9 }, (_, i) => {
							const z = 13 + i * 2.8;
							return <line key={`gz-${i}`} x1={P10(-14, 0.01, z)[0]} y1={P10(-14, 0.01, z)[1]} x2={P10(30, 0.01, z)[0]} y2={P10(30, 0.01, z)[1]} strokeWidth={0.8} opacity={0.05} />;
						})}
					</g>
					{houses.map((h, i) => (
						<House key={i} {...h} accent={i % 3 === 1 ? PAL.amber : PAL.cyan} />
					))}
					{/* trembling window on house {x:10,z:20} */}
					<g transform={`translate(${jitter.toFixed(2)}, 0)`}>
						<polygon points={isoPoly10([[10.6, 1.05, 23.82], [12.6, 1.05, 23.82], [12.6, 2.1, 23.82], [10.6, 2.1, 23.82]])} fill="rgba(0,255,255,0.4)" stroke={PAL.cyan} strokeWidth={1.6} style={{ filter: 'drop-shadow(0 0 8px rgba(0,255,255,0.6))' }} />
						<polygon points={isoPoly10([[10.6, 1.05, 23.82], [12.6, 1.05, 23.82], [12.6, 2.1, 23.82], [10.6, 2.1, 23.82]])} fill="none" stroke={PAL.white} strokeWidth={0.7} opacity={0.5} transform="translate(3,0)" />
					</g>
					{/* poles + wires */}
					{poles.map((p, i) => (
						<g key={i} stroke="rgba(248,250,252,0.6)" strokeWidth={1.8}>
							<line x1={p.x} y1={p.y} x2={p.x} y2={p.y - 120} />
							<line x1={p.x - 20} y1={p.y - 108} x2={p.x + 20} y2={p.y - 108} />
						</g>
					))}
					<g fill="none" stroke="rgba(0,255,255,0.45)" strokeWidth={1.3}>
						<path d={`M${poles[0].x},${poles[0].y - 112} Q${(poles[0].x + poles[1].x) / 2},${(poles[0].y + poles[1].y) / 2 - 60} ${poles[1].x},${poles[1].y - 112}`} />
						<path d={`M${poles[1].x},${poles[1].y - 112} Q${(poles[1].x + poles[2].x) / 2},${(poles[1].y + poles[2].y) / 2 - 60} ${poles[2].x},${poles[2].y - 112}`} />
					</g>
					{/* leaders */}
					<path d={`M${portal.x},${portal.y + 90} L${portal.x},${portal.y + 150} L${portal.x - 40},${portal.y + 150}`} stroke="rgba(0,255,255,0.45)" strokeWidth={1} fill="none" />
					<circle cx={portal.x} cy={portal.y + 90} r={4} stroke={PAL.cyan} fill="none" />
					<path d={`M${winCenter[0]},${winCenter[1]} L${winCenter[0] + 44},${winCenter[1] + 34} L${winCenter[0] + 96},${winCenter[1] + 34}`} stroke="rgba(0,255,255,0.45)" strokeWidth={1} fill="none" />
					<circle cx={winCenter[0]} cy={winCenter[1]} r={5} stroke={PAL.cyan} fill="none" />
				</svg>

				<TopRail code="S10 / VILLAGE" right="400 M" />
				<div style={{ position: 'absolute', left: 60, top: 130 }}>
					<Kicker color={PAL.faint}>SETTLEMENT / PORTAL EDGE</Kicker>
					<div style={{ fontFamily: HEAD, fontWeight: 700, fontSize: 42, color: PAL.white, marginTop: 4 }}>FOUR HUNDRED</div>
				</div>
				<Panel style={{ left: 60, bottom: 54, width: 330, padding: '14px 18px' }}>
					<div style={{ display: 'flex', justifyContent: 'space-between' }}>
						<Kicker color={PAL.dim}>SEISMIC</Kicker>
						<Micro color={PAL.cyan}>0.8 mm/s</Micro>
					</div>
					<Micro size={9} color={PAL.faint} style={{ display: 'block', marginTop: 10 }}>GLASS / INTACT — OSCILLATING</Micro>
					<CornerTicks color="rgba(0,255,255,0.28)" />
				</Panel>
				<HudTag label="DISTANCE" value="400 M" style={{ left: portal.x - 40, top: portal.y + 150 }} />
				<HudTag label="WINDOW" value="INTACT" color={PAL.cyan} style={{ left: winCenter[0] + 110, top: winCenter[1] + 54, minWidth: 120 }} />
			</AbsoluteFill>
		</ShotShell>
	);
};

/* ================================== SHOT 11 ================================== */
const P11 = makeProjector([10, 11, 24], [-5, 3, -7], 36);
const p11Hole = Array.from({ length: 40 }, (_, i) => {
	const a = (i / 40) * Math.PI * 2;
	return [-15, 3.4 + 2.9 * Math.sin(a), 2.7 * Math.cos(a)] as V3;
});
const p11Wall: V3[] = [
	[-15, 0, -12],
	[-15, 15, -12],
	[-15, 15, 12],
	[-15, 0, 12],
];
const p11Center = P11.project([-15, 3.4, 0]);

const EmptyTube: React.FC<{ dim?: number }> = ({ dim = 1 }) => {
	const cx = 1120;
	const cy = 520;
	return (
		<g opacity={dim}>
			<rect width={W} height={H} fill="#03050a" />
			<g fill="none" stroke={PAL.cyan}>
				{Array.from({ length: 10 }, (_, i) => {
					const t = (i + 1) / 10;
					return <ellipse key={i} cx={cx} cy={cy} rx={60 + t * 1000} ry={48 + t * 800} strokeWidth={1.1} opacity={0.07 + (1 - t) * 0.1} />;
				})}
				{Array.from({ length: 18 }, (_, i) => {
					const a = (i / 18) * Math.PI * 2;
					return <line key={`l${i}`} x1={cx + Math.cos(a) * 70} y1={cy + Math.sin(a) * 56} x2={cx + Math.cos(a) * 1060} y2={cy + Math.sin(a) * 850} strokeWidth={0.7} opacity={0.055} />;
				})}
			</g>
			<circle cx={cx} cy={cy} r={120} fill={glowId('s11', 'cyan')} opacity={0.2} style={{ mixBlendMode: 'screen' }} />
			<circle cx={cx} cy={cy} r={46} fill="none" stroke={PAL.cyan} strokeWidth={1.4} opacity={0.4} />
			<circle cx={cx} cy={cy} r={22} fill="#ffffff" opacity={0.5} />
		</g>
	);
};

export const Shot11: React.FC = () => {
	const frame = useCurrentFrame();
	const empty = frame >= 72;
	const zoom = 1 + 0.03 * clamp01(frame / 72);
	const wedgeTop: V3[] = [];
	const wedgeBottom: V3[] = [];
	for (let x = -14; x <= 9; x += 0.4) {
		const u = clamp01((x + 14) / 23);
		const h = 0.08 + (1 - u) * 1.7;
		wedgeTop.push([x, 2.4 + h, 0]);
		wedgeBottom.push([x, 2.4 - h, 0]);
	}
	const wedge = P11.pp([...wedgeTop, ...wedgeBottom.slice().reverse()]);
	const wedgeTopFace = P11.pp([
		[-14, 4.1, 1.2],
		[-14, 4.1, -1.2],
		[9, 2.48, 0],
	]);
	const oldNose = P11.pd([[9, 2.4, 0], [3.2, 2.4, 0]], false);
	return (
		<ShotShell>
			<AbsoluteFill style={{ transform: `translate(960px, 540px) scale(${zoom.toFixed(4)}) translate(-960px, -540px)` }}>
				<svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0 }}>
					<GlowDefs prefix="s11" bloom={4} />
					{empty ? (
						<EmptyTube />
					) : (
						<g>
							<rect width={W} height={H} fill={PAL.bg} />
							<circle cx={p11Center[0]} cy={p11Center[1]} r={420} fill={glowId('s11', 'cyan')} opacity={0.35} style={{ mixBlendMode: 'screen' }} />
							<path d={`${P11.pd(p11Wall, true)} ${P11.pd(p11Hole, true)}`} fillRule="evenodd" fill="#081423" stroke="rgba(0,255,255,0.28)" strokeWidth={1.4} />
							<path d={P11.pd(p11Hole, true)} fill="none" stroke={PAL.cyan} strokeWidth={2.4} opacity={0.8} filter="url(#s11-bloom)" />
							<g fill="none" stroke={PAL.cyan} opacity={0.5}>
								<path d={P11.lineD([-15, 0.12, -0.85], [14, 0.12, -0.85])} strokeWidth={1.6} />
								<path d={P11.lineD([-15, 0.12, 0.85], [14, 0.12, 0.85])} strokeWidth={1.6} />
							</g>
							<polygon points={wedgeTopFace} fill="#0d1f2e" stroke={PAL.cyan} strokeWidth={1.2} opacity={0.9} />
							<polygon points={wedge} fill="#0a1724" stroke={PAL.cyan} strokeWidth={2} strokeOpacity={0.8} />
							<path d={P11.pd(wedgeTop)} fill="none" stroke={PAL.cyan} strokeWidth={2.2} opacity={0.75} filter="url(#s11-bloom)" />
							<path d={oldNose} stroke="rgba(255,0,255,0.55)" strokeWidth={1.4} strokeDasharray="6 6" fill="none" />
							<circle cx={P11.project([9, 2.4, 0])[0]} cy={P11.project([9, 2.4, 0])[1]} r={60} fill={glowId('s11', 'white')} opacity={0.9} style={{ mixBlendMode: 'screen' }} />
						</g>
					)}
				</svg>

				{!empty ? (
					<>
						<TopRail code="S11 / RECURSION" right="22 M" />
						<div style={{ position: 'absolute', left: 60, top: 130 }}>
							<Kicker color={PAL.faint}>SAME MOUNTAIN / NEW NOSE</Kicker>
							<div style={{ fontFamily: HEAD, fontWeight: 700, fontSize: 44, color: PAL.white, marginTop: 4 }}>RESHAPE</div>
						</div>
						<Panel style={{ right: 56, bottom: 54, width: 330, padding: '14px 18px' }}>
							<div style={{ display: 'flex', justifyContent: 'space-between' }}>
								<Kicker color={PAL.dim}>MOUNTAIN Δ</Kicker>
								<Micro color={PAL.cyan}>0.00 M</Micro>
							</div>
							<div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
								<Kicker color={PAL.dim}>NOSE</Kicker>
								<Micro color={PAL.cyan}>22.0 M</Micro>
							</div>
							<Micro size={9} color={PAL.faint} style={{ display: 'block', marginTop: 8 }}>OLD NOSE 6.2 M</Micro>
							<CornerTicks color="rgba(0,255,255,0.28)" />
						</Panel>
						<HudTag label="WEDGE" value="22.0 M" style={{ left: 1350, top: 660 }} />
						<div style={{ position: 'absolute', left: 60, bottom: 54 }}>
							<Kicker color={PAL.faint}>YOU DON’T BEAT AIR</Kicker>
						</div>
					</>
				) : null}
			</AbsoluteFill>
		</ShotShell>
	);
};

/* =================================== TAIL =================================== */
export const Tail: React.FC = () => {
	const frame = useCurrentFrame();
	const fade = clamp01((frame - 10) / 40);
	return (
		<AbsoluteFill style={{ backgroundColor: '#000000', overflow: 'hidden' }}>
			<AbsoluteFill
				style={{
					background: 'radial-gradient(ellipse at 55% 50%, rgba(0,255,255,0.10), rgba(0,0,0,0) 55%)',
					opacity: 1 - fade,
				}}
			/>
			<div
				style={{
					position: 'absolute',
					left: '50%',
					top: '50%',
					width: 360,
					height: 1,
					transform: 'translate(-50%, -50%)',
					background: `linear-gradient(90deg, transparent, ${alpha(PAL.cyan, 0.5)}, transparent)`,
					opacity: (1 - fade) * 0.6,
				}}
			/>
		</AbsoluteFill>
	);
};
