import { describe, expect, it } from 'vitest';
import { proposeStyle } from '../../src/app/propose.ts';
import { learn } from '../../src/app/taste.ts';
import { FAMILIES } from '../../src/families/index.ts';
import { turned } from '../../src/ui/turning.ts';

describe('turning a dial (24 Nov)', () => {
  it('goes the short way round, across the seam', () => {
    expect(turned(0, 30)).toBe(30);
    expect(turned(170, -170)).toBe(20);
    expect(turned(-170, 170)).toBe(-20);
    expect(turned(90, 0)).toBe(-90);
  });
});

describe('the playlist (24 Nov)', () => {
  it('Surprise me never leaves it', () => {
    const on = new Set(['reggae', 'metal', 'nocturne']);
    const taste = learn([]);
    let id = 'euro-pop';
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const next = proposeStyle(taste, id, Math.random, 0.3, new Set(['metal']), [], on);
      expect(on.has(next)).toBe(true);
      seen.add(next);
      id = next;
    }
    expect(seen.size).toBeGreaterThanOrEqual(2);
  });

  it('with one style on it, plays that one; with no playlist, anything', () => {
    const taste = learn([]);
    expect(proposeStyle(taste, 'reggae', Math.random, 0.3, new Set(), [], new Set(['reggae']))).toBe('reggae');
    expect(proposeStyle(taste, 'metal', Math.random, 0.3, new Set(), [], new Set(['reggae']))).toBe('reggae');
    expect(Object.keys(FAMILIES)).toContain(proposeStyle(taste, 'metal', Math.random));
  });
});
