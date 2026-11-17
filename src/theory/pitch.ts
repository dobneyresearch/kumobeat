// Pitch: note names, MIDI numbers and pitch classes.

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'] as const;
const LETTER: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** Pitch class 0–11 of a MIDI note. */
export const pc = (midi: number) => ((midi % 12) + 12) % 12;

/** "A", "F#", "Bb" → 0–11. */
export function pitchClass(name: string): number {
  const m = /^([A-Ga-g])([#b♯♭]*)$/.exec(name.trim());
  if (!m) throw new Error(`Not a note name: ${name}`);
  let v = LETTER[m[1]!.toUpperCase()]!;
  for (const c of m[2]!) v += c === '#' || c === '♯' ? 1 : -1;
  return pc(v);
}

/** "A4" → 69, "C-1" → 0. */
export function midiOf(name: string): number {
  const m = /^([A-Ga-g][#b♯♭]*)(-?\d+)$/.exec(name.trim());
  if (!m) throw new Error(`Not a note: ${name}`);
  // Octave numbers follow the note letter, so B#3 is C4 and Cb4 is B3.
  const letter = LETTER[m[1]![0]!.toUpperCase()]!;
  const accidental = pitchClassOffset(m[1]!.slice(1));
  return 12 * (Number(m[2]) + 1) + letter + accidental;
}

function pitchClassOffset(acc: string): number {
  let v = 0;
  for (const c of acc) v += c === '#' || c === '♯' ? 1 : -1;
  return v;
}

/** 69 → "A4"; flats on request. */
export function nameOf(midi: number, flats = false): string {
  return `${(flats ? FLAT_NAMES : NAMES)[pc(midi)]}${Math.floor(midi / 12) - 1}`;
}

/** The MIDI note of a pitch class nearest to a reference note. */
export function nearest(pitchClassValue: number, reference: number): number {
  const base = reference - pc(reference) + pc(pitchClassValue);
  const options = [base - 12, base, base + 12];
  return options.reduce((best, n) => (Math.abs(n - reference) < Math.abs(best - reference) ? n : best));
}
