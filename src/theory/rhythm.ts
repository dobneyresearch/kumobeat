// Rhythm on a 16-step grid: patterns, swing, syncopation, and the grammars of the Phase 1 families.

import type { Rng } from '../core/rng.ts';
import { PPQ } from '../core/time.ts';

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

/**
 * The swing for a note at a tick, in 16ths: off-beat 16ths are delayed, and so are 32nds rounded onto them (as
 * before); notes off the 32nd grid (triplet rolls) are left where they are, already off the grid.
 */
export function swingAt(tick: number, amount: number, eighths = false): number {
  const step = PPQ / 4;
  // Swung eighths: the off-beat 8th is delayed by a share of an 8th (two 16ths); 0.33 lands it on the triplet.
  if (eighths) return tick % (2 * step) === 0 && (tick / (2 * step)) % 2 === 1 ? amount * 2 : 0;
  if (tick % (step / 2) !== 0) return 0;
  return Math.round(tick / step) % 2 === 1 ? amount : 0;
}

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

  // ---- Added 18 Nov: garage, breakbeat (drum & bass), trap, amapiano, dembow ----

  /** UK garage two-step: the downbeat and a kick that skips past beat 3, varied in pairs of bars. */
  garageKick(rng: Rng, density: number): Pattern {
    const p = pattern('x.........x.....');
    const shape = rng.int(0, 3);
    if (shape === 1) p[7] = 0.6;
    else if (shape === 2) p[13] = 0.55;
    else if (shape === 3) {
      p[10] = 0;
      p[11] = 0.85;
    }
    if (density > 0.7 && rng.chance(0.4)) p[15] = 0.45;
    return p;
  },
  /** Snare on 2 and 4, a rimshot ghost now and then. */
  garageSnare(rng: Rng, density: number): Pattern {
    const p = pattern('....x.......x...');
    for (const s of [7, 15]) if (rng.chance(density * 0.4)) p[s] = 0.25;
    return p;
  },
  /** Shuffled 8ths, accented off the beat, filled with 16th ghosts as density rises. */
  garageHats(rng: Rng, density: number): Pattern {
    return Array.from({ length: 16 }, (_, i) =>
      i % 4 === 2 ? 0.8 : i % 2 === 0 ? 0.45 : density > 0.55 && rng.chance(density - 0.3) ? 0.25 : 0,
    );
  },
  /** Drum and bass two-step: kick on 1 and the and-of-3, now and then a second kick after it. */
  breakKick(rng: Rng, density: number): Pattern {
    const p = pattern('x.........x.....');
    if (rng.chance(0.35)) p[11] = 0.6;
    if (density > 0.65 && rng.chance(0.3)) p[2] = 0.5;
    return p;
  },
  /** Backbeat with ghost notes that give a breakbeat its roll. */
  breakSnare(rng: Rng, density: number): Pattern {
    const p = pattern('....x.......x...');
    for (const s of [7, 9, 14, 15]) if (rng.chance(density * 0.5)) p[s] = 0.18;
    return p;
  },
  /** Straight 8ths with 16ths as density rises. */
  breakHats(rng: Rng, density: number): Pattern {
    return Array.from({ length: 16 }, (_, i) => (i % 2 === 0 ? (i % 4 === 2 ? 0.7 : 0.5) : density > 0.6 && rng.chance(0.6) ? 0.3 : 0));
  },
  /** Trap: sparse, syncopated kicks under a half-time snare. */
  trapKick(rng: Rng, density: number): Pattern {
    const shapes = ['x......x..x.....', 'x..x......x.....', 'x.........xx....', 'x.....x.......x.', 'x..........x..x.'];
    const p = pattern(rng.pick(shapes));
    if (density > 0.7 && rng.chance(0.4)) p[13] = 0.6;
    return p;
  },
  /** Half time: the clap on beat 3 only. */
  trapSnare(rng: Rng, density: number): Pattern {
    const p = pattern('........x.......');
    if (rng.chance(density * 0.3)) p[15] = 0.35;
    return p;
  },
  /** Steady 8ths (the rolls are added by the drummer, between the steps). */
  trapHats(): Pattern {
    return Array.from({ length: 16 }, (_, i) => (i % 2 === 0 ? (i % 4 === 0 ? 0.65 : 0.5) : 0));
  },
  /** Amapiano: a soft four on the floor, lighter on 2 and 4. */
  amapianoKick(): Pattern {
    return [0.9, 0, 0, 0, 0.6, 0, 0, 0, 0.8, 0, 0, 0, 0.6, 0, 0, 0];
  },
  /** A light clap on 2 and 4. */
  amapianoSnare(): Pattern {
    return pattern('....o.......o...');
  },
  /** Open-ish hats off the beat, sparse: the shaker does the rest. */
  amapianoHats(rng: Rng, density: number): Pattern {
    return Array.from({ length: 16 }, (_, i) => (i % 4 === 2 ? 0.6 : density > 0.65 && i % 4 === 3 && rng.chance(0.3) ? 0.25 : 0));
  },
  /** Dembow: four on the floor under the snare's 3+3+2. */
  dembowKick(): Pattern {
    return pattern('x...');
  },
  /** The dembow: boom-ch-boom-chick, the snare on the 4th and 7th 16ths of each half bar. */
  dembowSnare(rng: Rng, density: number): Pattern {
    const p = pattern('...x..x....x..x.');
    if (density > 0.65 && rng.chance(0.3)) p[15] = 0.4;
    return p;
  },
  /** 8ths, with 16ths as density rises. */
  dembowHats(rng: Rng, density: number): Pattern {
    return Array.from({ length: 16 }, (_, i) => (i % 2 === 0 ? 0.55 : density > 0.6 && rng.chance(0.5) ? 0.3 : 0));
  },

  // ---- Added 18 Nov: bossa nova, café jazz, ska ----

  /** Bossa nova: the surdo-like kick on each 2/4 beat with its pickup ("1 . . a 2"), soft. Each bar is two 2/4 bars. */
  bossaKick(): Pattern {
    return [0.45, 0, 0, 0.25, 0.42, 0, 0, 0.22, 0.45, 0, 0, 0.25, 0.42, 0, 0, 0.22];
  },
  /** The bossa clave, played as a side stick: 3 then 2 across the bar. */
  bossaClave(): Pattern {
    return pattern('x..x..x...x..x..', 0.6, 0.55);
  },
  /** Soft 8ths, with 16ths in between as density rises (the brush or shaker). */
  bossaHats(rng: Rng, density: number): Pattern {
    return Array.from({ length: 16 }, (_, i) => (i % 2 === 0 ? (i % 4 === 0 ? 0.7 : 0.6) : density > 0.5 && rng.chance(density) ? 0.35 : 0));
  },
  /** Jazz: the kick feathered on every beat, barely heard, with a "bomb" now and then. */
  jazzKick(rng: Rng, density: number): Pattern {
    const p = pattern('x...', 0.22, 0.22);
    if (rng.chance(0.2 + 0.3 * density)) p[rng.pick([6, 10, 14])] = 0.45;
    return p;
  },
  /** Brushes comping: a few soft hits on off-beats, different every bar. */
  jazzSnare(rng: Rng, density: number): Pattern {
    const p: Pattern = new Array(16).fill(0);
    const hits = 1 + Math.round(density * 3);
    for (let i = 0; i < hits; i++) p[rng.pick([2, 6, 10, 14, 7, 15])] = 0.3 + 0.2 * rng.next();
    return p;
  },
  /** The ride: "ding, ding-a ding, ding-a", the skip on the swung 8th before beats 2 and 4. */
  jazzRide(rng: Rng, density: number): Pattern {
    const p = [1, 0, 0, 0, 0.9, 0, 0.7, 0, 1, 0, 0, 0, 0.9, 0, 0.7, 0];
    if (density > 0.6 && rng.chance(0.3)) p[2] = 0.55;
    return p;
  },
  /** Ska: kick on 1 and 3. */
  skaKick(rng: Rng, density: number): Pattern {
    const p = pattern('x.......x.......');
    if (density > 0.7 && rng.chance(0.3)) p[14] = 0.5;
    return p;
  },
  /** Snare (rimshot) on 2 and 4, with a ghost before 4 as density rises. */
  skaSnare(rng: Rng, density: number): Pattern {
    const p = pattern('....x.......x...');
    if (rng.chance(density * 0.4)) p[10] = 0.25;
    return p;
  },
  // ---- Added 19 Nov: the guitar bands (British beat, grunge, metal) ----

  /** Rock: kick on 1 and 3 with the "and" of 3; more pushes as it gets denser. */
  rockKick(rng: Rng, density: number): Pattern {
    const p = pattern('x.......x.x.....', 0.95, 0.85);
    if (density > 0.55 && rng.chance(0.5)) p[rng.pick([6, 14])] = 0.7;
    if (density > 0.75 && rng.chance(0.4)) p[3] = 0.6;
    return p;
  },
  /** The backbeat on 2 and 4, hard; a ghost before 4 now and then. */
  /** The one drop (reggae, 20 Nov): the kick on three only, with the rimshot; nothing on the one. */
  oneDropKick(rng: Rng, density: number): Pattern {
    const p = pattern('........x.......');
    if (density > 0.7 && rng.chance(0.25)) p[14] = 0.45;
    return p;
  },
  /** The one drop's rimshot, with the kick on three. */
  oneDropSnare(rng: Rng, density: number): Pattern {
    const p = pattern('........x.......');
    if (rng.chance(density * 0.3)) p[rng.pick([6, 14])] = 0.3;
    return p;
  },
  /** The train beat (country, 20 Nov): brushed 16ths on the snare, the backbeat on two and four, ghosts between. */
  trainSnare(rng: Rng, density: number): Pattern {
    return Array.from({ length: 16 }, (_, i) => (i % 8 === 4 ? 0.85 : i % 2 === 0 ? 0.35 + 0.05 * rng.next() : density > 0.4 ? 0.22 + 0.06 * rng.next() : 0));
  },
  rockSnare(rng: Rng, density: number): Pattern {
    const p = pattern('....x.......x...', 1, 1);
    if (rng.chance(0.15 + 0.3 * density)) p[rng.pick([7, 15])] = 0.25;
    return p;
  },
  /** 8th hats, the beats leaning in. */
  rockHats(): Pattern {
    return Array.from({ length: 16 }, (_, i) => (i % 4 === 0 ? 0.8 : i % 2 === 0 ? 0.6 : 0));
  },
  /** Metal: the double kick, 16ths when it's driving, 8ths otherwise. */
  metalKick(rng: Rng, density: number): Pattern {
    if (density > 0.6) {
      const p: Pattern = Array.from({ length: 16 }, (_, i) => (i % 2 === 0 ? 0.9 : 0.75));
      // The double kick breaks off for a beat now and then, to let a stop hit.
      if (rng.chance(0.35)) p.fill(0, 12).splice(12, 4, 0.95, 0, 0, 0);
      return p;
    }
    const p = pattern('x.x.....x.x.....', 0.95, 0.85);
    if (rng.chance(0.4)) p[rng.pick([5, 13])] = 0.75;
    return p;
  },
  /** Metal's snare on 2 and 4. */
  metalSnare(rng: Rng, density: number): Pattern {
    const p = pattern('....x.......x...', 1, 1);
    // A flam-like double before the backbeat, or a snare on the last 16th, as it drives.
    if (rng.chance(0.2 + 0.3 * density)) p[rng.pick([11, 15, 14])] = 0.55;
    return p;
  },
  /** On the ride (the bell on the beats) or hats in quarters, 8ths when denser. */
  metalHats(rng: Rng, density: number): Pattern {
    return Array.from({ length: 16 }, (_, i) => (i % 4 === 0 ? 0.85 : i % 2 === 0 && density > 0.45 ? 0.55 : 0));
  },
  // ---- Added 19 Nov: Motown, soul and funk ----

  /** Motown: the kick on every beat for the dance floor, with a pickup into three or the next bar now and then. */
  motownKick(rng: Rng, density: number): Pattern {
    const p = pattern('x...x...x...x...', 0.9, 0.72);
    if (density > 0.5 && rng.chance(0.4)) p[rng.pick([7, 10, 15])] = 0.55;
    return p;
  },
  /** The Motown snare: on every beat (two and four hard), and the funk drummer's ghost notes around it. */
  motownSnare(rng: Rng, density: number): Pattern {
    const p: Pattern = [0.5, 0, 0, 0, 1, 0, 0, 0, 0.5, 0, 0, 0, 1, 0, 0, 0];
    for (const s of [3, 7, 11, 14, 15]) if (rng.chance(0.1 + 0.3 * density)) p[s] = 0.2 + 0.08 * rng.next();
    return p;
  },
  /** Funk: the one hit hard, then the kick dances round the snare: a different place each bar. */
  funkKick(rng: Rng, density: number): Pattern {
    const p: Pattern = new Array(16).fill(0);
    p[0] = 1;
    for (const s of rng.pick([[6, 10], [3, 10], [6, 9, 14], [7, 10, 15], [3, 6, 11]])) p[s] = 0.8;
    if (density > 0.6 && rng.chance(0.4)) p[rng.pick([13, 14])] = 0.6;
    return p;
  },
  /** The backbeat with ghost notes on the 16ths around it: the funk drummer's left hand. */
  funkSnare(rng: Rng, density: number): Pattern {
    const p = pattern('....x.......x...', 1, 1);
    for (const s of [1, 3, 6, 7, 9, 11, 14, 15]) if (rng.chance(0.15 + 0.35 * density)) p[s] = 0.22 + 0.08 * rng.next();
    return p;
  },
  /** 16th hats, accented on the 8ths. */
  funkHats(rng: Rng, density: number): Pattern {
    return Array.from({ length: 16 }, (_, i) => (i % 4 === 0 ? 0.8 : i % 2 === 0 ? 0.6 : density > 0.35 ? 0.35 + 0.1 * rng.next() : 0));
  },
  /**
   * The Wailers' kick (24 Nov, the author: "more of a beat and shuffle… no-one would dance to it"): the one drop when
   * it's quiet, rockers (one and three, the drop kept) as it builds, steppers (every beat) when it drives.
   */
  wailersKick(rng: Rng, density: number): Pattern {
    if (density < 0.45) return GRAMMARS.oneDropKick(rng, density);
    if (density < 0.62) {
      const p = pattern('x.......x.......', 0.85, 0.95);
      if (rng.chance(0.3)) p[rng.pick([6, 14])] = 0.5;
      return p;
    }
    const p = pattern('x...x...x...x...', 0.9, 0.8);
    if (rng.chance(0.25)) p[15] = 0.5;
    return p;
  },
  /** The rimshot on three, ghost rims round it, a flam into the next bar at a phrase's end. */
  wailersSnare(rng: Rng, density: number): Pattern {
    const p = pattern('........x.......');
    for (const s of [3, 6, 11, 14]) if (rng.chance(0.08 + 0.3 * density)) p[s] = 0.22 + 0.08 * rng.next();
    if (rng.chance(0.12)) { p[13] = 0.5; p[14] = 0.6; p[15] = 0.75; }
    return p;
  },
  /** Shuffled 16ths on the hats, the off-beat 8ths leaning in with the skank. */
  wailersHats(rng: Rng, density: number): Pattern {
    return Array.from({ length: 16 }, (_, i) => (i % 4 === 2 ? 0.75 : i % 4 === 0 ? 0.45 : density > 0.35 ? 0.2 + 0.1 * rng.next() : 0));
  },
  /**
   * The Wall of Sound beat (24 Nov, the producers: Spector's records): boom, ba-boom on one, the "and" of two and
   * three; in the chorus the kick on every beat under it.
   */
  wallKick(_rng: Rng, density: number): Pattern {
    return density > 0.65 ? pattern('x.....x.x...x...', 0.95, 0.85) : pattern('x.....x.x.......', 0.95, 0.85);
  },
  /** The crack on four alone in the verse (held back); two and four in the chorus, hard. */
  wallSnare(_rng: Rng, density: number): Pattern {
    return density > 0.65 ? pattern('....x.......x...', 1, 1) : pattern('............x...', 1, 1);
  },
  /**
   * The crescendo's ostinato (24 Nov, the author's classical idea: the Boléro build, in its spirit): one figure on
   * the snare, the same in every bar of the piece, from a whisper to full (its level follows the section's density).
   */
  ostinatoSnare(_rng: Rng, density: number): Pattern {
    const v = 0.2 + 0.75 * density;
    return pattern('X..xxx.xX..xxx.x').map((x) => (x ? v * (x > 0.9 ? 1 : 0.8) : 0));
  },
  /** A timpani-like low kick on the one once it's loud, and on three at full. */
  ostinatoKick(_rng: Rng, density: number): Pattern {
    return density > 0.8 ? pattern('x.......x.......', 0.9, 0.8) : density > 0.6 ? pattern('x...............', 0.7) : new Array(16).fill(0);
  },
  /** No hats. */
  noHats(): Pattern {
    return new Array(16).fill(0);
  },
  /**
   * The anthem's stomp (24 Nov, the author: We Will Rock You, Rock and Roll Part 2): boom-boom on one and its "and",
   * on three and its "and", in the verses; the kick on every beat, the glam stomp, once it drives.
   */
  anthemKick(_rng: Rng, density: number): Pattern {
    return density >= 0.6 ? pattern('X...x...X...x...', 1, 0.9) : pattern('X.x.....X.x.....', 1, 0.85);
  },
  /** The clap-crack on two and four, every bar, hard: the crowd's hands. */
  anthemSnare(): Pattern {
    return pattern('....X.......X...', 1, 1);
  },
  /** Hats on every 8th, the off-beats leaning in with the skank. */
  skaHats(): Pattern {
    return Array.from({ length: 16 }, (_, i) => (i % 4 === 2 ? 0.7 : i % 2 === 0 ? 0.4 : 0));
  },
} as const;
