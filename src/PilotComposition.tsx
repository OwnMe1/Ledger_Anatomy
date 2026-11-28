import React from 'react';
import { AbsoluteFill, Audio, interpolate, Sequence, staticFile, useVideoConfig } from 'remotion';
import pilotData from './data/pilot_data.json';
import { FontLoader } from './fonts';
import { PilotVisual, PilotScene, PILOT } from './components/PilotVisual';
import { clamp } from './components/theme';

type MusicCue = { slot: string; file: string; start: number; duration: number; volume: number; loop: boolean };
type SfxCue = { file: string; start: number; frames: number; volume: number };
type PilotData = {
	title: string;
	subtitle: string;
	channel: string;
	episode: string;
	fps: number;
	total_duration: number;
	music: MusicCue[];
	sfx: SfxCue[];
	scenes: PilotScene[];
};

const DATA = pilotData as PilotData;

export const getPilotDurationInFrames = (fps: number) => Math.round(DATA.total_duration * fps);

const FPS = DATA.fps;
const TOTAL_FRAMES = Math.ceil(DATA.total_duration * FPS) + 2;
const VOICE_ACTIVE = new Uint8Array(TOTAL_FRAMES);
for (const scene of DATA.scenes) {
	if (scene.silent || scene.words.length === 0) continue;
	const a = Math.max(0, Math.floor(scene.words[0].start * FPS));
	const b = Math.min(TOTAL_FRAMES - 1, Math.ceil(scene.words[scene.words.length - 1].end * FPS));
	for (let i = a; i <= b; i++) VOICE_ACTIVE[i] = 1;
}
const duckAt = (globalFrame: number) =>
	VOICE_ACTIVE[Math.max(0, Math.min(TOTAL_FRAMES - 1, globalFrame))] ? 0.4 : 0.85;

const FadeAudio: React.FC<{ src: string; volume: number; frames: number; loop: boolean; startFrame: number }> = ({
	src,
	volume,
	frames,
	loop,
	startFrame,
}) => (
	<Audio
		src={staticFile(src)}
		loop={loop}
		volume={(f) => {
			const fade = interpolate(f, [0, 8, Math.max(9, frames - 10), Math.max(10, frames)], [0, volume, volume, 0], clamp);
			return fade * duckAt(startFrame + f);
		}}
	/>
);

const MusicLayer: React.FC = () => {
	const { fps } = useVideoConfig();
	return (
		<>
			{DATA.music.map((cue, index) => {
				const frames = Math.max(1, Math.round(cue.duration * fps));
				return (
					<Sequence key={`${cue.slot}-${index}`} from={Math.round(cue.start * fps)} durationInFrames={frames} name={`MUSIC ${cue.slot}`}>
						<FadeAudio src={cue.file} volume={cue.volume} frames={frames} loop={cue.loop} startFrame={Math.round(cue.start * fps)} />
					</Sequence>
				);
			})}
		</>
	);
};

const SfxLayer: React.FC = () => {
	const { fps } = useVideoConfig();
	return (
		<>
			{DATA.sfx.map((cue, index) => (
				<Sequence key={`sfx-${index}`} from={Math.round(cue.start * fps)} durationInFrames={cue.frames} name={`SFX ${index}`}>
					<Audio src={staticFile(cue.file)} volume={cue.volume} />
				</Sequence>
			))}
		</>
	);
};

export const PilotComposition: React.FC = () => {
	const { fps } = useVideoConfig();
	return (
		<AbsoluteFill style={{ backgroundColor: PILOT.bg }}>
			<FontLoader />
			<Audio src={staticFile('full_audio.wav')} />
			<MusicLayer />
			<SfxLayer />

			{DATA.scenes.map((scene) => (
				<Sequence
					key={scene.id}
					from={Math.round(scene.start * fps)}
					durationInFrames={Math.max(1, Math.round(scene.duration * fps))}
					name={`${String(scene.number).padStart(3, '0')} ${scene.part}`}
				>
					<PilotVisual scene={scene} />
				</Sequence>
			))}

			<AbsoluteFill
				style={{
					pointerEvents: 'none',
					background:
						'radial-gradient(ellipse at 50% 45%, rgba(59,130,246,0.03) 0%, rgba(0,0,0,0) 55%), radial-gradient(ellipse at 50% 110%, rgba(244,63,94,0.07) 0%, rgba(0,0,0,0) 55%)',
				}}
			/>
		</AbsoluteFill>
	);
};
