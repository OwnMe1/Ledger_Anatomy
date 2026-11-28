import React, { useMemo } from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { FontLoader } from '../fonts';
import { clamp } from '../components/theme';
import { PressureHud } from './PressureHud';

type V3 = [number, number, number];

const W = 1920;
const H = 1080;

const CAM_EYE: V3 = [18, 17, 23];
const CAM_AT: V3 = [0.5, 2.6, -0.4];
const FOV = 26;

const TRAIN_Y = 2.5;
const TUNNEL_CY = 2.6;
const TUNNEL_R = 2.62;
const TIP_X = 1.2;
const AIR_X = 4.0;
const TX0 = -20;
const TX1 = 12;

const CYAN = '#00FFFF';
const MAGENTA = '#FF00FF';
const RED = '#FF0000';

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => {
	const l = Math.hypot(a[0], a[1], a[2]);
	return [a[0] / l, a[1] / l, a[2] / l];
};

const FWD = norm(sub(CAM_AT, CAM_EYE));
const RIGHT = norm(cross(FWD, [0, 1, 0]));
const UP = cross(RIGHT, FWD);
const FOCAL = H / 2 / Math.tan((FOV * Math.PI) / 180 / 2);

const project = (p: V3): [number, number] => {
	const d = sub(p, CAM_EYE);
	const z = dot(d, FWD);
	const x = dot(d, RIGHT);
	const y = dot(d, UP);
	return [W / 2 + (x / z) * FOCAL, H / 2 - (y / z) * FOCAL];
};

const pf = (p: V3): string => {
	const [x, y] = project(p);
	return `${x.toFixed(1)},${y.toFixed(1)}`;
};
const pp = (pts: V3[]): string => pts.map(pf).join(' ');
const pd = (pts: V3[], close = false): string =>
	pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${pf(p)}`).join(' ') + (close ? ' Z' : '');

const lineD = (a: V3, b: V3) => `M${pf(a)} L${pf(b)}`;

const rgb = (r: number, g: number, b: number) => `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
const mixRgb = (a: [number, number, number], b: [number, number, number], t: number) =>
	rgb(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);

const heatRGB = (u: number): string => {
	const k = Math.min(1, Math.max(0, u));
	if (k < 0.6) return mixRgb([0, 255, 255], [255, 0, 255], k / 0.6);
	return mixRgb([255, 0, 255], [255, 0, 0], (k - 0.6) / 0.4);
};

const ringPts = (x: number, cy: number, r: number, n = 56): V3[] => {
	const out: V3[] = [];
	for (let i = 0; i <= n; i++) {
		const a = (i / n) * Math.PI * 2;
		out.push([x, cy + r * Math.sin(a), r * Math.cos(a)]);
	}
	return out;
};

const nearRingPts = (x: number, cy: number, r: number, n = 30): V3[] => {
	const out: V3[] = [];
	for (let i = 0; i <= n; i++) {
		const a = -Math.PI / 2 + (i / n) * Math.PI;
		out.push([x, cy + r * Math.sin(a), r * Math.cos(a)]);
	}
	return out;
};

/* ---------------------------------- mountain --------------------------------- */
const RIDGE: Array<[number, number]> = [
	[-20, 5.2],
	[-17.5, 7.0],
	[-15, 5.8],
	[-12, 7.8],
	[-9, 6.0],
	[-5.5, 8.8],
	[-2.5, 6.2],
	[0.5, 8.6],
	[3.5, 5.6],
	[6.5, 7.6],
	[9, 5.2],
	[11.5, 6.4],
	[14, 4.6],
];

const mountainHeight = (x: number): number => {
	if (x <= RIDGE[0][0]) return RIDGE[0][1];
	if (x >= RIDGE[RIDGE.length - 1][0]) return RIDGE[RIDGE.length - 1][1];
	for (let i = 0; i < RIDGE.length - 1; i++) {
		const [x0, y0] = RIDGE[i];
		const [x1, y1] = RIDGE[i + 1];
		if (x >= x0 && x <= x1) {
			const t = (x - x0) / (x1 - x0);
			return y0 + (y1 - y0) * t;
		}
	}
	return 0;
};

const FRONT_Z = -2.7;
const BACK_Z = -10.1;

const mountainFront: V3[] = [
	[-20, 0, FRONT_Z],
	[14, 0, FRONT_Z],
	...RIDGE.slice().reverse().map(([x, y]) => [x, y, FRONT_Z] as V3),
	[-20, 0, FRONT_Z],
];
const mountainBack = mountainFront.map(([x, y]) => [x, y, BACK_Z] as V3);

