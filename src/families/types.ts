// A style family is a recipe: tempo, swing, harmony, form, rhythm and sound. The composer samples a family with
// different seeds to make proposals; the taste model leans the choices towards the user.

import type { Dimension } from '../core/intent.ts';
import type { Role } from '../core/project.ts';
import type { Mode } from '../theory/scales.ts';

/**
 * A scale degree (0-based) in the family's current mode, or a degree borrowed from another mode on the same tonic:
 * [4, 'harmonicMinor'] is the major V in a minor key, the bittersweet pull home of Euro pop (and ABBA).
 */
export type ProgressionStep = number | [degree: number, mode: Mode];

/** How the chords are played (a guitar's strums and picking among them). */
export type ChordPlaying =
  | 'stabs' | 'offbeat' | 'held' | 'pad' | 'tresillo' | 'bossa' | 'comp' | 'strum' | 'power' | 'chug' | 'chop' | 'scratch' | 'pulse' | 'sway' | 'polka' | 'reel' | 'motown' | 'pompe'
  // The rhythm guitarists (the guitar plan, step 2): the reggae skank, metal's tight palm-muted 8ths in other bands, a
  // ukulele's strum, country's boom-chick, Travis fingerpicking, a picked arpeggio, the banjo's rolls.
  | 'skank' | 'tight' | 'uke' | 'boomchick' | 'travis' | 'three' | 'arpeggio' | 'roll'
  // The classical pianists (24 Nov): Minimal's ripple (a broken chord in steady 8ths, one figure the whole piece) and
  // the nocturne's left hand (a sweep up two octaves from a low root and back, under the pedal).
  | 'ripple' | 'nocturne';

export interface Progression {
  degrees: ProgressionStep[];
  barsPerChord: number;
  /** Chord size: 3 triads, 4 sevenths, 5 ninths. */
  notes: 3 | 4 | 5;
  /** simple progressions are preferred by default (listening tests 1–2); rich ones are there to explore. */
  colour: 'simple' | 'rich';
  /** Relative likelihood before taste. */
  weight: number;
  /** Where it comes from, for anyone curious. */
  note?: string;
}

export interface SectionTemplate {
  /** Possible lengths in bars. */
  bars: number[];
  /** Intent this section adds, as start and end values (a ramp across the section). */
  intent: Partial<Record<Dimension, [number, number]>>;
  /** Who plays. */
  roles: Role[];
  /**
   * Special behaviour the players read: 'intro' (a short taste of the hook, so the first seconds catch), 'build'
   * (roll and filter), 'drop' (impact on bar 1), 'break'.
   */
  kind?: 'intro' | 'build' | 'drop' | 'break';
  /**
   * 'bridge': plays the middle eight's chords (another progression of the style). 'verse': plays the style's verse
   * progression (`verseProgressions`): a verse in another colour than the chorus (the minor verse lifting into a major
   * chorus); the tune is refitted onto it.
   */
  harmony?: 'bridge' | 'verse' | 'pre';
}

/** How the players play: bass, chords and hand percussion. */
export interface PlayingStyle {
  /**
   * offbeat: house, off the kick. locked: hip-hop, on the kick. octave: disco, root and octave on 8ths. afro:
   * syncopated, root and fifth. garage: a skipping two-bar riff. bossa: root and a fifth that anticipates the beat.
   * walking: a jazz walking bass in quarters, chord tones leading by step into the next chord. sub: long held notes under breakbeats. 808: long
   * notes on the kick, sliding now and then. log: the amapiano log drum's syncopated tune. tresillo: 3+3+2.
   * eighths: rock, driving 8ths on the root. beat and motown: a melodic bass, chord tones on the beats and passing
   * notes between, octave leaps and ghost notes (Motown's busier). funk: on the one, syncopated 16ths and space.
   */
  bass: 'offbeat' | 'locked' | 'octave' | 'afro' | 'garage' | 'sub' | '808' | 'log' | 'tresillo' | 'bossa' | 'walking' | 'eighths' | 'twobeat' | 'beat' | 'motown' | 'funk' | 'drone' | 'oompah' | 'jamerson' | 'riddim';
  /** stabs: house rhythms. offbeat: disco off-beat stabs. held: hip-hop held chords. pad: sustained chords. tresillo: the Latin 3+3+2 strum. */
  /** 'comp': jazz piano comping, a different rhythm each bar (café jazz, 19 Nov). */
  chords: ChordPlaying;
  /** house: shaker and congas as energy rises. afro: a percussion section all the way through. none. */
  perc: 'house' | 'afro' | 'none';
}

