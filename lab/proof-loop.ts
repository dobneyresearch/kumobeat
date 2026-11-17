// The step 0.3 sound proof: an 8-bar loop written by hand (the composer comes in Phase 1), with variants for
// listening tests. A minor, 122 BPM.
// Bars 1–2: kick, hats, shaker, bass. Bars 3–4: + clap and keys. Bars 5–8: + pad, hook, congas, open hats.

import { makeOrderField } from '../src/core/order.ts';
import { makeRng } from '../src/core/rng.ts';
import { PPQ } from '../src/core/time.ts';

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
  /** Timing deviation from the grid, seconds (the groove). */
  offset?: number;
  /** Pitch deviation, cents (analogue drift). */
  detune?: number;
}

export interface LoopOptions {
  /** simple: Am–F–C–G. rich: Am9–Dm9–Fmaj9–E7♭9, a minor cadence with a pull back home. */
  harmony: 'simple' | 'rich';
  /** stabs: block chords. riff: a syncopated broken-chord piano riff. */
  keys: 'stabs' | 'riff';
  /** 0: everything on the grid. 1: the order map loosens timing and dynamics. */
  groove: number;
  /** Per-note pitch drift in cents (0 for none). */
  drift: number;
}

export const DEFAULT_OPTIONS: LoopOptions = { harmony: 'simple', keys: 'stabs', groove: 0, drift: 0 };

export const BPM = 122;
export const BARS = 8;
/** Off-beat 16ths are pushed late by this share of a 16th: light house swing. */
export const SWING = 0.08;

interface Chord {
  root: number;
  keys: number[];
}

const HARMONY: Record<LoopOptions['harmony'], Chord[]> = {
  simple: [
    { root: 33, keys: [60, 64, 67, 71] }, // Am9: C E G B over A
    { root: 29, keys: [57, 60, 64, 67] }, // Fmaj9: A C E G over F
    { root: 36, keys: [55, 60, 62, 64] }, // Cadd9: G C D E over C
    { root: 31, keys: [55, 59, 62, 64] }, // G6: G B D E
  ],
  rich: [
    { root: 33, keys: [60, 64, 67, 71] }, // Am9: C E G B over A
    { root: 38, keys: [60, 64, 65, 69] }, // Dm9: C E F A over D
    { root: 29, keys: [60, 64, 67, 69] }, // Fmaj9 (♯11 colour from the hook): C E G A over F
    { root: 28, keys: [59, 62, 65, 68] }, // E7♭9: B D F G♯ over E, pulling back to A minor
  ],
};

type Phrase = [number, number, number][];
// Two-bar hook phrases as [16th position, pitch, length]: a call, then the same with a changed ending.
const HOOK: Record<LoopOptions['harmony'], [Phrase, Phrase]> = {
  simple: [
    [[0, 76, 3], [3, 74, 2], [5, 72, 3], [8, 69, 4], [12, 72, 2], [14, 74, 2], [16, 76, 3], [19, 79, 3], [22, 76, 2], [24, 74, 8]],
    [[0, 76, 3], [3, 74, 2], [5, 72, 3], [8, 69, 4], [12, 72, 2], [14, 74, 2], [16, 76, 3], [19, 74, 3], [22, 72, 2], [24, 69, 8]],
  ],
  rich: [
    [[0, 76, 3], [3, 74, 2], [5, 72, 3], [8, 69, 4], [12, 72, 2], [14, 74, 2], [16, 77, 3], [19, 76, 3], [22, 74, 2], [24, 72, 8]],
    [[0, 76, 3], [3, 74, 2], [5, 72, 3], [8, 69, 4], [12, 72, 2], [14, 71, 2], [16, 71, 3], [19, 74, 3], [22, 71, 2], [24, 68, 8]],
  ],
};

// Broken-chord riff: [16th step, chord-tone index, length, velocity].
const RIFF: [number, number, number, number][] = [
  [0, 0, 2, 0.85], [2, 2, 1, 0.6], [3, 1, 2, 0.75], [6, 3, 2, 0.8], [8, 0, 1, 0.6],
  [10, 2, 1, 0.7], [11, 1, 2, 0.7], [14, 3, 2, 0.75],
];

