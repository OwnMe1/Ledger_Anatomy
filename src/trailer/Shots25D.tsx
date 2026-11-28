import React from 'react';
import { AbsoluteFill, interpolate, interpolateColors, useCurrentFrame, useVideoConfig } from 'remotion';
import { clamp, FONT_HEAD } from '../components/theme';

const C = {
	bg: '#050811',
	deep: '#02040A',
	blue: '#3B82F6',
	coral: '#F43F5E',
	amber: '#FB923C',
	lime: '#A3E635',
	white: '#F8FAFC',
	dim: '#94A3B8',
	line: '#1A2A44',
};

const seed = (n: number) => {
	const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
	return x - Math.floor(x);
};

const MountainPortal: React.FC<{ xray?: number; y?: number }> = ({ xray = 0, y = 0 }) => (
	<g transform={`translate(0 ${y})`}>
		<polygon points="660,760 1260,760 1130,180 790,180" fill="#01030A" stroke={C.line} strokeWidth={3} opacity={1 - xray * 0.7} />
		{Array.from({ length: 9 }, (_, i) => (
			<line key={i} x1={700 + i * 60} y1={740} x2={820 + i * 40} y2={200} stroke={C.blue} strokeWidth={1} opacity={xray * 0.45} />
		))}
		<path d="M 860 760 L 860 520 A 100 100 0 0 1 1060 520 L 1060 760 Z" fill="#000" stroke={C.blue} strokeWidth={3} opacity={0.9} />
	</g>
);

export const Shot1: React.FC = () => {
	const frame = useCurrentFrame();
	const { durationInFrames } = useVideoConfig();
	const t = frame / durationInFrames;
	const scroll = (t * 780) % 78;
	return (
		<AbsoluteFill style={{ backgroundColor: C.deep, overflow: 'hidden' }}>
			<div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 8%, #0A1730, #02040A 62%)' }} />
			<svg viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
				<polygon points="0,1080 760,300 1160,300 1920,1080" fill="#060B14" />
				{Array.from({ length: 24 }, (_, i) => {
					const p = ((i * 72 + scroll) % 780) / 780;
					const yy = 1080 - p * 780;
					const half = 960 - p * 400;
					return <line key={i} x1={960 - half} y1={yy} x2={960 + half} y2={yy} stroke={C.line} strokeWidth={2} opacity={0.35 - p * 0.25} />;
				})}
				<line x1="760" y1="1080" x2="900" y2="300" stroke={C.white} strokeWidth={5} opacity={0.9} />
				<line x1="1160" y1="1080" x2="1020" y2="300" stroke={C.white} strokeWidth={5} opacity={0.9} />
				<MountainPortal />
				<g transform={`translate(0 ${-t * 130})`}>
					<polygon points="810,1080 1110,1080 1040,720 880,720" fill="#0A1424" stroke={C.blue} strokeWidth={2} />
					<polygon points="880,720 1040,720 1000,650 920,650" fill="#0E1B30" stroke={C.blue} strokeWidth={2} />
					<polygon points="900,980 1020,980 1020,1040 900,1040" fill={C.amber} opacity={0.85} />
				</g>
				{[260, 400, 1520, 1660].map((x, i) => (
					<polygon key={i} points={`${x},1080 ${x + 55},960 ${x + 120},1080`} fill="#0B1A18" stroke="#1F4D3A" strokeWidth={2} />
				))}
			</svg>
			<AbsoluteFill style={{ backgroundColor: C.amber, opacity: Math.max(0, 0.3 - frame / 10) }} />
		</AbsoluteFill>
	);
};

export const Shot3: React.FC = () => {
	const frame = useCurrentFrame();
	const { durationInFrames } = useVideoConfig();
	const t = frame / durationInFrames;
	const color = interpolateColors(t, [0, 0.5, 1], [C.blue, C.amber, C.coral]);
	const shakeX = Math.sin(frame * 4.1) * 9 + Math.sin(frame * 7.3) * 4;
	const shakeY = Math.cos(frame * 3.7) * 6;
	return (
		<AbsoluteFill style={{ backgroundColor: C.deep, overflow: 'hidden' }}>
			<div style={{ position: 'absolute', inset: 0, transform: `translate(${shakeX}px, ${shakeY}px)` }}>
				<svg viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
					{Array.from({ length: 18 }, (_, i) => {
						const p = i / 18;
						return <ellipse key={i} cx={960} cy={540} rx={920 - p * 860} ry={540 - p * 500} fill="none" stroke={i % 2 ? C.line : color} strokeWidth={2} opacity={0.18 + p * 0.5} />;
					})}
					<ellipse cx={960} cy={540} rx={34} ry={24} fill={C.white} opacity={0.9} />
					<path
						d={`M 420 540 C 520 ${300 - t * 70}, 700 ${300 - t * 70}, 960 540 C 700 ${780 + t * 70}, 520 ${780 + t * 70}, 420 540 Z`}
						fill={color}
						opacity={0.22}
						stroke={color}
						strokeWidth={4}
					/>
					<polygon points="0,360 280,455 280,625 0,720" fill="#0A1424" stroke={C.line} strokeWidth={2} />
				</svg>
			</div>
		</AbsoluteFill>
	);
};

