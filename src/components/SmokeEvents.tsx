import React from 'react';
import { AbsoluteFill, Audio, Img, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { NoseCanvas94 } from './NoseCanvas94';
import { FONT_HEAD, FONT_MONO } from './theme';

const P = {
	blue: '#3B82F6',
	coral: '#F43F5E',
	amber: '#FB923C',
	lime: '#A3E635',
	white: '#F8FAFC',
	bg: '#050811',
	muted: '#94A3B8',
};

const TUNNEL = 'assets/images/tunnel_interior.jpg';
const SNOW = 'assets/images/tunnel_portal_snow.jpg';
const WALL = 'assets/images/concrete_wall.jpg';
const S500 = 'assets/images/series_500.jpg';
const ALFA = 'assets/images/alfa_x.jpg';

type Word = { word: string; start: number; end: number };
type Scene = {
	number: number;
	start: number;
	duration: number;
	words: Word[];
	visual: { text: string | null; sub: string | null; accent: string; event?: string };
};

const seed = (n: number) => {
	const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
	return x - Math.floor(x);
};
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const wordFrame = (scene: Scene, text: string, fps: number) => {
	const target = norm(text);
	const word = scene.words.find((w) => norm(w.word) === target);
	return word ? Math.max(0, (word.start - scene.start) * fps) : scene.duration * fps * 0.5;
};

const Tunnel27: React.FC<{ scene: Scene }> = ({ scene }) => {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();
	const compresses = wordFrame(scene, 'compresses', fps);
	const heats = wordFrame(scene, 'heats', fps);
	const waits = wordFrame(scene, 'waits', fps);
	const dustT = Math.min(1, frame / Math.max(1, compresses));
	const metalHot = frame >= heats;
	const metalJitter = metalHot && frame < waits ? Math.sin(frame * 3.7) * 2.6 : 0;
	const dustJitter = frame >= heats && frame < waits ? Math.sin(frame * 2.1) : 0;
	const particles = Array.from({ length: 260 }, (_, i) => {
		const x = seed(i) * 1920;
		const y0 = seed(i + 100) * 320;
		const fall = dustT * (260 + seed(i + 200) * 460);
		return { x, y: y0 + fall + dustJitter * 2, o: 0.2 + seed(i + 300) * 0.6, s: 4 + seed(i + 400) * 8 };
	});
	return (
		<AbsoluteFill style={{ backgroundColor: '#000' }}>
			<Img src={staticFile(TUNNEL)} style={{ width: '100%', height: '100%', objectFit: 'cover', filter: 'brightness(0.46) saturate(0.72) contrast(1.12)' }} />
			<div
				style={{
					position: 'absolute',
					left: 540,
					top: 330,
					width: 780,
					height: 360,
					overflow: 'hidden',
					maskImage: 'linear-gradient(90deg, transparent 0%, black 16%, black 84%, transparent 100%)',
					WebkitMaskImage: 'linear-gradient(90deg, transparent 0%, black 16%, black 84%, transparent 100%)',
					transform: `translate(${metalJitter}px, ${metalJitter * 0.4}px)`,
				}}
			>
				<Img
					src={staticFile(S500)}
					style={{
						width: '200%',
						height: '100%',
						objectFit: 'cover',
						objectPosition: '62% 60%',
						filter: `brightness(${metalHot ? 0.38 : 0.82}) saturate(${metalHot ? 0.3 : 0.65}) contrast(1.14)`,
					}}
				/>
				{Array.from({ length: 8 }, (_, i) => (
					<div
						key={i}
						style={{
							position: 'absolute',
							left: 70 + (i % 4) * 190,
							top: 40 + Math.floor(i / 4) * 250,
							width: 16,
							height: 16,
							borderRadius: '50%',
							background: 'rgba(205,214,224,0.6)',
							boxShadow: '0 2px 8px rgba(0,0,0,0.7)',
							transform: `translate(${metalJitter * 1.8}px, ${metalJitter * 1.1}px)`,
						}}
					/>
				))}
				<div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(circle at 78% 38%, rgba(251,146,60,0.35), transparent 62%)', opacity: metalHot ? 1 : 0 }} />
			</div>
			{particles.map((p, i) => (
				<div key={i} style={{ position: 'absolute', left: p.x, top: p.y, width: p.s, height: p.s, borderRadius: '50%', background: 'rgba(192,184,170,0.6)', opacity: p.o * (0.4 + 0.6 * dustT) }} />
			))}
			<AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(185,177,162,0.72) 0%, rgba(185,177,162,0.3) 45%, rgba(185,177,162,0.06) 78%, transparent 100%)', opacity: dustT * 0.95 }} />
			<AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 45%, transparent 30%, rgba(0,0,0,0.55) 100%)' }} />
			<div style={{ position: 'absolute', left: 1180, top: 390, width: 340, height: 340, borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,240,200,0.9), rgba(255,240,200,0) 70%)', opacity: (1 - dustT) * 0.9, filter: 'blur(8px)' }} />
			<Audio src={staticFile('audio_bank/slot_a_sub.wav')} volume={(f) => (f < waits ? 0.06 + 0.16 * Math.min(1, f / Math.max(1, waits)) : 0)} />
		</AbsoluteFill>
	);
};

