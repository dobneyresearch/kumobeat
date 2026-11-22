// No two picks of a string are the same (the guitar plan, 22 Nov): each note takes the next of three picks, each its
// own burst of noise, at the same loudness and in tune.

import { describe, expect, it } from 'vitest';
import { stringBuffer } from '../../src/sound/instruments/guitar.ts';

const ctx = {
  sampleRate: 48000,
  createBuffer: (_ch: number, length: number, sampleRate: number) => {
    const data = new Float32Array(length);
    return { duration: length / sampleRate, getChannelData: () => data } as unknown as AudioBuffer;
  },
} as unknown as BaseAudioContext;

const rms = (x: Float32Array, a: number, b: number) => Math.sqrt(x.subarray(a, b).reduce((s, v) => s + v * v, 0) / (b - a));

describe('the guitar picks', () => {
  it('three takes of a string differ, at the same level', () => {
    for (const pitch of [40, 52, 64, 76]) {
      const takes = [0, 1, 2].map((t) => stringBuffer(ctx, pitch, 0.6, 1, 1, t).getChannelData(0));
      // Different: the first 50 ms are far from identical.
      for (const [a, b] of [[0, 1], [1, 2], [0, 2]] as const) {
        let diff = 0;
        for (let i = 0; i < 2400; i++) diff += Math.abs(takes[a]![i]! - takes[b]![i]!);
        expect(diff / 2400, `pitch ${pitch} takes ${a}, ${b}`).toBeGreaterThan(0.01);
      }
      // At the same level, give or take 2 dB, over the ring that follows.
      const levels = takes.map((x) => 20 * Math.log10(rms(x, 4800, 24000)));
      expect(Math.max(...levels) - Math.min(...levels), `pitch ${pitch}`).toBeLessThan(2);
    }
  });
});
