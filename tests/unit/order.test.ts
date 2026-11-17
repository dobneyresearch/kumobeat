import { describe, expect, it } from 'vitest';
import { makeOrderField } from '../../src/core/order.ts';
import { makeRng } from '../../src/core/rng.ts';
import { PPQ } from '../../src/core/time.ts';

describe('seeded randomness', () => {
  it('repeats exactly for the same seed and key', () => {
    const a = makeRng(7, 'drums');
    const b = makeRng(7, 'drums');
    expect([a.next(), a.next(), a.next()]).toEqual([b.next(), b.next(), b.next()]);
    expect(makeRng(7, 'bass').next()).not.toBe(makeRng(7, 'drums').next());
  });
});

describe('order field', () => {
  const spec = { low: 0.3, high: 1, bars: 2, seed: 11 };

  it('stays within its range', () => {
    const field = makeOrderField(spec);
    for (let tick = 0; tick < 64 * PPQ; tick += 97) {
      for (let p = 0; p < 6; p++) {
        const v = field.at(tick, p);
        expect(v).toBeGreaterThanOrEqual(0.3);
        expect(v).toBeLessThanOrEqual(1);
      }
    }
  });

  it('is exactly 1 everywhere when low and high are both 1', () => {
    const field = makeOrderField({ ...spec, low: 1, high: 1 });
    expect(field.at(12345, 3)).toBe(1);
  });

  it('drifts smoothly: neighbouring 16ths deviate together', () => {
    const field = makeOrderField(spec);
    const step = PPQ / 4;
    let neighbour = 0;
    let random = 0;
    const rng = makeRng(1);
    const n = 400;
    for (let i = 0; i < n; i++) {
      const a = field.drift(i * step, 2);
      const b = field.drift((i + 1) * step, 2);
      neighbour += (a - b) ** 2;
      random += (rng.range(-1, 1) - rng.range(-1, 1)) ** 2;
    }
    // Correlated drift changes far less between neighbours than independent random values do.
    expect(neighbour / n).toBeLessThan((random / n) * 0.3);
  });

  it('is deterministic per seed', () => {
    expect(makeOrderField(spec).drift(5000, 1)).toBe(makeOrderField(spec).drift(5000, 1));
    expect(makeOrderField(spec).drift(5000, 1)).not.toBe(makeOrderField({ ...spec, seed: 12 }).drift(5000, 1));
  });
});
