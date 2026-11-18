import { describe, expect, it } from 'vitest';
import { makeRng } from '../../src/core/rng.ts';
import { chordOn, guideTones, isChordTone } from '../../src/theory/chords.ts';
import { midiOf, nameOf, nearest, pc, pitchClass } from '../../src/theory/pitch.ts';
import { GRAMMARS, pattern, swung, syncopation } from '../../src/theory/rhythm.ts';
import { BRIGHTNESS, brightness, modeForMood, Scale } from '../../src/theory/scales.ts';
import { realise, SCHEMATA } from '../../src/theory/schemata.ts';
import { KEYS_RANGE, movement, voiceLead, voicings } from '../../src/theory/voicing.ts';

const names = (notes: number[]) => notes.map((n) => nameOf(n));

describe('pitch', () => {
  it('converts names and numbers', () => {
    expect(midiOf('A4')).toBe(69);
    expect(midiOf('C4')).toBe(60);
    expect(midiOf('Bb3')).toBe(58);
    expect(midiOf('B#3')).toBe(60);
    expect(nameOf(61)).toBe('C#4');
    expect(nameOf(61, true)).toBe('Db4');
    expect(pitchClass('F#')).toBe(6);
    expect(pc(-1)).toBe(11);
  });

  it('finds the nearest note of a pitch class', () => {
    expect(nearest(pitchClass('E'), 60)).toBe(64);
    expect(nearest(pitchClass('A'), 60)).toBe(57);
  });
});

describe('scales and modes', () => {
  it('orders the modes from brightest to darkest', () => {
    const values = BRIGHTNESS.map(brightness);
    expect(values[0]).toBe(1);
    expect(values[values.length - 1]).toBe(0);
    for (let i = 1; i < values.length; i++) expect(values[i]!).toBeLessThan(values[i - 1]!);
  });

  it('picks a mode for a mood from those a family allows', () => {
    expect(modeForMood(0.1, ['dorian', 'aeolian', 'phrygian'])).toBe('phrygian');
    expect(modeForMood(0.9, ['dorian', 'aeolian', 'phrygian'])).toBe('dorian');
    expect(modeForMood(1, BRIGHTNESS)).toBe('lydian');
  });

  it('spells A minor and its degrees', () => {
    const a = new Scale(pitchClass('A'), 'aeolian');
    expect([0, 1, 2, 3, 4, 5, 6].map((d) => a.degreePc(d))).toEqual([9, 11, 0, 2, 4, 5, 7]);
    expect(a.degreeMidi(-1, 57)).toBe(55); // G below A3
    expect(a.contains(midiOf('F4'))).toBe(true);
    expect(a.contains(midiOf('F#4'))).toBe(false);
  });
});

describe('chords', () => {
  const a = new Scale(pitchClass('A'), 'aeolian');
  it('stacks thirds in the scale: the loop chords of the proof', () => {
    expect(chordOn(a, 0).symbol).toBe('Am7');
    expect(chordOn(a, 5).symbol).toBe('Fmaj7');
    expect(chordOn(a, 2).symbol).toBe('Cmaj7');
    expect(chordOn(a, 6).symbol).toBe('G7');
    expect(chordOn(a, 0, 3).symbol).toBe('Am');
    expect(chordOn(a, 0, 5).symbol).toBe('Am9');
    expect(chordOn(a, 1).symbol).toBe('Bø');
  });

  it('knows the guide tones and chord tones', () => {
    const am7 = chordOn(a, 0);
    expect(guideTones(am7)).toEqual([0, 7]); // C and G
    expect(isChordTone(am7, midiOf('E5'))).toBe(true);
    expect(isChordTone(am7, midiOf('F5'))).toBe(false);
  });
});