const mountainTopQuads = RIDGE.slice(0, -1).map((_, i) => {
	const [x0, y0] = RIDGE[i];
	const [x1, y1] = RIDGE[i + 1];
	const quad: V3[] = [
		[x0, y0, FRONT_Z],
		[x1, y1, FRONT_Z],
		[x1, y1, BACK_Z],
		[x0, y0, BACK_Z],
	];
	return { pts: pp(quad), shade: i % 2 === 0 ? '#0a1828' : '#0c1e31' };
});

const strataSegments: Array<[V3, V3]> = (() => {
	const segs: Array<[V3, V3]> = [];
	const z = FRONT_Z + 0.01;
	for (let y = 0.55; y <= 8.4; y += 0.5) {
		let start: number | null = null;
		for (let x = -20; x <= 14.001; x += 0.1) {
			const inside = mountainHeight(x) >= y;
			if (inside && start === null) start = x;
			if (!inside && start !== null) {
				if (x - start > 0.35) segs.push([[start, y, z], [x - 0.1, y, z]]);
				start = null;
			}
		}
		if (start !== null) segs.push([[start, y, z], [14, y, z]]);
	}
	for (let x = -20; x <= 14; x += 2.4) {
		const hgt = mountainHeight(x);
		if (hgt > 1.2) segs.push([[x, 0.2, z], [x, hgt - 0.12, z]]);
	}
	return segs;
})();

const hatchSegments: Array<[V3, V3]> = (() => {
	const segs: Array<[V3, V3]> = [];
	const z = FRONT_Z + 0.02;
	for (let c = -14; c <= 29; c += 1.6) {
		let start: number | null = null;
		for (let x = -20; x <= 14.001; x += 0.14) {
			const y = x + c;
			const inside = y > 4.7 && y <= mountainHeight(x) - 0.2;
			if (inside && start === null) start = x;
			if (!inside && start !== null) {
				if (x - start > 0.3) segs.push([[start, start + c, z], [x - 0.14, x - 0.14 + c, z]]);
				start = null;
			}
		}
		if (start !== null) segs.push([[start, start + c, z], [14, 14 + c, z]]);
	}
	return segs;
})();

/* ---------------------------------- grids ---------------------------------- */
const groundLines = (step: number, size: number): string[] => {
	const out: string[] = [];
	for (let i = -size; i <= size; i += step) {
		out.push(lineD([-size, 0.01, i], [size, 0.01, i]));
		out.push(lineD([i, 0.01, -size], [i, 0.01, size]));
	}
	return out;
};
const GROUND_MINOR = groundLines(2, 44);
const GROUND_MAJOR = groundLines(10, 44);

const backdropLines = (): string[] => {
	const out: string[] = [];
	const z = -26;
	for (let x = -40; x <= 40; x += 2.5) out.push(lineD([x, 0, z], [x, 30, z]));
	for (let y = 0; y <= 30; y += 2.5) out.push(lineD([-40, y, z], [40, y, z]));
	return out;
};
const BACKDROP = backdropLines();

/* ---------------------------------- tunnel --------------------------------- */
const TUBE_DARK: [number, number, number] = [6, 16, 26];
const TUBE_TOP: [number, number, number] = [20, 56, 84];
const TUBE_SEG = 54;
const tunnelStrips = Array.from({ length: TUBE_SEG }, (_, i) => {
	const a0 = Math.PI / 2 + (i / TUBE_SEG) * Math.PI;
	const a1 = Math.PI / 2 + ((i + 1) / TUBE_SEG) * Math.PI;
	const p = (x: number, a: number): V3 => [x, TUNNEL_CY + TUNNEL_R * Math.sin(a), TUNNEL_R * Math.cos(a)];
	const t = (Math.sin((a0 + a1) / 2) + 1) / 2;
	return { pts: pp([p(TX0, a0), p(TX1, a0), p(TX1, a1), p(TX0, a1)]), fill: mixRgb(TUBE_DARK, TUBE_TOP, t * 0.92) };
});
const tunnelWire = Array.from({ length: 17 }, (_, i) => {
	const a = Math.PI / 2 + (i / 16) * Math.PI;
	const y = TUNNEL_CY + TUNNEL_R * Math.sin(a);
	const z = TUNNEL_R * Math.cos(a);
	return lineD([TX0, y, z], [TX1, y, z]);
});
const tunnelRibs = [-18, -14, -10, -6, -2, 2, 6, 10].map((x) => pd(ringPts(x, TUNNEL_CY, TUNNEL_R - 0.04, 64), true));
const tunnelMouth = pd(ringPts(TX1, TUNNEL_CY, TUNNEL_R, 64), true);
const rimTop = lineD([TX0, TUNNEL_CY + TUNNEL_R, 0], [TX1, TUNNEL_CY + TUNNEL_R, 0]);
const rimBottom = lineD([TX0, TUNNEL_CY - TUNNEL_R, 0], [TX1, TUNNEL_CY - TUNNEL_R, 0]);
const STREAK_DEFS = Array.from({ length: 14 }, (_, i) => {
	const a = Math.PI / 2 + (i / 14) * Math.PI;
	return { a, phase: (i * 0.618) % 1, r: TUNNEL_R - 0.35 - (i % 3) * 0.32, len: 1.3 + (i % 3) * 0.5 };
});

