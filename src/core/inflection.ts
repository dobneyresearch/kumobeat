// How a note is sung: a singer's phrasing, which the tune's instruments borrow (step 24, DIRECTIONS 6b).
// The composer decides where a note scoops, slides, swells, shakes or falls away (it knows the tune around it); the
// instruments that can bend (voices, synth leads, winds and bowed strings) carry it out. Struck instruments ignore it.

/** The syllables a wordless voice sings. */
export type Vowel = 'oo' | 'oh' | 'ah' | 'eh' | 'mm' | 'la' | 'doo';

export interface Inflection {
  /** Reach up into the note from this many cents below. */
  scoop?: number;
  /** Slide in from the previous note (semitones from this one), joined without a new attack. */
  slideFrom?: number;
  /** Vibrato that grows as the note is held, 0–1 (about 45 cents wide at 1, as a singer's). */
  vibrato?: number;
  /** Fall away at the end of the note, cents. */
  fall?: number;
  /** Grow through the note, 0–1: starts this much softer and swells to full. */
  swell?: number;
  /** The syllable (for voices and the talk box). */
  vowel?: Vowel;
}
