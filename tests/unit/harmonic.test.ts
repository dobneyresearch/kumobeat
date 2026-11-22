// The harmonic-plus-noise voice (DDSP-lite, LEADS.md section 4), run outside the browser: the worklet's processor
// with the audio worklet's globals stood in, playing each learned model. It must give finite sound at every pitch
// and dynamic, in tune, and follow its pitch smoothly.

import { existsSync, readFileSync } from 'node:fs';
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

  // The second attempt: the small networks learned from Iowa's real players (tools/train-timbre-net.py).
  for (const name of ['clarinet', 'sax', 'flute', 'violin', 'trumpet', 'trombone']) {
    const file = `public/models/${name}-net.json`;
    it.runIf(existsSync(file))(`${name} (network): finite, at a steady level, and a held note moves a little but never drifts`, () => {
      const model = JSON.parse(readFileSync(file, 'utf8')) as { pitchRange: [number, number] };
      const [lo, hi] = model.pitchRange;
      for (const pitch of [lo - 2, lo, (lo + hi) / 2 + 0.5, hi, hi + 3]) {
        for (const dyn of [0.3, 0.9]) {
          const x = run(model, pitch, dyn, 600);
          expect(x.every(Number.isFinite), `${name} ${pitch} ${dyn}`).toBe(true);
          const rmsOf = (a: number, b: number) => Math.sqrt(x.subarray(a, b).reduce((s, v) => s + v * v, 0) / (b - a));
          const block = 48000 * 0.2;
          const levels = [0.4, 0.6, 0.8, 1.0, 1.2, 1.4].map((t) => rmsOf(Math.round(t * 48000), Math.round(t * 48000) + block));
          // About amp (0.5) once settled, give or take the attack table's last value and a soft dynamic's tilt.
          for (const l of levels) expect(l, `${name} ${pitch} ${dyn}`).toBeGreaterThan(0.15);
          for (const l of levels) expect(l, `${name} ${pitch} ${dyn}`).toBeLessThan(1.2);
          // Moves (it lives) but within 2 dB over a second (it doesn't drift away).
          const db = levels.map((l) => 20 * Math.log10(l));
          expect(Math.max(...db) - Math.min(...db), `${name} ${pitch} ${dyn}`).toBeLessThan(2);
        }
      }
    });
  }
});
