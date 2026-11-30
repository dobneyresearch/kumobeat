// The chords varied on repeats (harmony.ts): never the first time round, never home, always under the tune.

import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { chordAt } from '../../src/compose/plan.ts';
import { fullHook } from '../../src/compose/players.ts';
import { PPQ } from '../../src/core/time.ts';
import { FAMILIES } from '../../src/families/index.ts';
import { avoidNotes, isChordTone } from '../../src/theory/chords.ts';
import { pc } from '../../src/theory/pitch.ts';

const BAR = 4 * PPQ;
const pieces = (id: string, chapter = 0) => Array.from({ length: 8 }, (_, i) => compose(FAMILIES[id]!, i + 1, { chapter }));
const share = (id: string, chapter: number) => {
  const cs = pieces(id, chapter);
  return cs.reduce((a, c) => a + Object.keys(c.sketch.varied ?? {}).length, 0) / cs.reduce((a, c) => a + c.sketch.totalBars, 0);
};

describe('chords varied on repeats', () => {
  it('every style varies some chords, and a later chapter more than the first', () => {
    for (const id of Object.keys(FAMILIES)) {
      // (1.5%: drum and bass, its chords two bars long, varies about one bar in fifty since the hooks' wider rhythms,
      // 23 Nov, which hold more notes a varied chord must fit.)
      expect(share(id, 0), id).toBeGreaterThan(0.015);
      expect(share(id, 3), id).toBeGreaterThan(share(id, 0));
    }
  });

  it('the intro, builds and the first statement of the hook are as written; home is never replaced', () => {
    for (const id of Object.keys(FAMILIES)) {
      for (const c of pieces(id)) {
        const first = c.sketch.sections.find(fullHook)!;
        for (const b of Object.keys(c.sketch.varied ?? {}).map(Number)) {
          const s = c.sketch.sections.find((x) => b >= x.startBar && b < x.startBar + x.bars)!;
          expect(s.kind === 'intro' || s.kind === 'build', `${id} bar ${b}`).toBe(false);
          expect(s.id).not.toBe(first.id);
          const written = compose(FAMILIES[id]!, c.sketch.seed).sketch;
          const plain = chordAt({ ...written, varied: {} }, b);
          expect(pc(plain.root), `${id} bar ${b}: home replaced`).not.toBe(pc(c.sketch.scale.tonic));
        }
      }
    }
  });

  it('the tune fits the varied chords: chord tones on the beats, no avoid notes', () => {
    for (const id of Object.keys(FAMILIES)) {
      for (const c of [...pieces(id), ...pieces(id, 2)]) {
        const varied = new Set(Object.keys(c.sketch.varied ?? {}).map(Number));
        for (const e of c.all().filter((x) => x.role === 'hook' && x.voice !== 'lean' && varied.has(Math.floor(x.tick / BAR)) && !x.sing?.ghost)) {
          const chord = chordAt(c.sketch, Math.floor(e.tick / BAR));
          // On the beats: quarters, or the waltz's three, or the jig's two.
          const beat = c.sketch.meter ? BAR / (c.sketch.meter.name === '3/4' ? 3 : 2) : PPQ;
          if ((e.tick % BAR) % beat === 0) expect(isChordTone(chord, e.pitch), `${id} ${chord.symbol} under ${e.pitch}`).toBe(true);
          // Held notes only: a quick passing note may brush past.
          if (e.length >= PPQ / 2) expect(avoidNotes(chord).has(pc(e.pitch)), `${id} ${chord.symbol} under ${e.pitch}`).toBe(false);
        }
      }
    }
  }, 30000);

  it('the same piece always varies the same way', () => {
    const a = compose(FAMILIES['bossa-nova']!, 5, { chapter: 2 }).sketch.varied;
    const b = compose(FAMILIES['bossa-nova']!, 5, { chapter: 2 }).sketch.varied;
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
});
