import React from 'react';
import { Area, AreaChart, ReferenceLine } from 'recharts';
import { Gauge, TriangleAlert, Wind } from 'lucide-react';

const C = {
	bg: '#050811',
	cyan: '#00FFFF',
	magenta: '#FF00FF',
	red: '#FF0000',
	white: '#F8FAFC',
	dim: 'rgba(248,250,252,0.56)',
	faint: 'rgba(248,250,252,0.36)',
	line: 'rgba(0,255,255,0.18)',
	lineSoft: 'rgba(0,255,255,0.10)',
	panel: 'rgba(5,8,17,0.55)',
} as const;

const MONO = "'JetBrains Mono','SFMono-Regular',monospace";
const HEAD = "'Space Grotesk','Inter',sans-serif";
const BODY = "'Inter','Space Grotesk',sans-serif";

const ANCHOR = { x: 1156, y: 620 };
const CARD = { x: 1268, y: 226, w: 336, h: 108 };

const zoneColor = (v: number): string => (v > 0.86 ? C.red : v > 0.7 ? C.magenta : C.cyan);

const spark = [
	{ i: 0, v: 96 },
	{ i: 1, v: 108 },
	{ i: 2, v: 124 },
	{ i: 3, v: 150 },
	{ i: 4, v: 171 },
	{ i: 5, v: 196 },
	{ i: 6, v: 214 },
	{ i: 7, v: 236 },
	{ i: 8, v: 258 },
	{ i: 9, v: 270 },
];

const Panel: React.FC<{ style: React.CSSProperties; children: React.ReactNode }> = ({ style, children }) => (
	<div
		style={{
			position: 'absolute',
			background: 'linear-gradient(180deg, rgba(6,10,20,0.72), rgba(5,8,17,0.46))',
			border: `1px solid ${C.line}`,
			boxShadow: '0 0 0 1px rgba(0,0,0,0.4), inset 0 1px 0 rgba(0,255,255,0.08)',
			...style,
		}}
	>
		{children}
	</div>
);

const CornerTicks: React.FC<{ color?: string }> = ({ color = C.line }) => (
	<>
		<svg width="9" height="9" viewBox="0 0 9 9" style={{ position: 'absolute', left: 3, top: 3, pointerEvents: 'none' }}>
			<path d="M0,9 L0,0 L9,0" fill="none" stroke={color} strokeWidth="1" />
		</svg>
		<svg width="9" height="9" viewBox="0 0 9 9" style={{ position: 'absolute', right: 3, top: 3, pointerEvents: 'none' }}>
			<path d="M9,9 L9,0 L0,0" fill="none" stroke={color} strokeWidth="1" />
		</svg>
		<svg width="9" height="9" viewBox="0 0 9 9" style={{ position: 'absolute', left: 3, bottom: 3, pointerEvents: 'none' }}>
			<path d="M0,0 L0,9 L9,9" fill="none" stroke={color} strokeWidth="1" />
		</svg>
		<svg width="9" height="9" viewBox="0 0 9 9" style={{ position: 'absolute', right: 3, bottom: 3, pointerEvents: 'none' }}>
			<path d="M9,0 L9,9 L0,9" fill="none" stroke={color} strokeWidth="1" />
		</svg>
	</>
);

