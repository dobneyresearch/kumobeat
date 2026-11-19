// The tune played as a player plays it: straight the first time, then never quite the same twice.

import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { fullHook } from '../../src/compose/players.ts';
import { PPQ } from '../../src/core/time.ts';
import { FAMILIES } from '../../src/families/index.ts';
import { STYLE_HOOKS, hookFor } from '../../src/app/route.ts';

const BAR = 4 * PPQ;

describe('the tune, played', () => {
  it('varies from one statement to the next, in accents, ornaments and placing', () => {
    let differ = 0;
    let statements = 0;
    let velocities = new Set<number>();
    for (let seed = 1; seed <= 10; seed++) {
      const c = compose(FAMILIES['euro-pop']!, seed);
      const all = c.all().filter((e) => e.role === 'hook');
      const sections = c.sketch.sections.filter(fullHook);
      const shape = (s: (typeof sections)[number]) =>
        all.filter((e) => e.tick >= s.startBar * BAR && e.tick < (s.startBar + 4) * BAR).map((e) => `${e.tick - s.startBar * BAR}/${e.pitch}/${e.length}`).join();
      for (const s of sections.slice(1)) {
        statements++;
        if (shape(s) !== shape(sections[0]!)) differ++;
      }
      for (const e of all) velocities.add(Math.round(e.velocity * 100));
    }
    expect(differ / statements).toBeGreaterThan(0.6);
    // Not one level throughout: accents and touch.
    expect(velocities.size).toBeGreaterThan(15);
  });

  it('each style has several tune instruments, its own first, shared out by piece', () => {
    for (const f of Object.values(FAMILIES)) {
      const choices = STYLE_HOOKS[f.id]!;
      expect(choices[0], f.id).toBe(f.palette.hook);
      const used = new Set(Array.from({ length: 60 }, (_, i) => hookFor(f, i + 1)));
      expect(used.size, f.id).toBe(choices.length);
    }
  });
});
