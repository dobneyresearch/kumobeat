// What the composer produces and works from.

import type { Inflection, Stroke } from '../core/inflection.ts';
import type { Role } from '../core/project.ts';
import type { Chord } from '../theory/chords.ts';
import type { Scale } from '../theory/scales.ts';

/** A note (or drum hit) in musical time. */
export interface NoteEvent {
  /** Grid position, ticks from the start of the song. */
  tick: number;
  /** Length, ticks. */
  length: number;
  pitch: number;
  /** 0–1. */
  velocity: number;
  role: Role;
  /** For drums: which voice ('kick', 'snare', 'clap', 'hat', 'openhat', 'shaker', 'conga', 'crash'…). */
  voice?: string;
  /** For the tune: how the note is sung (scoops, slides, vibrato, falls; the syllable for a voice). */
  sing?: Inflection;
  /** For a strummed chord (guitar): the stroke this note belongs to. */
  stroke?: Stroke;
  /** An answer, nobody singing over it: brought up to the front, dB (25 Nov). */
  front?: number;
}

export interface PlannedSection {
  id: string;
  template: string;
  kind?: 'intro' | 'build' | 'drop' | 'break';
  startBar: number;
  bars: number;
  roles: Role[];
  /** 'bridge': the middle eight's chords; 'verse': the verse progression (see Sketch.verse). */
  harmony?: 'bridge' | 'verse' | 'pre';
}

export interface Sketch {
  /** The tune scatted wherever it may be (the listener's choice, with a voice leading; 24 Nov). */
  scatted?: boolean;
  /** The verse lines as written, without a singer's pushes and pickups (lines.ts; for comparing by ear, 16 Dec). */
  plainLines?: boolean;
  /** A voice leads a style whose lead is written for quick fingers: its quick notes are left out (25 Nov). */
  sung?: boolean;
  /** Where the tune sits, lowest and highest note, if not where tunes are written (range.ts; 24 Nov). */
  tune?: [number, number];
  familyId: string;
  seed: number;
  bpm: number;
  swing: number;
  /** Swing on off-beat 8ths rather than 16ths (jazz, bossa, ska). */
  swingEighths?: boolean;
  scale: Scale;
  sections: PlannedSection[];
  totalBars: number;
  /** The progression's chords, one per chord change, and how many bars each lasts. */
  progression: { chords: Chord[]; barsPerChord: number; notes: number; note?: string };
  /** The verses' chords, for sections with harmony 'verse' (a verse in another colour from the chorus). */
  verse?: { chords: Chord[]; barsPerChord: number };
  /** The verses' mode, on the same home note, when the verse is the song's other view (26 Nov). Never the chorus's key moved. */
  verseMode?: import('../theory/scales.ts').Mode;
  /** The hook's shape (26 Nov): a four-bar call and answer, or eight bars, the third phrase a contrast (A A B A). */
  hookShape?: 'long';
  /** The hook was written first and the chords found for it (26 Nov): its line, as pitches, and the seed it was written for (another
   * take of the tune has another seed, and is written over the chords found). */
  hookLine?: { seed: number; pitches: number[] };
  /** The pre-chorus's chords, climbing to the chorus's V (sections with harmony 'pre', 30 Nov). */
  pre?: { chords: Chord[]; barsPerChord: number };
  /** Now and then on a chord change the bass starts on the chord's third or fifth, not its root (30 Nov, a watermark). */
  bassMoves?: boolean;
  /** The darker verse in half time, the singer closer (30 Nov). */
  verseHalf?: boolean;
  /** The theme developed as classical themes are, in some pieces (30 Nov): the answer upside down in a middle chorus, the last
   * phrase in long notes, a leaning note into each cadence. */
  develop?: { invert: boolean; augment: boolean; lean: boolean };
  /** This chapter moved to another of the style's progressions on purpose (a detour, a later time round). */
  newChords?: boolean;
  /** How adventurous the piece is, where not the usual (PlanOptions.adventure). */
  adventure?: number;
  /** A second style interleaved with this one (1 Dec, the photo's two looks): it plays the band in the sections that aren't the
   * chorus (guest.ts), under this piece's key, tempo, chords and tune. */
  guest?: string;
  /** How the guest takes over (guest.ts), where not the whole band at once. */
  guestMode?: import('./guest.ts').GuestMode;
  /** A lead-out: the guest's groove from this bar on (guest.ts). */
  guestFrom?: number;
  /** This piece writes its hook first (the style's `hookFirst` share); see hookfirst.ts. */
  hookFirst?: boolean;
  /** The verse has a tune of its own (the style's `ownVerse`). */
  ownVerse?: boolean;
  /** The middle eight's chords, for sections with harmony 'bridge'. */
  bridge?: { chords: Chord[]; barsPerChord: number };
  /** Which chapter of an evolving piece this is (0: as first composed). */
  chapter?: number;
  /** 0: the piece's own hook; otherwise the hook developed (same rhythm, new contour) for this chapter. */
  motifVariant?: number;
  /** The chapter's scenery, when it is a detour from the motorway. */
  scene?: import('./scenery.ts').Scene;
  /** The piece's theme (its first chapter's tune contour), which a later chapter carries rather than writing anew. */
  theme?: number[];
  /** The key the theme was first heard in (its home note), so it moves to this chapter's key by the nearest step. */
  themeTonic?: number;
  /** A piece in three-four or six-eight (triple.ts): its metre and its tempo in its own beats (`bpm` is the
   * scheduler's, scaled so a bar lasts its beats). */
  meter?: { name: '3/4' | '6/8'; beatBpm: number };
  /** The chorus sings its Latin-like words (see words.ts); off unless asked for. */
  words?: boolean | 'plain';
  /** The spoken verse, its section id (story.ts: the drums, the bass and the tune said; 18 Dec). */
  speaks?: string;
  /** Structural silences, by bar (see silence.ts). */
  silences?: Record<number, import('./silence.ts').Silence>;
  /** Chords varied on repeats, by bar (see harmony.ts): where present, they replace the progression's. */
  varied?: Record<number, Chord>;
  /** The scenery of the chapter before, when different: this chapter slides in from it over its first bars. */
  fromScene?: import('./scenery.ts').Scene;
}
