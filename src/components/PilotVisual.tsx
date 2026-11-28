import React from 'react';
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { StressGauge } from './StressGauge';
import { NoseAir2D } from './NoseAir2D';
import { SmokeEvent } from './SmokeEvents';
import { clamp, FONT_HEAD, FONT_MONO } from './theme';

export const PILOT = {
	blue: '#3B82F6',
	coral: '#F43F5E',
	amber: '#FB923C',
	lime: '#A3E635',
	white: '#F8FAFC',
	bg: '#050811',
	muted: '#94A3B8',
	dim: 'rgba(148,163,184,0.5)',
	grid: 'rgba(59,130,246,0.10)',
} as const;

export type Visual = {
	type: 'live' | 'type' | 'gauge' | 'map' | 'cad' | 'panel' | 'silence' | 'haymaker' | 'recursion' | 'noseair' | 'event';
	asset: string | null;
	text: string | null;
	sub: string | null;
	accent: string;
	event?: string;
	value?: number;
	unit?: string;
	dangerAt?: number;
	lut?: string;
	crop?: string;
	dots?: boolean;
	tube?: boolean;
	system?: boolean;
	inset?: string;
	inset_label?: string;
};

export type PilotScene = {
	id: string;
	number: number;
	part: string;
	start: number;
	duration: number;
	narration: string;
	words: { word: string; start: number; end: number }[];
	visual: Visual;
	silent: boolean;
};

const accent = (key: string) =>
	key === 'coral' ? PILOT.coral : key === 'lime' ? PILOT.lime : key === 'white' ? PILOT.white : key === 'amber' ? PILOT.amber : PILOT.blue;

const WINDOW_FILTER = 'saturate(0.68) contrast(1.14) brightness(0.94) hue-rotate(-6deg)';
const LIVE_FILTER = 'saturate(0.74) contrast(1.12) brightness(0.82)';

const Grain: React.FC = () => (
	<AbsoluteFill
		style={{
			pointerEvents: 'none',
			opacity: 0.18,
			backgroundImage:
				'radial-gradient(rgba(255,255,255,0.14) 0.6px, transparent 0.7px), radial-gradient(rgba(0,0,0,0.18) 0.6px, transparent 0.7px)',
			backgroundSize: '3px 3px, 4px 4px',
			backgroundPosition: '0 0, 1px 2px',
			mixBlendMode: 'overlay',
		}}
	/>
);

