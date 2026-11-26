// The turnaround into a new chapter: the last two beats play the next chord's dominant.

import { describe, expect, it } from 'vitest';
import { bridgeInto, dominantOf } from '../../src/compose/bridge.ts';
import { compose } from '../../src/compose/compose.ts';
import { chordAt } from '../../src/compose/plan.ts';
import { PPQ } from '../../src/core/time.ts';
import { FAMILIES } from '../../src/families/index.ts';
import { pc } from '../../src/theory/pitch.ts';

const BAR = 4 * PPQ;
const STEP = PPQ / 4;

describe('the turnaround into a new chapter', () => {
  it('the dominant of a chord is a seventh chord a fifth above it', () => {
    const c = chordAt(compose(FAMILIES['euro-house']!, 1).sketch, 4);
    const d = dominantOf(c);
    expect(pc(d.root)).toBe((pc(c.root) + 7) % 12);
    expect(d.tones.length).toBe(4);
  });

  it('in every style, into the hills (up a key) or a castle, the last two beats lead in without a rub against the bass', () => {
    for (const f of Object.values(FAMILIES)) {
      for (const scene of ['hills', 'castle', 'backroad'] as const) {
        const now = compose(f, 2);
        const next = compose(f, 2, { chapter: 1, scene, from: 'motorway' });
        const bar = now.sketch.sections[1]!.startBar + 3;
        const into = chordAt(next.sketch, next.sketch.sections[1]!.startBar);
        const ev = bridgeInto(now.bar(bar), bar, chordAt(now.sketch, bar), into, f).filter((e) => e.role !== 'drums');
        const late = ev.filter((e) => e.tick + e.length > bar * BAR + 8 * STEP);
        for (const a of late.filter((e) => e.role === 'bass')) {
          for (const b of late) {
            if (b === a) continue;
            const overlap = Math.min(a.tick + a.length, b.tick + b.length) - Math.max(a.tick, b.tick);
            if (overlap >= STEP) expect(Math.abs(b.pitch - a.pitch) % 12, `${f.id} ${scene}: ${a.pitch} with ${b.role} ${b.pitch}`).not.toBe(1);
          }
        }
        const chordsLate = ev.filter((e) => e.role === 'chords' && e.tick >= bar * BAR + 8 * STEP);
        const dom = dominantOf(into);
        // (Unless the chord doesn't change: then the bar is left as it was.)
        const same = chordAt(now.sketch, bar).symbol === into.symbol;
        // (Or, where the bar already is that dominant, the chord it leads into anticipated on the last 8th, as bossa comping does.)
        const anticipated = (e: { tick: number; pitch: number }) => e.tick >= bar * BAR + 14 * STEP && into.tones.some((t) => pc(t) === pc(e.pitch));
        if (chordsLate.length && !same) expect(chordsLate.every((e) => dom.tones.some((t) => pc(t) === pc(e.pitch)) || anticipated(e)), `${f.id} ${scene}`).toBe(true);
      }
    }
  });
});