const Portal28: React.FC<{ scene: Scene }> = ({ scene }) => {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();
	const out = wordFrame(scene, 'out', fps);
	const blast = Math.max(0, frame - out);
	const progress = Math.min(1, blast / 50);
	const shake = frame < out ? 0 : Math.min(1, blast / 18) * 20;
	const tx = Math.sin(frame * 3.1) * shake;
	const ty = Math.cos(frame * 4.3) * shake;
	const push = Math.min(1, blast / 70);
	const particles = Array.from({ length: 170 }, (_, i) => {
		const a = seed(i) * Math.PI * 2;
		const r = seed(i + 1) * 420;
		const x0 = 960 + Math.cos(a) * r;
		const y0 = 700 + Math.sin(a) * r * 0.45;
		const t = progress;
		return {
			x: x0 + (x0 - 960) * t * 1.8,
			y: y0 - (180 + seed(i + 2) * 420) * t,
			r: 4 + seed(i + 3) * 11,
			rot: seed(i + 4) * 720,
			o: 1 - t * 0.35,
			leaf: i % 3 === 0,
		};
	});
	return (
		<AbsoluteFill style={{ backgroundColor: '#000' }}>
			<AbsoluteFill style={{ transform: `translate(${tx}px, ${ty}px) scale(${1 + push * 0.08})` }}>
				<Img src={staticFile(SNOW)} style={{ width: '100%', height: '100%', objectFit: 'cover', filter: 'brightness(0.34) saturate(0.5) hue-rotate(195deg) contrast(1.22)' }} />
				<AbsoluteFill style={{ background: 'rgba(8,16,40,0.55)', mixBlendMode: 'multiply' }} />
				<div style={{ position: 'absolute', left: 770, top: 380, width: 380, height: 280, background: 'radial-gradient(ellipse, rgba(255,230,190,0.85), transparent 70%)', filter: 'blur(14px)', opacity: 0.95 }} />
				{particles.map((p, i) => (
					<div
						key={i}
						style={{
							position: 'absolute',
							left: p.x,
							top: p.y,
							width: p.r,
							height: p.r * (p.leaf ? 1.7 : 1),
							background: p.leaf ? 'rgba(170,135,85,0.9)' : 'rgba(205,195,175,0.85)',
							borderRadius: p.leaf ? '50% 0 50% 0' : '50%',
							transform: `rotate(${p.rot * progress}deg)`,
							opacity: p.o,
						}}
					/>
				))}
				<AbsoluteFill style={{ background: 'linear-gradient(0deg, rgba(195,185,165,0.7), rgba(195,185,165,0.12) 45%, transparent 78%)', opacity: progress * 0.85 }} />
			</AbsoluteFill>
		</AbsoluteFill>
	);
};