const bedPts = pp([
	[-20, 0.9, -1.9],
	[12, 0.9, -1.9],
	[12, 0.9, 1.9],
	[-20, 0.9, 1.9],
]);
const railA = lineD([-19, 0.92, 0.82], [11, 0.92, 0.82]);
const railB = lineD([-19, 0.92, -0.82], [11, 0.92, -0.82]);

/* ----------------------------------- train ---------------------------------- */
const NOSE_PROFILE: Array<[number, number]> = [
	[0, 0.03],
	[0.28, 0.26],
	[0.62, 0.5],
	[1.1, 0.76],
	[1.8, 1.03],
	[2.7, 1.28],
	[3.8, 1.47],
	[5.0, 1.57],
	[6.2, 1.6],
];
const noseRadius = (d: number): number => {
	const dd = Math.min(6.2, Math.max(0, d));
	for (let i = 0; i < NOSE_PROFILE.length - 1; i++) {
		const [d0, r0] = NOSE_PROFILE[i];
		const [d1, r1] = NOSE_PROFILE[i + 1];
		if (dd >= d0 && dd <= d1) return r0 + ((r1 - r0) * (dd - d0)) / (d1 - d0);
	}
	return 1.6;
};
const trainRadius = (x: number): number => (x >= -5.0 ? noseRadius(TIP_X - x) : 1.6);

const trainSamples = (() => {
	const out: V3[] = [];
	for (let x = -14.5; x <= TIP_X; x += 0.12) out.push([x, TRAIN_Y + trainRadius(x), 0]);
	const top = out;
	const bottom = out.slice().reverse().map(([x, y]) => [x, TRAIN_Y - (y - TRAIN_Y), 0] as V3);
	return [...top, ...bottom];
})();

const trainTopHighlight = (() => {
	const out: V3[] = [];
	for (let x = TIP_X; x >= -13.5; x -= 0.3) out.push([x, TRAIN_Y + trainRadius(x) + 0.005, 0]);
	return pd(out);
})();

const trainRings = (() => {
	const arr: Array<{ d: string; bright: boolean }> = [];
	for (let x = -14; x <= -5.6; x += 0.9) arr.push({ d: pd(nearRingPts(x, TRAIN_Y, 1.6), false), bright: false });
	for (let d = 0.55; d <= 6.0; d += 0.55) arr.push({ d: pd(nearRingPts(TIP_X - d, TRAIN_Y, noseRadius(d)), false), bright: d < 2.1 });
	return arr;
})();

const trainLongitudinal = (() => {
	const angles = [-80, -60, -40, -20, 0, 20, 40, 60, 80].map((deg) => (deg * Math.PI) / 180);
	return angles.map((a) => {
		const pts: V3[] = [];
		for (let x = -14.5; x <= TIP_X; x += 0.25) {
			const r = trainRadius(x);
			pts.push([x, TRAIN_Y + r * Math.sin(a), r * Math.cos(a)]);
		}
		return pd(pts);
	});
})();

const visor = (() => {
	const x = -0.5;
	const r = noseRadius(TIP_X - x);
	const pts: V3[] = [];
	for (let i = 0; i <= 20; i++) {
		const a = Math.PI / 2 - 0.42 + (i / 20) * 0.84;
		pts.push([x, TRAIN_Y + r * Math.sin(a), r * Math.cos(a)]);
	}
	return pd(pts);
})();

const trainTailXY = project([-14.5, TRAIN_Y, 0]);
const trainDir = (() => {
	const a = project([TIP_X, TRAIN_Y, 0]);
	const b = project([TIP_X + 1, TRAIN_Y, 0]);
	return [b[0] - a[0], b[1] - a[1]] as [number, number];
})();

