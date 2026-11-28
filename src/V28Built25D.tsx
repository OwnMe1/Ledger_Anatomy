import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { V28Audio, V28_IMPACT_FRAME } from './V28Audio';

const P = {
	bg: '#050811',
	deep: '#02040A',
	blue: '#3B82F6',
	coral: '#F43F5E',
	amber: '#FB923C',
	lime: '#A3E635',
	white: '#F8FAFC',
	muted: '#94A3B8',
};

const seed = (n: number) => {
	const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
	return x - Math.floor(x);
};

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

const BUSHES = [
	{ x: 120, y: 820, s: 1.15 },
	{ x: 300, y: 800, s: 0.85 },
	{ x: 1620, y: 810, s: 1.05 },
	{ x: 1780, y: 840, s: 1.25 },
	{ x: 220, y: 980, s: 1.9 },
	{ x: 1720, y: 1000, s: 2.1 },
	{ x: -30, y: 910, s: 2.2 },
	{ x: 1910, y: 930, s: 2.3 },
];

const Bush: React.FC<{ x: number; y: number; s: number; i: number }> = ({ x, y, s, i }) => (
	<g transform={`translate(${x} ${y}) scale(${s})`}>
		<ellipse cx={0} cy={10} rx={54} ry={26} fill="#071018" opacity={0.85} />
		<polygon points="-52,6 -34,-34 -8,-18 12,-46 34,-16 56,2 40,26 -38,28" fill={i % 2 === 0 ? '#122A26' : '#0E2230'} stroke="#1F4D3A" strokeWidth={2} />
		<polygon points="-30,-10 -18,-34 2,-20 14,-38 30,-12 16,2 -22,4" fill="#1B3B33" />
		<circle cx={-14} cy={-18} r={3} fill={P.lime} opacity={0.7} />
		<circle cx={20} cy={-22} r={2.4} fill={P.lime} opacity={0.5} />
	</g>
);

