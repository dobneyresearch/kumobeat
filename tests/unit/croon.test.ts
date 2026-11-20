// Crooning and call and response (20 Nov): the tune holds its line ends and the group or band answers every call;
// Motown's tune cries out (a leap up to its long top note) and sighs back down.

import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { PPQ } from '../../src/core/time.ts';
import { FAMILIES } from '../../src/families/index.ts';

const BAR = 4 * PPQ;
const STEP = PPQ / 4;

describe('crooning and call and response', () => {
  it("Motown's tune cries out: its longest note is its highest, reached by a leap, in most pieces", () => {
    let cries = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const a = compose(FAMILIES.motown!, seed).motif.a;
      const longest = a.reduce((b, n, i) => (n.length >= a[b]!.length ? i : b), 0);
      const top = Math.max(...a.map((n) => n.pitch));
      if (a[longest]!.pitch === top && longest > 0 && a[longest]!.pitch - a[longest - 1]!.pitch >= 3) cries++;
    }
    expect(cries).toBeGreaterThanOrEqual(7);
  });

  it('a crooner holds its long notes, with a vibrato', () => {
    const tune = Array.from({ length: 6 }, (_, i) => compose(FAMILIES['swing-crooner']!, i + 1, { chapter: 1 }).all()).flat().filter((e) => e.role === 'hook' && !e.sing?.ghost);
    const long = tune.filter((e) => e.length >= 6 * STEP);
    expect(long.length).toBeGreaterThan(0);
    expect(long.filter((e) => (e.sing?.vibrato ?? 0) >= 0.7).length / long.length).toBeGreaterThan(0.7);
  });

  it('every call is answered: where the tune ends early in a bar, the group or the band comes in after it', () => {
    for (const id of ['motown', 'swing-crooner']) {
      let calls = 0;
      let answered = 0;
      for (let seed = 1; seed <= 4; seed++) {
        const c = compose(FAMILIES[id]!, seed, { chapter: 1 });
        const all = c.all();
        const tuneAll = all.filter((e) => e.role === 'hook' && !e.sing?.ghost);
        for (let b = 1; b < c.sketch.totalBars; b++) {
          // The tune sounding in this bar (a held note may have started in the bar before), ending by beat three.
          const here = tuneAll.filter((e) => e.tick < (b + 1) * BAR && e.tick + e.length > b * BAR);
          if (!here.length || here.some((e) => e.tick >= b * BAR + 9 * STEP)) continue;
          const end = Math.max(...here.map((e) => e.tick + e.length - b * BAR)) / STEP;
          if (end > 9) continue;
          calls++;
          if (all.some((e) => (e.role === 'backing' || e.role === 'accents') && e.tick >= b * BAR + end * STEP - STEP && e.tick < (b + 1) * BAR)) answered++;
        }
      }
      expect(calls, id).toBeGreaterThan(5);
      expect(answered / calls, id).toBeGreaterThan(0.6);
    }
  });
});
