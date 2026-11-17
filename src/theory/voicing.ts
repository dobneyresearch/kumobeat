// Voicing and voice-leading: which octave each chord tone goes in, chosen so chords move smoothly into each other.

import { pc } from './pitch.ts';
import type { Chord } from './chords.ts';

export interface VoicingRange {
  /** Lowest allowed note (MIDI). */
  low: number;
  /** Highest allowed note (MIDI). */
  high: number;
  /** How many notes (chord tones are dropped from the fifth first, then the root, if fewer). */
  notes: number;
  /** Widest span from bottom to top, semitones. */
  span: number;
}

export const KEYS_RANGE: VoicingRange = { low: 52, high: 79, notes: 4, span: 14 };

/** Which chord tones to use for a given number of notes: the guide tones survive longest. */
function tonesFor(chord: Chord, notes: number): number[] {
  const [root, third, fifth, seventh, ...upper] = chord.tones;
  const ranked = [third, seventh, ...upper, root, fifth].filter((t): t is number => t !== undefined);
  const chosen = ranked.slice(0, Math.min(notes, ranked.length));
  // Keep at least the root if the chord is small.
  if (chosen.length < notes && root !== undefined && !chosen.includes(root)) chosen.push(root);
  return chosen;
}

/** Every voicing of the chord within the range: one note per chosen tone, sorted low to high. */
export function voicings(chord: Chord, range: VoicingRange = KEYS_RANGE): number[][] {
  const tones = tonesFor(chord, range.notes);
  const options = tones.map((t) => {
    const out: number[] = [];
    for (let n = range.low; n <= range.high; n++) if (pc(n) === t) out.push(n);
    return out;
  });
  const results: number[][] = [];
  const pick = (i: number, acc: number[]) => {
    if (i === options.length) {
      const sorted = [...acc].sort((a, b) => a - b);
      if (sorted[sorted.length - 1]! - sorted[0]! > range.span) return;
      // No two notes a semitone apart in the lower register, where it sounds muddy.
      for (let k = 1; k < sorted.length; k++) if (sorted[k]! - sorted[k - 1]! < 2 && sorted[k - 1]! < 60) return;
      if (new Set(sorted).size !== sorted.length) return;
      results.push(sorted);
      return;
    }
    for (const n of options[i]!) pick(i + 1, [...acc, n]);
  };
  pick(0, []);
  return results;
}

/** Total movement between two voicings, pairing notes from the bottom up. */
export function movement(a: readonly number[], b: readonly number[]): number {
  let sum = 0;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    sum += Math.abs((a[Math.min(i, a.length - 1)] ?? 0) - (b[Math.min(i, b.length - 1)] ?? 0));
  }
  return sum;
}

/**
 * The voicing of `chord` that moves least from `previous`; with no previous voicing, the one centred nearest
 * `centre`. Ties go to the voicing with the higher top note, which sings more clearly.
 */
export function voiceLead(chord: Chord, previous: readonly number[] | null, range: VoicingRange = KEYS_RANGE, centre = 64): number[] {
  const all = voicings(chord, range);
  if (all.length === 0) throw new Error(`No voicing of ${chord.symbol} fits the range`);
  const cost = (v: number[]) =>
    previous ? movement(v, previous) : Math.abs(v.reduce((a, b) => a + b, 0) / v.length - centre);
  return all.reduce((best, v) => {
    const c = cost(v);
    const cb = cost(best);
    return c < cb || (c === cb && v[v.length - 1]! > best[best.length - 1]!) ? v : best;
  });
}
