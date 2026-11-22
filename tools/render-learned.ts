// Render the learned worklet (src/sound/worklets/harmonic.worklet.ts) for one held note, outside the browser, for
// tools/bench-learned.py. Usage: node tools/render-learned.ts <model.json> <midi pitch> <dynamic> <seconds> <out.f32>
// (raw mono float32 at 48 kHz). WORKLET names another copy of the worklet to try.
import { readFileSync, writeFileSync } from 'node:fs';
const [, , modelPath, pitchS, dynS, secsS, outPath] = process.argv;
const g = globalThis as Record<string, unknown>;
g.sampleRate = 48000; g.currentFrame = 0;
g.AudioWorkletProcessor = class { port = { onmessage: (_: unknown) => {}, postMessage: () => {} }; };
let P: any; g.registerProcessor = (_: string, c: unknown) => (P = c);
await import(process.env.WORKLET ?? new URL('../src/sound/worklets/harmonic.worklet.ts', import.meta.url).href);
const model = JSON.parse(readFileSync(modelPath!, 'utf8'));
const p = new P({ processorOptions: { model } });
const blocks = Math.ceil((Number(secsS) * 48000) / 128);
const out = new Float32Array(blocks * 128);
const f = 440 * 2 ** ((Number(pitchS) - 69) / 12);
for (let b = 0; b < blocks; b++) {
  const o = [[new Float32Array(128)]];
  const pulse = b === 0 ? new Float32Array(128).fill(1) : new Float32Array([0]);
  // amp: the instrument's 4 ms ramp in, then steady
  const amp = new Float32Array(128).map((_, i) => Math.min(1, (b * 128 + i) / (0.004 * 48000)) * 0.5);
  p.process([], o, { frequency: new Float32Array([f]), detune: new Float32Array([0]), amp, dynamic: new Float32Array([Number(dynS)]), onset: pulse });
  out.set(o[0]![0]!, b * 128);
  g.currentFrame = (b + 1) * 128;
}
writeFileSync(outPath!, Buffer.from(out.buffer));
