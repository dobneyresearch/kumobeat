import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { freeze, thaw, type FrozenChapter } from '../../src/compose/frozen.ts';
import { constant } from '../../src/core/curves.ts';
import { FAMILIES } from '../../src/families/index.ts';
import { chordAt } from '../../src/compose/plan.ts';

const through = (f: FrozenChapter): FrozenChapter => JSON.parse(JSON.stringify(f)) as FrozenChapter;
const plain = (x: unknown) => JSON.parse(JSON.stringify(x)) as unknown;

describe('a piece frozen, saved and thawed', () => {
  it.each(Object.keys(FAMILIES))('%s: every note, its sketch, its tune and its intent the same, chapters 0 and 1', async (id) => {
    const f = FAMILIES[id]!;
    for (const chapter of [0, 1]) {
      const options = { chapter, words: 'plain' as const, ...(chapter ? { scene: 'hills' as const, from: 'motorway' as const } : {}) };
      const c = compose(f, 77, options);
      c.intent.set({ id: 'lever/energy', source: 'lever', blend: 'nudge', weight: 0.8, curves: { energy: constant(0.8) } });
      const frozen = await freeze(c);
      // (The recipe is another piece altogether: the composer has changed since.)
      const t = thaw(through(frozen), () => compose(f, 12345, options));
      expect(plain(t.all())).toEqual(plain(c.all()));
      expect(plain(t.sketch)).toEqual(plain(c.sketch));
      expect(plain(t.motif)).toEqual(plain(c.motif));
      for (let b = 0; b < c.sketch.totalBars; b++) {
        expect(t.intent.snapshot(b * 1920)).toEqual(c.intent.snapshot(b * 1920));
        expect(chordAt(t.sketch, b)).toEqual(chordAt(c.sketch, b));
      }
      expect(t.sketch.scale.degreePc(3)).toBe(c.sketch.scale.degreePc(3));
      // Frozen again, it is the same file.
      expect(JSON.stringify(await freeze(t))).toBe(JSON.stringify(through(frozen)));
    }
  });

  it('the levers work on it while the composer writes the same sketch, and put back, the saved notes return', async () => {
    const f = FAMILIES['euro-house']!;
    const c = compose(f, 5);
    const t = thaw(through(await freeze(c)), () => compose(f, 5));
    const lever = { id: 'lever/energy', source: 'lever', blend: 'nudge' as const, weight: 0.8, curves: { energy: constant(0.05), density: constant(0.2) } };
    t.intent.set(lever);
    const moved = plain(t.all());
    expect(moved).not.toEqual(plain(c.all()));
    c.intent.set(lever);
    expect(moved).toEqual(plain(c.all()));
    t.intent.remove('lever/energy');
    c.intent.remove('lever/energy');
    expect(plain(t.all())).toEqual(plain(c.all()));
  });

  it('under a composer that writes another sketch, the saved notes stay whatever the levers', async () => {
    const f = FAMILIES['euro-house']!;
    const c = compose(f, 5);
    const t = thaw(through(await freeze(c)), () => compose(f, 6));
    t.intent.set({ id: 'lever/energy', source: 'lever', blend: 'nudge', weight: 0.8, curves: { energy: constant(0.05) } });
    expect(plain(t.all())).toEqual(plain(c.all()));
  });

  it('a chapter is small enough to keep', async () => {
    const sizes = await Promise.all(Object.values(FAMILIES).map(async (f) => JSON.stringify(await freeze(compose(f, 1))).length));
    expect(Math.max(...sizes)).toBeLessThan(1_500_000);
    console.log(`chapter sizes: ${Math.round(sizes.reduce((a, b) => a + b) / sizes.length / 1000)} kB mean, ${Math.round(Math.max(...sizes) / 1000)} kB largest`);
  });
});
