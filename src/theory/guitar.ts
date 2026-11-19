// Chords as a guitarist holds them: on six strings in standard tuning, within a hand's reach (four frets, or open
// strings near the nut), the root in the bass, the notes that say what the chord is (the third, and the seventh if it
// has one) always there. And power chords: root, fifth and octave, the rock guitarist's chord, which is neither
// major nor minor and so stays clean through heavy distortion.

import type { Chord } from './chords.ts';
import { pc } from './pitch.ts';

/** Open strings, low to high: E2 A2 D3 G3 B3 E4. */
export const STRINGS = [40, 45, 50, 55, 59, 64] as const;

/**
 * A guitar voicing of a chord, low to high: one note per string used (a string with nothing to give is left out, as
 * a muted string). Searches the positions up the neck and keeps the one that has the chord's defining notes, sounds
 * on most strings and sits lowest, as a player reaches for the familiar shapes first.
 */
export function guitarVoicing(chord: Chord): number[] {
  const tones = chord.tones.slice(0, 4).map((t) => pc(t));
  const root = pc(chord.root);
  const third = tones[1];
  const seventh = tones[3];
  let best: number[] = [];
  let bestScore = -Infinity;
  for (let pos = 0; pos <= 9; pos++) {
    const frets = (s: number) => {
      const out: number[] = [];
      if (pos <= 2) out.push(0);
      for (let f = Math.max(1, pos); f <= pos + 3; f++) out.push(f);
      return out.map((f) => STRINGS[s]! + f);
    };
    for (let bass = 0; bass <= 2; bass++) {
      const low = frets(bass).find((p) => pc(p) === root);
      if (low === undefined) continue;
      const notes = [low];
      for (let s = bass + 1; s < 6; s++) {
        const options = frets(s).filter((p) => tones.includes(pc(p)) && p > notes[notes.length - 1]!);
        if (!options.length) continue;
        // Prefer a note the voicing still lacks, then the lower fret.
        const have = new Set(notes.map(pc));
        options.sort((a, b) => Number(have.has(pc(a))) - Number(have.has(pc(b))) || a - b);
        notes.push(options[0]!);
      }
      const pcs = new Set(notes.map(pc));
      if (third !== undefined && !pcs.has(third)) continue;
      // Two notes a semitone apart on neighbouring strings (a major seventh against the root, low down) clash.
      const rubs = notes.some((p, i) => i > 0 && p - notes[i - 1]! === 1);
      const score =
        notes.length +
        (seventh === undefined || pcs.has(seventh) ? 4 : 0) +
        (pcs.has(tones[2] ?? -1) ? 1 : 0) -
        pos * 1.2 -
        bass * 0.5 -
        (rubs ? 6 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = notes;
      }
    }
  }
  return best.length ? best : chord.tones.slice(0, 3).map((t, i) => 52 + pc(t - 52) + (i ? 12 : 0)).sort((a, b) => a - b);
}

/** A power chord: root, fifth and octave, on the low E or A string, as low as it goes. */
export function powerChord(chord: Chord): number[] {
  const root = pc(chord.root);
  const onE = STRINGS[0] + ((root - pc(STRINGS[0]) + 12) % 12);
  const onA = STRINGS[1] + ((root - pc(STRINGS[1]) + 12) % 12);
  // Low E up to the 7th fret; above that the A string is nearer.
  const r = onE - STRINGS[0] <= 7 ? onE : onA;
  return [r, r + 7, r + 12];
}
