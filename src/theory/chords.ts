// Chords built by stacking thirds within a scale, so harmony stays in the key unless something borrows on purpose.

import { pc } from './pitch.ts';
import type { Scale } from './scales.ts';

export interface Chord {
  /** Pitch class of the root. */
  root: number;
  /** Pitch classes from the root up: root, third, fifth, then seventh, ninth… as asked for. */
  tones: number[];
  /** Semitones above the root, in stacking order. */
  intervals: number[];
  symbol: string;
}

const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

/** A chord on a scale degree: 3 notes is a triad, 4 adds the seventh, 5 the ninth. */
export function chordOn(scale: Scale, degree: number, notes = 4): Chord {
  const root = scale.degreePc(degree);
  const tones: number[] = [];
  const intervals: number[] = [];
  for (let i = 0; i < notes; i++) {
    const p = scale.degreePc(degree + 2 * i);
    tones.push(p);
    let iv = pc(p - root);
    if (i >= 4 && iv < 12) iv += 12; // ninths, elevenths… sit above the octave
    intervals.push(iv);
  }
  return { root, tones, intervals, symbol: symbolOf(root, intervals) };
}

/** A readable chord symbol from intervals above the root, e.g. "Am7", "Fmaj9", "G7", "Bø". */
export function symbolOf(root: number, intervals: readonly number[]): string {
  const has = (n: number) => intervals.some((i) => pc(i) === n);
  const third = has(4) ? 'maj' : has(3) ? 'min' : 'sus';
  const fifth = has(7) ? 'p' : has(6) ? 'dim' : has(8) ? 'aug' : 'p';
  const seventh = has(11) ? 'maj7' : has(10) ? '7' : has(9) && intervals.length >= 4 && fifth === 'dim' ? 'dim7' : '';
  const ninth = intervals.length >= 5 ? (has(2) ? '9' : has(1) ? 'b9' : '') : '';
  let s = NAMES[root]!;
  if (third === 'min' && fifth === 'dim') s += seventh === '7' ? 'ø' : seventh === 'dim7' ? 'dim7' : 'dim';
  else if (third === 'min') s += 'm' + (seventh === 'maj7' ? '(maj7)' : seventh === '7' ? (ninth === '9' ? '9' : '7') : '');
  else if (third === 'maj' && fifth === 'aug') s += 'aug';
  else if (third === 'maj') s += seventh === 'maj7' ? (ninth === '9' ? 'maj9' : 'maj7') : seventh === '7' ? (ninth ? (ninth === '9' ? '9' : '7b9') : '7') : '';
  else s += 'sus';
  if (ninth && !s.endsWith('9') && !s.includes('b9')) s += ninth === '9' ? 'add9' : '(b9)';
  return s;
}

/** The third and seventh: the notes that say what a chord is (what jazz pianists keep when they strip a chord down). */
export function guideTones(chord: Chord): number[] {
  return [chord.tones[1], chord.tones[3]].filter((t): t is number => t !== undefined);
}

/** Is a pitch class a chord tone? */
export const isChordTone = (chord: Chord, p: number) => chord.tones.slice(0, 4).includes(pc(p));

/** Does the chord have a diminished fifth (a diminished or half-diminished chord)? */
export const isDiminished = (chord: Chord) => chord.intervals.some((i) => i === 6) && !chord.intervals.some((i) => i === 7);

/**
 * Pitch classes that make an avoid note against a chord: a semitone above one of its tones (root, third, fifth,
 * seventh) without being a chord tone itself, like the flat second over a minor chord. Held, or on a beat, they
 * sound like a wrong note rather than a colour.
 */
export function avoidNotes(chord: Chord): Set<number> {
  const tones = chord.tones.slice(0, 4);
  const out = new Set<number>();
  for (const t of tones) {
    const above = pc(t + 1);
    if (!tones.includes(above)) out.add(above);
  }
  return out;
}
