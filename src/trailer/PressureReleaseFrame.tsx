import React, { useLayoutEffect, useMemo } from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { FontLoader } from '../fonts';
import { clamp } from '../components/theme';
import { PressureHud } from './PressureHud';

const BG = '#050811';
const CYAN = '#00FFFF';
const MAGENTA = '#FF00FF';
const RED = '#FF0000';
const WHITE = '#F8FAFC';

const TRAIN_Y = 2.5;
const NOSE_TIP_X = 1.2;
const AIR_X = 4.0;
const TUNNEL_R = 2.62;
const TUNNEL_CY = 2.6;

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

const heatColor = (u: number): THREE.Color => {
	const a = new THREE.Color(CYAN);
	const m = new THREE.Color(MAGENTA);
	const r = new THREE.Color(RED);
	if (u < 0.6) return a.lerp(m, Math.min(1, Math.max(0, u / 0.6)));
	return m.lerp(r, Math.min(1, Math.max(0, (u - 0.6) / 0.4)));
};

const IsoCamera: React.FC = () => {
	const { camera } = useThree();
	useLayoutEffect(() => {
		camera.position.set(18, 17, 23);
		camera.lookAt(0.5, 2.6, -0.4);
		camera.updateProjectionMatrix();
	}, [camera]);
	return null;
};

const useGlowTexture = () =>
	useMemo(() => {
		const size = 256;
		const canvas = document.createElement('canvas');
		canvas.width = size;
		canvas.height = size;
		const ctx = canvas.getContext('2d');
		if (ctx) {
			const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
			grad.addColorStop(0, 'rgba(255,255,255,1)');
			grad.addColorStop(0.18, 'rgba(255,255,255,0.55)');
			grad.addColorStop(0.45, 'rgba(255,255,255,0.16)');
			grad.addColorStop(1, 'rgba(255,255,255,0)');
			ctx.fillStyle = grad;
			ctx.fillRect(0, 0, size, size);
		}
		const tex = new THREE.CanvasTexture(canvas);
		tex.colorSpace = THREE.SRGBColorSpace;
		return tex;
	}, []);

const Glow: React.FC<{
	tex: THREE.Texture;
	position: [number, number, number];
	scale: number;
	color: string;
	opacity: number;
}> = ({ tex, position, scale, color, opacity }) => (
	<sprite position={position} scale={[scale, scale, 1]}>
		<spriteMaterial
			map={tex}
			color={color}
			transparent
			opacity={opacity}
			blending={THREE.AdditiveBlending}
			depthWrite={false}
			toneMapped={false}
		/>
	</sprite>
);

const useGridGeometry = (step: number, size: number) =>
	useMemo(() => {
		const pts: number[] = [];
		for (let i = -size; i <= size; i += step) {
			pts.push(-size, 0, i, size, 0, i);
			pts.push(i, 0, -size, i, 0, size);
		}
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
		return g;
	}, [step, size]);

const GroundGrid: React.FC = () => {
	const minor = useGridGeometry(1, 42);
	const major = useGridGeometry(5, 42);
	return (
		<group position={[0, 0.012, 0]}>
			<lineSegments geometry={minor}>
				<lineBasicMaterial color={CYAN} transparent opacity={0.045} />
			</lineSegments>
			<lineSegments geometry={major}>
				<lineBasicMaterial color={CYAN} transparent opacity={0.1} />
			</lineSegments>
		</group>
	);
};

const BackdropGrid: React.FC = () => {
	const geo = useMemo(() => {
		const pts: number[] = [];
		for (let x = -40; x <= 40; x += 2.5) pts.push(x, 0, 0, x, 30, 0);
		for (let y = 0; y <= 30; y += 2.5) pts.push(-40, y, 0, 40, y, 0);
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
		return g;
	}, []);
	return (
		<lineSegments geometry={geo} position={[0, 0, -26]}>
			<lineBasicMaterial color={CYAN} transparent opacity={0.05} />
		</lineSegments>
	);
};