export interface Palette {
  /** A lead singer's own rasp on the notes they push, 0–0.35 (a shouter's, whatever the amps do; 25 Nov). */
  voiceGrit?: number;
  /** Kick, snare or clap, hats. */
  /** An orchestra's percussion: timpani tuned to the bass, a side drum (Crescendo, 24 Nov). */
  orchestral?: boolean;
  drums: 'synth' | 'recorded';
  /** Hand percussion. */
  perc: 'synth' | 'recorded' | 'none';
  chords: 'piano' | 'upright' | 'epiano' | 'pad' | 'guitar';
  /**
   * What plays the accents (punches with the drums, fills answering the tune): horns, a string section, synth brass,
   * a guitar, vibes, a piano, or none.
   */
  accent?: 'horns' | 'strings' | 'brass' | 'guitar' | 'vibes' | 'piano' | 'harp' | 'accordion' | 'whistle' | 'none';
  /** A vibraslap now and then at the end of a phrase. */
  vibraslap?: boolean;
  /** Gang vocals: in the choruses everyone sings the tune, in unison and an octave down, rough and loud (pub folk). */
  gang?: boolean;
  /** The backing singers stacked in two harmonies (a third and a sixth under the tune), often: the 70s pop sound. */
  stacked?: boolean;
  /** The harmony on the accent instrument instead of the backing singers, and more often: metal's twin guitars. */
  twin?: boolean;
  /** For guitar chords: the amp (an acoustic, clean, jangle, crunch, drive). */
  amp?: import('../sound/instruments/guitar.ts').Amp;
  /** Always a different colour from the chords (hit-craft rule from listening test 2). */
  hook: 'pluck' | 'vibes' | 'piano' | 'kalimba' | 'marimba' | 'flute' | 'sax' | 'horns' | import('../sound/session.ts').SoundOptions['hook'];
  /** synth: the plucked synth bass. 808: a long, saturated sine. log: the amapiano log drum. */
  bass: 'synth' | '808' | 'log' | 'electric' | 'upright';
  /** Per-part level trims, dB (Motown: the rhythm section back, the group and the horns forward). */
  levels?: Partial<Record<'kick' | 'clap' | 'snare' | 'hat' | 'perc' | 'bass' | 'keys' | 'pad' | 'hook' | 'backing' | 'accents', number>>;
  /** The pad (the organ in Motown) plays under every section that has chords, not only drops and breaks; 'drops': under the choruses
   * only (French chanson's accordion, 19 Dec). */
  padUnder?: boolean | 'drops';
  /** The bass's level against the mix, dB: negative sits it back (a crooner's, furniture music's). */
  bassTrim?: number;
  /** How far each player drifts in time, as a share of the usual (2: a loose, raucous pub band). */
  looseness?: number;
  /** Where the hook rider holds the tune against the band, dB from the usual: negative sits it lower in the mix. */
  hookTrim?: number;
  /**
   * The Wall of Sound producer (Spector): in the big sections the piano and bass doubled by a second player, everyone
   * into one echo chamber; held back in the verses so the chorus opens out.
   */
  wall?: boolean;
  /**
   * The tune passed between soloists, statement by statement (the crescendo, Boléro's own trick): the tune instrument
   * in the odd statements, the accent instrument in the even ones, both in the last; the accents play nothing else.
   */
  passTune?: boolean;
  /** The Burundi beat on the kit's toms (Anthem: the Adam and the Ants drums) in the intro and the chant, the same every bar. */
  toms?: boolean;
  /** The crescendo: the whole mix ridden up with the energy, this many dB from the quietest to the loudest. */
  crescendo?: number;
  /** Tight and polished (pop funk): no open-hat lifts from the funk drummer (heard as a hissing, shuffling throw). */
  tight?: boolean;
  /** Castanets (claves standing in) clicking the off-beats with a flourish into the backbeat, the same every bar. */
  castanets?: boolean;
  /**
   * The dub producer's hand, 0–1 (Lee Perry, King Tubby): the snare, the skank and the tune's phrase ends thrown
   * into a long dark echo, now and then.
   */
  dub?: number;
  /** The bass guitar's body, 0–1 (default 1, round and thick): less is picked and punchy, as disco's. */
  bassBody?: number;
  /** Tape warmth and a dusty top, for styles that want a "found" sound. */
  warm: boolean;
  /** Kick-driven ducking of the music (house pumping). */
  pump: boolean;
  /** The mix: house (bright, the default when pumping) or boom-bap (dusty, the default otherwise). */
  mix?: 'house' | 'boombap';
}

