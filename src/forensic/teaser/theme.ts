export const UI = "'Inter', 'Space Grotesk', sans-serif";
export const MONO = "'Roboto Mono', 'JetBrains Mono', monospace";
export const SERIF = "'Source Serif 4', 'Lora', Georgia, serif";

export const C = {
  black: '#000000',
  deep: '#0A0A0F',
  paper: '#F8FAFC',
  cyan: '#00FFFF',
  amber: '#F59E0B',
  red: '#DC2626',
  pureRed: '#FF0000',
  lime: '#A3E635',
} as const;

export const clamp = {
  extrapolateLeft: 'clamp',
  extrapolateRight: 'clamp',
} as const;

export const seeded = (n: number): number => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
