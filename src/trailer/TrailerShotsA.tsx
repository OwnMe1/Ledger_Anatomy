import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from 'remotion';
import {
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
	lerp,
	makeProjector,
	mix,
	seeded,
	ShotShell,
	V3,
} from './kit2d';
import { Pressure2DFrame } from './Pressure2DFrame';
import { CornerTicks } from './PressureHud';

const HEAD = "'Space Grotesk','Inter',sans-serif";
const MONO = "'JetBrains Mono',monospace";

const easeIn = Easing.in(Easing.cubic);
const easeOut = Easing.out(Easing.cubic);

export const TopRail: React.FC<{ code: string; right?: string; color?: string }> = ({ code, right = 'LIVE', color = PAL.dim }) => (
	<div
		style={{
			position: 'absolute',
			top: 0,
			left: 0,
			right: 0,
			height: 58,
			display: 'flex',
			alignItems: 'center',
			justifyContent: 'space-between',
			padding: '0 48px',
			borderBottom: '1px solid rgba(0,255,255,0.12)',
			background: 'linear-gradient(180deg, rgba(5,8,17,0.92), rgba(5,8,17,0.1))',
			zIndex: 5,
		}}
	>
		<div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
			<svg width="20" height="20" viewBox="0 0 20 20">
				<rect x="1" y="1" width="18" height="18" stroke="rgba(0,255,255,0.45)" fill="none" />
				<rect x="6" y="6" width="8" height="8" stroke={PAL.cyan} strokeWidth="1.4" fill="none" />
			</svg>
			<span style={{ fontFamily: HEAD, fontWeight: 600, fontSize: 13, letterSpacing: '0.28em', color: PAL.white }}>KINETIC OVERDRIVE</span>
			<span style={{ width: 1, height: 16, background: 'rgba(0,255,255,0.18)' }} />
			<span style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '0.2em', color }}>{code}</span>
		</div>
		<div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
			<span style={{ width: 7, height: 7, borderRadius: '50%', background: PAL.red, boxShadow: `0 0 10px ${PAL.red}` }} />
			<span style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '0.2em', color }}>{right}</span>
		</div>
	</div>
);

/* ================================== SHOT 1 ================================== */
const P1 = makeProjector([10, 11, 24], [-5, 3, -7], 36);
const T1Y = 2.2;
const NOSE1: Array<[number, number]> = [
	[0, 0.03],
	[0.3, 0.28],
	[0.7, 0.55],
	[1.2, 0.82],
	[2, 1.1],
	[3, 1.35],
	[4.2, 1.5],
	[5.4, 1.6],
	[6.2, 1.6],
];
const noseR1 = (d: number) => {
	const dd = Math.min(6.2, Math.max(0, d));
	for (let i = 0; i < NOSE1.length - 1; i++) {
		const [d0, r0] = NOSE1[i];
		const [d1, r1] = NOSE1[i + 1];
		if (dd >= d0 && dd <= d1) return r0 + ((r1 - r0) * (dd - d0)) / (d1 - d0);
	}
	return 1.6;
};
const ring1 = (x: number, r: number, n = 28): V3[] => {
	const out: V3[] = [];
	for (let i = 0; i <= n; i++) {
		const a = (i / n) * Math.PI * 2;
		out.push([x, T1Y + r * Math.sin(a), r * Math.cos(a)]);
	}
	return out;
};
const portalHole1: V3[] = Array.from({ length: 40 }, (_, i) => {
	const a = (i / 40) * Math.PI * 2;
	return [-15, 3.4 + 2.9 * Math.sin(a), 2.7 * Math.cos(a)] as V3;
});
const wallOuter1: V3[] = [
	[-15, 0, -12],
	[-15, 15, -12],
	[-15, 15, 12],
	[-15, 0, 12],
];
const portalCenter1 = P1.project([-15, 3.4, 0]);
const wallLines1: string[] = [];
for (let y = 1; y < 15; y += 1.35) wallLines1.push(P1.lineD([-15, y, -12], [-15, y, 12]));
for (let z = -10; z <= 10; z += 2.5) wallLines1.push(P1.lineD([-15, 0, z], [-15, 15, z]));
const groundQuad1 = P1.pp([
	[-15, 0, -10],
	[14, 0, -10],
	[14, 0, 10],
	[-15, 0, 10],
]);
const groundGrid1: string[] = [];
for (let x = -15; x <= 14; x += 2.5) groundGrid1.push(P1.lineD([x, 0.01, -9], [x, 0.01, 9]));
for (let z = -9; z <= 9; z += 2.5) groundGrid1.push(P1.lineD([-15, 0.01, z], [14, 0.01, z]));
const railA1 = P1.lineD([-15, 0.12, -0.85], [14, 0.12, -0.85]);
const railB1 = P1.lineD([-15, 0.12, 0.85], [14, 0.12, 0.85]);

