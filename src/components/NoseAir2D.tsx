import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { clamp, FONT_HEAD, FONT_MONO } from './theme';

const P = {
	blue: '#3B82F6',
	coral: '#F43F5E',
	amber: '#FB923C',
	lime: '#A3E635',
	white: '#F8FAFC',
	bg: '#050811',
	muted: '#94A3B8',
	dim: 'rgba(148,163,184,0.5)',
};

type Props = { number: number; text: string; sub?: string | null; accent: string };

const colorFor = (key: string) =>
	key === 'coral' ? P.coral : key === 'lime' ? P.lime : key === 'white' ? P.white : P.blue;

export const NoseAir2D: React.FC<Props> = ({ number, text, sub, accent }) => {
	const frame = useCurrentFrame();
	const { durationInFrames } = useVideoConfig();
	const t = Math.min(1, Math.max(0, frame / Math.max(1, durationInFrames)));
	const color = colorFor(accent);
	const isNose = number === 66;
	const isSections = number === 67;
	const isAir = number === 68;
	const isFront = number === 69;

	const shakeAmp = isFront ? 1.5 + t * 8 : 1.4;
	const shakeX = Math.sin(frame * 2.1) * shakeAmp + Math.sin(frame * 4.7) * shakeAmp * 0.35;
	const shakeY = Math.cos(frame * 2.7) * shakeAmp * 0.6;

	const noseX = interpolate(t, [0, 1], [0, isNose ? -180 : -70], clamp);
	const airShift = interpolate(t, [0, 1], [0, -140], clamp) + (isAir ? Math.sin(t * Math.PI) * 60 : 0);
	const compress = interpolate(t, [0, 1], [1, 0.78], clamp);
	const frontStretch = interpolate(t, [0, 1], [0.7, isFront ? 1.35 : 0.95], clamp);
	const sectionStep = Math.min(6, Math.floor(t * 7));
	const flatFlash = isSections && t > 0.44 && t < 0.62;

	const airLayers = Array.from({ length: 16 }, (_, i) => {
		const x = 980 + i * 52 + airShift * (1 + i * 0.04) + Math.sin(frame * 0.06 + i * 0.8) * (isAir ? 9 : 4);
		const spread = (220 + i * 22) * compress;
		const opacity = 0.18 + (i / 16) * 0.5;
		return { x, spread, opacity, i };
	});

	return (
		<AbsoluteFill style={{ backgroundColor: P.bg, overflow: 'hidden' }}>
			<div style={{ position: 'absolute', inset: 0, perspective: 1200 }}>
				<div style={{ position: 'absolute', inset: -80, transform: 'rotateY(-6deg) scale(1.06)', transformOrigin: '50% 50%' }}>
					<svg viewBox="0 0 1920 1080" style={{ width: '100%', height: '100%' }}>
						<defs>
							<linearGradient id="na-air" x1="0" y1="0" x2="1" y2="0">
								<stop offset="0%" stopColor={P.blue} stopOpacity="0.15" />
								<stop offset="60%" stopColor={P.coral} stopOpacity="0.5" />
								<stop offset="100%" stopColor={color} stopOpacity="0.85" />
							</linearGradient>
							<linearGradient id="na-nose" x1="0" y1="0" x2="1" y2="0">
								<stop offset="0%" stopColor="#0B1B3A" />
								<stop offset="55%" stopColor="#173A73" />
								<stop offset="100%" stopColor={color} stopOpacity="0.55" />
							</linearGradient>
							<linearGradient id="na-front" x1="0" y1="0" x2="0" y2="1">
								<stop offset="0%" stopColor={color} stopOpacity="0" />
								<stop offset="45%" stopColor={color} stopOpacity="0.55" />
								<stop offset="100%" stopColor={color} stopOpacity="0" />
							</linearGradient>
							<filter id="na-glow" x="-30%" y="-30%" width="160%" height="160%">
								<feGaussianBlur stdDeviation="18" />
							</filter>
						</defs>

						<rect width="1920" height="1080" fill={P.bg} />
						{Array.from({ length: 16 }, (_, i) => (
							<line key={`v${i}`} x1={i * 128} y1={0} x2={i * 128} y2={1080} stroke={P.blue} strokeOpacity={0.06} strokeWidth={1} />
						))}
						{Array.from({ length: 9 }, (_, i) => (
							<line key={`h${i}`} x1={0} y1={i * 135} x2={1920} y2={i * 135} stroke={P.blue} strokeOpacity={0.06} strokeWidth={1} />
						))}
						<ellipse cx={980} cy={540} rx={880} ry={330} fill="none" stroke={P.blue} strokeOpacity={0.16} strokeWidth={2} />
						<ellipse cx={980} cy={540} rx={720} ry={250} fill="none" stroke={P.blue} strokeOpacity={0.1} strokeWidth={1.5} />

						<g transform={`translate(${shakeX} ${shakeY})`}>
							{/* air layer — independent */}
							<g>
								{airLayers.map((layer) => (
									<path
										key={`air-${layer.i}`}
										d={`M ${layer.x} ${540 - layer.spread} C ${layer.x + 42} ${540 - layer.spread * 0.45}, ${layer.x + 42} ${540 + layer.spread * 0.45}, ${layer.x} ${540 + layer.spread}`}
										fill="none"
										stroke="url(#na-air)"
										strokeWidth={3}
										strokeOpacity={layer.opacity}
									/>
								))}
							</g>

							{/* compression front — independent */}
							<g opacity={isFront ? 0.95 : 0.55}>
								<rect
									x={1490 + frontStretch * 90}
									y={230}
									width={150}
									height={620}
									fill="url(#na-front)"
									filter={isFront ? 'url(#na-glow)' : undefined}
								/>
							</g>

							{/* nose — independent */}
							<g transform={`translate(${noseX} 0)`}>
								<polygon
									points={`-60,300 760,470 980,540 760,610 -60,780`}
									fill="url(#na-nose)"
									stroke={P.blue}
									strokeOpacity={0.55}
									strokeWidth={2.5}
								/>
								<polyline points="-40,340 740,492 960,540" fill="none" stroke={P.white} strokeOpacity={0.32} strokeWidth={2} />
								<polyline points="-40,740 740,588 960,540" fill="none" stroke={P.white} strokeOpacity={0.12} strokeWidth={1.5} />
							</g>

							{/* sections — independent, small steps */}
							<g transform={`translate(${noseX} 0)`}>
								{Array.from({ length: 7 }, (_, i) => {
									const x = 120 + i * 128;
									const ry = 190 - i * 20;
									const active = i === sectionStep;
									return (
										<g key={`sec-${i}`}>
											<ellipse
												cx={x}
												cy={540}
												rx={12}
												ry={ry}
												fill="none"
												stroke={active ? color : P.blue}
												strokeOpacity={active ? 0.95 : 0.22}
												strokeWidth={active ? 3.5 : 1.4}
											/>
											{active ? (
												<text x={x + 10} y={540 - ry - 10} fill={color} fontFamily={FONT_MONO} fontSize={15} letterSpacing={2}>
													{i + 1}
												</text>
											) : null}
										</g>
									);
								})}
							</g>

							{/* flat wall alternative — flashes */}
							<g opacity={flatFlash ? 0.9 : 0} transform="translate(0)">
								<rect x={1370} y={280} width={26} height={520} fill={P.coral} />
								<rect x={1360} y={280} width={46} height={520} fill="none" stroke={P.coral} strokeOpacity={0.5} strokeWidth={1} />
								<text x={1388} y={270} fill={P.coral} fontFamily={FONT_MONO} fontSize={14} letterSpacing={2}>
									ONE WALL
								</text>
							</g>
						</g>
					</svg>
				</div>
			</div>

			<div style={{ position: 'absolute', left: 96, right: 96, bottom: 150, display: 'flex', flexDirection: 'column', gap: 14 }}>
				<div style={{ fontFamily: FONT_HEAD, fontWeight: 700, fontSize: 84, lineHeight: 0.98, letterSpacing: -1.5, color, textShadow: '0 8px 60px rgba(0,0,0,0.65)' }}>
					{text}
				</div>
				{sub ? <div style={{ fontFamily: FONT_MONO, fontSize: 20, letterSpacing: 3, textTransform: 'uppercase', color: P.muted }}>{sub}</div> : null}
			</div>

			<div
				style={{
					position: 'absolute',
					inset: 0,
					pointerEvents: 'none',
					backgroundImage:
						'radial-gradient(rgba(255,255,255,0.14) 0.6px, transparent 0.7px), radial-gradient(rgba(0,0,0,0.18) 0.6px, transparent 0.7px)',
					backgroundSize: '3px 3px, 4px 4px',
					opacity: 0.16,
					mixBlendMode: 'overlay',
				}}
			/>
		</AbsoluteFill>
	);
};