const Wall: React.FC<{ scene: Scene; inverted: boolean }> = ({ scene, inverted }) => {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();
	const heavier = inverted ? 0 : wordFrame(scene, 'heavier', fps);
	const linear = inverted ? 0 : wordFrame(scene, 'linear', fps);
	const compounds = inverted ? 0 : wordFrame(scene, 'compounds', fps);
	const double = inverted ? 0 : wordFrame(scene, 'Double', fps);
	const hits = Array.from({ length: 8 }, (_, i) => double + ((heavier - double) * i) / 7);
	const hitCount = inverted ? 8 : hits.filter((h) => frame >= h).length;
	const collapse = inverted ? true : frame >= heavier;
	const pull = !inverted && frame >= linear ? Math.min(1, (frame - linear) / 30) : 0;
	const after = inverted ? Math.max(0, frame - 12) : Math.max(0, frame - compounds);
	const showText = inverted ? frame < 52 : frame >= heavier && frame < heavier + 30;
	const text = scene.visual.text ?? '';
	const scale = 1 - pull * 0.12;
	const fallProgress = (delay: number) => {
		if (inverted) return Math.min(1, Math.max(0, (frame - delay) / 70));
		if (!collapse) return 0;
		return Math.min(1, Math.max(0, (frame - heavier - delay) / 55));
	};
	const chunks = Array.from({ length: 10 }, (_, i) => ({
		i,
		x: 30 + seed(i) * 840,
		y: 80 + seed(i + 1) * 820,
		w: 80 + seed(i + 2) * 170,
		h: 60 + seed(i + 3) * 150,
		delay: i * 3,
		rot: (seed(i + 4) - 0.5) * 55,
		dx: (seed(i + 5) - 0.5) * 240,
		dy: 340 + seed(i + 6) * 440,
	}));
	return (
		<AbsoluteFill style={{ backgroundColor: '#050811' }}>
			<div style={{ position: 'absolute', inset: 0, transform: `scale(${scale})`, transformOrigin: '50% 58%' }}>
				<div style={{ position: 'absolute', inset: 0, filter: inverted ? 'invert(1) grayscale(1) contrast(1.15)' : 'none' }}>
					<div style={{ position: 'absolute', left: 0, top: 0, width: 960, height: 1080, backgroundImage: `url(${staticFile(WALL)})`, backgroundSize: '200% 100%', backgroundPosition: '0% 50%', filter: 'grayscale(1) contrast(1.25) brightness(0.6)' }} />
					<div style={{ position: 'absolute', left: 960, top: 0, width: 960, height: 1080, overflow: 'hidden' }}>
						<div style={{ position: 'absolute', inset: 0, backgroundImage: `url(${staticFile(WALL)})`, backgroundSize: '200% 100%', backgroundPosition: '100% 50%', filter: 'grayscale(1) contrast(1.25) brightness(0.6)', opacity: collapse ? 0 : 1 }} />
						{hitCount >= 4 ? (
							<svg viewBox="0 0 960 1080" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
								<path d="M 420 80 L 470 300 L 410 450 L 520 640 L 480 840 L 560 1040" fill="none" stroke="rgba(8,8,12,0.9)" strokeWidth={12} strokeLinecap="round" />
								<path d="M 470 300 L 650 360 M 410 450 L 280 540 M 520 640 L 700 700 M 480 840 L 360 930" fill="none" stroke="rgba(8,8,12,0.75)" strokeWidth={8} strokeLinecap="round" />
							</svg>
						) : null}
						{hitCount >= 6 && !collapse ? (
							<div
								style={{
									position: 'absolute',
									left: 400 + Math.min(1, (frame - hits[5]) / 40) * 90,
									top: 430 + Math.min(1, (frame - hits[5]) / 40) * 280,
									width: 190,
									height: 230,
									backgroundImage: `url(${staticFile(WALL)})`,
									backgroundSize: '1400px 800px',
									backgroundPosition: '-400px -430px',
									filter: 'grayscale(1) contrast(1.3) brightness(0.55)',
									clipPath: 'polygon(10% 0, 92% 12%, 100% 66%, 62% 100%, 8% 82%, 0 34%)',
									transform: `rotate(${seed(8) * 40 - 20}deg)`,
								}}
							/>
						) : null}
						{chunks.map((c) => {
							const f = fallProgress(c.delay);
							return (
								<div
									key={c.i}
									style={{
										position: 'absolute',
										left: c.x,
										top: c.y,
										width: c.w,
										height: c.h,
										backgroundImage: `url(${staticFile(WALL)})`,
										backgroundSize: '1400px 800px',
										backgroundPosition: `${-c.x}px ${-c.y}px`,
										filter: 'grayscale(1) contrast(1.3) brightness(0.55)',
										clipPath: 'polygon(8% 0, 100% 12%, 92% 100%, 0 84%)',
										boxShadow: '0 18px 40px rgba(0,0,0,0.5)',
										transform: `translate(${c.dx * f}px, ${c.dy * f}px) rotate(${c.rot * f}deg)`,
										opacity: f > 0 ? 0.95 : 0,
									}}
								/>
							);
						})}
						{after > 0
							? Array.from({ length: 24 }, (_, i) => {
									const t = Math.min(1, after / 50);
									return (
										<div
											key={`debris-${i}`}
											style={{
												position: 'absolute',
												left: 20 + seed(i + 50) * 920,
												top: 640 + t * (240 + seed(i + 60) * 220),
												width: 4 + seed(i + 70) * 12,
												height: 4 + seed(i + 80) * 12,
												background: 'rgba(30,32,38,0.85)',
											}}
										/>
									);
								})
							: null}
					</div>
					<div style={{ position: 'absolute', left: 957, top: 0, width: 6, height: 1080, background: 'rgba(255,255,255,0.35)' }} />
					{hitCount > 0 ? (
						<div style={{ position: 'absolute', left: 420, top: 460, width: 120, height: 80, background: 'radial-gradient(ellipse, rgba(255,255,255,0.3), transparent 70%)', opacity: 0.6 }} />
					) : null}
				</div>
				{showText ? (
					<div
						style={{
							position: 'absolute',
							left: inverted ? 0 : 960,
							top: 0,
							width: inverted ? 1920 : 960,
							height: 1080,
							display: 'flex',
							alignItems: 'center',
							justifyContent: 'center',
							textAlign: 'center',
							fontFamily: FONT_HEAD,
							fontWeight: 700,
							fontSize: inverted ? 168 : 112,
							lineHeight: 0.92,
							letterSpacing: -5,
							color: inverted ? P.white : P.coral,
							WebkitTextStroke: inverted ? '3px #050811' : undefined,
							textShadow: inverted ? '0 8px 40px rgba(0,0,0,0.85)' : '0 8px 60px rgba(0,0,0,0.6)',
						}}
					>
						{inverted ? (
							<>
								EIGHT TIMES
								<br />
								STRONGER
							</>
						) : (
							text
						)}
					</div>
				) : null}
			</div>
		</AbsoluteFill>
	);
};

