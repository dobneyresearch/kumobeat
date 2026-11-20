import { describe, expect, it } from 'vitest';
import { buildPlan } from '../../src/compose/players.ts';
import { compose } from '../../src/compose/compose.ts';
import { FAMILIES } from '../../src/families/index.ts';

describe('builds without the cheese', () => {
  it('the clap roll is rare in dance styles and never elsewhere; bands build with toms, a stomp, a sweep', () => {
    let danceBuilds = 0;
    let danceClaps = 0;
    const bandKinds = new Set<string>();
    for (const f of Object.values(FAMILIES)) {
      for (let seed = 1; seed <= 12; seed++) {
        const c = compose(f, seed);
        for (const s of c.sketch.sections.filter((x) => x.kind === 'build')) {
          const plan = buildPlan(c.sketch, f, s.id);
          const claps = c.all().some((e) => e.voice === 'clap' && e.tick >= s.startBar * 4 * 960 && e.tick < (s.startBar + s.bars) * 4 * 960 && plan.layers.includes('clap'));
          if (f.group === 'Dance') {
            danceBuilds++;
            if (claps) danceClaps++;
          } else {
            expect(plan.layers, `${f.id} #${seed}`).not.toContain('clap');
            for (const k of plan.layers) bandKinds.add(k);
          }
        }
      }
    }
    expect(danceClaps / Math.max(1, danceBuilds)).toBeLessThan(0.2);
    expect([...bandKinds]).toEqual(expect.arrayContaining(['toms', 'stomp', 'sweep']));
  }, 60000);
});
