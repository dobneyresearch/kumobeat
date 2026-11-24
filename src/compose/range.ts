// Where the tune sits: an instrument's range, a pop singer's, or anywhere between (the lead's range slider, 24 Nov).

/** The tune's lowest and highest note, MIDI. */
export type TuneBounds = [number, number];

/** An instrument's range, as the tunes have always been written: D4 to A5. */
export const WRITTEN: TuneBounds = [62, 81];

/**
 * The bounds for a range from 0 (pop: G3 to C5, where most pop singers live) to 1 (opera, or an instrument: D4 to A5).
 * The author, 24 Nov: the high singer "hits soprano… higher than [pop singers] would sing", and pop tunes kept in a
 * singer's range "may also help music being played with a lead instrument - avoiding the squeakies".
 * An instrument whose lowest note is inside the range lifts its floor (and keeps room over it).
 */
export function boundsFor(range: number, floor = 0): TuneBounds | undefined {
  const r = Math.max(0, Math.min(1, range));
  let lo = Math.round(55 + 7 * r);
  let hi = Math.round(72 + 9 * r);
  if (floor > lo && floor <= 69) {
    lo = floor;
    hi = Math.max(hi, floor + 15);
  }
  // (The full range is as written: the tunes as they have always been.)
  return r >= 1 && lo === WRITTEN[0] && hi === WRITTEN[1] ? undefined : [lo, hi];
}

/** A sketch's bounds: as given, or as written. */
export const tuneBounds = (sketch: { tune?: TuneBounds }): TuneBounds => sketch.tune ?? WRITTEN;