export const Shot4: React.FC = () => (
	<AbsoluteFill style={{ backgroundColor: '#01030A', overflow: 'hidden' }}>
		<svg viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
			{Array.from({ length: 18 }, (_, i) => {
				const p = i / 18;
				return <ellipse key={i} cx={960} cy={540} rx={880 - p * 840} ry={520 - p * 500} fill="none" stroke={C.line} strokeWidth={2} opacity={0.18 + p * 0.4} />;
			})}
			<ellipse cx={960} cy={540} rx={44} ry={30} fill={C.white} opacity={0.7} />
			<path d="M 420 540 C 560 300, 740 300, 960 540 C 740 780, 560 780, 420 540 Z" fill={C.coral} opacity={0.18} stroke={C.coral} strokeWidth={4} />
		</svg>
		<AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 50%, transparent 22%, rgba(2,4,10,0.82) 100%)' }} />
	</AbsoluteFill>
);

const WallEvent: React.FC<{ local: number }> = ({ local }) => {
	const fall = Math.min(1, local / 20);
	return (
		<AbsoluteFill style={{ backgroundColor: '#000' }}>
			<svg viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
				<rect x={0} y={0} width={960} height={1080} fill="#1F2937" />
				{Array.from({ length: 8 }, (_, i) => (
					<rect key={i} x={960 + i * 120} y={0} width={118} height={1080} fill={i % 2 === 0 ? '#273449' : '#1B2436'} transform={`translate(${seed(i) * 120 * fall} ${(seed(i + 10) * 700 + 260) * fall}) rotate(${(seed(i + 20) - 0.5) * 40 * fall} 1020 540)`} />
				))}
				<path d="M 1200 80 L 1260 320 L 1180 470 L 1300 690 L 1230 890 L 1320 1080" fill="none" stroke="#0A0F18" strokeWidth={14} />
			</svg>
		</AbsoluteFill>
	);
};

const NeedleEvent: React.FC<{ local: number }> = ({ local }) => {
	const hit = Math.min(1, local / 18);
	return (
		<AbsoluteFill style={{ backgroundColor: '#050811' }}>
			<svg viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
				<rect x={260} y={720} width={1400} height={240} fill="#111C30" stroke={C.blue} strokeWidth={3} />
				<path d="M 420 900 A 540 540 0 0 1 1500 900" fill="none" stroke={C.line} strokeWidth={22} />
				{Array.from({ length: 25 }, (_, i) => {
					const a = Math.PI + (i / 24) * Math.PI;
					return <line key={i} x1={960 + Math.cos(a) * 500} y1={900 + Math.sin(a) * 500} x2={960 + Math.cos(a) * 530} y2={900 + Math.sin(a) * 530} stroke={C.dim} strokeWidth={2} />;
				})}
				<line x1={960} y1={900} x2={960 + Math.cos(Math.PI + 0.3 + hit * 1.1) * 480} y2={900 + Math.sin(Math.PI + 0.3 + hit * 1.1) * 480} stroke={C.white} strokeWidth={8} strokeLinecap="round" />
				<rect x={1230} y={300 + (1 - hit) * 120} width={360} height={40} fill="#6B7280" stroke={C.dim} strokeWidth={2} />
			</svg>
		</AbsoluteFill>
	);
};

const NoseEvent: React.FC<{ local: number }> = ({ local }) => (
	<AbsoluteFill style={{ backgroundColor: '#050811' }}>
		<svg viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
			<polygon points="0,1080 0,520 1500,460 1880,540 1500,620 0,560" fill="#0E1B30" stroke={C.blue} strokeWidth={3} />
			<polygon points="0,560 1500,620 1880,540 1500,460 0,520" fill="#13233D" opacity={0.5} />
			<line x1={0} y1={540} x2={1880} y2={540} stroke={C.white} strokeOpacity={0.25} strokeWidth={2} />
			{Array.from({ length: 9 }, (_, i) => (
				<circle key={i} cx={260 + i * 160} cy={540 + Math.sin(i) * 20} r={10} fill={C.dim} opacity={Math.min(1, local / 8)} />
			))}
		</svg>
	</AbsoluteFill>
);

