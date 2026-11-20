import { describe, expect, it } from 'vitest';
import { FAMILIES } from '../../src/families/index.ts';

describe('track lengths', () => {
  it('about 140–160 s; house and furniture music longer; never past 400 s', () => {
    for (const f of Object.values(FAMILIES)) {
      const [lo, hi] = f.track ?? [140, 160];
      expect(lo, f.id).toBeGreaterThanOrEqual(140);
      expect(hi, f.id).toBeLessThanOrEqual(400);
      expect(lo, f.id).toBeLessThanOrEqual(hi);
    }
    for (const id of ['euro-house', 'deep-house', 'afro-house', 'nu-disco', 'furniture']) expect(FAMILIES[id]!.track?.[1], id).toBeGreaterThanOrEqual(300);
  });
});