/** How far each part may move off the grid, in ms, at order 0; and how much its dynamics breathe. */
const LOOSENESS: Record<Part, { ms: number; lag: number; dyn: number }> = {
  kick: { ms: 0, lag: 0, dyn: 0.05 }, // The anchor stays exact.
  clap: { ms: 4, lag: 2, dyn: 0.12 },
  hat: { ms: 9, lag: 0, dyn: 0.3 },
  shaker: { ms: 12, lag: 3, dyn: 0.35 },
  conga: { ms: 12, lag: 2, dyn: 0.3 },
  bass: { ms: 6, lag: 0, dyn: 0.15 },
  keys: { ms: 14, lag: 6, dyn: 0.25 }, // Keys sit slightly behind the beat.
  pad: { ms: 0, lag: 0, dyn: 0 },
  hook: { ms: 10, lag: 3, dyn: 0.2 },
};
const PLAYER_INDEX: Record<Part, number> = { kick: 0, clap: 1, hat: 2, shaker: 3, conga: 4, bass: 5, keys: 6, pad: 7, hook: 8 };

export function proofLoop(options: Partial<LoopOptions> = {}): LoopEvent[] {
  const opt = { ...DEFAULT_OPTIONS, ...options };
  const chords = HARMONY[opt.harmony];
  const [hookA, hookB] = HOOK[opt.harmony];
  const ev: LoopEvent[] = [];
  const add = (bar: number, step: number, part: Part, pitch: number, velocity: number, length = 1) =>
    ev.push({ bar, step, part, pitch, velocity, length });

  for (let bar = 0; bar < BARS; bar++) {
    const chord = chords[bar % 4]!;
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

    // Off-beat house bass with an octave lift; softer in the bare opening bars.
    const bassLevel = bar < 2 ? 0.75 : 1;
    for (const [step, octave, vel] of [
      [2, 0, 0.95], [6, 0, 0.9], [10, 12, 0.85], [14, 0, 0.9],
    ] as const) add(bar, step, 'bass', chord.root + octave, vel * bassLevel, 1.6);
    if (bar % 2 === 1) add(bar, 15, 'bass', chord.root + 12, 0.7 * bassLevel, 0.8);

    if (bar >= 2) {
      if (opt.keys === 'stabs') {
        for (const [step, length, vel] of [
          [0, 3, 0.8], [3, 3, 0.65], [6, 4, 0.75], [12, 2, 0.6], [14, 2, 0.7],
        ] as const) {
          for (const pitch of chord.keys) add(bar, step, 'keys', pitch, vel, length);
        }
      } else {
        // A low chord tone held under the riff, then the riff itself.
        add(bar, 0, 'keys', chord.keys[0]! - 12, 0.6, 8);
        for (const [step, tone, length, vel] of RIFF) add(bar, step, 'keys', chord.keys[tone]!, vel, length);
      }
    }

    if (full) {
      for (const pitch of [chord.root + 24, ...chord.keys.slice(1)]) add(bar, 0, 'pad', pitch, 0.7, 16);
    }
  }

  for (let bar = 4; bar < BARS; bar += 2) {
    for (const [pos, pitch, length] of bar === 6 ? hookB : hookA) {
      add(bar + Math.floor(pos / 16), pos % 16, 'hook', pitch, 0.8, length);
    }
  }

  // The groove: the order map loosens timing and dynamics, smoothly across time and per player.
  if (opt.groove > 0) {
    const field = makeOrderField({ low: 1 - opt.groove * 0.75, high: 1, bars: 2, seed: 20261117 });
    for (const e of ev) {
      const tick = (e.bar * 16 + e.step) * (PPQ / 4);
      const p = PLAYER_INDEX[e.part];
      const loose = 1 - field.at(tick, p);
      const l = LOOSENESS[e.part];
      e.offset = (loose * l.ms * field.drift(tick, p, 'timing') + opt.groove * l.lag) / 1000;
      e.velocity = Math.max(0.05, Math.min(1, e.velocity * (1 + loose * l.dyn * field.drift(tick, p, 'velocity'))));
    }
  }

  // Analogue drift: each pitched note slightly off true, differently every time.
  if (opt.drift > 0) {
    const rng = makeRng(20261117, 'drift');
    for (const e of ev) {
      if (e.part === 'keys' || e.part === 'pad' || e.part === 'hook' || e.part === 'bass') e.detune = rng.gauss() * opt.drift;
    }
  }
  return ev;
}

/** Seconds from the loop start to an event, with swing and groove applied. */
export function eventTime(e: LoopEvent): number {
  const sixteenth = 60 / BPM / 4;
  return Math.max(0, (e.bar * 16 + e.step + (e.step % 2 ? SWING : 0)) * sixteenth + (e.offset ?? 0));
}

export const LOOP_SECONDS = (BARS * 16 * 60) / BPM / 4;