const V28Built25D: React.FC = () => {
	const frame = useCurrentFrame();
	const out = V28_IMPACT_FRAME;
	const blast = Math.max(0, frame - out);
	const shake = frame < out ? 0 : Math.min(1, blast / 18);
	const shakeX = (Math.sin(frame * 3.7) + Math.sin(frame * 6.2) * 0.5) * 20 * shake;
	const shakeY = (Math.cos(frame * 4.3) + Math.sin(frame * 7.1) * 0.4) * 13 * shake;
	const driftX = Math.sin(frame / 95) * 6;
	const driftY = Math.cos(frame / 120) * 3;
	const camX = driftX + shakeX;
	const camY = driftY + shakeY;
	const push = clamp01(blast / 70);
	const zoom = 1 + push * 0.08;
	const dustT = clamp01(blast / 70);

	const debris = Array.from({ length: 160 }, (_, i) => {
		const x0 = 140 + seed(i) * 1640;
		const y0 = 720 + seed(i + 1) * 300;
		const leaf = i % 3 === 0;
		const delay = seed(i + 7) * 10;
		const local = clamp01((frame - out - delay) / 55);
		return {
			i,
			leaf,
			x: x0 + (seed(i + 5) - 0.5) * 980 * local + (x0 - 960) * local * 0.25,
			y: y0 - (140 + seed(i + 6) * 620) * local,
			size: (leaf ? 9 : 5) + seed(i + 2) * (leaf ? 13 : 8),
			rot: seed(i + 3) * 360 + local * (leaf ? 520 : 160),
			scale: 1 + local * 2.6,
			opacity: local > 0 ? 0.95 - local * 0.15 : 0.85,
			local,
		};
	});

	const dust = Array.from({ length: 90 }, (_, i) => {
		const angle = seed(i) * Math.PI * 2;
		const radius = seed(i + 1) * 260;
		return {
			x: 960 + Math.cos(angle) * radius + (seed(i + 2) - 0.5) * 700 * dustT,
			y: 560 + Math.sin(angle) * radius * 0.5 - 200 * dustT + 120 * seed(i + 3),
			r: 20 + seed(i + 4) * 70 + dustT * 90,
			o: (0.05 + seed(i + 5) * 0.16) * (0.4 + dustT * 0.6),
		};
	});

	return (
		<AbsoluteFill style={{ backgroundColor: P.deep, overflow: 'hidden' }}>
			<V28Audio />
			<div style={{ position: 'absolute', inset: 0, transform: `scale(${zoom})`, transformOrigin: '50% 62%' }}>
				{/* sky */}
				<div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, #01030A 0%, #071021 55%, #0B1424 100%)' }} />
				{Array.from({ length: 70 }, (_, i) => (
					<div
						key={`star-${i}`}
						style={{
							position: 'absolute',
							left: seed(i + 10) * 1920,
							top: seed(i + 20) * 520,
							width: 1 + seed(i + 30) * 2,
							height: 1 + seed(i + 30) * 2,
							borderRadius: '50%',
							background: 'rgba(220,230,255,0.7)',
							opacity: 0.3 + seed(i + 40) * 0.6,
						}}
					/>
				))}
				<div style={{ position: 'absolute', left: 1500, top: 100, width: 70, height: 70, borderRadius: '50%', background: 'radial-gradient(circle, rgba(230,238,255,0.85), rgba(230,238,255,0.1) 65%, transparent 70%)' }} />

				{/* mountain + portal + ground */}
				<div style={{ position: 'absolute', inset: 0, transform: `translate(${camX * 0.28}px, ${camY * 0.28}px)` }}>
					<svg viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
						<polygon points="0,780 260,470 470,560 720,300 980,500 1230,320 1520,540 1920,400 1920,1080 0,1080" fill="#06101F" />
						<polygon points="0,830 300,620 560,700 820,520 1100,680 1380,560 1700,720 1920,620 1920,1080 0,1080" fill="#0A1628" />
					</svg>
				</div>

				<div style={{ position: 'absolute', inset: 0, transform: `translate(${camX * 0.48}px, ${camY * 0.48}px)` }}>
					<svg viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
						<defs>
							<radialGradient id="v28-headlight" cx="50%" cy="50%" r="50%">
								<stop offset="0%" stopColor="#FFF4D6" stopOpacity="0.95" />
								<stop offset="35%" stopColor={P.amber} stopOpacity="0.55" />
								<stop offset="100%" stopColor={P.amber} stopOpacity="0" />
							</radialGradient>
							<linearGradient id="v28-concrete" x1="0" y1="0" x2="0" y2="1">
								<stop offset="0%" stopColor="#22355A" />
								<stop offset="100%" stopColor="#101C34" />
							</linearGradient>
						</defs>
						<polygon points="700,790 750,300 1170,300 1220,790" fill="url(#v28-concrete)" stroke="#35507A" strokeWidth={4} />
						<path d="M 840 790 L 840 500 A 120 120 0 0 1 1080 500 L 1080 790 Z" fill="#01030A" stroke="#3B5A88" strokeWidth={4} />
						<path d="M 840 500 A 120 120 0 0 1 1080 500" fill="none" stroke="#4B6D9E" strokeWidth={10} opacity={0.55} />
						<polygon points="750,300 1170,300 1160,330 760,330" fill="#2B4470" opacity={0.8} />
						<ellipse cx={960} cy={560} rx={150} ry={150} fill="url(#v28-headlight)" opacity={1 - dustT * 0.55} />
						<polygon points="760,790 1160,790 1500,1080 420,1080" fill="#03060D" />
						<polygon points="860,790 1060,790 1240,1080 680,1080" fill="#0A1322" />
						{Array.from({ length: 10 }, (_, i) => {
							const x1 = 860 + i * 22;
							const x2 = 680 + i * 62;
							return <line key={i} x1={x1} y1={790} x2={x2} y2={1080} stroke="#1A2C47" strokeWidth={1.5} opacity={0.55} />;
						})}
						{/* guardrail */}
						{Array.from({ length: 9 }, (_, i) => {
							const x = 430 + i * 120;
							return <rect key={i} x={x} y={790} width={8} height={130} fill="#263A58" />;
						})}
						<rect x={420} y={880} width={1080} height={12} fill="#31496B" opacity={0.8} />
						{BUSHES.filter((b) => b.s < 1.5).map((b, i) => (
							<Bush key={i} x={b.x} y={b.y} s={b.s} i={i} />
						))}
					</svg>
				</div>

				<div style={{ position: 'absolute', inset: 0, transform: `translate(${camX * 0.72}px, ${camY * 0.72}px)` }}>
					<svg viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
						{BUSHES.filter((b) => b.s >= 1.5).map((b, i) => (
							<Bush key={i} x={b.x} y={b.y} s={b.s} i={i + 3} />
						))}
					</svg>
				</div>

				{/* dust cloud from portal */}
				<div style={{ position: 'absolute', inset: 0, transform: `translate(${camX * 0.55}px, ${camY * 0.55}px)`, opacity: dustT }}>
					{dust.map((d, i) => (
						<div
							key={`dust-${i}`}
							style={{
								position: 'absolute',
								left: d.x - d.r / 2,
								top: d.y - d.r / 2,
								width: d.r,
								height: d.r,
								borderRadius: '50%',
								background: 'radial-gradient(circle, rgba(200,192,178,0.55), rgba(200,192,178,0) 70%)',
								opacity: d.o,
								filter: 'blur(2px)',
							}}
						/>
					))}
				</div>

				{/* debris — tears off the ground at the impact */}
				<div style={{ position: 'absolute', inset: 0, transform: `translate(${camX}px, ${camY}px)` }}>
					{debris.map((d) => (
						<div
							key={`debris-${d.i}`}
							style={{
								position: 'absolute',
								left: d.x,
								top: d.y,
								width: d.size,
								height: d.leaf ? d.size * 0.62 : d.size,
								background: d.leaf ? 'rgba(176,120,66,0.95)' : 'rgba(170,170,180,0.9)',
								clipPath: d.leaf ? 'polygon(0 50%, 50% 0, 100% 50%, 50% 100%)' : 'polygon(50% 0, 100% 100%, 0 100%)',
								transform: `translate(-50%, -50%) rotate(${d.rot}deg) scale(${d.scale})`,
								opacity: d.opacity,
								boxShadow: d.local > 0 ? '0 0 12px rgba(251,146,60,0.25)' : 'none',
							}}
						/>
					))}
				</div>

				{/* dust wall after impact */}
				<AbsoluteFill
					style={{
						background: 'linear-gradient(0deg, rgba(190,183,170,0.7) 0%, rgba(190,183,170,0.25) 45%, rgba(190,183,170,0.03) 80%, transparent 100%)',
						opacity: dustT * 0.85,
					}}
				/>
				<AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 58%, transparent 30%, rgba(2,4,10,0.7) 100%)' }} />
				<AbsoluteFill
					style={{
						backgroundImage:
							'radial-gradient(rgba(255,255,255,0.12) 0.6px, transparent 0.7px), radial-gradient(rgba(0,0,0,0.2) 0.6px, transparent 0.7px)',
						backgroundSize: '3px 3px, 4px 4px',
						opacity: 0.16,
						mixBlendMode: 'overlay',
					}}
				/>
			</div>
		</AbsoluteFill>
	);
};

export default V28Built25D;