const BigText: React.FC<{ text: string; sub?: string | null; color: string; hero?: boolean; system?: boolean }> = ({
	text,
	sub,
	color,
	hero = false,
	system = false,
}) => {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();
	const t = interpolate(frame, [0, Math.min(18, fps * 0.4)], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
	if (!text) return null;
	return (
		<div
			style={{
				position: 'absolute',
				left: 96,
				right: 96,
				[hero ? 'top' : 'bottom']: hero ? '50%' : 150,
				transform: `translateY(${hero ? '-50%' : '0'} )`,
				display: 'flex',
				flexDirection: 'column',
				gap: 14,
				opacity: t,
			}}
		>
			<div
				style={{
					fontFamily: FONT_HEAD,
					fontWeight: 700,
					fontSize: hero ? 176 : 84,
					lineHeight: 0.98,
					letterSpacing: hero ? -5 : -1.5,
					color,
					textShadow: '0 8px 60px rgba(0,0,0,0.65)',
					maxWidth: hero ? 1500 : 1300,
				}}
			>
				{text}
			</div>
			{sub ? (
				<div
					style={{
						fontFamily: FONT_MONO,
						fontSize: hero ? 26 : 20,
						letterSpacing: system ? 6 : 3,
						textTransform: 'uppercase',
						color: system ? PILOT.white : PILOT.muted,
					}}
				>
					{sub}
				</div>
			) : null}
		</div>
	);
};

const Live: React.FC<{ scene: PilotScene }> = ({ scene }) => {
	const frame = useCurrentFrame();
	const { durationInFrames } = useVideoConfig();
	const visual = scene.visual;
	const zoom = interpolate(frame, [0, Math.max(1, durationInFrames)], [1.02, 1.1], clamp);
	const isBird = (visual.asset ?? '').includes('kingfisher');
	if (isBird) {
		return (
			<AbsoluteFill style={{ backgroundColor: PILOT.bg }}>
				<div
					style={{
						position: 'absolute',
						left: (1920 - 1440) / 2,
						top: 0,
						width: 1440,
						height: 1080,
						overflow: 'hidden',
					}}
				>
					<Img
						src={staticFile(visual.asset ?? '')}
						style={{
							width: '100%',
							height: '100%',
							objectFit: 'cover',
							objectPosition: '50% 68%',
							transform: 'scale(1.12) translateY(-3%)',
							filter: LIVE_FILTER,
						}}
					/>
				</div>
				<AbsoluteFill
					style={{
						background:
							'linear-gradient(180deg, rgba(5,8,17,0.52) 0%, rgba(5,8,17,0.03) 38%, rgba(5,8,17,0.8) 100%)',
					}}
				/>
				<AbsoluteFill style={{ background: `radial-gradient(ellipse at 78% 30%, ${accent(visual.accent)}22 0%, transparent 55%)` }} />
				<BigText text={visual.text ?? ''} sub={visual.sub} color={accent(visual.accent)} />
				<Grain />
			</AbsoluteFill>
		);
	}
	const objectPosition =
		visual.crop === 'hands' ? '82% 72%' : visual.crop === 'nose' ? '78% 50%' : 'center';
	const scale = visual.crop === 'hands' ? 1.28 : visual.crop === 'nose' ? 1.35 : zoom;
	return (
		<AbsoluteFill style={{ backgroundColor: PILOT.bg }}>
			<Img
				src={staticFile(visual.asset ?? '')}
				style={{
					width: '100%',
					height: '100%',
					objectFit: 'cover',
					objectPosition,
					transform: `scale(${scale})`,
					filter: visual.lut === 'window' ? WINDOW_FILTER : LIVE_FILTER,
				}}
			/>
			<AbsoluteFill
				style={{
					background:
						'linear-gradient(180deg, rgba(5,8,17,0.62) 0%, rgba(5,8,17,0.05) 38%, rgba(5,8,17,0.82) 100%)',
				}}
			/>
			<AbsoluteFill
				style={{
					background: `radial-gradient(ellipse at 78% 30%, ${accent(visual.accent)}22 0%, transparent 55%)`,
				}}
			/>
			<BigText text={visual.text ?? ''} sub={visual.sub} color={accent(visual.accent)} />
			<Grain />
		</AbsoluteFill>
	);
};

const TypeBlock: React.FC<{ scene: PilotScene }> = ({ scene }) => {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();
	const visual = scene.visual;
	const reveal = interpolate(frame, [0, Math.min(20, fps * 0.45)], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
	const color = accent(visual.accent);
	return (
		<AbsoluteFill style={{ backgroundColor: PILOT.bg, color: PILOT.white, fontFamily: FONT_HEAD, justifyContent: 'center' }}>
			<AbsoluteFill
				style={{
					backgroundImage: `linear-gradient(${PILOT.grid} 1px, transparent 1px), linear-gradient(90deg, ${PILOT.grid} 1px, transparent 1px)`,
					backgroundSize: '72px 72px',
					maskImage: 'radial-gradient(ellipse at 50% 50%, black 30%, transparent 85%)',
					WebkitMaskImage: 'radial-gradient(ellipse at 50% 50%, black 30%, transparent 85%)',
				}}
			/>
			<AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 55%, ${color}1c 0%, transparent 60%)` }} />
			<div
				style={{
					position: 'relative',
					padding: '0 110px',
					opacity: reveal,
					transform: `scale(${0.97 + reveal * 0.03})`,
				}}
			>
				<div
					style={{
						fontFamily: FONT_HEAD,
						fontWeight: 700,
						fontSize: 196,
						lineHeight: 0.94,
						letterSpacing: -7,
						color,
						textShadow: `0 0 90px ${color}55`,
					}}
				>
					{visual.text}
				</div>
				{visual.sub ? (
					<div style={{ marginTop: 26, fontFamily: FONT_MONO, fontSize: 24, letterSpacing: 4, textTransform: 'uppercase', color: PILOT.muted }}>
						{visual.sub}
					</div>
				) : null}
			</div>
			<Grain />
		</AbsoluteFill>
	);
};

const GaugeBlock: React.FC<{ scene: PilotScene }> = ({ scene }) => {
	const visual = scene.visual;
	return (
		<AbsoluteFill>
			<StressGauge value={visual.value ?? 50} label={visual.text ?? 'GAUGE'} unit={visual.unit ?? '%'} dangerAt={visual.dangerAt ?? 70} />
			<Grain />
		</AbsoluteFill>
	);
};

const MapBlock: React.FC<{ scene: PilotScene }> = ({ scene }) => {
	const frame = useCurrentFrame();
	const { durationInFrames } = useVideoConfig();
	const visual = scene.visual;
	const zoom = interpolate(frame, [0, Math.max(1, durationInFrames)], [1.02, 1.09], clamp);
	const color = accent(visual.accent);
	const dots = [
		[760, 420], [790, 445], [820, 470], [850, 495], [880, 520], [910, 545], [940, 570], [970, 595], [1000, 620], [1030, 645],
		[780, 380], [810, 405], [840, 430], [870, 455], [900, 480], [930, 505], [960, 530], [990, 555],
	];
	return (
		<AbsoluteFill style={{ backgroundColor: PILOT.bg }}>
			<Img
				src={staticFile(visual.asset ?? '')}
				style={{ width: '100%', height: '100%', objectFit: 'contain', transform: `scale(${zoom})`, filter: 'saturate(0.7) contrast(1.12) brightness(0.72)' }}
			/>
			<AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 50%, transparent 35%, rgba(5,8,17,0.82) 100%)' }} />
			{visual.dots ? (
				<svg viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
					{dots.map(([x, y], index) => (
						<circle key={index} cx={x} cy={y} r={index % 3 === 0 ? 9 : 6} fill={color} opacity={0.6 + (index % 4) * 0.1} />
					))}
				</svg>
			) : null}
			<AbsoluteFill style={{ background: 'linear-gradient(180deg, transparent 52%, rgba(5,8,17,0.88) 100%)' }} />
			<BigText text={visual.text ?? ''} sub={visual.sub} color={color} />
			<Grain />
		</AbsoluteFill>
	);
};

const Recursion: React.FC<{ scene: PilotScene }> = ({ scene }) => {
	const frame = useCurrentFrame();
	const visual = scene.visual;
	const zoom = interpolate(frame, [0, 120], [1.02, 1.08], clamp);
	const insetPos = visual.inset?.includes('zero') ? '50% 42%' : '18% 52%';
	const color = accent(visual.accent);
	return (
		<AbsoluteFill style={{ backgroundColor: PILOT.bg }}>
			<Img
				src={staticFile(visual.asset ?? '')}
				style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${zoom})`, filter: 'saturate(0.6) contrast(1.12) brightness(0.58)' }}
			/>
			<AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(5,8,17,0.55) 0%, rgba(5,8,17,0.18) 42%, rgba(5,8,17,0.9) 100%)' }} />
			<div
				style={{
					position: 'absolute',
					left: 410,
					top: 165,
					width: 1100,
					height: 650,
					border: `2px solid ${color}CC`,
					boxShadow: '0 40px 140px rgba(0,0,0,0.7), inset 0 0 80px rgba(5,8,17,0.5)',
					overflow: 'hidden',
				}}
			>
				<Img
					src={staticFile(visual.inset ?? '')}
					style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: insetPos, transform: `scale(${1.16 * zoom})`, filter: LIVE_FILTER }}
				/>
				<div
					style={{
						position: 'absolute',
						left: 22,
						top: 18,
						fontFamily: FONT_MONO,
						fontSize: 15,
						letterSpacing: 4,
						color: PILOT.white,
						textShadow: '0 2px 14px rgba(0,0,0,0.9)',
					}}
				>
					{visual.inset_label}
				</div>
				<div
					style={{
						position: 'absolute',
						right: 22,
						bottom: 18,
						fontFamily: FONT_MONO,
						fontSize: 13,
						letterSpacing: 3,
						color,
					}}
				>
					SAME PORTAL
				</div>
			</div>
			<BigText text={visual.text ?? ''} sub={visual.sub} color={color} />
			<Grain />
		</AbsoluteFill>
	);
};

