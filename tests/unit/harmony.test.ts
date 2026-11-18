// Harmony guards: the dark end of the mood control (phrygian) and every other mode should not produce jarring
// notes. Counts semitone and minor-ninth rubs between pitched parts held together.

import { describe, expect, test } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { PPQ } from '../../src/core/time.ts';
import { FAMILIES } from '../../src/families/index.ts';
import { avoidNotes, chordOn, isDiminished } from '../../src/theory/chords.ts';
import { diatonicChord } from '../../src/compose/plan.ts';
import { Scale } from '../../src/theory/scales.ts';
import { voicings } from '../../src/theory/voicing.ts';

function rubs(familyId: string, mood: number, seeds = 8) {
  let bars = 0;
  let all = 0;
  let againstBass = 0;
  for (let seed = 1; seed <= seeds; seed++) {
    const c = compose(FAMILIES[familyId]!, seed, { mood });
    bars += c.sketch.totalBars;
    const ev = c.all().filter((e) => e.role !== 'drums');
    for (const a of ev) {
      for (const b of ev) {
        if (a === b || b.pitch <= a.pitch) continue;
        const overlap = Math.min(a.tick + a.length, b.tick + b.length) - Math.max(a.tick, b.tick);
        if (overlap < PPQ / 4 || (b.pitch - a.pitch) % 12 !== 1) continue;
        all++;
        if (a.role === 'bass') againstBass++;
      }
    }
  }
  return { perBar: all / bars, againstBass };
}

describe('harmony guards', () => {
  test('no chord a mode makes diminished by accident', () => {
    // Dorian's sixth and phrygian's fifth are half-diminished; they are borrowed from a neighbouring mode instead.
    expect(isDiminished(chordOn(new Scale(2, 'dorian'), 5))).toBe(true);
    expect(isDiminished(diatonicChord(new Scale(2, 'dorian'), 5, 4))).toBe(false);
    expect(diatonicChord(new Scale(2, 'dorian'), 5, 4).symbol).toBe('Bbmaj7');
    expect(diatonicChord(new Scale(4, 'phrygian'), 4, 4).symbol).toBe('Bm7');
    expect(diatonicChord(new Scale(9, 'aeolian'), 0, 4).symbol).toBe('Am7');
  });

  test('avoid notes: the flat second over a minor chord', () => {
    const i = chordOn(new Scale(4, 'phrygian'), 0); // Em7
    expect(avoidNotes(i).has(5)).toBe(true); // F
    expect(avoidNotes(i).has(4)).toBe(false);
  });

  test('voicings put no note a semitone or minor ninth above another when they can avoid it', () => {
    const cmaj7 = chordOn(new Scale(0, 'ionian'), 0);
    for (const v of voicings(cmaj7)) for (let a = 0; a < v.length; a++) for (let b = a + 1; b < v.length; b++) expect((v[b]! - v[a]!) % 12).not.toBe(1);
  });

  for (const id of Object.keys(FAMILIES)) {
    test(`${id}: no rubs against the bass, and under one a bar overall, from dark to bright`, () => {
      for (const mood of [0, 0.5, 1]) {
        const r = rubs(id, mood);
        expect(r.againstBass, `mood ${mood}`).toBe(0);
        expect(r.perBar, `mood ${mood}`).toBeLessThan(1);
      }
    });
  }
});