export const Shot6: React.FC = () => {
	const frame = useCurrentFrame();
	const part = Math.min(2, Math.floor(frame / 24));
	const local = frame % 24;
	const text = part === 0 ? 'EIGHT TIMES' : part === 1 ? 'TWO HUNDRED SEVENTY' : 'TWENTY TWO METERS';
	return (
		<AbsoluteFill style={{ backgroundColor: '#000' }}>
			{part === 0 ? <WallEvent local={local} /> : null}
			{part === 1 ? <NeedleEvent local={local} /> : null}
			{part === 2 ? <NoseEvent local={local} /> : null}
			<div
				style={{
					position: 'absolute',
					inset: 0,
					display: 'flex',
					alignItems: 'center',
					justifyContent: 'center',
					textAlign: 'center',
					padding: '0 80px',
					fontFamily: FONT_HEAD,
					fontWeight: 700,
					fontSize: part === 1 ? 116 : 150,
					lineHeight: 0.94,
					letterSpacing: -5,
					color: C.white,
					textShadow: '0 10px 60px rgba(0,0,0,0.9)',
				}}
			>
				{text}
			</div>
		</AbsoluteFill>
	);
};

export const Shot7: React.FC = () => {
	const frame = useCurrentFrame();
	const { durationInFrames } = useVideoConfig();
	const t = frame / durationInFrames;
	const birdY = interpolate(t, [0, 0.55, 1], [-180, 520, 552], clamp);
	const ripple = interpolate(t, [0.45, 0.8, 1], [0, 1, 0.6], clamp);
	return (
		<AbsoluteFill style={{ backgroundColor: '#031018', overflow: 'hidden' }}>
			<div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, #061623 0%, #0A2A38 52%, #041018 100%)' }} />
			<svg viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
				{Array.from({ length: 14 }, (_, i) => (
					<path key={i} d={`M 0 ${620 + i * 30} Q 480 ${610 + i * 30 + Math.sin(i) * 8} 960 ${622 + i * 30} T 1920 ${620 + i * 30}`} fill="none" stroke="#1E6B7A" strokeWidth={2} opacity={0.18} />
				))}
				<g transform={`translate(960 ${birdY})`}>
					<ellipse cx={0} cy={0} rx={46} ry={24} fill="#0E4C8A" />
					<ellipse cx={26} cy={-6} rx={22} ry={16} fill="#FB923C" />
					<circle cx={40} cy={-12} r={5} fill="#F8FAFC" />
					<polygon points="44,-14 150,40 42,-4" fill="#FB923C" />
					<polygon points="-10,-18 -46,-70 20,-30" fill="#3B82F6" />
					<polygon points="16,-20 70,-64 44,-8" fill="#2563A8" />
				</g>
				<ellipse cx={960} cy={578} rx={150 * ripple + 20} ry={18 * ripple + 4} fill="none" stroke="#7DD3FC" strokeWidth={3} opacity={0.5 * ripple} />
				<ellipse cx={960} cy={578} rx={70 * ripple + 10} ry={8 * ripple + 2} fill="none" stroke="#BAE6FD" strokeWidth={2} opacity={0.6 * ripple} />
			</svg>
		</AbsoluteFill>
	);
};

export const Shot9: React.FC = () => {
	const frame = useCurrentFrame();
	const { durationInFrames } = useVideoConfig();
	const push = frame / durationInFrames;
	return (
		<AbsoluteFill style={{ backgroundColor: '#04070E', overflow: 'hidden' }}>
			<svg viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', transform: `scale(${1 + push * 0.04})` }}>
				<rect width={1920} height={1080} fill="#04070E" />
				{Array.from({ length: 7 }, (_, i) => {
					const p = i / 7;
					const w = 1720 - p * 1400;
					const h = 960 - p * 800;
					return <rect key={i} x={960 - w / 2} y={540 - h / 2} width={w} height={h} fill="none" stroke="#1B2A44" strokeWidth={3} opacity={0.25 + p * 0.5} />;
				})}
				<rect x={860} y={300} width={200} height={480} fill="#0A1220" stroke={C.line} />
				{[440, 490, 540].map((y, i) => (
					<g key={i}>
						<rect x={880} y={y} width={160} height={14} fill="#1E3358" />
						<rect x={880} y={y + 14} width={160} height={10} fill="#13233D" />
					</g>
				))}
				<circle cx={960} cy={540} r={3} fill={C.white} opacity={0.6} />
			</svg>
		</AbsoluteFill>
	);
};