const trainScreen = trainSamples.map((p) => project(p));
const trainBBox = {
	minX: Math.min(...trainScreen.map((p) => p[0])),
	maxX: Math.max(...trainScreen.map((p) => p[0])),
	minY: Math.min(...trainScreen.map((p) => p[1])),
	maxY: Math.max(...trainScreen.map((p) => p[1])),
};

const tipXY = project([TIP_X, TRAIN_Y, 0]);
const blockXY = project([AIR_X, TRAIN_Y, 0]);
const coreXY = project([AIR_X + 0.75, TRAIN_Y, 0]);

/* --------------------------------- near lip -------------------------------- */
const lipTop = pp([
	[-20, 0.8, 2.8],
	[14, 0.8, 2.8],
	[14, 0.8, 4.4],
	[-20, 0.8, 4.4],
]);
const lipFront = pp([
	[-20, 0, 4.4],
	[14, 0, 4.4],
	[14, 0.8, 4.4],
	[-20, 0.8, 4.4],
]);

/* -------------------------------- air block -------------------------------- */
const BX = AIR_X;
const BY = TRAIN_Y;
const hx = 0.75;
const hy = 1.3;
const hz = 1.45;
const bx0 = BX - hx;
const bx1 = BX + hx;
const by0 = BY - hy;
const by1 = BY + hy;
const bz0 = -hz;
const bz1 = hz;

const blockTop = pp([
	[bx0, by1, bz0],
	[bx1, by1, bz0],
	[bx1, by1, bz1],
	[bx0, by1, bz1],
]);
const blockNear = pp([
	[bx0, by0, bz1],
	[bx1, by0, bz1],
	[bx1, by1, bz1],
	[bx0, by1, bz1],
]);
const blockRight = pp([
	[bx1, by0, bz0],
	[bx1, by0, bz1],
	[bx1, by1, bz1],
	[bx1, by1, bz0],
]);
const blockEdges = [
	// near face
	lineD([bx0, by0, bz1], [bx1, by0, bz1]),
	lineD([bx1, by0, bz1], [bx1, by1, bz1]),
	lineD([bx1, by1, bz1], [bx0, by1, bz1]),
	lineD([bx0, by1, bz1], [bx0, by0, bz1]),
	// right face
	lineD([bx1, by0, bz0], [bx1, by0, bz1]),
	lineD([bx1, by1, bz0], [bx1, by1, bz1]),
	lineD([bx1, by0, bz0], [bx1, by1, bz0]),
	// top face
	lineD([bx0, by1, bz0], [bx1, by1, bz0]),
	lineD([bx1, by1, bz0], [bx1, by1, bz1]),
	lineD([bx0, by1, bz0], [bx0, by1, bz1]),
	// far verticals
	lineD([bx0, by0, bz0], [bx0, by1, bz0]),
	lineD([bx0, by0, bz0], [bx1, by0, bz0]),
	lineD([bx0, by0, bz0], [bx0, by0, bz1]),
];

const discData = Array.from({ length: 7 }, (_, i) => {
	const x = AIR_X - 1.25 + i * 0.42;
	const r = 1.3 - Math.abs(i - 3) * 0.045;
	return { d: pd(ringPts(x, BY, r, 56), true), idx: i };
});

const shockData = [0, 1, 2].map((i) => {
	const r = 1.46 + i * 0.24;
	const x = AIR_X + 0.95 + i * 0.16;
	return { d: pd(ringPts(x, BY, r, 64), true), idx: i };
});

const coreCapPts = ringPts(AIR_X + 0.77, BY, 0.62, 40).map((p) => project(p));
const coreEllipse = (() => {
	const xs = coreCapPts.map((p) => p[0]);
	const ys = coreCapPts.map((p) => p[1]);
	return {
		cx: (Math.min(...xs) + Math.max(...xs)) / 2,
		cy: (Math.min(...ys) + Math.max(...ys)) / 2,
		rx: (Math.max(...xs) - Math.min(...xs)) / 2,
		ry: (Math.max(...ys) - Math.min(...ys)) / 2,
	};
})();
const coreStrips = Array.from({ length: 16 }, (_, i) => {
	const a0 = (i / 16) * Math.PI * 2;
	const a1 = ((i + 1) / 16) * Math.PI * 2;
	const p = (x: number, a: number): V3 => [x, BY + 0.62 * Math.sin(a), 0.62 * Math.cos(a)];
	return pp([p(AIR_X + 0.07, a0), p(AIR_X + 0.77, a0), p(AIR_X + 0.77, a1), p(AIR_X + 0.07, a1)]);
});

