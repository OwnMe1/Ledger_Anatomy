import React, { useLayoutEffect, useMemo } from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { V28Audio, V28_IMPACT_FRAME } from './V28Audio';

const C = {
	bg: '#050811',
	blue: '#3B82F6',
	coral: '#F43F5E',
	amber: '#FB923C',
	lime: '#A3E635',
	white: '#F8FAFC',
	concrete: '#1E3358',
	ground: '#08101E',
	bush: '#12352A',
	bushLight: '#1F4D3A',
};

const seed = (n: number) => {
	const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
	return x - Math.floor(x);
};
const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

const useToonGradient = () => {
	return useMemo(() => {
		const data = new Uint8Array([20, 130, 255]);
		const texture = new THREE.DataTexture(data, 3, 1, THREE.RedFormat);
		texture.minFilter = THREE.NearestFilter;
		texture.magFilter = THREE.NearestFilter;
		texture.needsUpdate = true;
		return texture;
	}, []);
};

const useDustTexture = () => {
	return useMemo(() => {
		const canvas = document.createElement('canvas');
		canvas.width = 128;
		canvas.height = 128;
		const ctx = canvas.getContext('2d');
		if (ctx) {
			const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
			g.addColorStop(0, 'rgba(255,255,255,0.85)');
			g.addColorStop(0.45, 'rgba(255,255,255,0.3)');
			g.addColorStop(1, 'rgba(255,255,255,0)');
			ctx.fillStyle = g;
			ctx.fillRect(0, 0, 128, 128);
		}
		const texture = new THREE.CanvasTexture(canvas);
		texture.needsUpdate = true;
		return texture;
	}, []);
};

const usePortalGeometry = () => {
	return useMemo(() => {
		const shape = new THREE.Shape();
		shape.moveTo(-3, -0.2);
		shape.lineTo(3, -0.2);
		shape.lineTo(3, 5);
		shape.lineTo(-3, 5);
		shape.lineTo(-3, -0.2);
		const hole = new THREE.Path();
		hole.moveTo(-1.6, -0.2);
		hole.lineTo(-1.6, 2.0);
		hole.absarc(0, 2.0, 1.6, Math.PI, 0, true);
		hole.lineTo(1.6, -0.2);
		hole.lineTo(-1.6, -0.2);
		shape.holes.push(hole);
		const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.8, bevelEnabled: false });
		geometry.computeVertexNormals();
		return geometry;
	}, []);
};

const CameraRig: React.FC<{ out: number }> = ({ out }) => {
	const frame = useCurrentFrame();
	const { camera } = useThree();
	useLayoutEffect(() => {
		const blast = Math.max(0, frame - out);
		const push = Math.min(1, blast / 70);
		const shake = frame < out ? 0 : Math.min(1, blast / 18);
		camera.position.set(Math.sin(frame * 3.1) * 0.3 * shake, 2.2 + Math.cos(frame * 4.3) * 0.15 * shake, 12 - push * 2.4);
		camera.lookAt(0, 2.3, -4);
		camera.updateProjectionMatrix();
	}, [frame, camera, out]);
	return null;
};

const Debris: React.FC<{ out: number }> = ({ out }) => {
	const frame = useCurrentFrame();
	const items = Array.from({ length: 170 }, (_, i) => {
		const delay = seed(i + 7) * 10;
		const t = clamp01((frame - out - delay) / 55);
		const x = (seed(i) - 0.5) * 15 + (seed(i) - 0.5) * 8 * t;
		const z = 2.5 + seed(i + 1) * 4 + t * 5;
		const y = 0.2 + (0.4 + seed(i + 2) * 1.8) * t;
		return {
			i,
			position: [x, y, z] as [number, number, number],
			rotation: [seed(i + 3) * 6 + t * 8, seed(i + 4) * 6, seed(i + 5) * 6] as [number, number, number],
			scale: 0.05 + seed(i + 6) * 0.08 + t * 0.12,
			color: i % 3 === 0 ? '#B07842' : '#A0A0AC',
		};
	});
	return (
		<>
			{items.map((item) => (
				<mesh key={item.i} position={item.position} rotation={item.rotation} scale={item.scale}>
					<tetrahedronGeometry args={[1, 0]} />
					<meshBasicMaterial color={item.color} />
				</mesh>
			))}
		</>
	);
};

const Dust: React.FC<{ out: number; texture: THREE.Texture }> = ({ out, texture }) => {
	const frame = useCurrentFrame();
	const t = clamp01((frame - out) / 70);
	const sprites = Array.from({ length: 34 }, (_, i) => {
		const angle = seed(i) * Math.PI * 2;
		const radius = seed(i + 1) * 2.6;
		return {
			i,
			position: [Math.cos(angle) * radius + (seed(i + 2) - 0.5) * 4 * t, 1.2 + Math.sin(angle) * radius * 0.4 - 0.6 * t, -3.4 + seed(i + 3) * 2 + t * 2] as [number, number, number],
			scale: (0.8 + seed(i + 4) * 1.4 + t * 2.4) as number,
			opacity: (0.18 + seed(i + 5) * 0.3) * (0.4 + t * 0.6),
		};
	});
	return (
		<>
			<mesh position={[0, 2.2, -3.1]}>
				<planeGeometry args={[13, 8]} />
				<meshBasicMaterial map={texture} transparent opacity={t * 0.95} depthWrite={false} />
			</mesh>
			{sprites.map((s) => (
				<sprite key={s.i} position={s.position} scale={[s.scale * 2, s.scale * 2, 1]}>
					<spriteMaterial map={texture} transparent opacity={s.opacity} depthWrite={false} />
				</sprite>
			))}
		</>
	);
};