const GaugeSVG: React.FC<{ value: number }> = ({ value }) => {
	const x0 = 8;
	const x1 = 372;
	const w = x1 - x0;
	const y = 42;
	const v = Math.min(1, Math.max(0, value));
	const nx = x0 + v * w;
	const color = zoneColor(v);
	const ticks = Array.from({ length: 21 }, (_, i) => i / 20);
	return (
		<svg width={380} height={84} viewBox="0 0 380 84" style={{ display: 'block' }}>
			<defs>
				<linearGradient id="gaugeFill" x1="0" y1="0" x2="1" y2="0">
					<stop offset="0%" stopColor={C.cyan} stopOpacity="0.9" />
					<stop offset="70%" stopColor={C.magenta} stopOpacity="0.95" />
					<stop offset="100%" stopColor={C.red} stopOpacity="1" />
				</linearGradient>
			</defs>
			<rect x={x0} y={y - 8} width={w * 0.7} height={16} fill="rgba(0,255,255,0.06)" />
			<rect x={x0 + w * 0.7} y={y - 8} width={w * 0.16} height={16} fill="rgba(255,0,255,0.10)" />
			<rect x={x0 + w * 0.86} y={y - 8} width={w * 0.14} height={16} fill="rgba(255,0,0,0.16)" />
			<rect x={x0} y={y - 1.5} width={Math.max(0, nx - x0)} height={3} fill="url(#gaugeFill)" />
			{ticks.map((t, i) => {
				const tx = x0 + t * w;
				const major = i % 5 === 0;
				return (
					<line
						key={i}
						x1={tx}
						y1={y + (major ? 12 : 7)}
						x2={tx}
						y2={y + (major ? 19 : 14)}
						stroke={t > 0.86 ? 'rgba(255,60,60,0.55)' : C.lineSoft}
						strokeWidth={1}
					/>
				);
			})}
			<line x1={x0 + w * 0.78} y1={y - 16} x2={x0 + w * 0.78} y2={y - 8} stroke="rgba(255,0,255,0.5)" strokeWidth={1} />
			<line
				x1={nx}
				y1={y - 22}
				x2={nx}
				y2={y + 20}
				stroke={color}
				strokeWidth={2}
				style={{ filter: `drop-shadow(0 0 6px ${color})` }}
			/>
			<circle cx={nx} cy={y} r={3.6} fill={color} style={{ filter: `drop-shadow(0 0 8px ${color})` }} />
			<text x={x0} y={80} fill={C.faint} fontFamily={MONO} fontSize={9} letterSpacing="0.1em">
				0
			</text>
			<text x={x1} y={80} fill={C.faint} fontFamily={MONO} fontSize={9} letterSpacing="0.1em" textAnchor="end">
				100
			</text>
			<text x={x0 + w * 0.7} y={80} fill="rgba(255,0,255,0.6)" fontFamily={MONO} fontSize={9} letterSpacing="0.1em">
				RATED
			</text>
		</svg>
	);
};