export interface Family {
  id: string;
  name: string;
  /** Where the style sits in the toy's style picker. */
  group: 'Dance' | 'Hip-hop' | 'Mellow' | 'Pop & global' | 'Guitar bands' | 'Soul & funk' | 'Folk' | 'Classical';
  description: string;
  tempo: [number, number];
  /** Share of a 16th the off-beats are delayed (or of an 8th, when the swing is on eighths). */
  swing: [number, number];
  /** What swings: off-beat 16ths (the default, hip-hop and house) or off-beat 8ths (jazz, bossa, ska; 0.33 is a triplet). */
  swingOn?: 'sixteenths' | 'eighths';
  /**
   * The groove's feel, part by part (keyed by drum voice, e.g. 'hat', 'snare', or by role, e.g. 'chords', 'bass'):
   * how much of the swing each part takes (1 is the style's swing; ska's hats and skank swing harder than its bass),
   * and how far it sits ahead of the beat (negative ms, on top, jumping) or behind it (positive, laid back).
   */
  /**
   * For guitar styles (chords 'strum', 'power', 'chug'): the style's own strumming patterns, 16 steps a bar (see
   * STRUMS in players.ts for the letters). Without it, the playing style's defaults.
   */
  strums?: string[];
  feel?: { swing?: Partial<Record<string, number>>; push?: Partial<Record<string, number>> };
  /** Modes the mood control may move between, darkest last. */
  modes: Mode[];
  /** Tonic pitch classes to choose from (0 = C). */
  tonics: number[];
  progressions: Progression[];
  /**
   * How far the style leans to rich chords (ninths and beyond), 0–1. At 0 (the default) only its simple progressions
   * are used, as the author prefers for most styles; bossa nova and café jazz live on richer harmony (19 Nov).
   */
  richness?: number;
  /** How adventurous the harmony is on repeats, 0–1 (borrowed chords, secondary dominants, mediants); by group if unset. */
  adventure?: number;
  /**
   * How readily a voice scats the tune here, 0–1 (default 0.2): the jazz-rooted styles most. Otherwise it sings
   * held vowels or a syllable on every note.
   */
  scat?: number;
  sections: Record<string, SectionTemplate>;
  /** Section orders for a sketch. */
  forms: string[][];
  /** Rhythm grammar names per drum voice (see theory/rhythm.ts GRAMMARS). */
  grammar: { kick: string; snare: string; hats: string };
  /**
   * The drummer: how the grammars become a kit part, with its own percussion and fills. Unset: house for
   * four-on-the-floor styles, boom-bap otherwise.
   */
  groove?: 'garage' | 'breakbeat' | 'trap' | 'amapiano' | 'dembow' | 'bossa' | 'jazz' | 'ska' | 'rock' | 'metal' | 'motown' | 'funk' | 'disco' | 'folk' | 'country' | 'ballad' | 'stomp';
  /**
   * How the tune is phrased: 'rhythmic' (a sharp beat: the tune locks to it, detached, accented with the beat and the
   * off-beats, few slides; ska, funk, soul, Motown, disco, the guitar bands) or 'legato' (sung across the beat).
   * 'crooner': behind the beat, the phrase ends held with a swell and a late vibrato, a syllable a note but legato.
   * Default: rhythmic for those grooves, legato otherwise.
   */
  phrasing?: 'rhythmic' | 'legato' | 'crooner';
  /** 'open': tune rhythms with a long held note and room after it for an answer (crooners, harmony groups). */
  rhythms?: 'open' | 'mixed';
  /** The key never lifts (a vamp stays home: funk, funky soul), not for a new chapter, not into the hills. */
  noLift?: boolean;
  /** The backing group sings "ooh" chords under every chorus (a Motown harmony group), not only now and then. */
  oohs?: 'chorus';
  /** Gospel melismas: how often a long note is reached by a quick run of notes from above, 0–1 (soul, Motown). */
  melisma?: number;
  /**
   * Shredding: how often the lead guitar reaches a long note by a fast run up or down the scale, or turns it into a
   * pedal-point lick, 0–1 (metal; the author, 23 Nov: "they like complex guitar runs").
   */
  shred?: number;
  /** 'plaintive': the tune cries out (a leap up to its long top note) and sighs back down (Motown, soul ballads). */
  melody?: 'plaintive';
  /** Or the cry in some pieces only, decided once a piece: its share, 0–1, scaled by Variation (country: 16 Dec). */
  cries?: number;
  /** Every call answered: where the tune holds or rests, the backing group or the accents answer it, every time. */
  respond?: boolean;
  /**
   * The voice's persona (20 Nov, the author: "something interesting to the music or the voice"): 'lowVerse' sings
   * the verses an octave lower and lifts for the chorus; 'spoken' half-speaks the verses, short and clipped, with no
   * slides; 'twin' doubles the tune with a second voice in unison throughout.
   */
  persona?: { lowVerse?: boolean; spoken?: boolean; twin?: boolean };
  /**
   * The verse tells a story (19 Dec, Country): its own tune in nearly every piece, in a storyteller's rhythms (in just before the beat,
   * running eighths, landing on a held note) and recited, many syllables on few notes.
   */
  tells?: boolean;
  /**
   * The verses' own progressions (for sections with harmony 'verse'), in the same key: e.g. centred on the relative
   * minor (vi–IV–V–vi) under a major chorus, the 70s pop lift.
   */
  verseProgressions?: Progression[];
  /**
   * The verse has a tune of its own, the hook's opposite (low, narrow, near to speech, leaning into the chorus), and comes
   * back under the last chorus (26 Nov, the author: "bands will write a hook or theme and then construct the song around
   * that idea"). `view`: the share of pieces whose verses are in another mode on the same home note, darker than the
   * chorus ("you might get the classic upbeat chorus with the hook, but they might run a verse as something mournful").
   * `tune`: the share of pieces whose verse has its own tune (the rest sing the hook's call, as before), so it is sometimes
   * so and sometimes not (the author, later: one way every time "leads to a hidden watermark in the music that you start
   * to notice"). See VERSE in plan.ts.
   */
  ownVerse?: { tune: number; view: number };
  /**
   * The share of pieces whose hook is written first and the chords found for it, as a band builds a song on its idea (26 Nov,
   * the author: "keep it as a variation option"); the rest choose the chords first, from the style's progressions.
   */
  hookFirst?: number;
  /** Three-four (the waltz) or six-eight (the jig): composed by the triple-time players (compose/triple.ts). The
   * tempo range is then in the style's own beats (quarters in 3/4, dotted quarters in 6/8). */
  meter?: '3/4' | '6/8';
  /**
   * The style's own two-bar tune rhythms, [step, length] over 32 steps, used three pieces in four (Anthem's "da-ba-da-ba-
   * da-ba-da-ba DAH DAH DAH DAH": eight quick notes, then four big ones on the beats).
   */
  hookCells?: [number, number][][];
  /** How often (0.75 if not given); the rest of its pieces use the common cells. */
  hookCellsShare?: number;
  /** The form is the piece (the crescendo): never varied with bridges, strips, drum breaks or repeats. */
  fixedForm?: boolean;
  /** The style's appetite for structural silence (stop-time, pauses, a cappella, false endings), 0–1 (default 0.3). */
  silence?: number;
  /**
   * How long a track lasts, seconds (default 140–160: the author, 20 Nov, "3 minutes might be on the longer side, 150
   * seconds might be OK"; earlier: "limit tracks to about 180 to 200 seconds…
   * maybe a bit longer for House or Furniture music – but nothing more than 400 seconds"). It ends at the next phrase
   * line after this, so the bars and the song's shape decide the last few seconds.
   */
  track?: [number, number];
  /** How much arrangement (backing singers, accents) the style takes, relative to others (default 1). */
  arrange?: number;
  playing: PlayingStyle;
  palette: Palette;
  /** Defaults for intent dimensions this family cares about. */
  intent: Partial<Record<Dimension, number>>;
}
