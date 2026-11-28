import React, { useLayoutEffect, useMemo } from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { clamp } from '../components/theme';

const C = {
	bg: '#050811',
	blue: '#3B82F6',
	coral: '#F43F5E',
	amber: '#FB923C',
	lime: '#A3E635',
	white: '#F8FAFC',
	concrete: '#1E3358',
	ground: '#08101E',
};

const useToonGradient = () =>
	useMemo(() => {
		const data = new Uint8Array([20, 130, 255]);
		const texture = new THREE.DataTexture(data, 3, 1, THREE.RedFormat);
		texture.minFilter = THREE.NearestFilter;
		texture.magFilter = THREE.NearestFilter;
		texture.needsUpdate = true;
		return texture;
	}, []);

const usePortalGeo = () =>
	useMemo(() => {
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

const LookAt: React.FC<{ position: [number, number, number]; target: [number, number, number] }> = ({ position, target }) => {
	const { camera } = useThree();
	useLayoutEffect(() => {
		camera.position.set(...position);
		camera.lookAt(...target);
		camera.updateProjectionMatrix();
	}, [camera, position, target]);
	return null;
};

const ShakeCamera5: React.FC<{ knocked: number }> = ({ knocked }) => {
	const frame = useCurrentFrame();
	const { camera } = useThree();
	useLayoutEffect(() => {
		camera.position.set(Math.sin(frame * 4.1) * 0.35 * knocked, 2 + Math.cos(frame * 5.3) * 0.22 * knocked, 11 - knocked * 1.6);
		camera.lookAt(0, 1, -3);
		camera.updateProjectionMatrix();
	}, [frame, knocked, camera]);
	return null;
};

export const Shot2: React.FC = () => {
	const { width, height } = useVideoConfig();
	const frame = useCurrentFrame();
	const gradient = useToonGradient();
	const portal = usePortalGeo();
	const cone = useMemo(() => new THREE.ConeGeometry(9, 9, 6), []);
	const air = useMemo(() => new THREE.BoxGeometry(1.3, 1.3, 2.4), []);
	const xray = Math.min(1, frame / 9);
	const scannerY = interpolate(frame, [0, 47], [7, -1], clamp);
	const compress = interpolate(frame, [0, 47], [1, 0.55], clamp);
	return (
		<AbsoluteFill style={{ backgroundColor: C.bg }}>
			<ThreeCanvas width={width} height={height} camera={{ fov: 42, position: [7, 3, 10], near: 0.1, far: 100 }}>
				<color attach="background" args={[C.bg]} />
				<ambientLight intensity={0.5} color={C.blue} />
				<directionalLight position={[6, 9, 8]} intensity={2.2} color={C.white} />
				<LookAt position={[7, 3, 10]} target={[0, 0.8, -1]} />
				<mesh position={[0, 3, -6]}>
					<primitive object={cone} attach="geometry" />
					<meshBasicMaterial color={C.blue} transparent opacity={0.1 + xray * 0.06} />
				</mesh>
				<lineSegments>
					<edgesGeometry args={[cone]} />
					<lineBasicMaterial color={C.blue} transparent opacity={0.45 * xray} />
				</lineSegments>
				<mesh position={[0, scannerY, -6]} rotation={[-Math.PI / 2, 0, 0]}>
					<planeGeometry args={[16, 0.18]} />
					<meshBasicMaterial color={C.blue} transparent opacity={0.85 * xray} />
				</mesh>
				<mesh geometry={portal} position={[0, 0, -3]}>
					<meshToonMaterial color={C.concrete} gradientMap={gradient} />
				</mesh>
				<mesh geometry={portal} position={[0, 0, -3]} scale={1.03}>
					<meshBasicMaterial color={C.bg} side={THREE.BackSide} />
				</mesh>
				<mesh position={[0, 0, -1]} rotation={[Math.PI / 2, 0, 0]}>
					<cylinderGeometry args={[2, 2, 6, 24, 1, true, 0, Math.PI]} />
					<meshToonMaterial color="#0E1B30" gradientMap={gradient} side={THREE.DoubleSide} />
				</mesh>
				<mesh position={[0, 0, 2]} rotation={[-Math.PI / 2, 0, 0]}>
					<coneGeometry args={[0.9, 2.6, 8]} />
					<meshToonMaterial color={C.concrete} gradientMap={gradient} />
				</mesh>
				<group position={[0, 0, 0.2]} scale={[compress, 1, 1]}>
					<mesh geometry={air}>
						<meshToonMaterial color={C.blue} gradientMap={gradient} transparent opacity={0.35} />
					</mesh>
					<lineSegments>
						<edgesGeometry args={[air]} />
						<lineBasicMaterial color={C.blue} transparent opacity={0.85} />
					</lineSegments>
				</group>
			</ThreeCanvas>
		</AbsoluteFill>
	);
};

export const Shot5: React.FC = () => {
	const { width, height } = useVideoConfig();
	const frame = useCurrentFrame();
	const gradient = useToonGradient();
	const portal = usePortalGeo();
	const impact = 41;
	const knocked = interpolate(frame, [impact, impact + 6], [0, 1], clamp);
	const ringsT = Math.max(0, frame - impact);
	const dust = Math.min(1, Math.max(0, (frame - impact) / 6));
	return (
		<AbsoluteFill style={{ backgroundColor: C.bg }}>
			<ThreeCanvas width={width} height={height} camera={{ fov: 45, position: [0, 2, 11], near: 0.1, far: 100 }}>
				<color attach="background" args={[C.bg]} />
				<ambientLight intensity={0.4} color={C.blue} />
				<directionalLight position={[6, 9, 8]} intensity={2.0} color={C.white} />
				<ShakeCamera5 knocked={knocked} />
				<mesh position={[0, 0, -4]}>
					<boxGeometry args={[20, 20, 0.5]} />
					<meshToonMaterial color="#0A1628" gradientMap={gradient} />
				</mesh>
				<mesh geometry={portal} position={[0, 0, -3.6]}>
					<meshToonMaterial color={C.concrete} gradientMap={gradient} />
				</mesh>
				<mesh geometry={portal} position={[0, 0, -3.6]} scale={1.03}>
					<meshBasicMaterial color={C.bg} side={THREE.BackSide} />
				</mesh>
				<mesh position={[0, 1, -3.2]}>
					<circleGeometry args={[1.6, 32]} />
					<meshBasicMaterial color={C.blue} transparent opacity={0.55 - knocked * 0.55} />
				</mesh>
				{Array.from({ length: 9 }, (_, i) => {
					const p = Math.max(0, ringsT - i * 0.7);
					const scale = 0.4 + p * 0.62;
					return (
						<mesh key={i} position={[0, 1, -3.2]} scale={scale}>
							<torusGeometry args={[1.6, 0.05 + i * 0.012, 8, 48]} />
							<meshBasicMaterial color={i < 3 ? C.white : i < 6 ? C.amber : C.blue} transparent opacity={Math.max(0, 0.9 - p * 0.1)} />
						</mesh>
					);
				})}
				<mesh position={[0, -1.2, 2]} rotation={[-Math.PI / 2, 0, 0]}>
					<planeGeometry args={[30, 20]} />
					<meshToonMaterial color={C.ground} gradientMap={gradient} />
				</mesh>
			</ThreeCanvas>
			<AbsoluteFill style={{ background: 'linear-gradient(0deg, rgba(190,183,170,0.72), rgba(190,183,170,0.1) 55%, transparent 80%)', opacity: dust * 0.85 }} />
		</AbsoluteFill>
	);
};

export const Shot8: React.FC = () => {
	const { width, height } = useVideoConfig();
	const frame = useCurrentFrame();
	const gradient = useToonGradient();
	const geometry = useMemo(() => new THREE.PlaneGeometry(9, 3, 64, 16), []);
	const base = useMemo(() => Float32Array.from(geometry.attributes.position.array as Float32Array), [geometry]);
	const front = (frame / 66) * 1.12 - 0.06;
	const amp = 0.08 + (frame / 66) * 0.42;

	useLayoutEffect(() => {
		const pos = geometry.attributes.position as THREE.BufferAttribute;
		for (let i = 0; i < pos.count; i++) {
			const x = base[i * 3];
			const y = base[i * 3 + 1];
			const taper = 0.22 + 0.78 * ((4.5 - x) / 9);
			const nx = (x + 4.5) / 9;
			const env = Math.exp(-Math.pow((nx - front) / 0.1, 2));
			const behind = Math.min(1, Math.max(0, (front - nx) / 0.07));
			const z = -amp * 0.55 * behind + Math.sin(nx * 9 - frame * 0.2) * env * amp;
			pos.setXYZ(i, x, y * taper, z);
		}
		pos.needsUpdate = true;
		geometry.computeVertexNormals();
		geometry.computeBoundingSphere();
	}, [frame, geometry, base, front, amp]);

	const shake = frame > 56 ? Math.sin(frame * 5) * 0.035 * (frame - 56) : 0;

	return (
		<AbsoluteFill style={{ backgroundColor: C.bg }}>
			<ThreeCanvas width={width} height={height} camera={{ fov: 45, position: [0, 0, 8], near: 0.1, far: 50 }}>
				<color attach="background" args={[C.bg]} />
				<ambientLight intensity={0.45} color={C.blue} />
				<directionalLight position={[4, 6, 8]} intensity={2.2} color={C.white} />
				<directionalLight position={[-5, 2, 4]} intensity={0.45} color={C.blue} />
				<group position={[shake, 0, 0]} rotation={[0, Math.sin(frame / 20) * 0.02, 0]}>
					<mesh geometry={geometry}>
						<meshToonMaterial color={C.concrete} gradientMap={gradient} />
					</mesh>
					<mesh geometry={geometry} scale={1.015}>
						<meshBasicMaterial color={C.bg} side={THREE.BackSide} />
					</mesh>
					{Array.from({ length: 9 }, (_, i) => {
						const x = -4 + i;
						const nx = (x + 4.5) / 9;
						const env = Math.exp(-Math.pow((nx - front) / 0.1, 2));
						const taper = 0.22 + 0.78 * ((4.5 - x) / 9);
						return (
							<mesh key={i} position={[x, 1.25 * taper, 0.08]} scale={[1 + env * 3.2, 1 + env * 3.2, 1]}>
								<sphereGeometry args={[0.07, 8, 8]} />
								<meshBasicMaterial color={C.white} />
							</mesh>
						);
					})}
					{Array.from({ length: 11 }, (_, i) => {
						const x = -4.2 + i * 0.8;
						const nx = (x + 4.5) / 9;
						if (front < nx) return null;
						return (
							<mesh key={i} position={[x, Math.sin(i) * 0.5, 0.1]}>
								<boxGeometry args={[0.03, 0.55, 0.02]} />
								<meshBasicMaterial color="#050811" />
							</mesh>
						);
					})}
				</group>
			</ThreeCanvas>
		</AbsoluteFill>
	);
};