const Ceiling33: React.FC<{ scene: Scene }> = ({ scene }) => {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();
	const ceiling = wordFrame(scene, 'ceiling', fps);
	const motor = wordFrame(scene, 'motor', fps);
	const air = wordFrame(scene, 'air', fps);
	const trainT = Math.min(1, frame / Math.max(1, scene.duration * fps));
	const needleT = Math.min(1, frame / Math.max(1, ceiling));
	const plateT = frame >= ceiling ? Math.min(1, (frame - ceiling) / 18) : 0;
	const toMotor = frame >= motor && frame < air ? Math.min(1, (frame - motor) / 18) : 0;
	const camX = -toMotor * 430;
	const camZoom = 1 + toMotor * 0.25;
	const dustT = frame >= ceiling ? Math.min(1, (frame - ceiling) / 30) : 0;
	const needleAngle = 200 + needleT * 135;
	const needleLen = 270;
	const tipX = 360 + Math.cos((needleAngle * Math.PI) / 180) * needleLen;
	const tipY = 170 + Math.sin((needleAngle * Math.PI) / 180) * needleLen;
	const plateY = -60 + plateT * 100;
	const dust = Array.from({ length: 40 }, (_, i) => ({
		x: 470 + seed(i) * 230,
		y: 60 + seed(i + 1) * 120,
		r: 2 + seed(i + 2) * 6,
	}));
	return (
		<AbsoluteFill style={{ backgroundColor: '#050811' }}>
			<div style={{ position: 'absolute', inset: 0, transform: `translateX(${camX}px) scale(${camZoom})`, transformOrigin: '24% 70%' }}>
				<Img src={staticFile(S500)} style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `translateX(${-trainT * 90}px) scale(1.04)`, filter: 'brightness(0.72) saturate(0.8) contrast(1.12)' }} />
				<div style={{ position: 'absolute', left: 1080, right: 40, bottom: 40, height: 340, background: 'rgba(8,14,26,0.86)', border: '1px solid rgba(148,163,184,0.35)', boxShadow: '0 -20px 80px rgba(0,0,0,0.5)' }}>
					<div style={{ position: 'absolute', left: 30, top: 22, right: 30, fontFamily: FONT_HEAD, fontWeight: 700, fontSize: 36, lineHeight: 1.05, letterSpacing: -0.6, color: P.coral }}>
						TWO HUNDRED SEVENTY
						<br />
						KILOMETERS PER HOUR
					</div>
					<svg viewBox="0 0 720 200" style={{ position: 'absolute', left: 10, bottom: 8, width: 700, height: 195 }}>
						<path d="M 60 170 A 300 300 0 0 1 660 170" fill="none" stroke="rgba(148,163,184,0.3)" strokeWidth={10} strokeLinecap="round" />
						{Array.from({ length: 13 }, (_, i) => {
							const a = Math.PI + (i / 12) * Math.PI;
							const x1 = 360 + Math.cos(a) * 270;
							const y1 = 170 + Math.sin(a) * 270;
							const x2 = 360 + Math.cos(a) * 292;
							const y2 = 170 + Math.sin(a) * 292;
							return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="rgba(148,163,184,0.6)" strokeWidth={2} />;
						})}
						<line x1={360} y1={170} x2={tipX} y2={tipY} stroke={P.white} strokeWidth={7} strokeLinecap="round" />
						<circle cx={360} cy={170} r={12} fill={P.bg} stroke={P.coral} strokeWidth={4} />
						<rect x={460} y={plateY} width={240} height={36} fill="#6B7280" stroke="#94A3B8" strokeWidth={2} />
						{plateT > 0 ? (
							<g opacity={dustT}>
								{dust.map((p, i) => (
									<circle key={i} cx={p.x} cy={p.y} r={p.r} fill="rgba(200,190,170,0.6)" />
								))}
							</g>
						) : null}
					</svg>
				</div>
			</div>
		</AbsoluteFill>
	);
};

