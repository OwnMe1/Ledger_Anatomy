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

export type DocStage = {
  at: number;
  mode: 'wide' | 'crop' | 'type' | 'return';
  text?: string;
};

export type DocSpec = {
  kind?: 'pdf' | 'text';
  image: string;
  stages?: DocStage[];
  nativeW: number;
  nativeH: number;
  focusFrom: Rect;
  focusTo: Rect;
  zoomFrom: number;
  zoomTo: number;
  highlights: Highlight[];
  tag: string;
  caseNumber: string;
  hudLabel?: string;
  plaque?: string;
  plaqueColor?: string;
  plaqueLabel?: string;
  inset?: InsetSpec;
  ocr?: boolean;
  callout?: string;
  pageLabel?: string;
  cameraDuration?: number;
  live?: boolean;
  // text-document variant
  title?: string;
  meta?: string;
  body?: string[];
  highlight?: string;
  highlightColor?: string;
  sourceUrl?: string;
  status?: string;
};

export type TypeSpec = {
  lines: string[];
  invert?: boolean;
  hud?: string | null;
  big?: boolean;
  final?: boolean;
  accent?: string;
};

export type ArtifactSpec = {
  image: string;
  label: string;
  source: string;
  overlay?: string | null;
  overlaySource?: string | null;
  zoomFrom?: number;
  zoomTo?: number;
};

export type CardSpec = {
  kind: 'status' | 'number' | 'docline' | 'verdict';
  lines?: string[];
  value?: string;
  sub?: string;
  text?: string;
  source?: string;
  verdict?: boolean;
};

export type GraphPlate = {
  image: string;
  label?: string;
  source?: string;
};

export type GraphSpec = {
  kind:
    | 'sankey'
    | 'numberGap'
    | 'block'
    | 'timeline'
    | 'estateGap'
    | 'whoPays'
    | 'flash'
    | 'route'
    | 'flow'
    | 'bars'
    | 'growth'
    | 'blocks'
    | 'scale'
    | 'stacked'
    | 'compare'
    | 'percent'
    | 'context'
    | 'checklist'
    | 'counter'
    | 'funnel'
    | 'sum'
    | 'clocks'
    | 'tiles';
  variant?: string;
  caption?: string;
  source?: string;
  leftValue?: string;
  leftLabel?: string;
  rightValue?: string;
  rightLabel?: string;
  label?: string;
  showWhoPays?: boolean;
  data?: any;
  plate?: GraphPlate;
};

export type Frame = {
  id: string;
  from: number;
  to: number;
  type: 'doc' | 'card' | 'graph' | 'type' | 'artifact' | 'live';
  music: 'BED' | 'SILENT' | 'RELEASE_ISLAND' | 'DUCK';
  voice: Voice | null;
  doc?: DocSpec;
  card?: CardSpec;
  graph?: GraphSpec;
  typeSpec?: TypeSpec;
  artifact?: ArtifactSpec;
  role?: string;
  event?: string;
  deliveredType?: string;
  deliveryStatus?: string;
  deliveryNote?: string;
};

export type EpisodeData = {
  title: string;
  fps: number;
  width: number;
  height: number;
  duration: number;
  frames: Frame[];
};
