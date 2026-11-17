import { describe, expect, it } from 'vitest';
import { Sampler, type SampleSet } from '../../src/sound/instruments/sampler.ts';

// Only choose() is tested here; playing needs a real audio context (covered by the browser checks).
const fakeCtx = { createGain: () => ({}) } as unknown as BaseAudioContext;
const buffer = {} as AudioBuffer;

const pitched: SampleSet = {
  name: 'piano',
  kind: 'pitched',
  credit: '',
  chokes: {},
  names: {},
  samples: [57, 60, 63, 66, 69].flatMap((pitch) => [0.25, 0.5, 0.75, 1].map((velocity) => ({ pitch, velocity, rr: 1, buffer }))),
};

const kit: SampleSet = {
  name: 'kit',
  kind: 'kit',
  credit: '',
  chokes: { 42: [46] },
  names: {},
  samples: [
    ...[1, 2, 3].map((rr) => ({ pitch: 36, velocity: 0.8, rr, buffer })),
    { pitch: 36, velocity: 0.4, rr: 1, buffer },
    { pitch: 42, velocity: 0.8, rr: 1, buffer },
  ],
};

describe('Sampler.choose, pitched', () => {
  const sampler = new Sampler(fakeCtx, pitched);

  it('picks the nearest recorded pitch, never more than a semitone and a half away', () => {
    for (let pitch = 57; pitch <= 69; pitch++) {
      expect(Math.abs(sampler.choose(pitch, 0.6)!.pitch - pitch)).toBeLessThanOrEqual(1.5);
    }
    expect(sampler.choose(61, 0.5)!.pitch).toBe(60);
    expect(sampler.choose(62, 0.5)!.pitch).toBe(63);
  });

  it('picks the nearest velocity layer', () => {
    expect(sampler.choose(60, 0.1)!.velocity).toBe(0.25);
    expect(sampler.choose(60, 0.55)!.velocity).toBe(0.5);
    expect(sampler.choose(60, 0.7)!.velocity).toBe(0.75);
    expect(sampler.choose(60, 1)!.velocity).toBe(1);
  });
});

describe('Sampler.choose, kit', () => {
  it('plays only exact pitches: a missing drum stays silent rather than retuning another', () => {
    const sampler = new Sampler(fakeCtx, kit);
    expect(sampler.choose(37, 0.8)).toBeUndefined();
    expect(sampler.choose(36, 0.8)!.pitch).toBe(36);
  });

  it('rotates through the recorded takes', () => {
    const sampler = new Sampler(fakeCtx, kit);
    const takes = [1, 2, 3, 4, 5, 6].map(() => sampler.choose(36, 0.9)!.rr);
    expect(takes).toEqual([1, 2, 3, 1, 2, 3]);
    // A different layer keeps its own rotation.
    expect(sampler.choose(36, 0.3)!.velocity).toBe(0.4);
  });

  it('lists the voices it can play', () => {
    expect(new Sampler(fakeCtx, kit).voices).toEqual([36, 42]);
  });
});
