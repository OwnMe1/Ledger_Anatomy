import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Panel, CornerTicks, HUD_COLORS, HUD_MONO, HUD_HEAD } from './PressureHud';

export const W = 1920;
export const H = 1080;

export const PAL = {
	bg: '#050811',
	bg2: '#070d18',
	cyan: '#00FFFF',
	mag: '#FF00FF',
	red: '#FF0000',
	white: '#F8FAFC',
	blue: '#3B82F6',
	amber: '#FB923C',
	coral: '#F43F5E',
	lime: '#A3E635',
	dim: 'rgba(248,250,252,0.55)',
	faint: 'rgba(248,250,252,0.30)',
	line: 'rgba(0,255,255,0.18)',
	lineSoft: 'rgba(0,255,255,0.10)',
} as const;

export const MONO = HUD_MONO;
export const HEAD = HUD_HEAD;
export const BODY = "'Inter','Space Grotesk',sans-serif";
export const HUD = HUD_COLORS;

export { Panel, CornerTicks };

export type V3 = [number, number, number];

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => {
	const l = Math.hypot(a[0], a[1], a[2]) || 1;
	return [a[0] / l, a[1] / l, a[2] / l];
};

export type Projector = {
	project: (p: V3) => [number, number];
	pf: (p: V3) => string;
	pp: (pts: V3[]) => string;
	pd: (pts: V3[], close?: boolean) => string;
	lineD: (a: V3, b: V3) => string;
};

