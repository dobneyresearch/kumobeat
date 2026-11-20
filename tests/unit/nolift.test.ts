import { describe, expect, it } from 'vitest';
import { planSketch } from '../../src/compose/plan.ts';
import { SCENE_ORDER } from '../../src/compose/scenery.ts';
import { FAMILIES } from '../../src/families/index.ts';

describe('no cheap key change', () => {
  it('a piece keeps its key through every time round and every detour, at full evolution', () => {
    for (const f of Object.values(FAMILIES)) {
      for (const seed of [1, 2, 3]) {
        const home = planSketch(f, seed).scale.tonic;
        for (let chapter = 1; chapter <= 5; chapter++) expect(planSketch(f, seed, { chapter, evolve: 1 }).scale.tonic, `${f.id} #${seed} round ${chapter + 1}`).toBe(home);
        for (const scene of SCENE_ORDER) expect(planSketch(f, seed, { chapter: 1, scene }).scale.tonic, `${f.id} ${scene}`).toBe(home);
      }
    }
  }, 30000);
});
