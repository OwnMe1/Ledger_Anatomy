import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { FontLoader, FONT_HEAD, FONT_MONO } from '../fonts';

const CYAN = '#00FFFF';
const WHITE = '#F8FAFC';

export const ForensicPlaceholder: React.FC = () => {
	const frame = useCurrentFrame();
	const scan = (frame / 120) * 1080;
	const pulse = 0.45 + 0.2 * Math.sin(frame / 16);

	return (
		<AbsoluteFill style={{ backgroundColor: '#050811', overflow: 'hidden' }}>
			<FontLoader />

			<div
				style={{
					position: 'absolute',
					inset: 0,
					backgroundImage:
						'linear-gradient(rgba(0,255,255,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(0,255,255,0.045) 1px, transparent 1px)',
					backgroundSize: '64px 64px',
				}}
			/>
			<div
				style={{
					position: 'absolute',
					inset: 0,
					background: 'radial-gradient(ellipse at 50% 48%, rgba(0,255,255,0.10), rgba(0,0,0,0) 58%)',
				}}
			/>

			{/* corner brackets */}
			<svg width="1920" height="1080" viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0 }}>
				<g stroke="rgba(0,255,255,0.32)" strokeWidth="1" fill="none">
					<path d="M30,54 L30,30 L54,30" />
					<path d="M1890,54 L1890,30 L1866,30" />
					<path d="M30,1026 L30,1050 L54,1050" />
					<path d="M1890,1026 L1890,1050 L1866,1050" />
				</g>
				<line x1="0" y1={scan} x2="1920" y2={scan} stroke={CYAN} strokeWidth="1.5" opacity="0.22" />
			</svg>

			{/* top rail */}
			<div
				style={{
					position: 'absolute',
					top: 30,
					left: 84,
					right: 84,
					display: 'flex',
					justifyContent: 'space-between',
					alignItems: 'center',
				}}
			>
				<div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
					<svg width="22" height="22" viewBox="0 0 22 22" fill="none">
						<rect x="1" y="1" width="20" height="20" stroke="rgba(0,255,255,0.45)" />
						<path d="M11,2 L11,20 M2,11 L20,11" stroke="rgba(0,255,255,0.55)" />
						<rect x="7" y="7" width="8" height="8" stroke={CYAN} strokeWidth="1.4" />
					</svg>
					<span style={{ fontFamily: FONT_MONO, fontSize: 10, letterSpacing: '0.28em', color: 'rgba(248,250,252,0.55)' }}>
						CHANNEL SCAFFOLD / CH-00
					</span>
				</div>
				<span style={{ fontFamily: FONT_MONO, fontSize: 10, letterSpacing: '0.24em', color: 'rgba(0,255,255,0.55)' }}>
					READY
				</span>
			</div>

			{/* center */}
			<AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
				<div style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: '0.44em', color: 'rgba(0,255,255,0.62)' }}>
					NEW CHANNEL / INITIALIZED
				</div>
				<div
					style={{
						fontFamily: FONT_HEAD,
						fontWeight: 700,
						fontSize: 92,
						letterSpacing: '0.05em',
						color: WHITE,
						marginTop: 20,
						textShadow: `0 0 48px rgba(0,255,255,${0.18 + pulse * 0.16})`,
					}}
				>
					THE FORENSIC LEDGER
				</div>
				<div
					style={{
						width: 460,
						height: 1,
						marginTop: 28,
						background: 'linear-gradient(90deg, transparent, rgba(0,255,255,0.85), transparent)',
					}}
				/>
				<div
					style={{
						fontFamily: FONT_MONO,
						fontSize: 10,
						letterSpacing: '0.30em',
						color: 'rgba(248,250,252,0.42)',
						marginTop: 20,
					}}
				>
					VISUAL ENGINE INHERITED / CONCEPT PENDING
				</div>
			</AbsoluteFill>

			{/* bottom rail */}
			<div
				style={{
					position: 'absolute',
					bottom: 34,
					left: 84,
					right: 84,
					display: 'flex',
					justifyContent: 'space-between',
				}}
			>
				<span style={{ fontFamily: FONT_MONO, fontSize: 9, letterSpacing: '0.24em', color: 'rgba(248,250,252,0.28)' }}>
					THE FORENSIC LEDGER / NO CONCEPT LOCKED
				</span>
				<span style={{ fontFamily: FONT_MONO, fontSize: 9, letterSpacing: '0.24em', color: 'rgba(248,250,252,0.28)' }}>
					1920×1080 / 60 FPS / SVG 2D
				</span>
			</div>
		</AbsoluteFill>
	);
};