export const Shot1: React.FC = () => {
	const frame = useCurrentFrame();
	const p = clamp01(frame / 71);
	const drive = interpolate(frame, [0, 71], [0.12, 0.94], { ...{ extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }, easing: easeIn });
	const center = lerp(7, -8.6, drive);
	const noseX = center - 6.2;
	const tailX = center + 7.2;
	const top: V3[] = [];
	const bottom: V3[] = [];
	for (let x = noseX; x <= tailX; x += 0.25) {
		const r = x <= noseX + 6.2 ? noseR1(x - noseX) : 1.6;
		top.push([x, T1Y + r, 0]);
		bottom.push([x, T1Y - r, 0]);
	}
	const silhouette = P1.pp([...top, ...bottom.slice().reverse()]);
	const trainRings = [] as Array<{ d: string; op: number }>;
	for (let x = noseX + 0.6; x < tailX - 0.2; x += 1.25) {
		const r = x <= noseX + 6.2 ? noseR1(x - noseX) : 1.6;
		trainRings.push({ d: P1.pd(ring1(x, r), true), op: 0.26 });
	}
	const topLinePts: V3[] = [];
	for (let x = noseX + 0.1; x <= tailX; x += 0.3) {
		const r = x <= noseX + 6.2 ? noseR1(x - noseX) : 1.6;
		topLinePts.push([x, T1Y + r + 0.02, 0]);
	}
	const topLine = P1.pd(topLinePts);
	const bottomLinePts: V3[] = [];
	for (let x = noseX + 0.1; x <= tailX; x += 0.3) {
		const r = x <= noseX + 6.2 ? noseR1(x - noseX) : 1.6;
		bottomLinePts.push([x, T1Y - r - 0.02, 0]);
	}
	const bottomLine = P1.pd(bottomLinePts);
	const noseXY = P1.project([noseX, T1Y, 0]);
	const shake = p > 0.82 ? (p - 0.82) * 6 : 0;
	const sx = Math.sin(frame * 2.1) * shake;
	const sy = Math.sin(frame * 1.7 + 1) * shake * 0.7;
	const sleepers = Array.from({ length: 24 }, (_, i) => {
		const x = -15 + ((i * 1.3 + frame * 0.3) % 27);
		const op = 0.44 * clamp01((x + 15) / 6) * clamp01((12 - x) / 10);
		return <path key={`sl-${i}`} d={P1.lineD([x, 0.05, -1.5], [x, 0.05, 1.5])} stroke={PAL.white} strokeWidth={1.3} opacity={op} />;
	});

	return (
		<ShotShell>
			<AbsoluteFill style={{ transform: `translate(${sx.toFixed(2)}px, ${sy.toFixed(2)}px)` }}>
				<svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0 }}>
					<GlowDefs prefix="s1" bloom={4} />
					<defs>
						<linearGradient id="s1-beam" gradientUnits="userSpaceOnUse" x1={noseXY[0]} y1={noseXY[1]} x2={portalCenter1[0]} y2={portalCenter1[1]}>
						<stop offset="0%" stopColor="#bff7ff" stopOpacity="0.22" />
						<stop offset="100%" stopColor="#bff7ff" stopOpacity="0" />
					</linearGradient>
					<linearGradient id="s1-train" x1="0" y1="0" x2="0" y2="1">
							<stop offset="0%" stopColor="#1b3a50" />
							<stop offset="45%" stopColor="#0c1b2a" />
							<stop offset="100%" stopColor="#02050a" />
						</linearGradient>
					</defs>
					<rect width={W} height={H} fill={PAL.bg} />
					<circle cx={portalCenter1[0]} cy={portalCenter1[1]} r={420} fill={glowId('s1', 'cyan')} opacity={0.4} style={{ mixBlendMode: 'screen' }} />
					<circle cx={portalCenter1[0]} cy={portalCenter1[1]} r={180} fill={glowId('s1', 'white')} opacity={0.5} style={{ mixBlendMode: 'screen' }} />

					<polygon points={groundQuad1} fill="#060c16" opacity={0.75} />
					<g fill="none" stroke={PAL.cyan}>
						{groundGrid1.map((d, i) => (
							<path key={`gg-${i}`} d={d} strokeWidth={0.7} opacity={i % 3 === 0 ? 0.13 : 0.055} />
						))}
					</g>
					<g fill="none">{sleepers}</g>

					{/* mountain / portal cross-section */}
					<path
						d={`${P1.pd(wallOuter1, true)} ${P1.pd(portalHole1, true)}`}
						fillRule="evenodd"
						fill="#081423"
						stroke="rgba(0,255,255,0.28)"
						strokeWidth={1.4}
					/>
					<g fill="none" stroke={PAL.cyan}>
						{wallLines1.map((d, i) => (
							<path key={`wl-${i}`} d={d} strokeWidth={0.8} opacity={0.16} />
						))}
					</g>
					<path d={P1.pd(portalHole1, true)} fill="none" stroke={PAL.cyan} strokeWidth={2.4} opacity={0.8} filter="url(#s1-bloom)" />

					{/* rails */}
					<g fill="none">
						<path d={railA1} stroke={PAL.cyan} strokeWidth={7} opacity={0.16} />
						<path d={railB1} stroke={PAL.cyan} strokeWidth={7} opacity={0.16} />
						<path d={railA1} stroke={PAL.white} strokeWidth={2} opacity={0.85} />
						<path d={railB1} stroke={PAL.white} strokeWidth={2} opacity={0.85} />
					</g>

					{/* train */}
					<polygon points={silhouette} fill="url(#s1-train)" stroke={PAL.cyan} strokeOpacity={0.4} strokeWidth={1.2} />
					<g fill="none">
						{trainRings.map((r, i) => (
							<path key={`tr-${i}`} d={r.d} stroke={PAL.cyan} strokeWidth={0.9} opacity={r.op} />
						))}
					</g>
					<polygon points={`${noseXY[0]},${noseXY[1]} ${portalCenter1[0] - 14},${portalCenter1[1] - 12} ${portalCenter1[0] + 14},${portalCenter1[1] + 12}`} fill="url(#s1-beam)" />
					<path d={bottomLine} fill="none" stroke={PAL.cyan} strokeWidth={1.2} opacity={0.32} />
					<path d={topLine} fill="none" stroke={PAL.cyan} strokeWidth={2.2} opacity={0.7} filter="url(#s1-bloom)" />
					<circle cx={noseXY[0]} cy={noseXY[1]} r={90} fill={glowId('s1', 'white')} opacity={0.85} style={{ mixBlendMode: 'screen' }} />
					<circle cx={noseXY[0]} cy={noseXY[1]} r={5} fill={PAL.white} />

					{/* trailing speed streaks */}
					<g stroke={PAL.cyan} fill="none">
						{Array.from({ length: 9 }, (_, i) => {
							const y = 1.2 + seeded(i + 3) * 2.4;
							const z = -1.2 + seeded(i + 8) * 2.4;
							const x0 = center + 2 + seeded(i) * 6;
							return <path key={`sp-${i}`} d={P1.lineD([x0, y, z], [x0 + 2.6, y, z])} strokeWidth={1} opacity={0.12} />;
						})}
					</g>

					{/* leader to portal */}
					<path
						d={`M${portalCenter1[0] + 70},${portalCenter1[1] - 150} L${portalCenter1[0] + 20},${portalCenter1[1] - 150} L${portalCenter1[0] + 8},${portalCenter1[1] - 12}`}
						stroke="rgba(0,255,255,0.5)"
						strokeWidth={1}
						fill="none"
					/>
					<circle cx={portalCenter1[0] + 8} cy={portalCenter1[1] - 12} r={4} stroke={PAL.cyan} fill="none" />
				</svg>

				<TopRail code="S01 / APPROACH" right="PORTAL LOCK" />
				<div style={{ position: 'absolute', left: 48, bottom: 44, display: 'flex', flexDirection: 'column', gap: 4 }}>
					<Kicker color="rgba(0,255,255,0.55)">TUNNEL GRID / SECTOR 04</Kicker>
					<Micro size={11} color={PAL.white}>
						X {(14.22 - frame * 0.031).toFixed(2)} &nbsp; Y {(3.1 + Math.sin(frame / 9) * 0.02).toFixed(2)} &nbsp; Z −{(6.88 + frame * 0.014).toFixed(2)}
					</Micro>
					<Micro size={9} color={PAL.faint}>SLEEPER PASS 04.2 Hz</Micro>
				</div>
				<div style={{ position: 'absolute', right: 48, bottom: 44, textAlign: 'right' }}>
					<Kicker color={PAL.faint}>TARGET</Kicker>
					<Micro size={12} color={PAL.cyan} style={{ display: 'block', marginTop: 4 }}>AIR MASS / PORTAL</Micro>
				</div>
				<HudTag label="PORTAL BORE" value="4.8 M" style={{ left: portalCenter1[0] + 78, top: portalCenter1[1] - 196 }} />
				<div style={{ position: 'absolute', right: 48, top: 78 }}>
					<Kicker color={PAL.faint}>RANGE</Kicker>
					<div style={{ fontFamily: HEAD, fontWeight: 700, fontSize: 26, color: PAL.white, letterSpacing: '0.03em' }}>
						{(420 - p * 380).toFixed(0)} <span style={{ fontSize: 12, color: PAL.cyan, fontFamily: MONO }}>M</span>
					</div>
				</div>
			</AbsoluteFill>
		</ShotShell>
	);
};

