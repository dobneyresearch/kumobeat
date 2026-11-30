import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { FAMILIES } from '../../src/families/index.ts';
import { shareAt } from '../../src/families/verse.ts';

// The Variation dial reaches the songs' variety (30 Nov, the author: "Make Variation reach the song variety too").
const ids = Object.values(FAMILIES).filter((f) => !f.meter).map((f) => f.id);
const devices = (adventure: number | undefined) => {
  const n = { pieces: 0, hookFirst: 0, ownVerse: 0, view: 0, long: 0, pre: 0, tag: 0, noOutro: 0, intro: 0, develop: 0, bass: 0 };
  for (const id of ids) {
    for (let seed = 1; seed <= 8; seed++) {
      const s = compose(FAMILIES[id]!, seed, adventure === undefined ? {} : { adventure }).sketch;
      const shortest = Math.min(...FAMILIES[id]!.sections[s.sections[0]!.template]!.bars);
      n.pieces++;
      if (s.hookFirst) n.hookFirst++;
      if (s.ownVerse) n.ownVerse++;
      if (s.verseMode) n.view++;
      if (s.hookShape === 'long') n.long++;
      if (s.sections.some((x) => x.harmony === 'pre')) n.pre++;
      if (s.sections.some((x) => x.template === 'tag')) n.tag++;
      if (!/outro|end/.test(s.sections.at(-1)!.template) && FAMILIES[id]!.forms.some((f) => f.at(-1) === 'outro')) n.noOutro++;
      if (s.sections[0]!.kind === 'intro' && s.sections[0]!.bars !== shortest) n.intro++;
      if (s.develop) n.develop++;
      if (s.bassMoves) n.bass++;
    }
  }
  return n;
};

describe('the Variation dial and the songs (30 Nov)', () => {
  it('scales each share: the usual as before, none at 0, more at 1 but never every piece', () => {
    expect(shareAt(0.4)).toBe(0.4);
    expect(shareAt(0.4, 0.7)).toBe(0.4);
    expect(shareAt(0.4, 0)).toBe(0);
    expect(shareAt(0.4, 1)).toBeCloseTo(0.64);
    expect(shareAt(0.75, 1)).toBe(0.9);
  });

  it('at the usual, the pieces exactly as before', () => {
    for (const id of ['motown', 'euro-house', 'country']) expect(JSON.stringify(compose(FAMILIES[id]!, 3, { adventure: 0.7 }).all())).toBe(JSON.stringify(compose(FAMILIES[id]!, 3).all()));
  });

  it('plain at 0, more adventurous at 1', { timeout: 120000 }, () => {
    const [low, usual, high] = [devices(0), devices(undefined), devices(1)];
    const keys = ['hookFirst', 'ownVerse', 'view', 'long', 'pre', 'tag', 'noOutro', 'intro', 'develop', 'bass'] as const;
    console.log('ADVENTURE', JSON.stringify({ low, usual, high }));
    for (const k of keys) {
      expect(low[k], k).toBe(0);
      expect(high[k], k).toBeGreaterThanOrEqual(usual[k]);
    }
    const sum = (x: typeof low) => keys.reduce((a, k) => a + x[k], 0);
    expect(sum(high)).toBeGreaterThan(1.3 * sum(usual));
  });
});