const useMountainGeometry = () =>
	useMemo(() => {
		const shape = new THREE.Shape();
		shape.moveTo(-20, 0);
		shape.lineTo(14, 0);
		shape.lineTo(14, RIDGE[RIDGE.length - 1][1]);
		for (let i = RIDGE.length - 1; i >= 0; i--) {
			shape.lineTo(RIDGE[i][0], RIDGE[i][1]);
		}
		shape.lineTo(-20, 0);
		const g = new THREE.ExtrudeGeometry(shape, { depth: 7.4, bevelEnabled: false, steps: 1 });
		return g;
	}, []);

const useMountainStrata = () =>
	useMemo(() => {
		const height = (x: number): number => {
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
		const pts: number[] = [];
		const z = -2.69;
		for (let y = 0.55; y <= 8.4; y += 0.5) {
			let start: number | null = null;
			for (let x = -20; x <= 14.001; x += 0.1) {
				const inside = height(x) >= y;
				if (inside && start === null) start = x;
				if (!inside && start !== null) {
					if (x - start > 0.35) pts.push(start, y, z, x - 0.1, y, z);
					start = null;
				}
			}
			if (start !== null) pts.push(start, y, z, 14, y, z);
		}
		for (let x = -20; x <= 14; x += 2.4) {
			const hgt = height(x);
			if (hgt > 1.2) pts.push(x, 0.2, z, x, hgt - 0.12, z);
		}
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
		return g;
	}, []);

const useMountainHatch = () =>
	useMemo(() => {
		const height = (x: number): number => {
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
		const pts: number[] = [];
		const z = -2.685;
		for (let c = -14; c <= 29; c += 1.6) {
			let start: number | null = null;
			for (let x = -20; x <= 14.001; x += 0.14) {
				const y = x + c;
				const inside = y > 4.7 && y <= height(x) - 0.2;
				if (inside && start === null) start = x;
				if (!inside && start !== null) {
					if (x - start > 0.3) pts.push(start, start + c, z, x - 0.14, x - 0.14 + c, z);
					start = null;
				}
			}
			if (start !== null) pts.push(start, start + c, z, 14, 14 + c, z);
		}
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
		return g;
	}, []);

const useShellGeometry = () =>
	useMemo(() => {
		const X0 = -20;
		const X1 = 12;
		const segX = 44;
		const segA = 40;
		const A0 = Math.PI / 2;
		const A1 = Math.PI * 1.5;
		const positions: number[] = [];
		const indices: number[] = [];
		for (let i = 0; i <= segA; i++) {
			const a = A0 + (A1 - A0) * (i / segA);
			const y = TUNNEL_CY + TUNNEL_R * Math.sin(a);
			const z = TUNNEL_R * Math.cos(a);
			for (let j = 0; j <= segX; j++) {
				const x = X0 + (X1 - X0) * (j / segX);
				positions.push(x, y, z);
			}
		}
		for (let i = 0; i < segA; i++) {
			for (let j = 0; j < segX; j++) {
				const a0 = i * (segX + 1) + j;
				const a1 = a0 + 1;
				const b0 = (i + 1) * (segX + 1) + j;
				const b1 = b0 + 1;
				indices.push(a0, b0, a1, a1, b0, b1);
			}
		}
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
		g.setIndex(indices);
		g.computeVertexNormals();
		return g;
	}, []);

const useRimGeometry = () =>
	useMemo(() => {
		const pts: number[] = [];
		const top = TUNNEL_CY + TUNNEL_R;
		const bot = TUNNEL_CY - TUNNEL_R;
		pts.push(-20, top, 0, 12, top, 0);
		pts.push(-20, bot, 0, 12, bot, 0);
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
		return g;
	}, []);

const Tunnel: React.FC = () => {
	const mountain = useMountainGeometry();
	const mountainEdges = useMemo(() => new THREE.EdgesGeometry(mountain, 26), [mountain]);
	const strata = useMountainStrata();
	const hatch = useMountainHatch();
	const lipGeo = useMemo(() => new THREE.BoxGeometry(34, 0.8, 1.6), []);
	const lipEdges = useMemo(() => new THREE.EdgesGeometry(lipGeo), [lipGeo]);
	const shell = useShellGeometry();
	const rim = useRimGeometry();
	const shellEdges = useMemo(() => new THREE.EdgesGeometry(shell, 22), [shell]);
	const ribX = useMemo(() => [-18, -14, -10, -6, -2, 2, 6, 10], []);

	return (
		<group>
			<mesh geometry={mountain} position={[0, 0, -10.1]}>
				<meshStandardMaterial color="#0a1626" roughness={0.96} metalness={0.1} emissive="#04121f" emissiveIntensity={0.5} />
			</mesh>
			<lineSegments geometry={mountainEdges} position={[0, 0, -10.1]}>
				<lineBasicMaterial color={CYAN} transparent opacity={0.3} />
			</lineSegments>
			<lineSegments geometry={strata}>
				<lineBasicMaterial color={CYAN} transparent opacity={0.24} />
			</lineSegments>
			<lineSegments geometry={hatch}>
				<lineBasicMaterial color={CYAN} transparent opacity={0.08} />
			</lineSegments>

			<mesh geometry={lipGeo} position={[-3, 0.4, 3.6]}>
				<meshStandardMaterial color="#070f1c" roughness={0.95} metalness={0.1} emissive="#02101a" emissiveIntensity={0.4} />
			</mesh>
			<lineSegments geometry={lipEdges} position={[-3, 0.4, 3.6]}>
				<lineBasicMaterial color={CYAN} transparent opacity={0.22} />
			</lineSegments>

			<mesh geometry={shell}>
				<meshStandardMaterial color="#0a1828" roughness={0.9} metalness={0.18} emissive="#04202c" emissiveIntensity={0.5} side={THREE.DoubleSide} />
			</mesh>
			<mesh geometry={shell}>
				<meshBasicMaterial color={CYAN} wireframe transparent opacity={0.018} side={THREE.DoubleSide} />
			</mesh>
			<lineSegments geometry={shellEdges}>
				<lineBasicMaterial color={CYAN} transparent opacity={0.06} />
			</lineSegments>
			<lineSegments geometry={rim}>
				<lineBasicMaterial color={CYAN} transparent opacity={0.035} blending={THREE.AdditiveBlending} depthWrite={false} />
			</lineSegments>

			<mesh position={[-4, 0.72, 0]}>
				<boxGeometry args={[32, 0.3, 3.8]} />
				<meshStandardMaterial color="#060d18" roughness={0.82} metalness={0.32} emissive="#021018" emissiveIntensity={0.4} />
			</mesh>
			{[0.82, -0.82].map((z) => (
				<mesh key={z} position={[-4, 0.9, z]}>
					<boxGeometry args={[30, 0.025, 0.04]} />
					<meshStandardMaterial color="#0a2a33" emissive="#0a2a33" emissiveIntensity={0.25} />
				</mesh>
			))}

			{ribX.map((x) => (
				<mesh key={x} position={[x, TUNNEL_CY, 0]} rotation={[0, Math.PI / 2, 0]}>
					<torusGeometry args={[TUNNEL_R - 0.04, 0.024, 8, 64]} />
					<meshBasicMaterial color={CYAN} transparent opacity={0.12} blending={THREE.AdditiveBlending} depthWrite={false} />
				</mesh>
			))}
		</group>
	);
};

const useNoseGeometry = () =>
	useMemo(() => {
		const profile = [
			[0.02, 0.03],
			[0.28, 0.26],
			[0.62, 0.5],
			[1.1, 0.76],
			[1.8, 1.03],
			[2.7, 1.28],
			[3.8, 1.47],
			[5.0, 1.57],
			[6.2, 1.6],
		].map(([y, r]) => new THREE.Vector2(r, y));
		const g = new THREE.LatheGeometry(profile, 40);
		g.rotateZ(Math.PI / 2);
		return g;
	}, []);

const Train: React.FC = () => {
	const nose = useNoseGeometry();
	const tex = useGlowTexture();
	const bodyGeo = useMemo(() => new THREE.CylinderGeometry(1.6, 1.6, 8.8, 40, 1), []);
	const bodyEdges = useMemo(() => new THREE.EdgesGeometry(bodyGeo, 30), [bodyGeo]);
	const rings = useMemo(
		() => [
			{ d: 0.5, r: 0.36 },
			{ d: 1.1, r: 0.68 },
			{ d: 2.0, r: 1.07 },
			{ d: 3.2, r: 1.34 },
			{ d: 4.6, r: 1.5 },
		],
		[],
	);
	const bodyRibs = useMemo(() => [-7, -9, -11, -13, -14.5], []);

	return (
		<group position={[NOSE_TIP_X, TRAIN_Y, 0]}>
			<mesh geometry={nose}>
				<meshStandardMaterial color="#0a101c" metalness={0.86} roughness={0.26} emissive="#03202a" emissiveIntensity={0.8} />
			</mesh>
			<mesh geometry={nose} scale={[1.004, 1.004, 1.004]}>
				<meshBasicMaterial color={CYAN} wireframe transparent opacity={0.045} />
			</mesh>
			<mesh geometry={bodyGeo} position={[-10.6, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
				<meshStandardMaterial color="#0a101c" metalness={0.86} roughness={0.3} emissive="#03202a" emissiveIntensity={0.8} />
			</mesh>
			<mesh geometry={bodyGeo} position={[-10.6, 0, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1.004, 1.004, 1.004]}>
				<meshBasicMaterial color={CYAN} wireframe transparent opacity={0.035} />
			</mesh>
			<lineSegments geometry={bodyEdges} position={[-10.6, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
				<lineBasicMaterial color={CYAN} transparent opacity={0.14} />
			</lineSegments>
			{rings.map(({ d, r }) => (
				<mesh key={d} position={[-d, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
					<torusGeometry args={[r, 0.012, 8, 56]} />
					<meshBasicMaterial
						color={d < 2.1 ? WHITE : CYAN}
						transparent
						opacity={d < 2.1 ? 0.6 : 0.5}
						blending={THREE.AdditiveBlending}
						depthWrite={false}
					/>
				</mesh>
			))}
			{bodyRibs.map((x) => (
				<mesh key={x} position={[x, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
					<torusGeometry args={[1.608, 0.011, 8, 56]} />
					<meshBasicMaterial color={CYAN} transparent opacity={0.28} blending={THREE.AdditiveBlending} depthWrite={false} />
				</mesh>
			))}
			<mesh position={[-1.7, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
				<torusGeometry args={[0.9, 0.04, 8, 40, Math.PI]} />
				<meshBasicMaterial color={WHITE} transparent opacity={0.6} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
			</mesh>
			<mesh position={[-2.6, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
				<torusGeometry args={[1.12, 0.02, 8, 40, Math.PI]} />
				<meshBasicMaterial color={CYAN} transparent opacity={0.4} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
			</mesh>
			<mesh position={[0.02, 0, 0]}>
				<sphereGeometry args={[0.06, 16, 16]} />
				<meshBasicMaterial color={WHITE} toneMapped={false} />
			</mesh>
			<pointLight position={[0.1, 0.1, 0.4]} color={CYAN} intensity={9} distance={7} />
			<Glow tex={tex} position={[0.05, 0, 0]} scale={1.5} color={WHITE} opacity={0.5} />
			<Glow tex={tex} position={[-0.6, 0.2, 0]} scale={3} color={CYAN} opacity={0.16} />
		</group>
	);
};

const useFunnelGeometry = () =>
	useMemo(() => {
		const pos: number[] = [];
		const col: number[] = [];
		const c = new THREE.Color(CYAN);
		const m = new THREE.Color(MAGENTA);
		const N = 24;
		for (let i = 0; i < N; i++) {
			const a = (i / N) * Math.PI * 2;
			const outerR = 2.02;
			const innerR = 1.42;
			pos.push(2.35, 0.1 + outerR * Math.sin(a), outerR * Math.cos(a));
			pos.push(0.98, innerR * Math.sin(a), innerR * Math.cos(a));
			col.push(c.r, c.g, c.b, m.r, m.g, m.b);
		}
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
		g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
		return g;
	}, []);

const AirPiston: React.FC<{ heat: number }> = ({ heat }) => {
	const tex = useGlowTexture();
	const blockGeo = useMemo(() => new THREE.BoxGeometry(1.5, 2.6, 2.9), []);
	const blockEdges = useMemo(() => new THREE.EdgesGeometry(blockGeo), [blockGeo]);
	const blockColor = heatColor(Math.min(1, heat * 0.86));
	const coreColor = heatColor(Math.min(1, 0.55 + heat * 0.45));
	const discs = useMemo(() => Array.from({ length: 7 }, (_, i) => i), []);
	const shock = useMemo(() => [0, 1, 2], []);
	const funnel = useFunnelGeometry();

	return (
		<group position={[AIR_X, TRAIN_Y, 0]}>
			<mesh geometry={blockGeo}>
				<meshStandardMaterial
					color="#0a0f1a"
					emissive={blockColor}
					emissiveIntensity={0.9 + heat * 1.8}
					transparent
					opacity={0.4 + heat * 0.12}
					roughness={0.25}
					metalness={0.1}
					depthWrite={false}
				/>
			</mesh>
			<mesh geometry={blockGeo} scale={[1.01, 1.01, 1.01]}>
				<meshBasicMaterial color={blockColor} wireframe transparent opacity={0.07} depthWrite={false} />
			</mesh>
			<lineSegments geometry={blockEdges}>
				<lineBasicMaterial color={blockColor} transparent opacity={0.9} blending={THREE.AdditiveBlending} depthWrite={false} />
			</lineSegments>

			<lineSegments geometry={funnel}>
				<lineBasicMaterial vertexColors transparent opacity={0.14 + heat * 0.14} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
			</lineSegments>

			<mesh position={[0.4, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
				<cylinderGeometry args={[0.62, 0.62, 0.7, 32]} />
				<meshStandardMaterial color={coreColor} emissive={coreColor} emissiveIntensity={2.6} toneMapped={false} transparent opacity={0.92} />
			</mesh>

			{discs.map((i) => {
				const u = (i / (discs.length - 1)) * (0.28 + 0.72 * heat);
				const col = heatColor(u);
				return (
					<mesh key={i} position={[-1.25 + i * 0.42, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
						<circleGeometry args={[1.3 - Math.abs(i - 3) * 0.045, 40]} />
						<meshBasicMaterial
							color={col}
							transparent
							opacity={0.08 + 0.1 * heat}
							side={THREE.DoubleSide}
							blending={THREE.AdditiveBlending}
							depthWrite={false}
							toneMapped={false}
						/>
					</mesh>
				);
			})}

			<mesh position={[0.95, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
				<circleGeometry args={[1.4, 48]} />
				<meshBasicMaterial color={coreColor} transparent opacity={0.1 + 0.11 * heat} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} />
			</mesh>
			{shock.map((i) => {
				const r = 1.46 + i * 0.24;
				return (
					<mesh key={`s${i}`} position={[0.95 + i * 0.16, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
						<torusGeometry args={[r, 0.026 - i * 0.006, 8, 72]} />
						<meshBasicMaterial
							color={i === 0 ? MAGENTA : RED}
							transparent
							opacity={0.42 - i * 0.12 + heat * 0.18}
							blending={THREE.AdditiveBlending}
							depthWrite={false}
							toneMapped={false}
						/>
					</mesh>
				);
			})}

			<mesh position={[0.96, 0.05, 0.02]} rotation={[0, Math.PI / 2, 0]}>
				<torusGeometry args={[1.48, 0.011, 6, 64]} />
				<meshBasicMaterial color={RED} transparent opacity={0.45 * heat} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
			</mesh>
			<mesh position={[0.94, -0.05, -0.02]} rotation={[0, Math.PI / 2, 0]}>
				<torusGeometry args={[1.48, 0.011, 6, 64]} />
				<meshBasicMaterial color={CYAN} transparent opacity={0.4 * heat} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
			</mesh>

			<pointLight position={[0.4, 0, 0.6]} color={blockColor} intensity={16 + heat * 70} distance={17} />
			<pointLight position={[1.0, 0, 0]} color={RED} intensity={heat * 60} distance={12} />
			<Glow tex={tex} position={[0.1, 0, 0]} scale={8} color={MAGENTA} opacity={0.22 + heat * 0.18} />
			<Glow tex={tex} position={[0.7, 0, 0]} scale={4.2} color={RED} opacity={0.24 + heat * 0.26} />
			<Glow tex={tex} position={[-1.1, 0, 0]} scale={4.6} color={CYAN} opacity={0.18} />
		</group>
	);
};

const Scene: React.FC<{ heat: number }> = ({ heat }) => {
	const tex = useGlowTexture();
	return (
		<>
			<color attach="background" args={[BG]} />
			<fog attach="fog" args={[BG, 34, 110]} />
			<IsoCamera />
			<ambientLight intensity={0.46} color="#16233a" />
			<hemisphereLight args={['#0a2233', '#01020a', 0.55]} />
			<directionalLight position={[12, 18, 16]} intensity={2.2} color="#cfe6ff" />
			<directionalLight position={[-10, 8, -8]} intensity={0.9} color={CYAN} />
			<pointLight position={[-3, 3.5, 1.5]} intensity={36} distance={26} color={CYAN} />
			<pointLight position={[AIR_X, TRAIN_Y + 0.4, 1.2]} intensity={10 + heat * 26} distance={22} color={heatColor(Math.min(1, heat * 0.86))} />
			<GroundGrid />
			<BackdropGrid />
			<Tunnel />
			<Train />
			<AirPiston heat={heat} />
			<Glow tex={tex} position={[-5, 11, -20]} scale={46} color="#1a4d7a" opacity={0.32} />
			<Glow tex={tex} position={[-17, 2.8, 0]} scale={13} color={CYAN} opacity={0.1} />
			<Glow tex={tex} position={[-8, 3.6, 0]} scale={7} color={CYAN} opacity={0.07} />
			<Glow tex={tex} position={[8.5, 2.6, 0]} scale={10} color={RED} opacity={0.08 + heat * 0.12} />
		</>
	);
};

export const PressureReleaseFrame: React.FC = () => {
	const frame = useCurrentFrame();
	const { width, height } = useVideoConfig();
	const heat = interpolate(frame, [0, 80], [0, 1], clamp);
	const pressure = 0.34 + heat * 0.63;
	const velocity = Math.round(interpolate(frame, [0, 80], [238, 270], clamp));

	return (
		<AbsoluteFill style={{ backgroundColor: BG }}>
			<FontLoader />
			<ThreeCanvas width={width} height={height} camera={{ fov: 26, position: [18, 17, 23], near: 0.1, far: 240 }}>
				<Scene heat={heat} />
			</ThreeCanvas>
			<PressureHud pressure={pressure} velocity={velocity} />
		</AbsoluteFill>
	);
};

