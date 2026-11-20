import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { FAMILIES } from '../../src/families/index.ts';

const surprisesIn = (id: string) => {
  let n = 0;
  for (let seed = 1; seed <= 6; seed++) {
    for (const chapter of [0, 1, 2]) {
      const c = compose(FAMILIES[id]!, seed, { chapter, evolve: 0.8 });
      for (const chord of Object.values(c.sketch.varied ?? {})) if (!chord.tones.every((t) => c.sketch.scale.contains(t))) n++;
    }
  }
  return n;
};

describe('harmony with surprises', () => {
  it('the adventurous styles reach outside the key now and then; house hardly at all', () => {
    const jazz = surprisesIn('cafe-jazz') + surprisesIn('soul') + surprisesIn('bossa-nova');
    const house = surprisesIn('euro-house') + surprisesIn('deep-house');
    expect(jazz).toBeGreaterThan(3);
    expect(jazz).toBeGreaterThan(house);
  }, 60000);
});
