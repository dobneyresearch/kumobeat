// The gang chorus (pub folk's, now the anthem's): everyone singing the tune in unison and an octave down.

import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { fullHook } from '../../src/compose/players.ts';
import { PPQ } from '../../src/core/time.ts';
import { FAMILIES } from '../../src/families/index.ts';

const BAR = 4 * PPQ;
const STEP = PPQ / 4;
const stepOf = (t: number) => Math.round((t % BAR) / STEP);

describe('the gang chorus (anthem)', () => {
  const pieces = Array.from({ length: 6 }, (_, i) => compose(FAMILIES['anthem']!, i + 1, { chapter: i % 2 }));

  it('everyone sings the chorus: the tune in unison and an octave down, after the first time', () => {
    let gang = 0;
    for (const c of pieces) {
      const all = c.all();
      const tune = all.filter((x) => x.role === 'hook');
      for (const g of all.filter((x) => x.role === 'backing' && x.voice === 'harmony')) {
        const t = tune.find((x) => Math.abs(x.tick - g.tick) <= STEP / 2);
        if (t && [0, 12].includes(t.pitch - g.pitch)) gang++;
      }
      const first = c.sketch.chapter ? null : c.sketch.sections.find(fullHook)!;
      if (first) expect(all.some((x) => x.role === 'backing' && x.tick >= first.startBar * BAR && x.tick < (first.startBar + first.bars) * BAR && x.voice === 'harmony')).toBe(false);
    }
    expect(gang).toBeGreaterThan(20);
  });
});
