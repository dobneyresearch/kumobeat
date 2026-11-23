import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { chordAt } from '../../src/compose/plan.ts';
import { tuneBounds } from '../../src/compose/range.ts';
import { PPQ } from '../../src/core/time.ts';
import { FAMILIES } from '../../src/families/index.ts';
import { isChordTone } from '../../src/theory/chords.ts';

const BAR = 4 * PPQ;

describe('the sung range (24 Nov)', () => {
  it('a sung tune sits in a pop singer’s range, four semitones under an instrument’s', () => {
    expect(tuneBounds({ sung: true })).toEqual([58, 77]);
    expect(tuneBounds({})).toEqual([62, 81]);
  });

  const notes: number[] = [];
  it.each(Object.values(FAMILIES).map((f) => [f.id, f] as const))('%s: sung, the tune stays in range and on the chords', (_id, f) => {
    for (const seed of [1, 2, 3, 4]) {
      const c = compose(f, seed, { sung: true });
      const raw = c.all();
      const tuneAt = new Set(raw.filter((e) => e.role === 'hook').map((e) => `${e.tick}/${e.pitch}`));
      const hook = raw.filter((e) => e.role === 'hook' || (e.role === 'accents' && e.voice === 'tune' && !tuneAt.has(`${e.tick}/${e.pitch}`)));
      for (const e of hook) {
        expect(e.pitch, `${seed} ${e.tick}`).toBeGreaterThanOrEqual(56);
        expect(e.pitch, `${seed} ${e.tick}`).toBeLessThanOrEqual(77);
      }
      const beat = c.sketch.meter ? BAR / (c.sketch.meter.name === '3/4' ? 3 : 2) : PPQ;
      const strong = hook.filter((e) => (e.tick % BAR) % beat === 0);
      const fit = strong.filter((e) => isChordTone(chordAt(c.sketch, Math.floor(e.tick / BAR)), e.pitch)).length;
      if (strong.length) expect(fit / strong.length, `seed ${seed}`).toBe(1);
      notes.push(...hook.map((e) => e.pitch));
    }
  });

  it('across the styles, sung tunes sit where pop singers sing: the middle around A4, over E5 rarely', () => {
    notes.sort((a, b) => a - b);
    expect(notes[Math.floor(notes.length / 2)]!).toBeLessThanOrEqual(70);
    expect(notes.filter((p) => p > 76).length / notes.length).toBeLessThan(0.08);
  });
});