export const Slices: React.FC<{ scene: Scene }> = ({ scene }) => {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();
	const total = Math.max(1, scene.duration * fps);
	const t = frame / total;
	const wave = t * 1.2 - 0.1;
	const amp = 26 + t * 58;
	const slices = 28;
	const sliceW = 1920 / slices;
	const exit = t > 0.86 ? (t - 0.86) / 0.14 : 0;
	const shake = exit > 0 ? Math.sin(frame * 4.2) * 10 * exit : 0;
	const cracks = Array.from({ length: 12 }, (_, i) => {
		const x = 180 + i * 140;
		const passed = wave * 1920 > x;
		return { x, passed, y: 360 + seed(i) * 200 };
	});
	return (
		<AbsoluteFill style={{ backgroundColor: '#050811', overflow: 'hidden' }}>
			<div style={{ position: 'absolute', inset: 0, transform: `translate(${shake}px, 0) scale(${1 + exit * 0.06})` }}>
				{Array.from({ length: slices }, (_, i) => {
					const x = i / slices;
					const env = Math.exp(-Math.pow((x - wave) / 0.12, 2));
					const dy = Math.sin(x * 7 - frame * 0.2) * env * amp;
					const dx = -env * amp * 0.7 + Math.cos(x * 6 - frame * 0.18) * env * amp * 0.25;
					return (
						<div
							key={i}
							style={{
								position: 'absolute',
								left: i * sliceW - 2,
								top: 0,
								width: sliceW + 4,
								height: '100%',
								backgroundImage: `url(${staticFile(ALFA)})`,
								backgroundSize: '1920px 1280px',
								backgroundPosition: `${-i * sliceW}px -100px`,
								filter: 'brightness(0.78) saturate(0.85) contrast(1.12)',
								transform: `translate(${dx}px, ${dy}px)`,
							}}
						/>
					);
				})}
				<div style={{ position: 'absolute', left: wave * 1920 - 130, top: 0, width: 260, height: '100%', background: 'linear-gradient(90deg, transparent, rgba(0,0,0,0.65), transparent)', filter: 'blur(14px)', opacity: 0.8 }} />
				{Array.from({ length: 7 }, (_, i) => {
					const x = 280 + i * 250;
					const env = Math.exp(-Math.pow((x / 1920 - wave) / 0.1, 2));
					return (
						<div
							key={`f-${i}`}
							style={{
								position: 'absolute',
								left: x,
								top: 520 + Math.sin(i) * 30,
								width: 20,
								height: 20,
								borderRadius: '50%',
								background: 'rgba(210,220,232,0.85)',
								transform: `scaleX(${1 + env * 4.5})`,
							}}
						/>
					);
				})}
				<svg viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
					{cracks.map((c, i) => (
						<g key={i} opacity={c.passed ? 1 : 0}>
							<path d={`M ${c.x} ${c.y} l -16 50 l 22 38 l -14 48`} fill="none" stroke="rgba(8,8,12,0.9)" strokeWidth={6} strokeLinecap="round" />
						</g>
					))}
				</svg>
			</div>
		</AbsoluteFill>
	);
};