describe('voicing', () => {
  const a = new Scale(pitchClass('A'), 'aeolian');
  const loop = [0, 5, 2, 6].map((d) => chordOn(a, d, 5));

  it('only produces voicings inside the range and span, with no muddy low clusters', () => {
    for (const chord of loop) {
      const vs = voicings(chord);
      expect(vs.length).toBeGreaterThan(0);
      for (const v of vs) {
        expect(v[0]).toBeGreaterThanOrEqual(KEYS_RANGE.low);
        expect(v[v.length - 1]).toBeLessThanOrEqual(KEYS_RANGE.high);
        expect(v[v.length - 1]! - v[0]!).toBeLessThanOrEqual(KEYS_RANGE.span);
      }
    }
  });

  it('keeps the guide tones when it has to drop notes', () => {
    const v = voiceLead(loop[0]!, null);
    for (const g of guideTones(loop[0]!)) expect(v.some((n) => pc(n) === g)).toBe(true);
  });

  it('moves smoothly round the loop: always the smoothest voicing available, and small steps', () => {
    let previous: number[] | null = null;
    for (let i = 0; i < 8; i++) {
      const chord = loop[i % 4]!;
      const v = voiceLead(chord, previous);
      if (previous) {
        const moved = movement(v, previous);
        const best = Math.min(...voicings(chord).map((x) => movement(x, previous!)));
        expect(moved).toBe(best);
        // Four voices averaging little more than a minor third each  (rootless for ninth chords, clear of semitone rubs).
        expect(moved / v.length).toBeLessThanOrEqual(3);
      }
      previous = v;
    }
    expect(names(voiceLead(loop[0]!, null))).toEqual(['C4', 'E4', 'G4', 'B4']);
  });
});

describe('rhythm', () => {
  it('reads patterns', () => {
    expect(pattern('x...').filter((v) => v > 0)).toHaveLength(4);
    expect(pattern('X.o.')[2]).toBe(0.3);
  });

  it('measures syncopation: four on the floor is none; off-beats are some', () => {
    expect(syncopation(pattern('x...'))).toBe(0);
    expect(syncopation(pattern('..x.'))).toBeGreaterThan(0);
    expect(syncopation(pattern('x.........x.....'))).toBeGreaterThan(syncopation(pattern('x.......x.......')));
  });

  it('swings only the off-beat 16ths', () => {
    expect(swung(2, 0.2)).toBe(2);
    expect(swung(3, 0.2)).toBeCloseTo(3.2);
  });

  it('builds the family grammars, reproducibly', () => {
    const rng = () => makeRng(5, 'drums');
    expect(GRAMMARS.houseKick(rng(), 0.5).filter((v) => v > 0)).toHaveLength(4);
    expect(GRAMMARS.boombapKick(rng(), 0.9)).toEqual(GRAMMARS.boombapKick(rng(), 0.9));
    const sparse = GRAMMARS.boombapSnare(makeRng(1), 0).filter((v) => v > 0).length;
    const dense = Math.max(...[1, 2, 3, 4, 5].map((s) => GRAMMARS.boombapSnare(makeRng(s), 1).filter((v) => v > 0).length));
    expect(dense).toBeGreaterThan(sparse);
  });
});

describe('schemata', () => {
  const c = new Scale(0, 'ionian');
  const notes = (key: string) => realise(SCHEMATA[key]!, c, 48, 72);
  it('realises the Romanesca as Pachelbel’s bass and melody', () => {
    expect(notes('romanesca').map((n) => nameOf(n.bass))).toEqual(['C3', 'G2', 'A2', 'E2']);
    expect(notes('romanesca').map((n) => nameOf(n.melody))).toEqual(['E5', 'D5', 'C5', 'B4']);
  });
  it('realises the Prinner: 6–5–4–3 over 4–3–2–1', () => {
    expect(notes('prinner').map((n) => nameOf(n.melody))).toEqual(['A5', 'G5', 'F5', 'E5']);
    expect(notes('prinner').map((n) => nameOf(n.bass))).toEqual(['F3', 'E3', 'D3', 'C3']);
  });
  it('realises the Fonte with its raised tonic and the Monte with its raised fourth', () => {
    expect(notes('fonte').map((n) => nameOf(n.bass))).toEqual(['C#3', 'D3', 'B2', 'C3']);
    expect(notes('fonte').map((n) => nameOf(n.melody))).toEqual(['G5', 'F5', 'F5', 'E5']);
    expect(notes('monte').map((n) => nameOf(n.bass))).toEqual(['E3', 'F3', 'F#3', 'G3']);
    expect(notes('monte').map((n) => nameOf(n.melody))).toEqual(['A#5', 'A5', 'C6', 'B5']);
  });
});
