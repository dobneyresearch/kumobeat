// Scales and modes. Modes are ordered by brightness, so a mood control can move between them: brighter modes raise
// scale degrees (Lydian's raised 4th), darker ones lower them (Phrygian's flat 2nd).

import { pc } from './pitch.ts';

export const MODES = {
  lydian: [0, 2, 4, 6, 7, 9, 11],
  ionian: [0, 2, 4, 5, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  aeolian: [0, 2, 3, 5, 7, 8, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  locrian: [0, 1, 3, 5, 6, 8, 10],
  harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
  melodicMinor: [0, 2, 3, 5, 7, 9, 11],
} as const satisfies Record<string, readonly number[]>;

export type Mode = keyof typeof MODES;

/** The seven church modes from brightest to darkest. */
export const BRIGHTNESS: readonly Mode[] = ['lydian', 'ionian', 'mixolydian', 'dorian', 'aeolian', 'phrygian', 'locrian'];

export const PENTATONIC = { major: [0, 2, 4, 7, 9], minor: [0, 3, 5, 7, 10] } as const;
export const BLUES = [0, 3, 5, 6, 7, 10] as const;

/** Brightness of a mode, 0 (darkest) to 1 (brightest), by the sum of its intervals. */
export function brightness(mode: Mode): number {
  const sum = (m: readonly number[]) => m.reduce((a, b) => a + b, 0);
  const darkest = sum(MODES.locrian);
  const brightest = sum(MODES.lydian);
  return (sum(MODES[mode]) - darkest) / (brightest - darkest);
}

/**
 * The mode for a mood (0 dark, 1 bright) from those a family allows, by brightness. A family that allows only
 * dorian and aeolian moves between just those two.
 */
export function modeForMood(mood: number, allowed: readonly Mode[]): Mode {
  return allowed.reduce((best, m) => (Math.abs(brightness(m) - mood) < Math.abs(brightness(best) - mood) ? m : best));
}

export class Scale {
  readonly steps: readonly number[];

  constructor(
    readonly tonic: number,
    readonly mode: Mode,
  ) {
    this.steps = MODES[mode];
  }

  /** Pitch class of a scale degree (0-based; may be negative or beyond 6). */
  degreePc(degree: number): number {
    const n = this.steps.length;
    const octave = Math.floor(degree / n);
    return pc(this.tonic + this.steps[degree - octave * n]! + 12 * octave);
  }

  /** MIDI note of a scale degree, counting degree 0 as the tonic in the octave starting at `octaveRoot`. */
  degreeMidi(degree: number, octaveRoot: number): number {
    const n = this.steps.length;
    const octave = Math.floor(degree / n);
    return octaveRoot + this.steps[degree - octave * n]! + 12 * octave;
  }

  contains(midiOrPc: number): boolean {
    return this.steps.includes(pc(midiOrPc - this.tonic));
  }

  /** The scale degree of a pitch, or −1 if it isn't in the scale. */
  degreeOf(midiOrPc: number): number {
    return this.steps.indexOf(pc(midiOrPc - this.tonic));
  }
}