export const makeProjector = (eye: V3, at: V3, fov: number, w = W, h = H): Projector => {
	const fwd = norm(sub(at, eye));
	const right = norm(cross(fwd, [0, 1, 0]));
	const up = cross(right, fwd);
	const focal = h / 2 / Math.tan((fov * Math.PI) / 180 / 2);
	const project = (p: V3): [number, number] => {
		const d = sub(p, eye);
		const z = dot(d, fwd);
		const x = dot(d, right);
		const y = dot(d, up);
		return [w / 2 + (x / z) * focal, h / 2 - (y / z) * focal];
	};
	const pf = (p: V3) => {
		const [x, y] = project(p);
		return `${x.toFixed(1)},${y.toFixed(1)}`;
	};
	return {
		project,
		pf,
		pp: (pts) => pts.map(pf).join(' '),
		pd: (pts, close = false) => pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${pf(p)}`).join(' ') + (close ? ' Z' : ''),
		lineD: (a, b) => `M${pf(a)} L${pf(b)}`,
	};
};

export const iso = (ox: number, oy: number, s: number) => (x: number, y: number, z: number): [number, number] => [
	ox + (x - z) * 0.8660254 * s,
	oy + (x + z) * 0.5 * s - y * s,
];

const hexToRgb = (hex: string): [number, number, number] => {
	const h = hex.replace('#', '');
	const n = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
	return [parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16)];
};

export const mix = (a: string, b: string, t: number): string => {
	const A = hexToRgb(a);
	const B = hexToRgb(b);
	const k = Math.min(1, Math.max(0, t));
	return `rgb(${Math.round(A[0] + (B[0] - A[0]) * k)},${Math.round(A[1] + (B[1] - A[1]) * k)},${Math.round(A[2] + (B[2] - A[2]) * k)})`;
};

export const alpha = (hex: string, a: number): string => {
	const [r, g, b] = hexToRgb(hex);
	return `rgba(${r},${g},${b},${a})`;
};

export const seeded = (n: number): number => {
	const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
	return x - Math.floor(x);
};

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const GLOW_KEYS = ['cyan', 'mag', 'red', 'white', 'blue', 'amber', 'coral', 'lime'] as const;
export type GlowKey = (typeof GLOW_KEYS)[number];

export const glowId = (prefix: string, color: GlowKey) => `url(#${prefix}-${color})`;
export const bloomId = (prefix: string) => `url(#${prefix}-bloom)`;
export const softId = (prefix: string) => `url(#${prefix}-soft)`;

export const GlowDefs: React.FC<{ prefix: string; bloom?: number }> = ({ prefix, bloom = 4 }) => (
	<defs>
		{GLOW_KEYS.map((c) => (
			<radialGradient key={c} id={`${prefix}-${c}`} cx="50%" cy="50%" r="50%">
				<stop offset="0%" stopColor={PAL[c]} stopOpacity="0.9" />
				<stop offset="34%" stopColor={PAL[c]} stopOpacity="0.3" />
				<stop offset="100%" stopColor={PAL[c]} stopOpacity="0" />
			</radialGradient>
		))}
		<linearGradient id={`${prefix}-fadeDown`} x1="0" y1="0" x2="0" y2="1">
			<stop offset="0%" stopColor="#000000" stopOpacity="0" />
			<stop offset="100%" stopColor="#000000" stopOpacity="0.75" />
		</linearGradient>
		<filter id={`${prefix}-bloom`} x="-30%" y="-30%" width="160%" height="160%">
			<feGaussianBlur in="SourceGraphic" stdDeviation={bloom} result="b" />
			<feMerge>
				<feMergeNode in="b" />
				<feMergeNode in="b" />
				<feMergeNode in="SourceGraphic" />
			</feMerge>
		</filter>
		<filter id={`${prefix}-soft`} x="-40%" y="-40%" width="180%" height="180%">
			<feGaussianBlur in="SourceGraphic" stdDeviation={2.2} result="b" />
			<feMerge>
				<feMergeNode in="b" />
				<feMergeNode in="SourceGraphic" />
			</feMerge>
		</filter>
	</defs>
);

export const ScreenFX: React.FC<{ intensity?: number }> = ({ intensity = 1 }) => (
	<>
		<div
			style={{
				position: 'absolute',
				inset: 0,
				pointerEvents: 'none',
				backgroundImage:
					'repeating-linear-gradient(to bottom, rgba(255,255,255,0.026) 0px, rgba(255,255,255,0.026) 1px, transparent 1px, transparent 3px)',
				mixBlendMode: 'overlay',
				opacity: intensity,
			}}
		/>
		<div
			style={{
				position: 'absolute',
				inset: 0,
				pointerEvents: 'none',
				background:
					'radial-gradient(ellipse at 52% 46%, rgba(0,0,0,0) 34%, rgba(0,0,0,0.42) 78%, rgba(0,0,0,0.72) 100%)',
				opacity: intensity,
			}}
		/>
	</>
);

export const ShotShell: React.FC<{ children: React.ReactNode; bg?: string; fx?: boolean; fxIntensity?: number }> = ({
	children,
	bg = PAL.bg,
	fx = true,
	fxIntensity = 1,
}) => (
	<AbsoluteFill style={{ backgroundColor: bg, overflow: 'hidden' }}>
		{children}
		{fx ? <ScreenFX intensity={fxIntensity} /> : null}
	</AbsoluteFill>
);

export const Micro: React.FC<{
	children: React.ReactNode;
	color?: string;
	size?: number;
	spacing?: number;
	style?: React.CSSProperties;
}> = ({ children, color = PAL.dim, size = 10, spacing = 0.2, style }) => (
	<span style={{ fontFamily: MONO, fontSize: size, letterSpacing: `${spacing}em`, color, ...style }}>{children}</span>
);

export const Kicker: React.FC<{ children: React.ReactNode; color?: string; style?: React.CSSProperties }> = ({
	children,
	color = PAL.dim,
	style,
}) => (
	<span style={{ fontFamily: MONO, fontSize: 11, letterSpacing: '0.24em', color, ...style }}>{children}</span>
);

export const HudTag: React.FC<{
	label: string;
	value: string;
	color?: string;
	style?: React.CSSProperties;
}> = ({ label, value, color = PAL.cyan, style }) => (
	<div
		style={{
			position: 'absolute',
			minWidth: 150,
			padding: '10px 14px',
			background: 'linear-gradient(180deg, rgba(6,10,20,0.8), rgba(5,8,17,0.5))',
			border: `1px solid ${PAL.line}`,
			boxShadow: 'inset 0 1px 0 rgba(0,255,255,0.08)',
			...style,
		}}
	>
		<div style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '0.22em', color: PAL.faint }}>{label}</div>
		<div style={{ fontFamily: HEAD, fontWeight: 700, fontSize: 22, letterSpacing: '0.03em', color, marginTop: 3 }}>
			{value}
		</div>
		<CornerTicks color="rgba(0,255,255,0.28)" />
	</div>
);

export const DangerText: React.FC<{ children: React.ReactNode; size?: number; color?: string; style?: React.CSSProperties }> = ({
	children,
	size = 20,
	color = PAL.red,
	style,
}) => (
	<span
		style={{
			fontFamily: HEAD,
			fontWeight: 700,
			fontSize: size,
			letterSpacing: '0.05em',
			color,
			textShadow: `0 0 16px ${alpha(color, 0.65)}, -1.5px 0 rgba(255,0,80,0.45), 1.5px 0 rgba(0,200,255,0.45)`,
			...style,
		}}
	>
		{children}
	</span>
);
