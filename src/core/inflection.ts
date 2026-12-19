// How a note is sung: a singer's phrasing, which the tune's instruments borrow (step 24, DIRECTIONS 6b).
// The composer decides where a note scoops, slides, swells, shakes or falls away (it knows the tune around it); the
// instruments that can bend (voices, synth leads, winds and bowed strings) carry it out. Struck instruments ignore it.
//
// A singer also makes rhythm with the mouth: the consonants. "Doo-bee-doo", "ba-da-dat": the hard ones (t, k, p) click
// on the beat like a hi-hat, the soft ones (d, l, n, w) round a note off, and a closing "t" ("dat") stops a note dead.
// Winds borrow them as tonguing, bowed strings as the bite of the bow, synths as a click of the filter.

/** The vowels a wordless voice sings on. */
export type Vowel = 'oo' | 'oh' | 'ah' | 'eh' | 'ee' | 'mm';

/** The consonant a syllable starts with. ('r' is a tapped r, Latin's; 'rr' English's, the tongue drawn back; 'y' as in "you".) */
export type Consonant = 'd' | 't' | 'k' | 'g' | 'b' | 'p' | 'l' | 'n' | 'w' | 'sh' | 'h' | 's' | 'f' | 'v' | 'm' | 'r' | 'y' | 'rr';

/** The consonant a syllable ends with: a stop ("dat", "bop", "dook"), a hum ("doom", "dun") or a hiss ("dees"). */
export type Stop = 't' | 'p' | 'k' | 'm' | 'n' | 's';

/** Whether a closing consonant stops the sound dead (t, p, k) rather than humming or hissing it away. */
export function stopsDead(s: Stop | undefined): boolean {
  return s === 't' || s === 'p' || s === 'k';
}

/** How a section sings its tune: held vowels, a syllable on every note, or scat. */
export type Manner = 'held' | 'syllables' | 'scat';

export interface Inflection {
  /**
   * A chord tone below the note, semitones down (a third or a sixth where the chord has one): what a harmonica's
   * neighbouring hole sounds, a guitarist's double stop, a second voice's harmony. Instruments may use it or not.
   */
  below?: number;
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
  /** The vowel (for voices and the talk box). */
  vowel?: Vowel;
  /** The consonant the note starts with: a voice says it; other instruments tongue, bite or click it. */
  consonant?: Consonant;
  /** The consonant the note ends with. */
  stop?: Stop;
  /** An "s" hissed in front of the consonant, as in "stel-la", "spi-ri-tus" (words only). */
  lead?: 's';
  /** A ghost note: a quick, half-said syllable between the tune's notes, for the rhythm more than the pitch. */
  ghost?: boolean;
  /** The written syllable, where the chorus has words (see compose/words.ts). */
  text?: string;
  /**
   * English's own vowel where `vowel` is the nearest of the six (19 Dec: ih, ae, uh, er, aw, uu): the sung voice sings it; everything
   * else sings `vowel`.
   */
  shade?: string;
  /** A vowel that moves (English's "ay", "eye", "ow", "oy"), or a closing "l" or "r": where the mouth goes as the note goes on (the sung voice). */
  glide?: string;
}

/**
 * A guitar stroke, for the notes of a strummed chord: down (low strings first) or up (high first), `order` the
 * note's place in the sweep (0 first), and whether the strings are muted: 'dead' (the fretting hand touching, not
 * pressing: a percussive "chk") or 'palm' (the picking hand's heel on the strings at the bridge: a damped thud).
 */
export interface Stroke {
  dir: 'down' | 'up';
  order: number;
  mute?: 'dead' | 'palm';
  /** One string, picked by a finger (or the pick alone), not part of a strum. */
  finger?: boolean;
  /** How slowly the stroke crosses the strings (1 as usual; a burst is quicker, a brush slower). */
  spread?: number;
}

/**
 * How hard a consonant starts a note, for instruments that borrow it: 'hard' (t, k, p: a tongued or bitten attack, an
 * accent), 'medium' (b, g, sh: voiced but firm), 'soft' (d, l, n, w, h: a gentle start), or none (no consonant: a
 * vowel, or a slur from the note before).
 */
export function hardness(c: Consonant | undefined): 'hard' | 'medium' | 'soft' | null {
  if (!c) return null;
  if (c === 't' || c === 'k' || c === 'p') return 'hard';
  if (c === 'b' || c === 'g' || c === 'sh' || c === 's' || c === 'f') return 'medium';
  return 'soft';
}
