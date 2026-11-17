// Rhythm on a 16-step grid: patterns, swing, syncopation, and the grammars of the Phase 1 families.

import type { Rng } from '../core/rng.ts';

/** A one-bar pattern: 16 velocities, 0 for a rest. */
export type Pattern = number[];

/** "x..x" style: x = 1, X = accent (1), o = ghost (0.3), . = rest. Shorter strings repeat to fill 16 steps. */
export function pattern(text: string, accent = 1, normal = 0.8, ghost = 0.3): Pattern {
  const steps = text.replace(/\s/g, '');
  return Array.from({ length: 16 }, (_, i) => {
    const c = steps[i % steps.length];
    return c === 'X' ? accent : c === 'x' ? normal : c === 'o' ? ghost : 0;
  });
}

/** Metrical weight of each 16th: downbeat strongest, then beat 3, beats 2 and 4, 8ths, then 16ths. */
export const METRIC_WEIGHT = [4, 0, 1, 0, 2, 0, 1, 0, 3, 0, 1, 0, 2, 0, 1, 0];

/**
 * Syncopation: how much a pattern stresses weak positions against strong rests that follow them
 * (after Longuet-Higgins and Lee): 0 for a pattern entirely on strong beats.
 */
export function syncopation(p: Pattern): number {
  let total = 0;
  for (let i = 0; i < 16; i++) {
    if (!p[i]) continue;
    // A note on a weak position followed by a rest on a stronger one.
    for (let j = i + 1; j < i + 16; j++) {
      const k = j % 16;
      if (p[k]) break;
      if (METRIC_WEIGHT[k]! > METRIC_WEIGHT[i]!) {
        total += METRIC_WEIGHT[k]! - METRIC_WEIGHT[i]!;
        break;
      }
    }
  }
  return total;
}

/**
 * Swing: off-beat 16ths are delayed by `amount` of a 16th (0 straight; about 0.33 is a triplet feel).
 * Returns the step position, in 16ths, where a step actually falls.
 */
export const swung = (step: number, amount: number) => step + (step % 2 === 1 ? amount : 0);

/** Pattern grammars for the Phase 1 families. Each takes a random stream and a density 0–1. */
export const GRAMMARS = {
  /** House kick: four on the floor; at high density an extra push before beat 1. */
  houseKick(rng: Rng, density: number): Pattern {
    const p = pattern('x...');
    if (density > 0.8 && rng.chance(0.3)) p[15] = 0.5;
    return p;
  },
  /** House hats: off-beat open-ish hats, filled in with 16ths as density rises. */
  houseHats(rng: Rng, density: number): Pattern {
    return Array.from({ length: 16 }, (_, i) =>
      i % 4 === 2 ? 0.85 : density > 0.5 && i % 2 === 0 ? 0.55 : density > 0.7 && rng.chance(density - 0.5) ? 0.4 : 0,
    );
  },
  /** Backbeat clap or snare on 2 and 4. */
  backbeat(): Pattern {
    return pattern('....x...');
  },
  /** Boom-bap kick: the downbeat and a syncopated answer, varied by the random stream. */
  boombapKick(rng: Rng, density: number): Pattern {
    const p = pattern('x.........x.....');
    const extras = [7, 3, 13, 14];
    for (const s of extras) if (rng.chance(density * 0.5)) p[s] = 0.7;
    return p;
  },
  /** Boom-bap snare: 2 and 4, with ghost notes as density rises. */
  boombapSnare(rng: Rng, density: number): Pattern {
    const p = pattern('....x.......x...');
    for (const s of [7, 9, 15]) if (rng.chance(density * 0.6)) p[s] = 0.15;
    return p;
  },
} as const;
