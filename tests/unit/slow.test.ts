import { describe, expect, it } from 'vitest';
import { tooFewCores, tooSlow } from '../../src/app/slow.ts';

const seconds = (n: number, ms: number) => Array<number>(n).fill(ms);

describe('too slow a device', () => {
  it('two cores or fewer are, and a browser that won’t say is not', () => {
    expect(tooFewCores(1)).toBe(true);
    expect(tooFewCores(2)).toBe(true);
    expect(tooFewCores(4)).toBe(false);
    expect(tooFewCores(undefined)).toBe(false);
    expect(tooFewCores(0)).toBe(false);
  });
  it('the old laptop (half its seconds behind, 22.8 s lost in 96) is', () => {
    expect(tooSlow(Array.from({ length: 30 }, (_, i) => (i % 2 ? 466 : 0)))).toBe(true);
  });
  it('one long gap, a burst at the start, or a little jitter is not', () => {
    expect(tooSlow([...seconds(20, 0), 60000, ...seconds(9, 0)])).toBe(false);
    expect(tooSlow([...seconds(8, 500), ...seconds(22, 0)])).toBe(false);
    expect(tooSlow(seconds(30, 35))).toBe(false);
    expect(tooSlow([])).toBe(false);
  });
  it('what was slow long ago is forgotten', () => {
    expect(tooSlow([...seconds(30, 500), ...seconds(30, 0)])).toBe(false);
  });
});
