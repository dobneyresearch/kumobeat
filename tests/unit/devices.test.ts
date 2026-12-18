// The voice first and the spoken verse (18 Dec, the author: "poems or vocal rhythm and starting with a sung phrase"): each in some pieces,
// by its share at the usual adventure, played as it should be.
import { describe, expect, it } from 'vitest';
import { compose, VOICE_FIRST } from '../../src/compose/compose.ts';
import { SPOKEN_VERSE } from '../../src/compose/story.ts';
import { PPQ } from '../../src/core/time.ts';
import { FAMILIES } from '../../src/families/index.ts';

const BAR = 4 * PPQ;
const STEP = PPQ / 4;
const SEEDS = Array.from({ length: 16 }, (_, i) => i + 1);
const pieces = Object.values(FAMILIES).flatMap((f) => SEEDS.map((seed) => ({ f, c: compose(f, seed) })));

describe('the voice first', () => {
  const first = pieces.filter(({ c }) => c.sketch.silences?.[0] === 'acappella');
  it('in some pieces, never all: about its share', () => {
    const share = first.length / pieces.length;
    expect(share).toBeGreaterThan(VOICE_FIRST / 4);
    expect(share).toBeLessThan(VOICE_FIRST * 1.5);
  });
  it('the voices alone from the start, the tune in the first bar, then the band', () => {
    for (const { f, c } of first) {
      const intro = c.sketch.sections[0]!;
      expect(intro.kind).toBe('intro');
      let b = 0;
      for (; c.sketch.silences?.[b] === 'acappella'; b++) expect(c.bar(b).every((e) => e.role === 'hook' || e.role === 'backing'), `${f.id} bar ${b}`).toBe(true);
      expect(c.bar(0).some((e) => e.role === 'hook'), f.id).toBe(true);
      expect(b).toBeLessThanOrEqual(intro.bars);
      expect(c.bar(b).some((e) => e.role !== 'hook' && e.role !== 'backing'), `${f.id}: the band after`).toBe(true);
    }
  });
});

describe('the spoken verse', () => {
  const spoken = pieces.filter(({ c }) => c.sketch.speaks);
  it('in some pieces, never all: about its share', () => {
    const share = spoken.length / pieces.length;
    expect(share).toBeGreaterThan(SPOKEN_VERSE / 4);
    expect(share).toBeLessThan(SPOKEN_VERSE * 1.5);
  });
  it('the drums, the bass and the tune said (doubled where the style has a twin): short, falling, no vibrato or slides', () => {
    for (const { f, c } of spoken) {
      const s = c.sketch.sections.find((x) => x.id === c.sketch.speaks)!;
      expect(s.kind === 'intro' || s.kind === 'build').toBe(false);
      let said = 0;
      for (let b = s.startBar; b < s.startBar + s.bars; b++) {
        const ev = c.bar(b);
        // (And the twin, where the style doubles its singer.)
        expect(ev.every((e) => e.role === 'drums' || e.role === 'bass' || e.role === 'hook' || e.voice === 'twin'), `${f.id} bar ${b}`).toBe(true);
        for (const e of ev.filter((x) => x.role === 'hook' && x.tick >= b * BAR)) {
          said++;
          expect(e.length).toBeLessThanOrEqual(1.5 * STEP);
          if (e.sing) {
            expect(e.sing.fall ?? 0).toBeGreaterThan(0);
            expect(e.sing.vibrato ?? 0).toBe(0);
            expect(e.sing.slideFrom ?? 0).toBe(0);
          }
        }
      }
      expect(said, f.id).toBeGreaterThan(0);
    }
  });
  it('not in three-four, nor in the classical styles', () => {
    for (const { f } of spoken) {
      expect(f.meter).toBeUndefined();
      expect(f.group).not.toBe('Classical');
    }
  });
});
