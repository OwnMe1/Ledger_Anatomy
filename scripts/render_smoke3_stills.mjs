import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import path from 'node:path';
import fs from 'node:fs';

const FRAMES = [
  ['s3_27_waits', 6039],
  ['s3_28_out', 6235],
  ['s3_31_heavier', 7032],
  ['s3_32_invert', 7325],
  ['s3_33_ceiling', 7645],
  ['s3_94_wave', 24434],
  ['s3_95_timetable', 24771],
];

const outDir = path.resolve('out/smoke3_qa');
fs.mkdirSync(outDir, { recursive: true });
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
const composition = await selectComposition({ serveUrl, id: 'PilotV2' });
for (const [name, frame] of FRAMES) {
  await renderStill({ composition, serveUrl, output: path.join(outDir, `${name}.png`), frame, imageFormat: 'png' });
  console.log('rendered', name, frame);
}