const funnelOuter = project([AIR_X + 2.35, BY + 0.1, 0]);
const funnelInner = project([AIR_X + 0.98, BY, 0]);
const funnelLines = Array.from({ length: 24 }, (_, i) => {
	const a = (i / 24) * Math.PI * 2;
	const out: V3 = [AIR_X + 2.35, 0.1 + BY + 2.02 * Math.sin(a), 2.02 * Math.cos(a)];
	const inn: V3 = [AIR_X + 0.98, BY + 1.42 * Math.sin(a), 1.42 * Math.cos(a)];
	return lineD(out, inn);
});

const farGlowXY = project([-15, 3, 0]);
const washA = project([6.6, 2.5, 0]);
const washB = project([8.6, 2.5, 0]);

export const Pressure2DFrame: React.FC<{ duration?: number; chromatic?: boolean }> = ({ duration, chromatic = true }) => {
	const frame = useCurrentFrame();
	const { durationInFrames } = useVideoConfig();
	const total = duration ?? durationInFrames;
	const last = total - 1;
	const ramp = (a: number, b: number) => Math.min(1, Math.max(0, (frame - a) / Math.max(1, b - a)));

	const heat = Easing.in(Easing.cubic)(ramp(6, total - 14));
	const moveP = Easing.inOut(Easing.cubic)(ramp(2, last - 3));
	const compress = 0.16 * Easing.in(Easing.cubic)(ramp(18, last - 7));
	const ca = chromatic ? 14 * Easing.in(Easing.cubic)(ramp(last - 21, last - 1)) : 0;

	const pressure = 0.3 + heat * 0.66;
	const velocity = Math.round(interpolate(frame, [0, total - 14], [240, 270], clamp));

	const distWorld = 1.0 * moveP;
	const trainScale = 1 + 0.025 * moveP;
	const trainTransform = `translate(${(trainDir[0] * distWorld).toFixed(2)} ${(trainDir[1] * distWorld).toFixed(2)}) translate(${trainTailXY[0].toFixed(2)} ${trainTailXY[1].toFixed(2)}) scale(${trainScale.toFixed(4)}) translate(${(-trainTailXY[0]).toFixed(2)} ${(-trainTailXY[1]).toFixed(2)})`;

	const airScale = (1 - compress) * (1 + 0.012 * Math.sin(frame * 2.6) * heat);
	const airTransform = `translate(${blockXY[0].toFixed(2)} ${blockXY[1].toFixed(2)}) scale(${airScale.toFixed(4)}) translate(${(-blockXY[0]).toFixed(2)} ${(-blockXY[1]).toFixed(2)})`;

	const zoom = 1 + 0.025 * moveP;
	const shakeAmt = Math.min(1, heat * 1.15);
	const shakeX = Math.sin(frame * 2.3) * 2.2 * shakeAmt;
	const shakeY = Math.sin(frame * 1.7 + 1.3) * 1.6 * shakeAmt;

	const blockColor = heatRGB(Math.min(1, heat * 0.82));
	const coreColor = heatRGB(Math.min(1, heat));
	const funnelC1 = heatRGB(0.15 * heat);
	const funnelC2 = heatRGB(0.55 * heat);
	const funnelC3 = heatRGB(0.95 * heat);

	const discEls = useMemo(
		() =>
			discData.map(({ d, idx }) => {
				const u = (idx / 6) * (0.28 + 0.72 * heat);
				const col = heatRGB(u);
				return (
					<path
						key={`disc-${idx}`}
						d={d}
						fill={col}
						fillOpacity={0.09 + heat * 0.05}
						stroke={col}
						strokeWidth={1.2}
						strokeOpacity={0.42}
					/>
				);
			}),
		[heat],
	);

	const streakEls = STREAK_DEFS.map((st, i) => {
		const t = (st.phase + frame * 0.014) % 1;
		const x = TX1 - t * (TX1 - TX0);
		const y = TUNNEL_CY + st.r * Math.sin(st.a);
		const z = st.r * Math.cos(st.a);
		return (
			<path
				key={`spd-${i}`}
				d={lineD([x, y, z], [x - st.len, y, z])}
				stroke={CYAN}
				strokeWidth={1.1}
				opacity={0.16 * Math.sin(Math.PI * t)}
			/>
		);
	});

	return (
		<AbsoluteFill style={{ backgroundColor: '#050811' }}>
			<FontLoader />
			<svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0 }}>
				<defs>
					<radialGradient id="glowMag" cx="50%" cy="50%" r="50%">
						<stop offset="0%" stopColor={MAGENTA} stopOpacity="0.85" />
						<stop offset="35%" stopColor={MAGENTA} stopOpacity="0.32" />
						<stop offset="100%" stopColor={MAGENTA} stopOpacity="0" />
					</radialGradient>
					<radialGradient id="glowRed" cx="50%" cy="50%" r="50%">
						<stop offset="0%" stopColor={RED} stopOpacity="0.9" />
						<stop offset="35%" stopColor={RED} stopOpacity="0.32" />
						<stop offset="100%" stopColor={RED} stopOpacity="0" />
					</radialGradient>
					<radialGradient id="glowCyan" cx="50%" cy="50%" r="50%">
						<stop offset="0%" stopColor={CYAN} stopOpacity="0.8" />
						<stop offset="40%" stopColor={CYAN} stopOpacity="0.22" />
						<stop offset="100%" stopColor={CYAN} stopOpacity="0" />
					</radialGradient>
					<radialGradient id="glowWhite" cx="50%" cy="50%" r="50%">
						<stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
						<stop offset="30%" stopColor="#9ff6ff" stopOpacity="0.4" />
						<stop offset="100%" stopColor={CYAN} stopOpacity="0" />
					</radialGradient>
					<radialGradient id="glowBlue" cx="50%" cy="50%" r="50%">
						<stop offset="0%" stopColor="#1a4d7a" stopOpacity="0.55" />
						<stop offset="55%" stopColor="#12395c" stopOpacity="0.18" />
						<stop offset="100%" stopColor="#0a2340" stopOpacity="0" />
					</radialGradient>
					<linearGradient id="mountainFill" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0%" stopColor="#0d2036" />
						<stop offset="55%" stopColor="#08152540" />
						<stop offset="100%" stopColor="#050c16" />
					</linearGradient>
					<linearGradient id="trainFill" x1="0.05" y1="0" x2="0.35" y2="1">
						<stop offset="0%" stopColor="#152c3d" />
						<stop offset="26%" stopColor="#0a1c2b" />
						<stop offset="66%" stopColor="#050f19" />
						<stop offset="100%" stopColor="#02050a" />
					</linearGradient>
					<linearGradient id="funnelGrad" gradientUnits="userSpaceOnUse" x1={funnelOuter[0]} y1={funnelOuter[1]} x2={funnelInner[0]} y2={funnelInner[1]}>
						<stop offset="0%" stopColor={funnelC1} />
						<stop offset="65%" stopColor={funnelC2} />
						<stop offset="100%" stopColor={funnelC3} />
					</linearGradient>
					<radialGradient id="glowHeat" cx="50%" cy="50%" r="50%">
						<stop offset="0%" stopColor={blockColor} stopOpacity="0.85" />
						<stop offset="35%" stopColor={blockColor} stopOpacity="0.32" />
						<stop offset="100%" stopColor={blockColor} stopOpacity="0" />
					</radialGradient>
					<radialGradient id="glowCore2" cx="50%" cy="50%" r="50%">
						<stop offset="0%" stopColor={coreColor} stopOpacity="0.9" />
						<stop offset="35%" stopColor={coreColor} stopOpacity="0.34" />
						<stop offset="100%" stopColor={coreColor} stopOpacity="0" />
					</radialGradient>
					<linearGradient id="trainSheen" x1="0" y1="0" x2="0.15" y2="1">
						<stop offset="0%" stopColor="#8fe6ff" stopOpacity="0.2" />
						<stop offset="26%" stopColor="#8fe6ff" stopOpacity="0.04" />
						<stop offset="58%" stopColor="#000000" stopOpacity="0" />
						<stop offset="100%" stopColor="#000000" stopOpacity="0.5" />
					</linearGradient>
					<clipPath id="trainClip">
						<polygon points={pp(trainSamples)} />
					</clipPath>
					<filter id="bloom2d" x="-30%" y="-30%" width="160%" height="160%">
						<feGaussianBlur in="SourceGraphic" stdDeviation="5.5" result="blur" />
						<feMerge>
							<feMergeNode in="blur" />
							<feMergeNode in="blur" />
							<feMergeNode in="SourceGraphic" />
						</feMerge>
					</filter>
					<filter id="rgbSplit" x="-6%" y="-6%" width="112%" height="112%" colorInterpolationFilters="sRGB">
						<feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="R" />
						<feOffset in="R" dx={ca} dy={0} result="R2" />
						<feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 0" result="GB" />
						<feOffset in="GB" dx={-ca} dy={0} result="GB2" />
						<feBlend in="R2" in2="GB2" mode="screen" />
					</filter>
					<filter id="softGlow" x="-40%" y="-40%" width="180%" height="180%">
						<feGaussianBlur in="SourceGraphic" stdDeviation="2.2" result="b" />
						<feMerge>
							<feMergeNode in="b" />
							<feMergeNode in="SourceGraphic" />
						</feMerge>
					</filter>
				</defs>

				<g transform={`translate(${shakeX.toFixed(2)} ${shakeY.toFixed(2)}) translate(960 540) scale(${zoom.toFixed(4)}) translate(-960 -540)`} filter={ca > 0.5 ? 'url(#rgbSplit)' : undefined}>
				{/* LAYER: background */}
				<g id="layer-background">
					<rect x={0} y={0} width={W} height={H} fill="#050811" />
					<circle cx={760} cy={200} r={720} fill="url(#glowBlue)" style={{ mixBlendMode: 'screen' }} />
					<g style={{ mixBlendMode: 'screen' }} opacity={0.32}>
						{BACKDROP.map((d, i) => (
							<path key={`bk-${i}`} d={d} stroke={CYAN} strokeWidth={0.7} opacity={0.08} fill="none" />
						))}
					</g>
					<g opacity={0.5}>
						{GROUND_MINOR.map((d, i) => (
							<path key={`gm-${i}`} d={d} stroke={CYAN} strokeWidth={0.6} opacity={0.02} fill="none" />
						))}
						{GROUND_MAJOR.map((d, i) => (
							<path key={`gM-${i}`} d={d} stroke={CYAN} strokeWidth={0.9} opacity={0.055} fill="none" />
						))}
					</g>
				</g>

				{/* LAYER: mountain cross-section */}
				<g id="layer-mountain">
					<polygon points={pp(mountainBack)} fill="#060f1a" stroke={CYAN} strokeOpacity={0.08} strokeWidth={1} />
					{mountainTopQuads.map((q, i) => (
						<polygon key={`mt-${i}`} points={q.pts} fill={q.shade} stroke={CYAN} strokeOpacity={0.12} strokeWidth={0.8} />
					))}
					<polygon points={pp(mountainFront)} fill="url(#mountainFill)" stroke={CYAN} strokeOpacity={0.3} strokeWidth={1.2} filter="url(#softGlow)" />
					<g stroke={CYAN} fill="none">
						{strataSegments.map(([a, b], i) => (
							<path key={`st-${i}`} d={lineD(a, b)} strokeWidth={0.8} opacity={0.2} />
						))}
						{hatchSegments.map(([a, b], i) => (
							<path key={`ht-${i}`} d={lineD(a, b)} strokeWidth={0.7} opacity={0.09} />
						))}
					</g>
				</g>

				{/* LAYER: tunnel */}
				<g id="layer-tunnel">
					<g>
						{tunnelStrips.map((s, i) => (
							<polygon key={`ts-${i}`} points={s.pts} fill={s.fill} stroke={s.fill} strokeWidth={0.6} />
						))}
					</g>
					<g style={{ mixBlendMode: 'screen' }}>
						<circle cx={farGlowXY[0]} cy={farGlowXY[1]} r={300} fill="url(#glowCyan)" opacity={0.35} />
					</g>
					<g stroke={CYAN} fill="none">
						{tunnelWire.map((d, i) => (
							<path key={`tw-${i}`} d={d} strokeWidth={0.7} opacity={0.05} />
						))}
						{tunnelRibs.map((d, i) => (
							<g key={`tr-${i}`}>
								<path d={d} strokeWidth={4.5} opacity={0.05} />
								<path d={d} strokeWidth={1.3} opacity={0.16} />
							</g>
						))}
						<path d={tunnelMouth} strokeWidth={1.4} opacity={0.18} />
					</g>
					<g filter="url(#bloom2d)" fill="none">
						<path d={rimTop} stroke={CYAN} strokeWidth={1.4} opacity={0.6} />
						<path d={rimBottom} stroke={CYAN} strokeWidth={1} opacity={0.2} />
					</g>
					<g style={{ mixBlendMode: 'screen' }} fill="none">
						{streakEls}
					</g>
					<polygon points={bedPts} fill="#060d18" stroke={CYAN} strokeOpacity={0.12} strokeWidth={1} />
					<g stroke="#18b6c4" strokeWidth={1.4} fill="none" opacity={0.55}>
						<path d={railA} />
						<path d={railB} />
					</g>
				</g>

				{/* LAYER: train */}
				<g id="layer-train" transform={trainTransform}>
					<polygon points={pp(trainSamples)} fill="url(#trainFill)" stroke={CYAN} strokeOpacity={0.35} strokeWidth={1.1} />
					<g clipPath="url(#trainClip)">
						<rect
							x={trainBBox.minX}
							y={trainBBox.minY}
							width={trainBBox.maxX - trainBBox.minX}
							height={trainBBox.maxY - trainBBox.minY}
							fill="url(#trainSheen)"
						/>
					</g>
					<g stroke="#a8eef8" fill="none">
						{trainLongitudinal.map((d, i) => (
							<path key={`tl-${i}`} d={d} strokeWidth={0.7} opacity={0.14} />
						))}
						{trainRings.map((r, i) => (
							<g key={`trn-${i}`}>
								<path d={r.d} strokeWidth={4} opacity={0.05} />
								<path d={r.d} strokeWidth={r.bright ? 0.95 : 0.7} opacity={r.bright ? 0.26 : 0.16} />
							</g>
						))}
					</g>
					<g filter="url(#bloom2d)" fill="none">
						<path d={trainTopHighlight} stroke={CYAN} strokeWidth={2} opacity={0.5} />
						<path d={visor} stroke="#ffffff" strokeWidth={2} opacity={0.65} />
					</g>
					<g style={{ mixBlendMode: 'screen' }}>
						<circle cx={tipXY[0]} cy={tipXY[1]} r={70} fill="url(#glowWhite)" opacity={0.85} />
						<circle cx={tipXY[0]} cy={tipXY[1]} r={5} fill="#ffffff" />
					</g>
				</g>

				{/* LAYER: foreground lip */}
				<g id="layer-lip">
					<polygon points={lipFront} fill="#050b14" stroke={CYAN} strokeOpacity={0.18} strokeWidth={1} />
					<polygon points={lipTop} fill="#070f1c" stroke={CYAN} strokeOpacity={0.24} strokeWidth={1.1} />
				</g>

				{/* LAYER: air / pressure piston */}
				<g id="layer-air" transform={airTransform}>
					<g style={{ mixBlendMode: 'screen' }}>
						<circle cx={washA[0]} cy={washA[1]} r={340} fill="url(#glowCore2)" opacity={0.14 + heat * 0.18} />
						<circle cx={washB[0]} cy={washB[1]} r={300} fill="url(#glowCore2)" opacity={0.12 + heat * 0.16} />
						<circle cx={blockXY[0]} cy={blockXY[1]} r={245} fill="url(#glowHeat)" opacity={0.35 + heat * 0.35} />
						<circle cx={coreXY[0]} cy={coreXY[1]} r={140} fill="url(#glowCore2)" opacity={0.35 + heat * 0.4} />
						<circle cx={blockXY[0] - 130} cy={blockXY[1] + 10} r={92} fill="url(#glowCyan)" opacity={0.3 * (1 - heat)} />
					</g>

					<polygon points={blockTop} fill={blockColor} fillOpacity={0.11 + heat * 0.05} />
					<polygon points={blockNear} fill={blockColor} fillOpacity={0.18 + heat * 0.06} />
					<polygon points={blockRight} fill={blockColor} fillOpacity={0.26 + heat * 0.08} />

					<g filter="url(#bloom2d)" fill="none">
						{blockEdges.map((d, i) => (
							<path key={`be-${i}`} d={d} stroke={blockColor} strokeWidth={1.6} opacity={0.9} />
						))}
						<g style={{ mixBlendMode: 'screen' }}>{discEls}</g>
						{shockData.map((s, i) => (
							<path
								key={`sh-${i}`}
								d={s.d}
								stroke={i === 0 ? blockColor : coreColor}
								strokeWidth={2 - i * 0.35}
								opacity={0.55 - i * 0.13 + heat * 0.2}
							/>
						))}
						<g stroke="url(#funnelGrad)" strokeWidth={1.3} opacity={0.4 + heat * 0.2}>
							{funnelLines.map((d, i) => (
								<path key={`fn-${i}`} d={d} />
							))}
						</g>
						<g style={{ mixBlendMode: 'screen' }}>
							{coreStrips.map((pts, i) => (
								<polygon key={`cs-${i}`} points={pts} fill={coreColor} fillOpacity={0.5} />
							))}
							<ellipse
								cx={coreEllipse.cx}
								cy={coreEllipse.cy}
								rx={coreEllipse.rx}
								ry={coreEllipse.ry}
								fill={coreColor}
								fillOpacity={0.96}
							/>
							<ellipse
								cx={coreEllipse.cx}
								cy={coreEllipse.cy}
								rx={coreEllipse.rx * 0.3}
								ry={coreEllipse.ry * 0.3}
								fill="#ffffff"
								fillOpacity={0.7}
							/>
						</g>
					</g>
				</g>
				</g>
			</svg>

			<PressureHud pressure={pressure} velocity={velocity} />
		</AbsoluteFill>
	);
};
