// The step 0.3 sound proof: an 8-bar house loop written by hand (the composer comes in Phase 1).
// A minor, 122 BPM, i–VI–III–VII (Am, F, C, G): melancholy over a dance beat.
// Bars 1–2: kick, hats, shaker, bass. Bars 3–4: + clap and electric piano. Bars 5–8: + pad, hook, congas, open hats.

export type Part = 'kick' | 'clap' | 'hat' | 'shaker' | 'conga' | 'bass' | 'keys' | 'pad' | 'hook';

export interface LoopEvent {
  /** Bar from 0. */
  bar: number;
  /** 16th step within the bar, 0–15. */
  step: number;
  part: Part;
  pitch: number;
  velocity: number;
  /** Length in 16th steps. */
  length: number;
}

export const BPM = 122;
export const BARS = 8;
/** Off-beat 16ths are pushed late by this share of a 16th: light house swing. */
export const SWING = 0.08;

const CHORDS = [
  { root: 33, keys: [60, 64, 67, 71] }, // Am9: C E G B over A
  { root: 29, keys: [57, 60, 64, 67] }, // Fmaj9: A C E G over F
  { root: 36, keys: [55, 60, 62, 64] }, // Cadd9: G C D E over C
  { root: 31, keys: [55, 59, 62, 64] }, // G6: G B D E
];

// Two-bar hook, then the same with a resolving ending (repetition with one thing changed).
const HOOK_A: [number, number, number][] = [
  [0, 76, 3], [3, 74, 2], [5, 72, 3], [8, 69, 4], [12, 72, 2], [14, 74, 2],
  [16, 76, 3], [19, 79, 3], [22, 76, 2], [24, 74, 8],
];
const HOOK_B: [number, number, number][] = [
  [0, 76, 3], [3, 74, 2], [5, 72, 3], [8, 69, 4], [12, 72, 2], [14, 74, 2],
  [16, 76, 3], [19, 74, 3], [22, 72, 2], [24, 69, 8],
];

export function proofLoop(): LoopEvent[] {
  const ev: LoopEvent[] = [];
  const add = (bar: number, step: number, part: Part, pitch: number, velocity: number, length = 1) =>
    ev.push({ bar, step, part, pitch, velocity, length });

  for (let bar = 0; bar < BARS; bar++) {
    const chord = CHORDS[bar % 4]!;
    const full = bar >= 4;

    for (const step of [0, 4, 8, 12]) add(bar, step, 'kick', 36, 1);
    if (bar >= 2) for (const step of [4, 12]) add(bar, step, 'clap', 39, 0.9);

    for (let step = 0; step < 16; step++) {
      const offbeat = step % 4 === 2;
      if (full && offbeat) add(bar, step, 'hat', 46, 0.75);
      else add(bar, step, 'hat', 42, offbeat ? 0.85 : step % 2 ? 0.45 : 0.6);
      add(bar, step, 'shaker', 70, step % 4 === 0 ? 0.35 : step % 2 ? 0.55 : 0.45);
    }

    if (full) {
      for (const [step, pitch, vel] of [
        [3, 64, 0.7], [6, 57, 0.8], [10, 64, 0.6], [11, 64, 0.5], [14, 57, 0.75],
      ] as const) add(bar, step, 'conga', pitch, vel);
    }

    // Off-beat house bass with an octave lift.
    for (const [step, octave, vel] of [
      [2, 0, 0.95], [6, 0, 0.9], [10, 12, 0.85], [14, 0, 0.9],
    ] as const) add(bar, step, 'bass', chord.root + octave, vel, 1.6);
    if (bar % 2 === 1) add(bar, 15, 'bass', chord.root + 12, 0.7, 0.8);

    if (bar >= 2) {
      for (const [step, length, vel] of [
        [0, 3, 0.8], [3, 3, 0.65], [6, 4, 0.75], [12, 2, 0.6], [14, 2, 0.7],
      ] as const) {
        for (const pitch of chord.keys) add(bar, step, 'keys', pitch, vel, length);
      }
    }

    if (full) {
      for (const pitch of [chord.root + 24, ...chord.keys.slice(1)]) add(bar, 0, 'pad', pitch, 0.7, 16);
    }
  }

  for (let bar = 4; bar < BARS; bar += 2) {
    for (const [pos, pitch, length] of bar === 6 ? HOOK_B : HOOK_A) {
      add(bar + Math.floor(pos / 16), pos % 16, 'hook', pitch, 0.8, length);
    }
  }
  return ev;
}

/** Seconds from the loop start to an event, with swing applied to off-beat 16ths. */
export function eventTime(e: { bar: number; step: number }): number {
  const sixteenth = 60 / BPM / 4;
  return (e.bar * 16 + e.step + (e.step % 2 ? SWING : 0)) * sixteenth;
}

export const LOOP_SECONDS = (BARS * 16 * 60) / BPM / 4;