const Bush: React.FC<{ position: [number, number, number]; scale: number; gradient: THREE.Texture; i: number }> = ({ position, scale, gradient, i }) => (
	<group position={position} scale={scale}>
		<mesh position={[0, 0.5, 0]}>
			<icosahedronGeometry args={[0.8, 0]} />
			<meshToonMaterial color={i % 2 === 0 ? C.bush : C.bushLight} gradientMap={gradient} />
		</mesh>
		<mesh position={[0.55, 0.35, 0.15]}>
			<icosahedronGeometry args={[0.55, 0]} />
			<meshToonMaterial color={C.bushLight} gradientMap={gradient} />
		</mesh>
		<mesh position={[-0.55, 0.3, -0.1]}>
			<icosahedronGeometry args={[0.5, 0]} />
			<meshToonMaterial color={C.bush} gradientMap={gradient} />
		</mesh>
		<mesh position={[0, 0.5, 0]} scale={1.12}>
			<icosahedronGeometry args={[0.8, 0]} />
			<meshBasicMaterial color={C.bg} side={THREE.BackSide} />
		</mesh>
	</group>
);

const Stars: React.FC = () => {
	const positions = useMemo(() => {
		const arr = new Float32Array(240 * 3);
		for (let i = 0; i < 240; i++) {
			arr[i * 3] = (seed(i) - 0.5) * 60;
			arr[i * 3 + 1] = 6 + seed(i + 1) * 18;
			arr[i * 3 + 2] = -14 - seed(i + 2) * 26;
		}
		return arr;
	}, []);
	return (
		<points>
			<bufferGeometry>
				<bufferAttribute attach="attributes-position" args={[positions, 3]} />
			</bufferGeometry>
			<pointsMaterial color={C.white} size={0.09} sizeAttenuation />
		</points>
	);
};

const Scene: React.FC<{ gradient: THREE.Texture; dust: THREE.Texture }> = ({ gradient, dust }) => {
	const portal = usePortalGeometry();
	const out = V28_IMPACT_FRAME;
	return (
		<>
			<color attach="background" args={[C.bg]} />
			<fog attach="fog" args={[C.bg, 15, 42]} />
			<ambientLight intensity={0.1} color={C.blue} />
			<directionalLight position={[6, 9, 7]} intensity={2.0} color={C.white} />
			<directionalLight position={[-7, 4, 5]} intensity={0.2} color={C.blue} />
			<pointLight position={[0, 1.4, -4.8]} intensity={2.5} color={C.amber} distance={6} />
			<CameraRig out={out} />
			<Stars />
			<mesh position={[10, 8, -24]}>
				<sphereGeometry args={[0.9, 16, 16]} />
				<meshBasicMaterial color="#E6EEFF" />
			</mesh>

			<mesh position={[0, -0.15, 0]}>
				<boxGeometry args={[50, 0.3, 40]} />
				<meshToonMaterial color={C.ground} gradientMap={gradient} />
			</mesh>
			<mesh position={[0, 0.02, 3]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[6, 28]} />
				<meshToonMaterial color="#101C31" gradientMap={gradient} />
			</mesh>

			<mesh position={[0, 4.5, -11]}>
				<coneGeometry args={[11, 11, 6]} />
				<meshToonMaterial color="#0A1628" gradientMap={gradient} />
			</mesh>
			<mesh position={[0, 4.5, -11]} scale={1.08}>
				<coneGeometry args={[11, 11, 6]} />
				<meshBasicMaterial color={C.bg} side={THREE.BackSide} />
			</mesh>

			<mesh geometry={portal} position={[0, 0, -4]}>
				<meshToonMaterial color={C.concrete} gradientMap={gradient} />
			</mesh>
			<mesh geometry={portal} position={[0, 0, -4]} scale={1.08}>
				<meshBasicMaterial color={C.bg} side={THREE.BackSide} />
			</mesh>
			<mesh position={[0, 2.4, -6.2]}>
				<planeGeometry args={[9, 9]} />
				<meshBasicMaterial color="#01030A" />
			</mesh>
			<mesh position={[0, 1.25, -4.6]}>
				<planeGeometry args={[2.4, 2.4]} />
				<meshBasicMaterial color={C.amber} transparent opacity={0.6} />
			</mesh>

			{[0, 1, 2, 3, 4, 5].map((i) => (
				<Bush
					key={i}
					i={i}
					gradient={gradient}
					scale={[1.1, 1.3, 1.0, 1.2, 0.9, 1.0][i]}
					position={[
						[-4.6, 4.3, -6.2, 6.4, -3.4, 3.8][i],
						0,
						[3.0, 2.4, 6.2, 5.6, 8.4, 8.8][i],
					]}
				/>
			))}

			{Array.from({ length: 7 }, (_, i) => {
				const x = -3.6 + i * 1.2;
				return (
					<mesh key={`post-${i}`} position={[x, 0.6, 2 + i * 0.9]}>
						<cylinderGeometry args={[0.06, 0.06, 1.2, 6]} />
						<meshToonMaterial color="#263A58" gradientMap={gradient} />
					</mesh>
				);
			})}

			<Debris out={out} />
			<Dust out={out} texture={dust} />
		</>
	);
};

export const V28Toon3D: React.FC = () => {
	const { width, height } = useVideoConfig();
	const gradient = useToonGradient();
	const dust = useDustTexture();
	return (
		<AbsoluteFill style={{ backgroundColor: C.bg }}>
			<V28Audio />
			<ThreeCanvas
				width={width}
				height={height}
				camera={{ fov: 45, position: [0, 2.2, 12], near: 0.1, far: 100 }}
				gl={{ antialias: true }}
			>
				<Scene gradient={gradient} dust={dust} />
			</ThreeCanvas>
		</AbsoluteFill>
	);
};
