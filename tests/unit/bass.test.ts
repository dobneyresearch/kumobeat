// The bass lines made more creative (19 Nov, the author: British beat "needs a bit more complex bass line", café jazz
// and bossa "could also benefit"): they vary bar to bar, stay in the bass's range, and keep to the chord on the beats.

import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { chordAt } from '../../src/compose/plan.ts';
import { PPQ } from '../../src/core/time.ts';
import { FAMILIES } from '../../src/families/index.ts';
import { pc } from '../../src/theory/pitch.ts';

const BAR = 4 * PPQ;
const bars = (id: string) =>
  Array.from({ length: 6 }, (_, i) => compose(FAMILIES[id]!, i + 1, { chapter: 1 })).flatMap((c) =>
    Array.from({ length: c.sketch.totalBars }, (_, b) => ({ c, b, notes: c.bar(b).filter((e) => e.role === 'bass') })).filter((x) => x.notes.length),
  );
const shape = (notes: { tick: number; pitch: number }[], b: number) => notes.map((n) => `${(n.tick - b * BAR) / (PPQ / 4)}:${n.pitch - notes[0]!.pitch}`).join(' ');

describe('more creative bass lines', () => {
  for (const [id, least] of [['british-beat', 12], ['cafe-jazz', 6], ['bossa-nova', 4]] as const) {
    it(`${id}: many different bar shapes, in range, on the chord on the one`, () => {
      const all = bars(id);
      expect(new Set(all.map((x) => shape(x.notes, x.b))).size, id).toBeGreaterThanOrEqual(least);
      for (const x of all) {
        for (const n of x.notes) {
          expect(n.pitch).toBeGreaterThanOrEqual(28);
          expect(n.pitch).toBeLessThanOrEqual(52);
        }
        const one = x.notes.find((n) => n.tick === x.b * BAR);
        if (one) expect(chordAt(x.c.sketch, x.b).tones.slice(0, 3).map(pc), `${id} bar ${x.b}`).toContain(pc(one.pitch));
      }
    });
  }

  it('the British beat bass moves: several notes a bar, not the root alone', () => {
    const all = bars('british-beat');
    const pitches = all.reduce((a, x) => a + new Set(x.notes.map((n) => n.pitch)).size, 0) / all.length;
    expect(pitches).toBeGreaterThan(2.5);
  });
});