export const Shot10: React.FC = () => {
	const frame = useCurrentFrame();
	const jitter = Math.sin(frame * 3.4) * 1.4 + Math.sin(frame * 6.1) * 0.7;
	return (
		<AbsoluteFill style={{ backgroundColor: '#02040A', overflow: 'hidden' }}>
			<div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, #02040A 0%, #071021 58%, #0A1424 100%)' }} />
			<svg viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
				<polygon points="0,760 300,420 620,560 900,300 1240,520 1560,340 1920,600 1920,1080 0,1080" fill="#06101F" />
				<path d="M 820 760 L 820 620 A 90 90 0 0 1 1000 620 L 1000 760 Z" fill="#01030A" stroke={C.blue} strokeWidth={3} opacity={0.7} />
				{[
					[120, 700, 260, 200],
					[480, 720, 220, 180],
					[1260, 700, 250, 190],
					[1560, 720, 230, 200],
				].map(([x, y, w, h], i) => (
					<g key={i}>
						<rect x={x} y={y} width={w} height={h} fill="#0A1322" stroke="#1B2A44" strokeWidth={2} />
						<polygon points={`${x - 20},${y} ${x + w / 2},${y - 70} ${x + w + 20},${y}`} fill="#0E1A2E" stroke="#1B2A44" strokeWidth={2} />
						<rect x={x + 30 + (i % 2) * 70} y={y + 50} width={50} height={44} fill="#FB923C" opacity={0.55} />
					</g>
				))}
				{Array.from({ length: 5 }, (_, i) => (
					<line key={i} x1={0} y1={200 + i * 90} x2={1920} y2={240 + i * 80} stroke="#0F1C30" strokeWidth={2} opacity={0.6} />
				))}
				<g transform={`translate(${jitter} ${jitter * 0.4})`}>
					<rect x={560} y={300} width={800} height={520} fill="#071018" stroke="#2B3E5E" strokeWidth={10} />
					<rect x={590} y={330} width={740} height={460} fill="#0B2030" stroke="#2B3E5E" strokeWidth={4} />
					<rect x={610} y={350} width={700} height={420} fill="rgba(120,170,210,0.08)" stroke="rgba(180,220,255,0.35)" strokeWidth={2} />
					<line x1={620} y1={420} x2={1300} y2={360} stroke="rgba(200,230,255,0.25)" strokeWidth={6} />
					<line x1={620} y1={700} x2={1300} y2={760} stroke="rgba(200,230,255,0.18)" strokeWidth={4} />
				</g>
			</svg>
		</AbsoluteFill>
	);
};

export const Shot11: React.FC = () => {
	const frame = useCurrentFrame();
	const empty = frame > 60;
	return (
		<AbsoluteFill style={{ backgroundColor: C.deep, overflow: 'hidden' }}>
			{!empty ? (
				<svg viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
					<polygon points="0,1080 760,300 1160,300 1920,1080" fill="#060B14" />
					<line x1="760" y1="1080" x2="900" y2="300" stroke={C.white} strokeWidth={5} opacity={0.9} />
					<line x1="1160" y1="1080" x2="1020" y2="300" stroke={C.white} strokeWidth={5} opacity={0.9} />
					<MountainPortal />
					<polygon points="820,760 1100,760 1010,520 910,520" fill="#0E1B30" stroke={C.blue} strokeWidth={3} />
					<line x1="0" y1="760" x2="1920" y2="760" stroke={C.line} strokeWidth={2} />
				</svg>
			) : (
				<svg viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
					{Array.from({ length: 20 }, (_, i) => {
						const p = i / 20;
						return <ellipse key={i} cx={960} cy={540} rx={940 - p * 900} ry={560 - p * 530} fill="none" stroke={i % 2 ? C.line : C.blue} strokeWidth={2} opacity={0.16 + p * 0.35} />;
					})}
					<ellipse cx={960} cy={540} rx={20} ry={14} fill={C.white} opacity={0.5} />
				</svg>
			)}
		</AbsoluteFill>
	);
};

export const Tail: React.FC = () => {
	const frame = useCurrentFrame();
	const { durationInFrames } = useVideoConfig();
	const fade = interpolate(frame, [0, durationInFrames], [0, 1], clamp);
	return <AbsoluteFill style={{ backgroundColor: '#000', opacity: fade }} />;
};
