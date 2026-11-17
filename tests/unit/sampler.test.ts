import { describe, expect, it } from 'vitest';
import { Sampler, type SampleSet } from '../../src/sound/instruments/sampler.ts';

// Only choose() is tested here; playing needs a real audio context (covered by the browser checks).
const fakeCtx = { createGain: () => ({}) } as unknown as BaseAudioContext;
const buffer = {} as AudioBuffer;
const set: SampleSet = {
  name: 'test',
  credit: '',
  samples: [57, 60, 63, 66, 69].flatMap((pitch) => [0.25, 0.5, 0.75, 1].map((velocity) => ({ pitch, velocity, buffer }))),
};

describe('Sampler.choose', () => {
  const sampler = new Sampler(fakeCtx, set);

  it('picks the nearest recorded pitch, never more than a semitone and a half away', () => {
    for (let pitch = 57; pitch <= 69; pitch++) {
      expect(Math.abs(sampler.choose(pitch, 0.6).pitch - pitch)).toBeLessThanOrEqual(1.5);
    }
    expect(sampler.choose(61, 0.5).pitch).toBe(60);
    expect(sampler.choose(62, 0.5).pitch).toBe(63);
  });

  it('picks the nearest velocity layer', () => {
    expect(sampler.choose(60, 0.1).velocity).toBe(0.25);
    expect(sampler.choose(60, 0.55).velocity).toBe(0.5);
    expect(sampler.choose(60, 0.7).velocity).toBe(0.75);
    expect(sampler.choose(60, 1).velocity).toBe(1);
  });
});