const CadBlock: React.FC<{ scene: PilotScene }> = ({ scene }) => {
	const frame = useCurrentFrame();
	const { durationInFrames } = useVideoConfig();
	const visual = scene.visual;
	const color = accent(visual.accent);
	const progress = interpolate(frame, [0, Math.max(1, durationInFrames)], [0, 1], clamp);
	const tube = visual.tube === true;
	return (
		<AbsoluteFill style={{ backgroundColor: PILOT.bg }}>
			<AbsoluteFill
				style={{
					backgroundImage: `linear-gradient(${PILOT.grid} 1px, transparent 1px), linear-gradient(90deg, ${PILOT.grid} 1px, transparent 1px)`,
					backgroundSize: '64px 64px',
					opacity: 0.8,
				}}
			/>
			<svg viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
				<defs>
					<linearGradient id="airGrad" x1="0" y1="0" x2="1" y2="0">
						<stop offset="0%" stopColor={PILOT.blue} stopOpacity="0.85" />
						<stop offset="55%" stopColor={PILOT.coral} stopOpacity="0.85" />
						<stop offset="100%" stopColor={PILOT.amber} stopOpacity="0.85" />
					</linearGradient>
					<linearGradient id="tubeGrad" x1="0" y1="0" x2="1" y2="0">
						<stop offset="0%" stopColor={PILOT.blue} stopOpacity="0.1" />
						<stop offset="100%" stopColor={color} stopOpacity="0.55" />
					</linearGradient>
				</defs>
				{tube ? (
					<g opacity={0.9}>
						{Array.from({ length: 14 }, (_, i) => {
							const x = 220 + i * 110;
							const rx = 250 - i * 14;
							const ry = 190 - i * 10;
							return <ellipse key={i} cx={x} cy={540} rx={Math.max(40, rx)} ry={Math.max(30, ry)} fill="none" stroke={PILOT.blue} strokeOpacity={0.16 + i * 0.03} strokeWidth={2} />;
						})}
						<line x1={220} y1={350} x2={1760} y2={350} stroke={PILOT.blue} strokeOpacity={0.25} strokeWidth={2} />
						<line x1={220} y1={730} x2={1760} y2={730} stroke={PILOT.blue} strokeOpacity={0.25} strokeWidth={2} />
						<ellipse cx={1760} cy={540} rx={38} ry={30} fill="none" stroke={color} strokeWidth={3} />
						<circle cx={1760} cy={540} r={5} fill={color} />
					</g>
				) : (
					<g>
						<rect x={250} y={430} width={520} height={210} rx={36} fill="rgba(59,130,246,0.18)" stroke={PILOT.blue} strokeWidth={3} />
						<path d="M 770 430 L 980 360 L 980 710 L 770 640 Z" fill="rgba(59,130,246,0.12)" stroke={PILOT.blue} strokeWidth={3} />
						{Array.from({ length: 8 }, (_, i) => {
							const x = 980 + i * 100;
							const spread = 180 + i * 30;
							return (
								<path
									key={i}
									d={`M ${x} ${540 - spread} Q ${x + 34} 540 ${x} ${540 + spread}`}
									fill="none"
									stroke="url(#airGrad)"
									strokeWidth={5}
									strokeOpacity={0.22 + progress * 0.5}
								/>
							);
						})}
						<line x1={900} y1={540} x2={1500} y2={540} stroke={PILOT.white} strokeOpacity={0.18} strokeDasharray="8 14" />
					</g>
				)}
			</svg>
			<BigText text={visual.text ?? ''} sub={visual.sub} color={color} />
			<Grain />
		</AbsoluteFill>
	);
};