/* ================================== SHOT 2 ================================== */
export const Shot2: React.FC = () => <Pressure2DFrame duration={48} chromatic={false} />;

/* ================================== SHOT 3 ================================== */
export const Shot3: React.FC = () => {
	const frame = useCurrentFrame();
	const sp = easeIn(clamp01(frame / 44));
	const speed = Math.round(lerp(180, 436, sp));
	const heat = clamp01((frame - 4) / 46);
	const col = heat < 0.5 ? mix(PAL.blue, PAL.amber, heat * 2) : mix(PAL.amber, PAL.coral, (heat - 0.5) * 2);
	const cx = 1120;
	const cy = 520;
	const aperture = 1 - 0.42 * sp;
	const shake = sp * 4;
	const sx = Math.sin(frame * 2.4) * shake;
	const sy = Math.cos(frame * 2.1) * shake * 0.7;
	const rings = Array.from({ length: 18 }, (_, i) => {
		const t = (i / 18 + frame * 0.021) % 1;
		const r = 50 + Math.pow(t, 1.7) * 1500 * aperture;
		return { r, op: (1 - t) * 0.5, w: 1 + (1 - t) * 3 };
	});
	const streaks = Array.from({ length: 28 }, (_, i) => {
		const a = seeded(i) * Math.PI * 2;
		const r0 = 90 + seeded(i + 4) * 260;
		const len = 120 + seeded(i + 9) * 360;
		return {
			x1: cx + Math.cos(a) * r0,
			y1: cy + Math.sin(a) * r0 * 0.8,
			x2: cx + Math.cos(a) * (r0 + len),
			y2: cy + Math.sin(a) * (r0 + len) * 0.8,
			op: 0.08 + seeded(i + 2) * 0.2,
		};
	});
	const gaugeA = 180 + sp * 180;
	const gx = 150;
	const gy = 150;
	const gr = 116;
	const needleX = gx + Math.cos((gaugeA * Math.PI) / 180) * (gr - 14);
	const needleY = gy + Math.sin((gaugeA * Math.PI) / 180) * (gr - 14);
	const ticks = Array.from({ length: 11 }, (_, i) => {
		const a = ((180 + (i / 10) * 180) * Math.PI) / 180;
		return {
			x1: gx + Math.cos(a) * (gr - 14),
			y1: gy + Math.sin(a) * (gr - 14),
			x2: gx + Math.cos(a) * gr,
			y2: gy + Math.sin(a) * gr,
		};
	});

	return (
		<ShotShell>
			<AbsoluteFill style={{ transform: `translate(${sx.toFixed(2)}px, ${sy.toFixed(2)}px)` }}>
				<svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0 }}>
					<GlowDefs prefix="s3" bloom={5} />
					<rect width={W} height={H} fill={PAL.bg} />
					<circle cx={cx} cy={cy} r={700} fill={glowId('s3', heat < 0.5 ? 'blue' : 'coral')} opacity={0.28 + sp * 0.2} style={{ mixBlendMode: 'screen' }} />
					<g fill="none" stroke={PAL.cyan}>
						{rings.map((r, i) => (
							<ellipse key={`ring-${i}`} cx={cx} cy={cy} rx={r.r} ry={r.r * 0.8} strokeWidth={r.w} opacity={r.op * 0.7} />
						))}
						{streaks.map((s, i) => (
							<path key={`st-${i}`} d={`M${s.x1},${s.y1} L${s.x2},${s.y2}`} strokeWidth={1.2} opacity={s.op} />
						))}
					</g>
					{/* central air body */}
					<g style={{ mixBlendMode: 'screen' }}>
						<circle cx={cx} cy={cy} r={230} fill={glowId('s3', heat < 0.5 ? 'blue' : 'coral')} opacity={0.5} />
						<circle cx={cx} cy={cy} r={86 * aperture} fill={col} opacity={0.22} />
						<circle cx={cx} cy={cy} r={58 * aperture} fill={glowId('s3', 'white')} opacity={0.85} />
						<circle cx={cx} cy={cy} r={26 * aperture} fill="#ffffff" />
					</g>
					<ellipse cx={cx} cy={cy} rx={320 * aperture} ry={256 * aperture} fill="none" stroke={col} strokeWidth={3} opacity={0.55} filter="url(#s3-bloom)" />
					<ellipse cx={cx} cy={cy} rx={150 * aperture} ry={120 * aperture} fill="none" stroke={PAL.cyan} strokeWidth={1.4} opacity={0.3} />
					{/* chromatic ghosts on air body */}
					<circle cx={cx - 7 * sp} cy={cy} r={70 * aperture} fill="none" stroke={PAL.red} strokeWidth={2} opacity={0.3 * sp} />
					<circle cx={cx + 7 * sp} cy={cy} r={70 * aperture} fill="none" stroke={PAL.cyan} strokeWidth={2} opacity={0.3 * sp} />
				</svg>

				<TopRail code="S03 / OVERDRIVE" right="RISER PEAK" />

				<div style={{ position: 'absolute', left: 70, top: 130 }}>
					<Kicker color={PAL.faint}>TUNNEL VELOCITY</Kicker>
					<div style={{ display: 'flex', alignItems: 'baseline', gap: 14 }}>
						<span style={{ fontFamily: HEAD, fontWeight: 700, fontSize: 132, lineHeight: 0.85, color: PAL.white, textShadow: `0 0 30px ${alpha(col, 0.5)}` }}>
							{speed}
						</span>
						<span style={{ fontFamily: MONO, fontSize: 22, letterSpacing: '0.16em', color: col }}>KM/H</span>
					</div>
					<svg width={300} height={170} viewBox="0 0 300 170" style={{ display: 'block', marginTop: 6 }}>
						<path d="M34,150 A116,116 0 0 1 266,150" fill="none" stroke="rgba(0,255,255,0.16)" strokeWidth={7} />
						<path
							d="M34,150 A116,116 0 0 1 266,150"
							fill="none"
							stroke={col}
							strokeWidth={2.6}
							strokeDasharray={`${(Math.PI * gr * sp).toFixed(1)} 999`}
						/>
						{ticks.map((t, i) => (
							<line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} stroke="rgba(0,255,255,0.4)" strokeWidth={1.4} />
						))}
						<line x1={gx} y1={gy} x2={needleX} y2={needleY} stroke={PAL.white} strokeWidth={2.4} />
						<circle cx={gx} cy={gy} r={5} fill={col} />
					</svg>
				</div>

				<Panel style={{ right: 62, top: 130, width: 360, padding: '14px 18px' }}>
					<div style={{ display: 'flex', justifyContent: 'space-between' }}>
						<Kicker color={PAL.dim}>BORE APERTURE</Kicker>
						<Micro color={col}>{(aperture * 100).toFixed(0)}%</Micro>
					</div>
					<div style={{ marginTop: 10, height: 6, background: 'rgba(0,255,255,0.1)', position: 'relative' }}>
						<div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${aperture * 100}%`, background: col, boxShadow: `0 0 12px ${col}` }} />
					</div>
					<div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12 }}>
						<Micro size={9} color={PAL.faint}>AIR MASS</Micro>
						<Micro size={9} color={col}>{heat < 0.5 ? 'HEATING' : 'CRITICAL'}</Micro>
					</div>
				</Panel>

				<div style={{ position: 'absolute', left: 70, bottom: 54 }}>
					<Kicker color={PAL.faint}>PIPE PROFILE</Kicker>
					<Micro size={10} color={PAL.dim} style={{ display: 'block', marginTop: 4 }}>CONVERGING / LOCKED</Micro>
				</div>
			</AbsoluteFill>
		</ShotShell>
	);
};

/* ================================== SHOT 4 ================================== */
export const Shot4: React.FC = () => {
	const cx = 1120;
	const cy = 520;
	return (
		<ShotShell>
			<svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0 }}>
				<GlowDefs prefix="s4" bloom={6} />
				<rect width={W} height={H} fill="#03050a" />
				<g fill="none" stroke={PAL.cyan}>
					{Array.from({ length: 9 }, (_, i) => {
						const t = (i + 1) / 9;
						return <ellipse key={`e-${i}`} cx={cx} cy={cy} rx={80 + t * 900} ry={64 + t * 720} strokeWidth={1.2} opacity={0.08 + (1 - t) * 0.12} />;
					})}
					{Array.from({ length: 16 }, (_, i) => {
						const a = (i / 16) * Math.PI * 2;
						return <line key={`l-${i}`} x1={cx + Math.cos(a) * 90} y1={cy + Math.sin(a) * 74} x2={cx + Math.cos(a) * 960} y2={cy + Math.sin(a) * 780} strokeWidth={0.8} opacity={0.05} />;
					})}
				</g>
				<circle cx={cx} cy={cy} r={430} fill={glowId('s4', 'coral')} opacity={0.34} style={{ mixBlendMode: 'screen' }} />
				<circle cx={cx} cy={cy} r={240} fill="none" stroke={PAL.coral} strokeWidth={1.4} opacity={0.3} />
				<circle cx={cx} cy={cy} r={162} fill="none" stroke={PAL.cyan} strokeWidth={1.2} opacity={0.25} />
				<circle cx={cx} cy={cy} r={150} fill="#0a0910" stroke={PAL.coral} strokeWidth={4} opacity={0.95} filter="url(#s4-bloom)" />
				<circle cx={cx} cy={cy} r={112} fill={PAL.coral} opacity={0.32} />
				<circle cx={cx} cy={cy} r={72} fill={glowId('s4', 'white')} opacity={0.95} />
				<circle cx={cx} cy={cy} r={30} fill="#ffffff" />
				<g stroke={PAL.coral} strokeWidth={1.4} opacity={0.5}>
					{Array.from({ length: 12 }, (_, i) => {
						const a = (i / 12) * Math.PI * 2;
						return <line key={i} x1={cx + Math.cos(a) * 158} y1={cy + Math.sin(a) * 158} x2={cx + Math.cos(a) * 184} y2={cy + Math.sin(a) * 184} />;
					})}
				</g>
				<path d={`M${cx - 1200},${cy + 160} L${cx},${cy + 46} L${cx + 1200},${cy + 160}`} fill="none" stroke="rgba(0,255,255,0.08)" strokeWidth={1} />
			</svg>
			<div style={{ position: 'absolute', left: 48, bottom: 44, display: 'flex', flexDirection: 'column', gap: 4 }}>
				<Kicker color="rgba(255,0,0,0.7)">PRESSURE 100% — STATIC</Kicker>
				<Micro size={9} color="rgba(248,250,252,0.28)">SILENCE / NO MOVEMENT</Micro>
			</div>
		</ShotShell>
	);
};

/* ================================== SHOT 5 ================================== */
export const Shot5: React.FC = () => {
	const frame = useCurrentFrame();
	const p = clamp01(frame / 47);
	const cx = 1120;
	const cy = 520;
	const shake = (1 - p) * 26;
	const sx = Math.sin(frame * 3.3) * shake;
	const sy = Math.cos(frame * 2.7) * shake * 0.7;
	const flash = frame < 3 ? 1 - frame / 3 : 0;
	const rings = Array.from({ length: 6 }, (_, i) => {
		const ph = clamp01((frame - i * 3) / 42);
		const r = 60 + Math.pow(ph, 0.7) * (520 + i * 230);
		return { r, op: (1 - ph) * (0.85 - i * 0.1), w: 5 - i * 0.5, col: i < 2 ? PAL.white : i < 4 ? PAL.mag : PAL.red };
	});
	const spokes = Array.from({ length: 30 }, (_, i) => {
		const a = (i / 30) * Math.PI * 2 + seeded(i) * 0.12;
		const r0 = 70 + p * 140;
		const r1 = r0 + 160 + p * 520 * (0.5 + seeded(i + 3));
		return { x1: cx + Math.cos(a) * r0, y1: cy + Math.sin(a) * r0 * 0.82, x2: cx + Math.cos(a) * r1, y2: cy + Math.sin(a) * r1 * 0.82, op: 0.5 * (1 - p) };
	});
	return (
		<ShotShell fxIntensity={1}>
			<AbsoluteFill style={{ transform: `translate(${sx.toFixed(2)}px, ${sy.toFixed(2)}px)` }}>
				<svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0 }}>
					<GlowDefs prefix="s5" bloom={7} />
					<rect width={W} height={H} fill="#04060b" />
					<circle cx={cx} cy={cy} r={900} fill={glowId('s5', 'mag')} opacity={0.22 + p * 0.25} style={{ mixBlendMode: 'screen' }} />
					<circle cx={cx} cy={cy} r={330} fill={glowId('s5', 'red')} opacity={0.4 + p * 0.3} style={{ mixBlendMode: 'screen' }} />
					<g fill="none">
						{rings.map((r, i) => (
							<ellipse key={`r-${i}`} cx={cx} cy={cy} rx={r.r} ry={r.r * 0.82} stroke={r.col} strokeWidth={r.w} opacity={r.op} filter="url(#s5-bloom)" />
						))}
						{spokes.map((s, i) => (
							<path key={`sp-${i}`} d={`M${s.x1},${s.y1} L${s.x2},${s.y2}`} stroke={i % 3 === 0 ? PAL.cyan : PAL.red} strokeWidth={1.4} opacity={s.op} />
						))}
						{Array.from({ length: 14 }, (_, i) => {
							const a = (i / 14) * Math.PI * 2;
							const r = 180 + p * 700;
							const x = cx + Math.cos(a) * r;
							const y = cy + Math.sin(a) * r * 0.8;
							const s = 8 + seeded(i) * 22;
							return <polygon key={`sh-${i}`} points={`${x},${y} ${x + s},${y - s * 0.4} ${x + s * 0.6},${y + s * 0.7}`} fill={i % 2 ? PAL.red : PAL.mag} opacity={0.4 * (1 - p)} />;
						})}
					</g>
					<circle cx={cx} cy={cy} r={40 + p * 60} fill="#ffffff" opacity={0.95 - p * 0.7} style={{ mixBlendMode: 'screen' }} />
				</svg>

				<TopRail code="S05 / PRESSURE RELEASE" right="IMPACT" color={PAL.red} />
				<Panel style={{ left: 48, top: 110, width: 300, padding: '12px 16px', borderColor: 'rgba(255,0,0,0.4)' }}>
					<div style={{ display: 'flex', justifyContent: 'space-between' }}>
						<Kicker color={PAL.red}>SHOCK FRONT</Kicker>
						<Micro color={PAL.red}>{(96 + p * 3).toFixed(1)}%</Micro>
					</div>
					<div style={{ fontFamily: HEAD, fontWeight: 700, fontSize: 24, color: PAL.white, marginTop: 4 }}>OVERLOAD</div>
					<CornerTicks color="rgba(255,0,0,0.35)" />
				</Panel>
				<Panel style={{ right: 48, top: 110, width: 300, padding: '12px 16px', borderColor: 'rgba(255,0,0,0.4)' }}>
					<div style={{ display: 'flex', justifyContent: 'space-between' }}>
						<Kicker color={PAL.red}>VENT PATH</Kicker>
						<Micro color={PAL.red}>{Math.round(p * 100)}%</Micro>
					</div>
					<div style={{ fontFamily: HEAD, fontWeight: 700, fontSize: 24, color: PAL.white, marginTop: 4 }}>BLOCKED</div>
					<CornerTicks color="rgba(255,0,0,0.35)" />
				</Panel>
				<div style={{ position: 'absolute', left: 48, bottom: 44 }}>
					<Kicker color="rgba(255,0,0,0.8)">PRESSURE RELEASE</Kicker>
				</div>
			</AbsoluteFill>
			{flash > 0 ? <AbsoluteFill style={{ background: '#ffffff', opacity: flash * 0.85 }} /> : null}
		</ShotShell>
	);
};

/* ================================== SHOT 6 ================================== */
export const Shot6: React.FC = () => {
	const frame = useCurrentFrame();
	const hit = frame < 24 ? 0 : frame < 48 ? 1 : 2;
	const lf = frame % 24;
	const flash = lf < 2 ? 1 - lf / 2 : 0;
	const shake = lf < 8 ? (8 - lf) * 1.4 : 0;
	const sx = Math.sin(frame * 4.1) * shake;
	const sy = Math.cos(frame * 3.3) * shake * 0.6;

	return (
		<ShotShell>
			<AbsoluteFill style={{ transform: `translate(${sx.toFixed(2)}px, ${sy.toFixed(2)}px)` }}>
				{hit === 0 ? <Hit1 lf={lf} /> : null}
				{hit === 1 ? <Hit2 lf={lf} /> : null}
				{hit === 2 ? <Hit3 lf={lf} /> : null}
				<div style={{ position: 'absolute', left: 48, bottom: 44 }}>
					<Kicker color={PAL.faint}>{`HIT 0${hit + 1} / 03`}</Kicker>
				</div>
			</AbsoluteFill>
			{flash > 0 ? <AbsoluteFill style={{ background: '#ffffff', opacity: flash * 0.8 }} /> : null}
		</ShotShell>
	);
};

const BigWord: React.FC<{ children: React.ReactNode; size?: number; color?: string; style?: React.CSSProperties }> = ({
	children,
	size = 190,
	color = PAL.white,
	style,
}) => (
	<div
		style={{
			fontFamily: HEAD,
			fontWeight: 700,
			fontSize: size,
			lineHeight: 0.86,
			letterSpacing: '0.01em',
			color,
			textShadow: '-3px 0 rgba(255,0,80,0.55), 3px 0 rgba(0,200,255,0.55), 0 0 40px rgba(0,0,0,0.5)',
			...style,
		}}
	>
		{children}
	</div>
);

const Hit1: React.FC<{ lf: number }> = ({ lf }) => {
	const pop = 1 + Math.max(0, 0.18 - lf * 0.035);
	const shards = Array.from({ length: 8 }, (_, i) => {
		const col = i % 4;
		const row = Math.floor(i / 4);
		const x = 130 + col * 420;
		const y = 260 + row * 280;
		const w = 360;
		const h = 220;
		const t = clamp01((lf - 1) / 18);
		const cx = x + w / 2;
		const cy = y + h / 2;
		const pieces = Array.from({ length: 5 }, (_, j) => {
			const a = seeded(i * 9 + j) * Math.PI * 2;
			const dist = 30 + t * (120 + seeded(j + i) * 300);
			const px = cx + Math.cos(a) * dist;
			const py = cy + Math.sin(a) * dist;
			const s = 26 + seeded(j + 4) * 42;
			return <polygon key={j} points={`${px},${py} ${px + s},${py - s * 0.5} ${px + s * 0.4},${py + s}`} fill={j % 2 ? PAL.cyan : '#0b1a2a'} stroke={PAL.cyan} strokeWidth={0.8} opacity={0.55} />;
		});
		return (
			<g key={i}>
				<rect x={x} y={y} width={w} height={h} fill="rgba(8,20,34,0.55)" stroke="rgba(0,255,255,0.25)" strokeWidth={1.2} opacity={0.7} />
				{Array.from({ length: 4 }, (_, k) => (
					<line key={k} x1={x} y1={y + (h / 4) * k} x2={x + w} y2={y + (h / 4) * k} stroke="rgba(0,255,255,0.12)" strokeWidth={0.8} />
				))}
				{lf > 1 ? pieces : null}
			</g>
		);
	});
	return (
		<AbsoluteFill>
			<svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0 }}>
				<GlowDefs prefix="h1" bloom={5} />
				<rect width={W} height={H} fill="#04060b" />
				{shards}
			</svg>
			<div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', transform: `scale(${pop})` }}>
				<BigWord size={210}>EIGHT</BigWord>
				<BigWord size={210} color={PAL.cyan} style={{ marginTop: -10 }}>TIMES</BigWord>
				<div style={{ marginTop: 20 }}>
					<Kicker color={PAL.dim}>AFTERBURNER ×8 / EIGHT PANELS LOST</Kicker>
				</div>
			</div>
		</AbsoluteFill>
	);
};

const Hit2: React.FC<{ lf: number }> = ({ lf }) => {
	const t = clamp01(lf / 16);
	const cx = 520;
	const cy = 700;
	const r = 300;
	const theta = 150 - easeOut(t) * 120;
	const nx = cx + Math.cos((theta * Math.PI) / 180) * 400;
	const ny = cy - Math.sin((theta * Math.PI) / 180) * 400;
	const contact = { x: nx, y: ny };
	const ticks = Array.from({ length: 11 }, (_, i) => {
		const a = ((150 - i * 12) * Math.PI) / 180;
		return {
			x1: cx + Math.cos(a) * (r - 18),
			y1: cy - Math.sin(a) * (r - 18),
			x2: cx + Math.cos(a) * r,
			y2: cy - Math.sin(a) * r,
		};
	});
	const arcPts = Array.from({ length: 31 }, (_, i) => {
		const a = ((150 - (i / 30) * 120) * Math.PI) / 180;
		return `${(cx + Math.cos(a) * r).toFixed(1)},${(cy - Math.sin(a) * r).toFixed(1)}`;
	}).join(' ');
	const cracks = Array.from({ length: 9 }, (_, i) => {
		const a = -2.4 + seeded(i) * 4.2;
		const len = (20 + seeded(i + 2) * 150) * easeOut(t);
		const x1 = contact.x + Math.cos(a) * len;
		const y1 = contact.y + Math.sin(a) * len;
		return {
			d: `M${contact.x},${contact.y} L${x1},${y1} L${x1 + Math.cos(a + 0.5) * 60},${y1 + Math.sin(a + 0.5) * 60}`,
			op: 0.35 + t * 0.6,
		};
	});
	return (
		<AbsoluteFill>
			<svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0 }}>
				<GlowDefs prefix="h2" bloom={6} />
				<rect width={W} height={H} fill="#050811" />
				<path d="M0,890 L1920,770 L1920,1080 L0,1080 Z" fill="#080d16" />
				<g fill="none" stroke="rgba(0,255,255,0.1)" strokeWidth={1}>
					{Array.from({ length: 14 }, (_, i) => (
						<line key={i} x1={-100 + i * 160} y1={1080} x2={380 + i * 200} y2={720} />
					))}
				</g>
				{/* concrete slab */}
				<polygon points="860,410 1400,460 1470,850 920,910" fill="#1a222c" stroke="#31404f" strokeWidth={2} />
				<g stroke="rgba(255,255,255,0.09)" strokeWidth={1}>
					{Array.from({ length: 8 }, (_, i) => (
						<line key={i} x1={880 + i * 70} y1={430 + i * 8} x2={940 + i * 70} y2={880 + i * 4} />
					))}
				</g>
				{/* speedometer */}
				<polygon points={arcPts} fill="none" stroke="rgba(0,255,255,0.22)" strokeWidth={8} strokeLinejoin="round" />
				{ticks.map((tk, i) => (
					<line key={i} x1={tk.x1} y1={tk.y1} x2={tk.x2} y2={tk.y2} stroke="rgba(0,255,255,0.4)" strokeWidth={1.6} />
				))}
				<circle cx={cx} cy={cy} r={r} fill="#050811" stroke="rgba(0,255,255,0.2)" strokeWidth={2} />
				<circle cx={cx} cy={cy} r={12} fill={PAL.cyan} />
				<line x1={cx} y1={cy} x2={nx} y2={ny} stroke={PAL.white} strokeWidth={4} filter="url(#h2-bloom)" />
				<circle cx={contact.x} cy={contact.y} r={52} fill={glowId('h2', 'red')} opacity={0.35 + t * 0.4} style={{ mixBlendMode: 'screen' }} />
				<circle cx={contact.x} cy={contact.y} r={7} fill="#ffffff" />
				{cracks.map((c, i) => (
					<path key={i} d={c.d} fill="none" stroke={i % 2 ? PAL.red : PAL.amber} strokeWidth={2.2} opacity={c.op} filter="url(#h2-bloom)" />
				))}
				{Array.from({ length: 6 }, (_, i) => {
					const a = seeded(i + 7) * Math.PI * 2;
					const d = 40 + t * (80 + seeded(i) * 120);
					const x = contact.x + Math.cos(a) * d;
					const y = contact.y + Math.sin(a) * d;
					const s = 8 + seeded(i + 3) * 14;
					return <polygon key={i} points={`${x},${y} ${x + s},${y - s * 0.4} ${x + s * 0.5},${y + s}`} fill={i % 2 ? PAL.amber : '#33414e'} opacity={0.7} />;
				})}
			</svg>
			<div style={{ position: 'absolute', left: 80, top: 150 }}>
				<BigWord size={120}>TWO HUNDRED</BigWord>
				<BigWord size={120} color={PAL.cyan} style={{ marginTop: -8 }}>SEVENTY</BigWord>
				<Kicker color={PAL.dim} style={{ display: 'block', marginTop: 14 }}>KM/H / SLAB IMPACT</Kicker>
			</div>
		</AbsoluteFill>
	);
};

const Hit3: React.FC<{ lf: number }> = ({ lf }) => {
	const slide = (1 - easeOut(clamp01(lf / 18))) * 150;
	const tip = { x: 1960, y: 600 };
	const seams = [0, 380, 760, 1140, 1520].map((x) => {
		const u = (x + 300) / 2260;
		const topY = 470 + u * 130;
		const botY = 960 - u * 260;
		return { x, topY, botY };
	});
	return (
		<AbsoluteFill>
			<svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0 }}>
				<GlowDefs prefix="h3" bloom={6} />
				<defs>
					<linearGradient id="h3-metal" x1="0" y1="0" x2="1" y2="0.2">
						<stop offset="0%" stopColor="#0a1724" />
						<stop offset="70%" stopColor="#163b52" />
						<stop offset="100%" stopColor="#2a6a86" />
					</linearGradient>
				</defs>
				<rect width={W} height={H} fill="#050811" />
				<g stroke={PAL.cyan} fill="none">
					{Array.from({ length: 16 }, (_, i) => {
						const y = 120 + i * 54;
						return <line key={i} x1={-60 - seeded(i) * 160} y1={y} x2={300 + seeded(i + 2) * 420} y2={y - 30} strokeWidth={1} opacity={0.08} />;
					})}
				</g>
				<g transform={`translate(${slide.toFixed(1)}, 0)`}>
					{/* side face */}
					<polygon points="-300,470 1960,600 1960,720 -300,980" fill="#081420" stroke="rgba(0,255,255,0.3)" strokeWidth={1.4} />
					{/* top face */}
					<polygon points="-300,470 1960,600 -300,720" fill="url(#h3-metal)" stroke="rgba(0,255,255,0.5)" strokeWidth={1.6} />
					{/* ridge highlight */}
					<path d="M-300,470 L1960,600" stroke={PAL.cyan} strokeWidth={3} opacity={0.85} filter="url(#h3-bloom)" />
					<path d="M-300,720 L1960,600" stroke="rgba(0,255,255,0.35)" strokeWidth={1.2} />
					{/* seams */}
					{seams.map((sm, i) => (
						<line key={i} x1={sm.x} y1={sm.topY} x2={sm.x} y2={sm.botY} stroke="rgba(0,255,255,0.18)" strokeWidth={1} />
					))}
					{/* speed streaks */}
					{Array.from({ length: 8 }, (_, i) => (
						<line key={i} x1={-260} y1={780 + i * 20} x2={-20 + seeded(i) * 120} y2={760 + i * 20} stroke={PAL.cyan} strokeWidth={1.4} opacity={0.25} />
					))}
					<circle cx={tip.x} cy={tip.y} r={110} fill={glowId('h3', 'white')} opacity={0.8} style={{ mixBlendMode: 'screen' }} />
					<circle cx={tip.x} cy={tip.y} r={8} fill="#ffffff" />
				</g>
				{/* scale bracket */}
				<g stroke={PAL.amber} fill="none" strokeWidth={1.5} opacity={0.8}>
					<path d="M180,1000 L1770,860" />
					<path d="M180,980 L180,1020" />
					<path d="M1770,840 L1770,880" />
				</g>
				<text x={880} y={1030} fill={PAL.amber} fontFamily={MONO} fontSize={16} letterSpacing="3">22.0 M</text>
			</svg>
			<div style={{ position: 'absolute', left: 80, top: 140 }}>
				<BigWord size={130}>TWENTY TWO</BigWord>
				<BigWord size={130} color={PAL.cyan} style={{ marginTop: -8 }}>METERS</BigWord>
			</div>
		</AbsoluteFill>
	);
};
