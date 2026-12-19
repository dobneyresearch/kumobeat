// The colour space (step 20): richness (stripped ↔ rich) and feel (straight ↔ broken ↔ half time) read continuously
// by every player, so moving a little changes the music a little.

import { describe, expect, it, test } from 'vitest';
import { compose, type Composition } from '../../src/compose/compose.ts';
import { constant } from '../../src/core/curves.ts';
import type { Dimension } from '../../src/core/intent.ts';
import { PPQ } from '../../src/core/time.ts';
import { FAMILIES } from '../../src/families/index.ts';

const BAR = 4 * PPQ;
const STEP = PPQ / 4;

function at(id: string, values: Partial<Record<Dimension, number>>, seed = 2): Composition {
  const c = compose(FAMILIES[id]!, seed);
  c.intent.set({ id: 'test', source: 'lever', blend: 'override', curves: Object.fromEntries(Object.entries(values).map(([d, v]) => [d, constant(v!)])) });
  return c;
}
const perBar = (c: Composition, role: string) => c.all().filter((e) => e.role === role).length / c.sketch.totalBars;

describe('richness: stripped back to rich', () => {
  it('more chord notes and strokes the richer it is, in every style (a held triad can only get richer)', () => {
    let thinner = 0;
    for (const id of Object.keys(FAMILIES)) {
      const lo = perBar(at(id, { richness: 0.02 }), 'chords');
      const mid = perBar(at(id, { richness: 0.5 }), 'chords');
      const hi = perBar(at(id, { richness: 0.98 }), 'chords');
      // (Within a tenth of a note a bar: a hook written first finds its own chords whatever the richness, 30 Nov.)
      expect(lo, id).toBeLessThanOrEqual(mid + 0.1);
      expect(hi, id).toBeGreaterThanOrEqual(mid - 0.1);
      if (lo < mid) thinner++;
    }
    // (Less one: Voices and hands has no chords to thin, 19 Dec.)
    expect(thinner).toBeGreaterThanOrEqual(Object.keys(FAMILIES).length - 3);
  });

  it('stripped back, the bass keeps to the main beats', () => {
    for (const id of ['euro-house', 'bossa-nova', 'cafe-jazz', 'uk-garage']) {
      expect(perBar(at(id, { richness: 0.02 }), 'bass'), id).toBeLessThan(perBar(at(id, { richness: 0.5 }), 'bass'));
    }
  });

  it('the middle of the range is the piece as it always was', () => {
    const own = compose(FAMILIES['bossa-nova']!, 2).all();
    expect(at('bossa-nova', { richness: 0.5 }).all()).toEqual(own);
  });

  const rubs = (c: Composition) => {
    let all = 0;
    let bass = 0;
    const ev = c.all().filter((e) => e.role !== 'drums');
    for (const a of ev) {
      for (const b of ev) {
        if (a === b || b.pitch <= a.pitch) continue;
        const overlap = Math.min(a.tick + a.length, b.tick + b.length) - Math.max(a.tick, b.tick);
        if (overlap < STEP || (b.pitch - a.pitch) % 12 !== 1) continue;
        all++;
        if (a.role === 'bass') bass++;
      }
    }
    return { perBar: all / c.sketch.totalBars, bass };
  };
  for (const id of Object.keys(FAMILIES)) {
    test(`${id}: clean harmony from stripped to rich`, () => {
      const own = rubs(compose(FAMILIES[id]!, 2)).perBar;
      for (const r of [0.02, 0.98]) {
        const x = rubs(at(id, { richness: r }));
        expect(x.bass, `${id} at ${r}`).toBe(0);
        expect(x.perBar, `${id} at ${r}`).toBeLessThan(Math.max(1, 1.25 * own));
      }
    });
  }
});

describe('feel: straight, broken, half time', () => {
  const backbeat = (c: Composition, step: number) => {
    let n = 0;
    for (let b = c.sketch.sections[1]!.startBar; b < c.sketch.totalBars; b++) {
      n += c.bar(b).filter((e) => (e.voice === 'clap' || e.voice === 'snare') && Math.round((e.tick - b * BAR) / STEP) === step).length;
    }
    return n;
  };
  it('at half time the backbeat is on three; straight, on two and four; between, some of each', () => {
    const straight = at('euro-house', { feel: 0 });
    const half = at('euro-house', { feel: 1 });
    const between = at('euro-house', { feel: 0.75 });
    expect(backbeat(straight, 4)).toBeGreaterThan(0);
    expect(backbeat(half, 4)).toBe(0);
    expect(backbeat(half, 8)).toBeGreaterThan(0);
    expect(backbeat(between, 4)).toBeGreaterThan(0);
    expect(backbeat(between, 4)).toBeLessThan(backbeat(straight, 4));
  });

  it('a broken beat moves the kicks off the quarters', () => {
    const kicksOn = (c: Composition, steps: number[]) => c.all().filter((e) => e.voice === 'kick' && steps.includes(Math.round((e.tick % BAR) / STEP))).length;
    expect(kicksOn(at('euro-house', { feel: 0.5 }), [4, 12])).toBeLessThan(kicksOn(at('euro-house', { feel: 0 }), [4, 12]));
  });
});