const Timetable95: React.FC<{ scene: Scene }> = ({ scene }) => {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();
	const tt = wordFrame(scene, 'timetable', fps);
	const fallT = Math.min(1, frame / Math.max(1, tt));
	const landed = frame >= tt;
	const bounce = landed ? Math.sin(Math.min(1, (frame - tt) / 14) * Math.PI) * 12 : 0;
	const dust = Array.from({ length: 40 }, (_, i) => ({
		x: 1180 + seed(i) * 480,
		y: 220 + Math.min(1, frame / Math.max(1, tt)) * (400 + seed(i + 1) * 400),
		r: 2 + seed(i + 2) * 4,
	}));
	return (
		<AbsoluteFill style={{ backgroundColor: '#050811' }}>
			<Img src={staticFile(SNOW)} style={{ width: '100%', height: '100%', objectFit: 'cover', filter: 'brightness(0.36) saturate(0.55) hue-rotate(195deg) contrast(1.2)' }} />
			<AbsoluteFill style={{ background: 'rgba(8,16,40,0.5)', mixBlendMode: 'multiply' }} />
			<div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, transparent 58%, rgba(255,255,255,0.16) 74%, transparent 86%)', opacity: Math.max(0, 1 - frame / 18) }} />
			<div
				style={{
					position: 'absolute',
					left: 1180 - fallT * 70,
					top: 240 + fallT * 520 + bounce,
					width: 390,
					height: 270,
					transform: `rotate(${fallT * -28}deg)`,
					background: '#0B1220',
					border: '2px solid rgba(148,163,184,0.55)',
					boxShadow: '0 24px 70px rgba(0,0,0,0.7)',
					padding: '16px 20px',
					boxSizing: 'border-box',
				}}
			>
				<div style={{ fontFamily: FONT_MONO, fontSize: 15, letterSpacing: 3, color: P.white }}>DEPARTURES</div>
				{Array.from({ length: 6 }, (_, i) => (
					<div key={i} style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12, fontFamily: FONT_MONO, fontSize: 12, letterSpacing: 1.5, color: 'rgba(248,250,252,0.75)' }}>
						<span>{`${String(8 + i).padStart(2, '0')}:${String((10 + i * 7) % 60).padStart(2, '0')}`}</span>
						<span style={{ color: 'rgba(163,230,53,0.8)' }}>ON TIME</span>
						<span style={{ color: 'rgba(244,63,94,0.8)' }}>{i === 3 ? 'CANCELLED' : 'PLATFORM 2'}</span>
					</div>
				))}
			</div>
			{dust.map((p, i) => (
				<div key={i} style={{ position: 'absolute', left: p.x, top: p.y, width: p.r, height: p.r, borderRadius: '50%', background: 'rgba(205,195,175,0.55)' }} />
			))}
		</AbsoluteFill>
	);
};

export const SmokeEvent: React.FC<{ scene: Scene }> = ({ scene }) => {
	switch (scene.visual.event) {
		case 'tunnel27':
			return <Tunnel27 scene={scene} />;
		case 'portal28':
			return <Portal28 scene={scene} />;
		case 'wall31':
			return <Wall scene={scene} inverted={false} />;
		case 'wall32':
			return <Wall scene={scene} inverted={true} />;
		case 'ceiling33':
			return <Ceiling33 scene={scene} />;
		case 'nose94':
			return <NoseCanvas94 duration={scene.duration} />;
		case 'timetable95':
			return <Timetable95 scene={scene} />;
		default:
			return null;
	}
};
