// The rhythm guitarist a piece has (the guitar plan, 22 Nov: "several types of rhythm guitar"): a style's guitar part
// can be played more than one way, as different bands in a genre play it. Country strums, picks boom-chick or Travis-
// style; pub folk has a banjo driving the reel, rolling, or a ukulele; the beat groups jangle or pick out the chord;
// Britpop takes metal's tight palm-muted 8ths some of the time (the author: metal's rhythm "could feed back into the
// other guitar bands"). Chosen by the piece's seed, so the composer and the sound agree on it.

import { makeRng } from '../core/rng.ts';
import type { Amp } from '../sound/instruments/guitar.ts';
import type { ChordPlaying, Family } from './types.ts';

export interface Rhythm {
  playing: ChordPlaying;
  amp?: Amp;
}

/** Each style's rhythm guitarists and how often each plays (the style's own is not listed: it has what's left). */
export const RHYTHMS: Record<string, { playing: ChordPlaying; amp: Amp; share: number }[]> = {
  // (16 Dec, the author: "At one point it had more interest when it was more fingerpicking": the picked parts 45% -> 60%, the strum 20% -> 10%.)
  country: [
    { playing: 'boomchick', amp: 'acoustic', share: 0.3 },
    { playing: 'travis', amp: 'acoustic', share: 0.38 },
    // Three-string arpeggios (24 Nov).
    { playing: 'three', amp: 'acoustic', share: 0.22 },
  ],
  reggae: [{ playing: 'skank', amp: 'clean', share: 1 }],
  'irish-jig': [{ playing: 'roll', amp: 'banjo', share: 0.25 }],
  'french-chanson': [{ playing: 'arpeggio', amp: 'nylon', share: 0.45 }],
  chanson: [{ playing: 'arpeggio', amp: 'nylon', share: 0.35 }],
  'british-beat': [{ playing: 'arpeggio', amp: 'jangle', share: 0.2 }],
  britpop: [{ playing: 'tight', amp: 'crunch', share: 0.35 }],
  grunge: [{ playing: 'tight', amp: 'crunch', share: 0.2 }],
};

/** The rhythm guitarist of a piece in a style (its own playing and amp without a seed). */
export function rhythmFor(f: Family, seed?: number): Rhythm {
  const own: Rhythm = { playing: f.playing.chords, ...(f.palette.amp ? { amp: f.palette.amp } : {}) };
  const others = RHYTHMS[f.id];
  if (seed === undefined || !others) return own;
  let x = makeRng(seed, 'rhythm-guitar').next();
  for (const r of others) if ((x -= r.share) < 0) return { playing: r.playing, amp: r.amp };
  return own;
}
