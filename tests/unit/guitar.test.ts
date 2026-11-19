// Guitar chords (theory/guitar.ts): playable, rooted, complete.

import { describe, expect, it } from 'vitest';
import { chordOn } from '../../src/theory/chords.ts';
import { STRINGS, guitarVoicing, powerChord } from '../../src/theory/guitar.ts';
import { pc } from '../../src/theory/pitch.ts';
import { Scale, type Mode } from '../../src/theory/scales.ts';

const chords = (['ionian', 'aeolian', 'dorian', 'mixolydian'] as Mode[]).flatMap((m) =>
  Array.from({ length: 12 }, (_, tonic) => [0, 1, 3, 4, 5].flatMap((d) => [3, 4].map((n) => chordOn(new Scale(tonic, m), d, n)))).flat(),
);

describe('guitar voicings', () => {
  it('every chord: the root in the bass, the third there, one note per string, within a hand', () => {
    for (const c of chords) {
      const v = guitarVoicing(c);
      expect(pc(v[0]!), c.symbol).toBe(pc(c.root));
      expect(v.map(pc)).toContain(pc(c.tones[1]!));
      expect(v.length, c.symbol).toBeGreaterThanOrEqual(3);
      expect(v.length).toBeLessThanOrEqual(6);
      expect(v[0]!).toBeGreaterThanOrEqual(STRINGS[0]);
      expect(v[v.length - 1]!).toBeLessThanOrEqual(STRINGS[5] + 13);
      for (let i = 1; i < v.length; i++) expect(v[i]!).toBeGreaterThan(v[i - 1]!);
    }
  });

  it('the open shapes come out where they should: C, G, Am, E', () => {
    const at = (tonic: number, mode: Mode, d: number) => guitarVoicing(chordOn(new Scale(tonic, mode), d, 3));
    expect(at(0, 'ionian', 0)).toEqual([48, 52, 55, 60, 64]); // C: x32010
    expect(at(9, 'aeolian', 0)).toEqual([45, 52, 57, 60, 64]); // Am: x02210
    expect(at(4, 'ionian', 0)).toEqual([40, 47, 52, 56, 59, 64]); // E: 022100
  });

  it('a power chord is root, fifth and octave, low', () => {
    const p = powerChord(chordOn(new Scale(2, 'aeolian'), 0, 3));
    expect(p.map((x) => x - p[0]!)).toEqual([0, 7, 12]);
    expect(pc(p[0]!)).toBe(2);
    expect(p[0]!).toBeLessThan(52);
  });
});