const PanelBlock: React.FC<{ scene: PilotScene }> = ({ scene }) => {
	const visual = scene.visual;
	const color = accent(visual.accent);
	return (
		<AbsoluteFill style={{ backgroundColor: PILOT.bg, justifyContent: 'center', alignItems: 'center' }}>
			<AbsoluteFill
				style={{
					backgroundImage: `linear-gradient(${PILOT.grid} 1px, transparent 1px), linear-gradient(90deg, ${PILOT.grid} 1px, transparent 1px)`,
					backgroundSize: '80px 80px',
					maskImage: 'radial-gradient(ellipse at 50% 50%, black 20%, transparent 80%)',
					WebkitMaskImage: 'radial-gradient(ellipse at 50% 50%, black 20%, transparent 80%)',
				}}
			/>
			<div style={{ textAlign: 'center', padding: '0 120px' }}>
				<div style={{ fontFamily: FONT_MONO, fontSize: 20, letterSpacing: 6, color: color, marginBottom: 20 }}>SYSTEM // CONSTATATION</div>
				<div style={{ fontFamily: FONT_HEAD, fontSize: 108, fontWeight: 700, letterSpacing: -2, color: PILOT.white }}>{visual.text}</div>
				{visual.sub ? <div style={{ marginTop: 18, fontFamily: FONT_MONO, fontSize: 22, letterSpacing: 3, color: PILOT.muted }}>{visual.sub}</div> : null}
			</div>
			<Grain />
		</AbsoluteFill>
	);
};

