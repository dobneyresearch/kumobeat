// Pub folk: the oom-pah (bass on the beats, the strum on the off-beats) and everyone singing the chorus.

import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { fullHook } from '../../src/compose/players.ts';
import { PPQ } from '../../src/core/time.ts';
import { FAMILIES } from '../../src/families/index.ts';

const BAR = 4 * PPQ;
const STEP = PPQ / 4;
const stepOf = (t: number) => Math.round((t % BAR) / STEP);

describe('pub folk', () => {
  const pieces = Array.from({ length: 6 }, (_, i) => compose(FAMILIES['pub-folk']!, i + 1, { chapter: i % 2 }));

  it('it drives, not an oom-pah: the bass in 8ths, the banjo in 16ths with the backbeat chopped', () => {
    const e = pieces.flatMap((c) => c.all());
    const bass = e.filter((x) => x.role === 'bass');
    // Notes on the off-beat 8ths too, not only the beats.
    expect(bass.filter((x) => stepOf(x.tick) % 4 === 2).length / bass.length).toBeGreaterThan(0.3);
    const strokes = e.filter((x) => x.role === 'chords' && x.stroke && x.stroke.order === 0);
    expect(strokes.filter((x) => stepOf(x.tick) % 2 === 1).length / strokes.length).toBeGreaterThan(0.3);
    expect(strokes.some((x) => x.stroke!.mute === 'dead' && (stepOf(x.tick) === 4 || stepOf(x.tick) === 12))).toBe(true);
  });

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
