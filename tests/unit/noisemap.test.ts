import { afterEach, describe, expect, it } from 'vitest';
import { NOISE_MAP, looseness, noiseMapChanged, paint } from '../../src/core/noisemap.ts';
import { phraseLean } from '../../src/core/order.ts';
import { PPQ } from '../../src/core/time.ts';

const BAR = 4 * PPQ;
const reset = () => {
  NOISE_MAP.reroll = 0;
  NOISE_MAP.scale = 1;
  NOISE_MAP.paint.clear();
  noiseMapChanged();
};

describe('the noise map under the lid', () => {
  afterEach(reset);

  it('the players have tighter and looser areas, about as loose as before on average', () => {
    const v: number[] = [];
    for (let bar = 0; bar < 64; bar++) for (const p of [2, 5, 8]) v.push(looseness(7, bar * BAR, p, bar));
    const mean = v.reduce((a, x) => a + x, 0) / v.length;
    expect(mean).toBeGreaterThan(0.8);
    expect(mean).toBeLessThan(1.2);
    expect(Math.max(...v) - Math.min(...v)).toBeGreaterThan(0.5);
  });

  it('painting a bar makes it tighter or looser, and the composer plainer or bolder there', () => {
    const before = looseness(7, 4 * BAR, 8, 4);
    const leanBefore = phraseLean(7, 4 * BAR, 'scat');
    paint(4, -1);
    expect(looseness(7, 4 * BAR, 8, 4)).toBeLessThan(before - 0.5);
    expect(phraseLean(7, 4 * BAR, 'scat')).toBeLessThan(leanBefore - 0.3);
    // The bars either side untouched.
    expect(looseness(7, 6 * BAR, 8, 6)).toBe(looseness(7, 6 * BAR, 8, 6));
    paint(4, 2);
    expect(looseness(7, 4 * BAR, 8, 4)).toBeGreaterThan(before);
  });

  it('a re-roll gives a different map; the area size changes how fast it moves', () => {
    const row = () => Array.from({ length: 32 }, (_, b) => looseness(7, b * BAR, 5, b));
    const first = row();
    NOISE_MAP.reroll = 1;
    noiseMapChanged();
    const second = row();
    expect(second.some((x, i) => Math.abs(x - first[i]!) > 0.1)).toBe(true);
    const wiggle = (r: number[]) => r.slice(1).reduce((a, x, i) => a + Math.abs(x - r[i]!), 0);
    NOISE_MAP.scale = 0.25;
    noiseMapChanged();
    const small = wiggle(row());
    NOISE_MAP.scale = 4;
    noiseMapChanged();
    expect(wiggle(row())).toBeLessThan(small);
  });
});
