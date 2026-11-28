import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';

const W = 1920;
const H = 1080;

const seed = (n: number) => {
	const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
	return x - Math.floor(x);
};

export const NoseCanvas94: React.FC<{ duration: number }> = ({ duration }) => {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();
	const [handle] = useState(() => delayRender('Nose material'));
	const sourceRef = useRef<HTMLCanvasElement>(null);
	const displayRef = useRef<HTMLCanvasElement>(null);
	const [ready, setReady] = useState(false);

	useEffect(() => {
		const img = new Image();
		img.src = staticFile('assets/images/alfa_x.jpg');
		img.onload = () => {
			const src = sourceRef.current;
			if (src) {
				const ctx = src.getContext('2d');
				if (ctx) {
					const scale = Math.max(W / img.width, H / img.height);
					const dw = img.width * scale;
					const dh = img.height * scale;
					ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
				}
			}
			setReady(true);
			continueRender(handle);
		};
		img.onerror = () => continueRender(handle);
	}, [handle]);

	useLayoutEffect(() => {
		if (!ready) return;
		const display = displayRef.current;
		const source = sourceRef.current;
		if (!display || !source) return;
		const ctx = display.getContext('2d');
		if (!ctx) return;
		const total = Math.max(1, duration * fps);
		const t = Math.min(1, frame / total);
		const front = t * 1.18 - 0.06;
		const amp = 24 + t * 64;
		ctx.clearRect(0, 0, W, H);
		const warp = (nx: number) => {
			const env = Math.exp(-Math.pow((nx - front) / 0.1, 2));
			const behind = Math.min(1, Math.max(0, (front - nx) / 0.06));
			return {
				dy: -amp * 0.38 * behind + Math.sin(nx * 8 - frame * 0.18) * env * amp * 0.7,
				shift: -amp * 0.28 * behind - env * amp * 0.5,
			};
		};
		const step = 2;
		for (let x = 0; x < W; x += step) {
			const w = warp(x / W);
			ctx.drawImage(source, Math.max(0, Math.min(W - step, x + w.shift)), 0, step, H, x, w.dy, step, H);
		}
		const g = ctx.createLinearGradient(front * W - 150, 0, front * W + 150, 0);
		g.addColorStop(0, 'rgba(0,0,0,0)');
		g.addColorStop(0.5, 'rgba(0,0,0,0.5)');
		g.addColorStop(1, 'rgba(0,0,0,0)');
		ctx.fillStyle = g;
		ctx.fillRect(front * W - 150, 0, 300, H);

		for (let i = 0; i < 8; i++) {
			const x = 260 + i * 220;
			const nx = x / W;
			const env = Math.exp(-Math.pow((nx - front) / 0.1, 2));
			const w = warp(nx);
			const y = 500 + Math.sin(i) * 40;
			ctx.beginPath();
			ctx.ellipse(x, y + w.dy, 10 + env * 20, 7 + env * 9, 0, 0, Math.PI * 2);
			ctx.fillStyle = 'rgba(215,224,234,0.85)';
			ctx.fill();
		}

		ctx.strokeStyle = 'rgba(8,8,12,0.9)';
		ctx.lineWidth = 5;
		for (let i = 0; i < 12; i++) {
			const x = 170 + i * 145;
			if (front * W < x) continue;
			const w = warp(x / W);
			const y = 360 + seed(i) * 200;
			ctx.beginPath();
			ctx.moveTo(x, y + w.dy);
			ctx.lineTo(x - 14, y + 48 + w.dy);
			ctx.lineTo(x + 18, y + 86 + w.dy);
			ctx.lineTo(x - 6, y + 132 + w.dy);
			ctx.stroke();
		}
	}, [frame, ready, duration, fps]);

	const exit = Math.min(1, Math.max(0, (frame / Math.max(1, duration * fps) - 0.86) / 0.14));
	const shake = exit > 0 ? Math.sin(frame * 4.2) * 10 * exit : 0;

	return (
		<AbsoluteFill style={{ backgroundColor: '#050811', overflow: 'hidden' }}>
			<canvas ref={sourceRef} width={W} height={H} style={{ display: 'none' }} />
			<canvas
				ref={displayRef}
				width={W}
				height={H}
				style={{ width: '100%', height: '100%', transform: `translate(${shake}px, 0) scale(${1 + exit * 0.06})` }}
			/>
		</AbsoluteFill>
	);
};
