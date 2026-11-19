// The tune played as a player plays it: straight the first time, then never quite the same twice.

import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { fullHook } from '../../src/compose/players.ts';
import { PPQ } from '../../src/core/time.ts';
import { FAMILIES } from '../../src/families/index.ts';
import { HOOK_PREFERENCE, STYLE_HOOKS, hookFor } from '../../src/app/route.ts';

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

  it('each style has several tune instruments, shared out by piece, the plinky and squeaky ones rarely', () => {
    for (const f of Object.values(FAMILIES)) {
      const choices = STYLE_HOOKS[f.id]!;
      expect(choices[0], f.id).toBe(f.palette.hook);
      const picks = Array.from({ length: 400 }, (_, i) => hookFor(f, i + 1));
      // Every instrument that isn't a dislike turns up.
      for (const h of choices) if (!HOOK_PREFERENCE[h]) expect(picks.includes(h), `${f.id} ${h}`).toBe(true);
      // The author's dislikes are rare: under one piece in eight between them.
      expect(picks.filter((h) => HOOK_PREFERENCE[h]).length / picks.length, f.id).toBeLessThan(0.125);
    }
  });
});
