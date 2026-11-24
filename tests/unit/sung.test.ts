import { describe, expect, it } from 'vitest';
import { leadRangeFor } from '../../src/app/route.ts';
import { compose } from '../../src/compose/compose.ts';
import { chordAt } from '../../src/compose/plan.ts';
import { boundsFor, tuneBounds, WRITTEN } from '../../src/compose/range.ts';
import type { NoteEvent } from '../../src/compose/types.ts';
import { PPQ } from '../../src/core/time.ts';
import { FAMILIES } from '../../src/families/index.ts';
import { BODIES, octaveFor, singerFor } from '../../src/sound/instruments/voice.ts';
import { isChordTone } from '../../src/theory/chords.ts';

const BAR = 4 * PPQ;
const median = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1]!;

/** The share (%) of tune notes with the accompaniment rubbing, within a tone of it, or over it. */
function crowding(list: NoteEvent[][]) {
  let tune = 0, semitone = 0, close = 0, over = 0;
  for (const ev of list) {
    const band = ev.filter((e) => ['chords', 'bass', 'texture', 'backing', 'accents'].includes(e.role) && e.voice !== 'tune');
    for (const h of ev.filter((e) => e.role === 'hook')) {
      tune++;
      const w = band.filter((e) => Math.min(e.tick + e.length, h.tick + h.length) - Math.max(e.tick, h.tick) >= PPQ / 4);
      if (w.some((e) => [1, 11].includes(Math.abs(e.pitch - h.pitch) % 12))) semitone++;
      if (w.some((e) => e.role !== 'bass' && [1, 2].includes(Math.abs(e.pitch - h.pitch)))) close++;
      if (w.some((e) => (e.role === 'chords' || e.role === 'texture') && e.pitch > h.pitch)) over++;
    }
  }
  return { semitone: (100 * semitone) / tune, close: (100 * close) / tune, over: (100 * over) / tune };
}

describe("the lead's range (24 Nov)", () => {
  it('runs from a pop singer’s range to an instrument’s, as written', () => {
    expect(boundsFor(0)).toEqual([55, 72]);
    expect(boundsFor(1)).toBeUndefined();
    expect(tuneBounds({})).toEqual(WRITTEN);
    // A flute has no G3: its floor is kept, with room over it; a glockenspiel sounds octaves up anyway.
    expect(boundsFor(0, 60)).toEqual([60, 75]);
    expect(boundsFor(0, 79)).toEqual([55, 72]);
  });

  const written: NoteEvent[][] = [];
  const own: NoteEvent[][] = [];
  const pop: number[] = [];
  it.each(Object.values(FAMILIES).map((f) => [f.id, f] as const))('%s: the tune in range and on the chords, at pop and at its own', (_id, f) => {
    for (const range of [0, leadRangeFor(f)]) {
      const tune = boundsFor(range);
      const [lo, hi] = tune ?? WRITTEN;
      for (const seed of [1, 2, 3]) {
        const c = compose(f, seed, tune ? { tune } : {});
        const raw = c.all();
        const hook = raw.filter((e) => e.role === 'hook');
        for (const e of hook) {
          expect(e.pitch, `${seed} ${e.tick}`).toBeGreaterThanOrEqual(lo - 2);
          expect(e.pitch, `${seed} ${e.tick}`).toBeLessThanOrEqual(hi);
        }
        const beat = c.sketch.meter ? BAR / (c.sketch.meter.name === '3/4' ? 3 : 2) : PPQ;
        const strong = hook.filter((e) => (e.tick % BAR) % beat === 0);
        const fit = strong.filter((e) => isChordTone(chordAt(c.sketch, Math.floor(e.tick / BAR)), e.pitch)).length;
        if (strong.length) expect(fit / strong.length, `seed ${seed}`).toBe(1);
        if (range === 0) pop.push(...hook.map((e) => e.pitch));
        else if (tune) {
          own.push(raw);
          written.push(compose(f, seed).all());
        }
      }
    }
  });

  it('a pop singer’s tune: never over C5, its middle around E4', () => {
    expect(Math.max(...pop)).toBeLessThanOrEqual(72);
    expect(median(pop)).toBeLessThanOrEqual(66);
  });

  it('the band makes room: a lowered tune is no more crowded than one as written', () => {
    const [a, b] = [crowding(written), crowding(own)];
    console.log('crowding, as written', a, 'lowered', b, 'median', median(own.flat().filter((e) => e.role === 'hook').map((e) => e.pitch)));
    expect(b.semitone).toBeLessThanOrEqual(a.semitone + 0.5);
    expect(b.close).toBeLessThanOrEqual(a.close + 2);
    expect(b.over).toBeLessThanOrEqual(a.over + 3);
  });

  it('a singer keeps their own octave unless another is clearly easier', () => {
    const tune = (lo: number, hi: number) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
    expect(octaveFor(tune(57, 72), singerFor('high', 0.4))).toBe(0);
    expect(octaveFor(tune(57, 72), singerFor('low', 0.4))).toBe(-12);
    // Vocal chosen over a tune written high for an instrument: the pop singer takes it an octave down, the soprano not.
    expect(octaveFor(tune(70, 81), singerFor('high', 0))).toBe(-12);
    expect(octaveFor(tune(70, 81), singerFor('high', 1))).toBe(0);
    expect(octaveFor([], BODIES.low)).toBe(-12);
  });
});
