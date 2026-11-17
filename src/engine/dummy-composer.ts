// A stand-in composer for step 0.5: it does the kind and amount of work the real composer will (candidate search,
// voice-leading, order-map humanising, scoring) so its speed can be measured before the real one exists.
// Pure and deterministic: the same seed and bar always give the same events.

import { makeOrderField } from '../core/order.ts';
import { makeRng } from '../core/rng.ts';
import { PPQ } from '../core/time.ts';

export interface ComposedEvent {
  tick: number;
  player: string;
  pitch: number;
  velocity: number;
  /** Duration in ticks. */
  length: number;
  /** Timing deviation, ticks. */
  offset: number;
}

const BAR = 4 * PPQ;
const STEP = PPQ / 4;
const CHORDS = [
  [57, 60, 64, 67],
  [53, 57, 60, 64],
  [55, 60, 64, 67],
  [55, 59, 62, 67],
];
const SCALE = [57, 59, 60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81];

/** All voicings of a chord within an octave range: each tone moved up or down an octave. */
function voicings(chord: number[]): number[][] {
  const out: number[][] = [];
  for (let mask = 0; mask < 3 ** chord.length; mask++) {
    let m = mask;
    const v = chord.map((p) => {
      const shift = (m % 3) - 1;
      m = Math.floor(m / 3);
      return p + shift * 12;
    });
    const sorted = [...v].sort((a, b) => a - b);
    if (sorted[sorted.length - 1]! - sorted[0]! <= 14 && sorted[0]! >= 52) out.push(sorted);
  }
  return out;
}

function movement(a: number[], b: number[]): number {
  return a.reduce((sum, p, i) => sum + Math.abs(p - (b[i] ?? p)), 0);
}

/** Score a candidate motif: stepwise motion, a clear peak, a return, and an in-range span. */
function scoreMotif(m: number[]): number {
  let steps = 0;
  let leaps = 0;
  for (let i = 1; i < m.length; i++) {
    const d = Math.abs(m[i]! - m[i - 1]!);
    if (d <= 2) steps++;
    else if (d > 7) leaps++;
  }
  const peak = m.indexOf(Math.max(...m));
  const span = Math.max(...m) - Math.min(...m);
  return steps * 2 - leaps * 3 + (peak > 0 && peak < m.length - 1 ? 3 : 0) + (span >= 5 && span <= 12 ? 4 : 0) - Math.abs(m[0]! - m[m.length - 1]!) * 0.3;
}

export function composeBar(seed: number, bar: number, previousVoicing: number[] | null = null): { events: ComposedEvent[]; voicing: number[] } {
  const rng = makeRng(seed, `bar/${bar}`);
  const field = makeOrderField({ low: 0.5, high: 1, bars: 2, seed });
  const events: ComposedEvent[] = [];
  const base = bar * BAR;
  const humanise = (tick: number, player: number, ms: number) => Math.round(field.drift(tick, player) * (1 - field.at(tick, player)) * ms * (PPQ / 500));

  // Drums: four voices on 16 steps, each humanised by the order field.
  for (let step = 0; step < 16; step++) {
    const tick = base + step * STEP;
    const voices: [string, number, number][] = [['kick', 36, step % 4 === 0 ? 1 : 0], ['clap', 39, step % 8 === 4 ? 0.9 : 0], ['hat', 42, 0.6], ['shaker', 70, 0.4]];
    voices.forEach(([player, pitch, v], i) => {
      if (v === 0 && !(player === 'kick' && rng.chance(0.03))) return;
      const vel = Math.max(0.1, Math.min(1, (v || 0.5) * (1 + 0.2 * field.drift(tick, i, 'velocity'))));
      events.push({ tick, player, pitch, velocity: vel, length: STEP, offset: humanise(tick, i, 8) });
    });
  }

  // Bass: 16 candidate patterns, scored for syncopation and against clashing with the kick.
  const chord = CHORDS[bar % 4]!;
  let bestBass: number[] = [];
  let bestBassScore = -Infinity;
  for (let c = 0; c < 16; c++) {
    const pattern = Array.from({ length: 16 }, (_, s) => (rng.chance(s % 4 === 2 ? 0.8 : 0.15) ? s : -1)).filter((s) => s >= 0);
    const syncopation = pattern.filter((s) => s % 2 === 1 || s % 4 === 2).length;
    const clash = pattern.filter((s) => s % 4 === 0).length;
    const score = syncopation * 1.5 - clash * 2 - Math.abs(pattern.length - 5);
    if (score > bestBassScore) {
      bestBassScore = score;
      bestBass = pattern;
    }
  }
  for (const s of bestBass) events.push({ tick: base + s * STEP, player: 'bass', pitch: chord[0]! - 24, velocity: 0.9, length: STEP * 1.5, offset: humanise(base + s * STEP, 5, 5) });

  // Chords: the voicing that moves least from the previous one.
  const options = voicings(chord);
  const voicing = previousVoicing ? options.reduce((best, v) => (movement(v, previousVoicing) < movement(best, previousVoicing) ? v : best)) : options[0]!;
  for (const s of [0, 3, 6, 12, 14]) {
    for (const p of voicing) events.push({ tick: base + s * STEP, player: 'chords', pitch: p, velocity: 0.7, length: STEP * 2, offset: humanise(base + s * STEP, 6, 12) });
  }

  // Hook: 64 candidate eight-note motifs from the scale, the best by score.
  let bestMotif: number[] = [];
  let bestMotifScore = -Infinity;
  for (let c = 0; c < 64; c++) {
    let i = rng.int(4, 10);
    const motif = Array.from({ length: 8 }, () => {
      i = Math.max(0, Math.min(SCALE.length - 1, i + rng.pick([-2, -1, -1, 0, 1, 1, 2, 3])));
      return SCALE[i]!;
    });
    const score = scoreMotif(motif);
    if (score > bestMotifScore) {
      bestMotifScore = score;
      bestMotif = motif;
    }
  }
  bestMotif.forEach((p, k) => events.push({ tick: base + k * 2 * STEP, player: 'hook', pitch: p, velocity: 0.8, length: STEP * 2, offset: humanise(base + k * 2 * STEP, 7, 8) }));

  // Texture: an occasional riser or one-shot.
  if (bar % 4 === 3) events.push({ tick: base, player: 'texture', pitch: 60, velocity: 0.5, length: BAR, offset: 0 });

  return { events: events.sort((a, b) => a.tick - b.tick), voicing };
}
