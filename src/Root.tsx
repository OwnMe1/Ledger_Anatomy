import { Composition, Still } from 'remotion';
import { getTotalDurationInFrames, MyComposition } from './Composition';
import { getPilotDurationInFrames, PilotComposition } from './PilotComposition';
import { V28_DURATION } from './V28Audio';
import V28Built25D from './V28Built25D';
import { V28Toon3D } from './V28Toon3D';
import { TrailerV1 } from './TrailerV1';
import { getShortDurationInFrames, Short1Hook, Short2Tech, Short3Monopoly } from './ShortsComposition';
import { ThumbnailTemplate } from './Thumbnail';
import { PressureReleaseFrame } from './trailer/PressureReleaseFrame';
import { Pressure2DFrame } from './trailer/Pressure2DFrame';

const FPS = 60;

export const RemotionRoot: React.FC = () => (
	<>
		<Composition id="PilotV2" component={PilotComposition} durationInFrames={getPilotDurationInFrames(FPS)} fps={FPS} width={1920} height={1080} />
		<Composition id="V28Built25D" component={V28Built25D} durationInFrames={V28_DURATION} fps={FPS} width={1920} height={1080} />
		<Composition id="V28Toon3D" component={V28Toon3D} durationInFrames={V28_DURATION} fps={FPS} width={1920} height={1080} />
		<Composition id="TrailerV1" component={TrailerV1} durationInFrames={750} fps={FPS} width={1920} height={1080} />
		<Composition id="Shot2PressureFrame" component={PressureReleaseFrame} durationInFrames={96} fps={FPS} width={1920} height={1080} />
		<Composition id="Shot2Pressure2D" component={Pressure2DFrame} durationInFrames={90} fps={FPS} width={1920} height={1080} />
		<Composition id="MainVideo" component={MyComposition} durationInFrames={getTotalDurationInFrames(FPS)} fps={FPS} width={1920} height={1080} />
		<Composition id="Short1" component={Short1Hook} durationInFrames={getShortDurationInFrames('Short1Hook', FPS)} fps={FPS} width={1080} height={1920} />
		<Composition id="Short2" component={Short2Tech} durationInFrames={getShortDurationInFrames('Short2Tech', FPS)} fps={FPS} width={1080} height={1920} />
		<Composition id="Short3" component={Short3Monopoly} durationInFrames={getShortDurationInFrames('Short3Monopoly', FPS)} fps={FPS} width={1080} height={1920} />
		<Still id="ThumbVariantA" component={ThumbnailTemplate} width={1280} height={720} defaultProps={{ variant: 'A' as const }} />
		<Still id="ThumbVariantB" component={ThumbnailTemplate} width={1280} height={720} defaultProps={{ variant: 'B' as const }} />
		<Still id="ThumbVariantC" component={ThumbnailTemplate} width={1280} height={720} defaultProps={{ variant: 'C' as const }} />
	</>
);
