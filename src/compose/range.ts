// The tune's range: an instrument's, or a singer's.
/**
 * Where the tune sits, as [lowest, highest]: an instrument's range, D4 to A5 (the tune clear above the chords); for a
 * singer four semitones lower, B♭3 to F5 (24 Nov, the author: the high singer "hits soprano… higher than [pop singers]
 * would sing"; it sang mostly around C5 and over E5 a fifth of the time). The low singer takes it an octave down:
 * B♭2 to F4, where most men sing.
 */
export const SUNG_SHIFT = -4;
export function tuneBounds(sketch: { sung?: boolean }): [number, number] {
  const shift = sketch.sung ? SUNG_SHIFT : 0;
  return [62 + shift, 81 + shift];
}