export const PressureHud: React.FC<{ pressure: number; velocity: number }> = ({ pressure, velocity }) => {
	const attach = { x: CARD.x + CARD.w / 2, y: CARD.y + CARD.h };
	const elbow = { x: ANCHOR.x, y: attach.y };

	return (
		<>
			{/* full-screen technical overlay: corner marks, reticle, leader line */}
			<svg
				width="1920"
				height="1080"
				viewBox="0 0 1920 1080"
				style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
				fill="none"
			>
				<g stroke="rgba(0,255,255,0.28)" strokeWidth="1">
					<path d="M30,54 L30,30 L54,30" />
					<path d="M1890,54 L1890,30 L1866,30" />
					<path d="M30,1026 L30,1050 L54,1050" />
					<path d="M1890,1026 L1890,1050 L1866,1050" />
				</g>
				{/* targeting reticle around the pressure piston */}
				<g stroke="rgba(255,0,255,0.55)" strokeWidth="1">
					<path d="M1054,548 L1054,524 L1078,524" />
					<path d="M1284,548 L1284,524 L1260,524" />
					<path d="M1054,700 L1054,724 L1078,724" />
					<path d="M1284,700 L1284,724 L1260,724" />
					<path d="M1058,520 L1280,520" strokeDasharray="2 8" stroke="rgba(255,0,255,0.22)" />
					<path d="M1058,728 L1280,728" strokeDasharray="2 8" stroke="rgba(255,0,255,0.22)" />
				</g>
				<g stroke="rgba(0,255,255,0.5)" strokeWidth="1">
					<path d={`M${ANCHOR.x - 16},${ANCHOR.y} L${ANCHOR.x + 16},${ANCHOR.y}`} />
					<path d={`M${ANCHOR.x},${ANCHOR.y - 16} L${ANCHOR.x},${ANCHOR.y + 16}`} />
				</g>
				<circle cx={ANCHOR.x} cy={ANCHOR.y} r={7} stroke={C.magenta} strokeWidth={1} />
				<circle cx={ANCHOR.x} cy={ANCHOR.y} r={2} fill={C.magenta} />
				{/* leader line */}
				<polyline
					points={`${attach.x},${attach.y} ${elbow.x},${elbow.y} ${ANCHOR.x},${ANCHOR.y}`}
					stroke="rgba(255,0,255,0.75)"
					strokeWidth="1"
				/>
				<polyline
					points={`${attach.x},${attach.y} ${elbow.x},${elbow.y} ${ANCHOR.x},${ANCHOR.y}`}
					stroke="rgba(255,0,255,0.18)"
					strokeWidth="4"
				/>
			</svg>

			{/* top status bar */}
			<div
				style={{
					position: 'absolute',
					top: 0,
					left: 0,
					right: 0,
					height: 72,
					display: 'flex',
					alignItems: 'center',
					justifyContent: 'space-between',
					padding: '0 48px',
					borderBottom: `1px solid ${C.line}`,
					background: 'linear-gradient(180deg, rgba(5,8,17,0.92), rgba(5,8,17,0.15))',
				}}
			>
				<div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
					<svg width="26" height="26" viewBox="0 0 26 26" fill="none">
						<rect x="1" y="1" width="24" height="24" stroke="rgba(0,255,255,0.45)" />
						<rect x="7" y="7" width="12" height="12" stroke={C.cyan} strokeWidth="1.5" />
						<path d="M13,2 L13,7 M13,19 L13,24 M2,13 L7,13 M19,13 L24,13" stroke="rgba(0,255,255,0.7)" />
					</svg>
					<span style={{ fontFamily: HEAD, fontWeight: 600, fontSize: 15, letterSpacing: '0.30em', color: C.white }}>
						KINETIC OVERDRIVE
					</span>
					<span style={{ width: 1, height: 20, background: C.line }} />
					<span style={{ fontFamily: MONO, fontSize: 11, letterSpacing: '0.20em', color: C.dim }}>
						STRUCTURAL TELEMETRY
					</span>
				</div>
				<div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
					<span style={{ fontFamily: MONO, fontSize: 11, letterSpacing: '0.18em', color: C.faint }}>BORE SECTION 04</span>
					<span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
						<span
							style={{
								width: 8,
								height: 8,
								borderRadius: '50%',
								background: C.red,
								boxShadow: `0 0 10px ${C.red}`,
							}}
						/>
						<span style={{ fontFamily: MONO, fontSize: 11, letterSpacing: '0.18em', color: C.red }}>LIVE</span>
					</span>
				</div>
			</div>

			{/* top-right pressure callout */}
			<div
				style={{
					position: 'absolute',
					left: CARD.x,
					top: CARD.y,
					width: CARD.w,
					height: CARD.h,
					background: 'linear-gradient(180deg, rgba(12,6,16,0.82), rgba(5,8,17,0.55))',
					border: '1px solid rgba(255,0,255,0.36)',
					borderLeft: `3px solid ${C.magenta}`,
					boxShadow: '0 0 24px rgba(255,0,255,0.12), inset 0 1px 0 rgba(255,0,255,0.10)',
					padding: '14px 18px',
					boxSizing: 'border-box',
				}}
			>
				<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
					<span style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '0.22em', color: 'rgba(255,0,255,0.7)' }}>SENSOR 12 / BOW</span>
					<TriangleAlert size={14} color={C.red} />
				</div>
				<div style={{ marginTop: 6, fontFamily: HEAD, fontWeight: 700, fontSize: 26, letterSpacing: '0.02em', color: C.white, lineHeight: 1.05 }}>
					PRESSURE:
					<br />
					<span
						style={{
							color: C.magenta,
							textShadow: `0 0 18px ${C.magenta}99, -1.5px 0 rgba(255,0,80,0.55), 1.5px 0 rgba(0,200,255,0.55)`,
						}}
					>
						CRITICAL
					</span>
				</div>
				<div style={{ marginTop: 8, fontFamily: MONO, fontSize: 9, letterSpacing: '0.20em', color: C.faint }}>
					SHOCK FRONT — PISTON FORMING
				</div>
				<CornerTicks color="rgba(255,0,255,0.32)" />
			</div>

			{/* pressure gauge */}
			<Panel style={{ left: 48, bottom: 44, width: 420, padding: '16px 20px 14px' }}>
				<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
					<div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
						<Gauge size={14} color={C.cyan} />
						<span style={{ fontFamily: MONO, fontSize: 11, letterSpacing: '0.22em', color: C.dim }}>BORE PRESSURE</span>
					</div>
					<span style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '0.18em', color: C.faint }}>CH-04</span>
				</div>
				<div style={{ marginTop: 8 }}>
					<GaugeSVG value={pressure} />
				</div>
				<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
					<div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
						<TriangleAlert size={16} color={C.red} />
						<span
							style={{
								fontFamily: HEAD,
								fontWeight: 700,
								fontSize: 21,
								letterSpacing: '0.05em',
								color: C.red,
								textShadow: `0 0 16px ${C.red}88, -1.5px 0 rgba(255,0,80,0.5), 1.5px 0 rgba(0,200,255,0.5)`,
							}}
						>
							CRITICAL
						</span>
					</div>
					<span style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '0.16em', color: C.faint }}>LIMIT EXCEEDED</span>
				</div>
			</Panel>

			{/* velocity panel */}
			<Panel style={{ right: 48, bottom: 44, width: 380, padding: '16px 20px 14px' }}>
				<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
					<div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
						<Wind size={14} color={C.cyan} />
						<span style={{ fontFamily: MONO, fontSize: 11, letterSpacing: '0.22em', color: C.dim }}>TRAIN VELOCITY</span>
					</div>
					<span style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '0.18em', color: C.faint }}>TRK-01</span>
				</div>
				<div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 4 }}>
					<div style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
						<span
							style={{
								fontFamily: HEAD,
								fontWeight: 700,
								fontSize: 68,
								lineHeight: 0.86,
								letterSpacing: '-0.02em',
								color: C.white,
								textShadow: '0 0 24px rgba(0,255,255,0.28)',
							}}
						>
							{velocity}
						</span>
						<span style={{ fontFamily: MONO, fontWeight: 600, fontSize: 18, letterSpacing: '0.14em', color: C.cyan }}>KM/H</span>
					</div>
				</div>
				<div style={{ marginTop: 6 }}>
					<AreaChart width={338} height={52} data={spark} margin={{ top: 4, right: 2, left: 2, bottom: 0 }}>
						<defs>
							<linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1">
								<stop offset="0%" stopColor={C.cyan} stopOpacity={0.45} />
								<stop offset="100%" stopColor={C.cyan} stopOpacity={0} />
							</linearGradient>
						</defs>
						<ReferenceLine y={250} stroke="rgba(255,0,255,0.55)" strokeDasharray="3 4" />
						<Area
							type="monotone"
							dataKey="v"
							stroke={C.cyan}
							strokeWidth={1.6}
							fill="url(#sparkFill)"
							isAnimationActive={false}
							dot={false}
						/>
					</AreaChart>
				</div>
				<div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 2 }}>
					<span style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '0.18em', color: C.faint }}>TUNNEL LIMIT EXCEEDED</span>
					<span style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '0.18em', color: 'rgba(255,0,255,0.6)' }}>RATED 250</span>
				</div>
			</Panel>

			{/* vertical state legend */}
			<div style={{ position: 'absolute', right: 52, top: 300, width: 168 }}>
				<div style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '0.22em', color: C.dim, marginBottom: 10 }}>PRESSURE STATE</div>
				<div style={{ display: 'flex', gap: 12 }}>
					<div
						style={{
							width: 6,
							height: 176,
							background: `linear-gradient(180deg, ${C.red}, ${C.magenta} 32%, ${C.cyan} 92%)`,
							boxShadow: `0 0 12px ${C.magenta}55`,
							position: 'relative',
						}}
					>
						<div
							style={{
								position: 'absolute',
								left: -5,
								top: 24,
								width: 16,
								height: 2,
								background: C.white,
								boxShadow: `0 0 8px ${C.white}`,
							}}
						/>
					</div>
					<div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: 176 }}>
						<span style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '0.12em', color: C.red }}>CRITICAL</span>
						<span style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '0.12em', color: C.magenta }}>ELEVATED</span>
						<span style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '0.12em', color: C.cyan }}>NOMINAL</span>
					</div>
				</div>
			</div>

			{/* bottom micro readout */}
			<div
				style={{
					position: 'absolute',
					left: '50%',
					bottom: 22,
					transform: 'translateX(-50%)',
					display: 'flex',
					gap: 22,
					alignItems: 'center',
					fontFamily: MONO,
					fontSize: 9,
					letterSpacing: '0.22em',
					color: C.faint,
					whiteSpace: 'nowrap',
				}}
			>
				<span>ISO 30° SECTION</span>
				<span style={{ width: 40, height: 1, background: C.lineSoft }} />
				<span>AIR DENSITY RISING</span>
				<span style={{ width: 40, height: 1, background: C.lineSoft }} />
				<span style={{ color: 'rgba(255,0,255,0.65)' }}>VENT PATH BLOCKED</span>
			</div>

			{/* global scanlines + vignette */}
			<div
				style={{
					position: 'absolute',
					inset: 0,
					pointerEvents: 'none',
					backgroundImage: 'repeating-linear-gradient(to bottom, rgba(255,255,255,0.028) 0px, rgba(255,255,255,0.028) 1px, transparent 1px, transparent 3px)',
					mixBlendMode: 'overlay',
				}}
			/>
			<div
				style={{
					position: 'absolute',
					inset: 0,
					pointerEvents: 'none',
					background: 'radial-gradient(ellipse at 52% 46%, rgba(0,0,0,0) 34%, rgba(0,0,0,0.42) 78%, rgba(0,0,0,0.72) 100%)',
				}}
			/>
			<svg width="1920" height="1080" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', opacity: 0.05, mixBlendMode: 'overlay' }}>
				<filter id="grain">
					<feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" />
					<feColorMatrix type="saturate" values="0" />
				</filter>
				<rect width="1920" height="1080" filter="url(#grain)" />
			</svg>
		</>
	);
};

export const HUD_FONT_BODY = BODY;
export { Panel, CornerTicks, C as HUD_COLORS, MONO as HUD_MONO, HEAD as HUD_HEAD };
