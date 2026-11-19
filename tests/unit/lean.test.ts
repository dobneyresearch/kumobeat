// The noise map for the composer's choices (phraseLean): smooth over phrases, spread across its range, its own per
// purpose and per piece.

import { describe, expect, it } from 'vitest';
import { phraseLean } from '../../src/core/order.ts';
import { PPQ } from '../../src/core/time.ts';

const BAR = 4 * PPQ;
const series = (seed: number, purpose: string) => Array.from({ length: 256 }, (_, b) => phraseLean(seed, b * BAR, purpose));
const corr = (a: number[], b: number[]) => {
  const m = (x: number[]) => x.reduce((s, v) => s + v, 0) / x.length;
  const [ma, mb] = [m(a), m(b)];
  let n = 0;
  let da = 0;
  let db = 0;
  a.forEach((v, i) => {
    n += (v - ma) * (b[i]! - mb);
    da += (v - ma) ** 2;
    db += (b[i]! - mb) ** 2;
  });
  return n / Math.sqrt(da * db);
};

describe('the noise map for choices', () => {
  it('drifts over phrases: neighbouring bars lean alike, bars far apart do not', () => {
    const x = series(3, 'scat');
    expect(corr(x.slice(0, -1), x.slice(1))).toBeGreaterThan(0.8);
    expect(Math.abs(corr(x.slice(0, -32), x.slice(32)))).toBeLessThan(0.5);
  });

  it('spans its range, and each purpose and piece has its own', () => {
    const x = series(3, 'scat');
    expect(Math.max(...x) - Math.min(...x)).toBeGreaterThan(1);
    expect(Math.abs(corr(x, series(3, 'harmony')))).toBeLessThan(0.6);
    expect(Math.abs(corr(x, series(4, 'scat')))).toBeLessThan(0.6);
  });
});
