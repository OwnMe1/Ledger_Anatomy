export type Rect = [number, number, number, number];

export type Highlight = {
  rect: Rect;
  color: string;
  pulse?: boolean;
};

export type Voice = {
  speaker: 'insider' | 'system';
  text: string;
  voice: string;
  speed: number;
  silence_before?: number;
  silence_after?: number;
};

export type InsetSpec = {
  image: string;
  focusFrom: Rect;
  focusTo: Rect;
  highlights: Highlight[];
  tag: string;
  caseNumber: string;
  plaque?: string;
};

export type DocSpec = {
  image: string;
  nativeW: number;
  nativeH: number;
  focusFrom: Rect;
  focusTo: Rect;
  zoomFrom: number;
  zoomTo: number;
  highlights: Highlight[];
  tag: string;
  caseNumber: string;
  plaque?: string;
  plaqueColor?: string;
  inset?: InsetSpec;
  ocr?: boolean;
  callout?: string;
  pageLabel?: string;
  cameraDuration?: number;
};

export type CardSpec = {
  kind: 'status' | 'number' | 'docline' | 'verdict';
  lines?: string[];
  value?: string;
  sub?: string;
  text?: string;
  source?: string;
};

export type GraphSpec = {
  kind: 'sankey' | 'numberGap' | 'block' | 'timeline' | 'estateGap' | 'whoPays' | 'flash';
  variant?: string;
  caption?: string;
  leftValue?: string;
  leftLabel?: string;
  rightValue?: string;
  rightLabel?: string;
  label?: string;
  showWhoPays?: boolean;
};

export type Frame = {
  id: string;
  from: number;
  to: number;
  type: 'doc' | 'card' | 'graph';
  music: 'BED' | 'SILENT' | 'RELEASE_ISLAND' | 'DUCK';
  voice: Voice | null;
  doc?: DocSpec;
  card?: CardSpec;
  graph?: GraphSpec;
};

export type EpisodeData = {
  title: string;
  fps: number;
  width: number;
  height: number;
  duration: number;
  frames: Frame[];
};
