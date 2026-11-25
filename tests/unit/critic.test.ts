import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { proposePiece } from '../../src/app/propose.ts';
import { learn } from '../../src/app/taste.ts';
import { FAMILIES } from '../../src/families/index.ts';
import { makeRng } from '../../src/core/rng.ts';

describe('the critic and the tune’s rhythm (25 Nov)', () => {
  const triplets = (id: string, seed: number) => compose(FAMILIES[id]!, seed).motif.a.some((n) => Math.abs(n.step - Math.round(n.step)) > 0.05);
  it('choosing the best of six neither shuns triplets nor seeks them', () => {
    for (const id of ['motown', 'metal', 'dilla', 'cafe-jazz', 'trap']) {
      const rng = makeRng(9, id);
      let [made, of, heard] = [0, 0, 0];
      const runs = 150;
      for (let i = 0; i < runs; i++) {
        const p = proposePiece({ familyId: id, taste: learn([]), mood: FAMILIES[id]!.intent.mood ?? 0.5, random: () => rng.next() });
        if (triplets(id, p.seed)) heard++;
        for (const c of p.candidates) {
          of++;
          if (triplets(id, c.seed)) made++;
        }
      }
      const [composed, played] = [made / of, heard / runs];
      console.log(`${id}: triplets in ${Math.round(100 * composed)}% of those composed, ${Math.round(100 * played)}% of those played`);
      expect(played, id).toBeGreaterThan(0.6 * composed);
      expect(played, id).toBeLessThan(composed + 0.15);
    }
  }, 120_000);
});
