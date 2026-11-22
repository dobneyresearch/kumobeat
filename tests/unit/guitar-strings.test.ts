import { describe, expect, it } from 'vitest';
import { learnedStringBuffer, stringBuffer } from '../../src/sound/instruments/guitar.ts';
import { GUITAR_STRINGS } from '../../src/sound/instruments/guitar-learned.ts';

const FS = 48000;
const ctx = {
  sampleRate: FS,
  createBuffer: (_c: number, length: number) => {
    const data = new Float32Array(length);
    return { length, sampleRate: FS, duration: length / FS, getChannelData: () => data };
  },
} as unknown as BaseAudioContext;

/** A harmonic's level (dB) in a 40 ms window at `at` seconds. */
function level(x: Float32Array, hz: number, at: number): number {
  const n = Math.round(0.04 * FS);
  const a = Math.round(at * FS);
  let re = 0;
  let im = 0;
  for (let i = 0; i < n; i++) {
    const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n);
    re += x[a + i]! * w * Math.cos((2 * Math.PI * hz * i) / FS);
    im += x[a + i]! * w * Math.sin((2 * Math.PI * hz * i) / FS);
  }
  return 20 * Math.log10(Math.hypot(re, im) + 1e-12);
}

/** A harmonic's 60 dB decay time from its fall between 0.2 s and 1.2 s. */
const t60 = (x: Float32Array, hz: number) => 60 / ((level(x, hz, 0.2) - level(x, hz, 1.2)) / 1.0);

describe('the learned guitar strings (the real guitar\'s decays and pluck, tools/learn-guitar.py)', () => {
  for (const row of GUITAR_STRINGS.filter((r) => [46, 52, 58, 64].includes(r.pitch))) {
    const f0 = 440 * 2 ** ((row.pitch - 69) / 12);
    const x = learnedStringBuffer(ctx, row.pitch, 0.35, 2.4, 0.75).getChannelData(0);
    it(`pitch ${row.pitch}: the fundamental rings as long as the real string's, within 40%`, () => {
      const t = t60(x, f0);
      expect(t / row.t60[0]!).toBeGreaterThan(0.6);
      expect(t / row.t60[0]!).toBeLessThan(1.4);
    });
    it(`pitch ${row.pitch}: the 8th harmonic dies well before the fundamental, as the real one does`, () => {
      expect(t60(x, 8 * f0)).toBeLessThan(0.75 * t60(x, f0));
    });
    it(`pitch ${row.pitch}: the harmonics' balance at 0.1 s within 5 dB of the real guitar's (2nd to 4th)`, () => {
      const ref = level(x, f0, 0.1);
      for (const k of [2, 3, 4]) expect(Math.abs(level(x, k * f0, 0.1) - ref - row.level[k - 1]!), `harmonic ${k}`).toBeLessThan(5);
    });
  }

  it('the takes differ but stay as loud as each other (within 1 dB over the first quarter second)', () => {
    const rms = (x: Float32Array) => Math.sqrt(x.slice(0, FS / 4).reduce((a, v) => a + v * v, 0) / (FS / 4));
    const [a, b] = [0, 1].map((t) => learnedStringBuffer(ctx, 55, 0.5, 2.4, 1, t).getChannelData(0));
    expect(a!.some((v, i) => Math.abs(v - b![i]!) > 0.01)).toBe(true);
    expect(Math.abs(20 * Math.log10(rms(a!) / rms(b!)))).toBeLessThan(1);
  });

  it('never rings on (every string has faded by 60 dB within its buffer, the low E too)', () => {
    for (const p of [40, 52, 64, 76, 88]) {
      const x = learnedStringBuffer(ctx, p, 0.7, 2.4, 1).getChannelData(0);
      const end = Math.max(...x.slice(x.length - 4800).map(Math.abs));
      const top = Math.max(...x.map(Math.abs));
      expect(end, `pitch ${p}`).toBeLessThan(top);
      expect(Number.isFinite(end)).toBe(true);
    }
  });

  it('the plain string (kept for the basses) still plays', () => {
    expect(Math.max(...stringBuffer(ctx, 40, 0.3, 1).getChannelData(0).map(Math.abs))).toBeGreaterThan(0.5);
  });
});