const SilenceBlock: React.FC<{ scene: PilotScene }> = ({ scene }) => {
	const visual = scene.visual;
	return (
		<AbsoluteFill style={{ backgroundColor: PILOT.bg }}>
			{visual.asset ? (
				<Img
					src={staticFile(visual.asset)}
					style={{ width: '100%', height: '100%', objectFit: 'cover', filter: 'saturate(0.4) contrast(1.2) brightness(0.3)' }}
				/>
			) : null}
			<AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 50%, transparent 20%, rgba(5,8,17,0.9) 100%)' }} />
			<div style={{ position: 'absolute', left: 96, bottom: 150, fontFamily: FONT_MONO, fontSize: 18, letterSpacing: 6, color: PILOT.dim }}>
				// {visual.text ?? 'SILENCE'}
			</div>
			<Grain />
		</AbsoluteFill>
	);
};

const Haymaker: React.FC<{ scene: PilotScene }> = ({ scene }) => {
	const frame = useCurrentFrame();
	const { durationInFrames } = useVideoConfig();
	const zoom = interpolate(frame, [0, Math.max(1, durationInFrames)], [1.03, 1.08], clamp);
	return (
		<AbsoluteFill style={{ backgroundColor: PILOT.bg }}>
			<Img
				src={staticFile(scene.visual.asset ?? '')}
				style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${zoom})`, filter: 'saturate(0.62) contrast(1.18) brightness(0.74)' }}
			/>
			<AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 52%, transparent 28%, rgba(5,8,17,0.7) 100%)' }} />
			<Grain />
		</AbsoluteFill>
	);
};

export const PilotVisual: React.FC<{ scene: PilotScene }> = ({ scene }) => {
	switch (scene.visual.type) {
		case 'live':
			return <Live scene={scene} />;
		case 'type':
			return <TypeBlock scene={scene} />;
		case 'gauge':
			return <GaugeBlock scene={scene} />;
		case 'map':
			return <MapBlock scene={scene} />;
		case 'cad':
			return <CadBlock scene={scene} />;
		case 'panel':
			return <PanelBlock scene={scene} />;
		case 'silence':
			return <SilenceBlock scene={scene} />;
		case 'haymaker':
			return <Haymaker scene={scene} />;
		case 'recursion':
			return <Recursion scene={scene} />;
		case 'noseair':
			return <NoseAir2D number={scene.number} text={scene.visual.text ?? ''} sub={scene.visual.sub} accent={scene.visual.accent} />;
		case 'event':
			return <SmokeEvent scene={scene} />;
		default:
			return <Live scene={scene} />;
	}
};
