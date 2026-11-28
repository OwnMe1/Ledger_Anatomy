import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import path from 'node:path';
import fs from 'node:fs';

const FRAMES = [
  ['001_window', 20],
  ['005_gauge', 830],
  ['006_gauge70', 1034],
  ['011_270', 2176],
  ['021_map', 4696],
  ['031_8x', 6895],
  ['032_8x_bella', 7333],
  ['033_270_ceiling', 7476],
  ['048_map_dots', 11004],
  ['061_kingfisher', 14401],
  ['071_breakthrough', 16750],
  ['072_15m', 17122],
  ['084_360', 21170],
  ['087_22m', 21748],
  ['088_alfax', 21878],
  ['097_exchange', 25324],
  ['101_twice_eight', 26421],
  ['102_haymaker', 26672],
  ['103_window', 27066],
  ['105_series_zero', 27528],
  ['106_22m_portal', 27968],
  ['113_vacuum', 29928],
];

const outDir = path.resolve('out/pilot_qa');
fs.mkdirSync(outDir, { recursive: true });
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
const composition = await selectComposition({ serveUrl, id: 'PilotV2' });
for (const [name, frame] of FRAMES) {
  await renderStill({
    composition,
    serveUrl,
    output: path.join(outDir, `${name}.png`),
    frame,
    imageFormat: 'png',
  });
  console.log('rendered', name, frame);
}
