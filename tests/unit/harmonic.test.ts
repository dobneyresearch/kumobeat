// The harmonic-plus-noise voice (DDSP-lite, LEADS.md section 4), run outside the browser: the worklet's processor
// with the audio worklet's globals stood in, playing each learned model. It must give finite sound at every pitch
// and dynamic, in tune, and follow its pitch smoothly.

import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';

type Proc = { port: { onmessage: (e: { data: unknown }) => void }; process: (i: unknown, o: Float32Array[][], p: Record<string, Float32Array>) => boolean };
let Processor: new () => Proc;
const g = globalThis as Record<string, unknown>;

beforeAll(async () => {
  g.sampleRate = 48000;
  g.currentFrame = 0;
  g.AudioWorkletProcessor = class {
    port = { onmessage: (_: unknown) => {}, postMessage: () => {} };
  };
  g.registerProcessor = (_: string, c: new () => Proc) => (Processor = c);
  // @ts-expect-error: a worklet script registers itself; it exports nothing.
  await import('../../src/sound/worklets/harmonic.worklet.ts');
});

function run(model: unknown, pitch: number, dyn: number, blocks = 200, onset = true): Float32Array {
  const p = new (Processor as unknown as new (o: unknown) => Proc)({ processorOptions: { model } });
  g.currentFrame = 0;
  const out = new Float32Array(blocks * 128);
  const f = 440 * 2 ** ((pitch - 69) / 12);
  for (let b = 0; b < blocks; b++) {
    const o = [[new Float32Array(128)]];
    const pulse = onset && b === 0 ? new Float32Array(128).fill(1) : new Float32Array([0]);
    p.process([], o, { frequency: new Float32Array([f]), detune: new Float32Array([0]), amp: new Float32Array([0.5]), dynamic: new Float32Array([dyn]), onset: pulse });
    out.set(o[0]![0]!, b * 128);
    g.currentFrame = (b + 1) * 128;
  }
  return out;
}

describe('the harmonic-plus-noise voice', () => {
  for (const name of ['clarinet', 'sax', 'flute', 'violin', 'trumpet', 'trombone', 'harmonica']) {
    it(`${name}: finite sound across its range and dynamics, at a steady level`, () => {
      const model = JSON.parse(readFileSync(`public/models/${name}.json`, 'utf8')) as { layers: { pitch: number }[] };
      const pitches = model.layers.map((l) => l.pitch);
      const lo = Math.min(...pitches);
      const hi = Math.max(...pitches);
      for (const pitch of [lo - 2, lo, Math.round((lo + hi) / 2) + 0.5, hi, hi + 3]) {
        for (const dyn of [0, 0.5, 0.75, 1]) {
          const x = run(model, pitch, dyn);
          expect(x.every(Number.isFinite), `${name} ${pitch} ${dyn}`).toBe(true);
          const tail = x.subarray(x.length / 2);
          const level = Math.sqrt(tail.reduce((s, v) => s + v * v, 0) / tail.length);
          // amp 0.5 of a steady RMS of 1, give or take the noise.
          expect(level, `${name} ${pitch} ${dyn}`).toBeGreaterThan(0.3);
          expect(level, `${name} ${pitch} ${dyn}`).toBeLessThan(0.9);
        }
      }
    });
  }
});
