// A style family is a recipe: tempo, swing, harmony, form, rhythm and sound. The composer samples a family with
// different seeds to make proposals; the taste model leans the choices towards the user.

import type { Dimension } from '../core/intent.ts';
import type { Role } from '../core/project.ts';
import type { Mode } from '../theory/scales.ts';

export interface Progression {
  /** Scale degrees, 0-based, in the family's current mode. */
  degrees: number[];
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
}

export interface Palette {
  /** Kick, snare or clap, hats. */
  drums: 'synth' | 'recorded';
  /** Hand percussion. */
  perc: 'synth' | 'recorded' | 'none';
  chords: 'piano' | 'upright' | 'epiano' | 'pad';
  /** Always a different colour from the chords (hit-craft rule from listening test 2). */
  hook: 'pluck' | 'vibes' | 'piano' | 'kalimba';
  bass: 'synth';
  /** Tape warmth and a dusty top, for styles that want a "found" sound. */
  warm: boolean;
  /** Kick-driven ducking of the music (house pumping). */
  pump: boolean;
}

export interface Family {
  id: string;
  name: string;
  description: string;
  tempo: [number, number];
  /** Share of a 16th the off-beats are delayed. */
  swing: [number, number];
  /** Modes the mood control may move between, darkest last. */
  modes: Mode[];
  /** Tonic pitch classes to choose from (0 = C). */
  tonics: number[];
  progressions: Progression[];
  sections: Record<string, SectionTemplate>;
  /** Section orders for a sketch. */
  forms: string[][];
  /** Rhythm grammar names per drum voice (see theory/rhythm.ts GRAMMARS). */
  grammar: { kick: string; snare: string; hats: string };
  palette: Palette;
  /** Defaults for intent dimensions this family cares about. */
  intent: Partial<Record<Dimension, number>>;
}
