// The taste model: learns what this listener enjoys from how they respond, and leans proposals towards it. It is
// visible (it says what it thinks in words) and clearable, and it stays in this browser.
//
// A piece is described by a few features a person would recognise: its style, tempo, mood, chords, tune instrument
// and how busy its tune is. Each response counts for or against the features of the piece it was given to: a
// keep, a recording or a like for; a quick skip against. The model is the average signal per feature value, shrunk
// towards zero until there is evidence, with newer responses counting more.

import { planSketch } from '../compose/plan.ts';
import type { Sketch } from '../compose/types.ts';
import { FAMILIES } from '../families/index.ts';
import { brightness } from '../theory/scales.ts';
import type { Response, ResponseKind } from './store.ts';

export type Feature = 'style' | 'tempo' | 'mood' | 'chords' | 'tune';

export interface Features {
  style: string;
  tempo: 'slow' | 'medium' | 'fast';
  mood: 'dark' | 'in between' | 'bright';
  chords: 'simple' | 'rich';
  tune: string;
}

/** How much each response says about the listener's taste. A skip early in a piece says more than one later. */
export function signal(r: Pick<Response, 'kind' | 'pieceBar'>): number {
  const weights: Partial<Record<ResponseKind, number>> = { keep: 2, record: 1.5, like: 1, stay: 0.5, again: 0.5, 'that-bit': 0.5 };
  if (r.kind === 'skip') return (r.pieceBar ?? 0) < 8 ? -1 : -0.3;
  return weights[r.kind] ?? 0;
}

export function featuresOf(sketch: Sketch, tune: string): Features {
  const mode = brightness(sketch.scale.mode);
  return {
    style: sketch.familyId,
    tempo: sketch.bpm < 100 ? 'slow' : sketch.bpm <= 126 ? 'medium' : 'fast',
    mood: mode < 0.4 ? 'dark' : mode > 0.7 ? 'bright' : 'in between',
    chords: sketch.progression.notes >= 5 ? 'rich' : 'simple',
    tune,
  };
}

const cache = new Map<string, Features>();

/** The features of the piece a response was given to (planned again from its seed, which is cheap and exact). */
export function featuresFor(r: Pick<Response, 'familyId' | 'seed' | 'steering'>): Features | null {
  const family = FAMILIES[r.familyId];
  if (!family) return null;
  const key = `${r.familyId}/${r.seed}/${r.steering.mood}/${r.steering.hook ?? ''}`;
  let f = cache.get(key);
  if (!f) {
    f = featuresOf(planSketch(family, r.seed, { mood: r.steering.mood }), r.steering.hook ?? family.palette.hook);
    cache.set(key, f);
  }
  return f;
}

export interface Taste {
  /** Learned leaning per feature value, about −1 (avoids) to 1 (loves). */
  leaning: Map<string, number>;
  /** How many responses with a signal it has learned from. */
  evidence: number;
}

const keyOf = (feature: Feature, value: string) => `${feature}:${value}`;

export function learn(responses: readonly Response[]): Taste {
  const sums = new Map<string, number>();
  const counts = new Map<string, number>();
  let evidence = 0;
  const n = responses.length;
  responses.forEach((r, i) => {
    const s = signal(r);
    if (!s) return;
    const f = featuresFor(r);
    if (!f) return;
    evidence++;
    // Newer responses count more: the last few dozen matter most.
    const recency = 0.985 ** (n - 1 - i);
    for (const [feature, value] of Object.entries(f) as [Feature, string][]) {
      const k = keyOf(feature, value);
      sums.set(k, (sums.get(k) ?? 0) + s * recency);
      counts.set(k, (counts.get(k) ?? 0) + recency);
    }
  });
  const leaning = new Map<string, number>();
  // Shrink towards zero: two pseudo-responses of no opinion, so one like doesn't decide everything.
  for (const [k, sum] of sums) leaning.set(k, Math.max(-1, Math.min(1, sum / ((counts.get(k) ?? 0) + 2))));
  return { leaning, evidence };
}

/** How much this taste likes a piece with these features (0 when nothing is known). */
export function appeal(taste: Taste, f: Features, ignore: Feature[] = []): number {
  let total = 0;
  for (const [feature, value] of Object.entries(f) as [Feature, string][]) {
    if (!ignore.includes(feature)) total += taste.leaning.get(keyOf(feature, value)) ?? 0;
  }
  return total;
}

const TUNES: Record<string, string> = {
  pluck: 'the soft pluck', vibes: 'vibraphone', kalimba: 'kalimba', marimba: 'marimba', piano: 'piano tunes', flute: 'flute',
  sax: 'tenor sax', horns: 'horns',
};

function phrase(feature: Feature, value: string): string {
  switch (feature) {
    case 'style':
      return FAMILIES[value]?.name ?? value;
    case 'tempo':
      return `${value} tempos`;
    case 'mood':
      return value === 'in between' ? 'moods between dark and bright' : `${value} moods`;
    case 'chords':
      return `${value} chords`;
    case 'tune':
      return TUNES[value] ?? value;
  }
}

const list = (items: string[]) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);

/** What the model thinks, in a sentence or two, or null until it has something to say. */
export function describe(taste: Taste): string | null {
  if (taste.evidence < 3) return null;
  const entries = [...taste.leaning.entries()].map(([k, v]) => {
    const [feature, value] = k.split(/:(.*)/s) as [Feature, string];
    return { feature, value, v };
  });
  const likes = entries.filter((e) => e.v >= 0.3).sort((a, b) => b.v - a.v).slice(0, 4);
  const dislikes = entries.filter((e) => e.v <= -0.3).sort((a, b) => a.v - b.v).slice(0, 3);
  if (!likes.length && !dislikes.length) return 'Still learning: nothing stands out yet.';
  const parts: string[] = [];
  if (likes.length) parts.push(`You lean towards ${list(likes.map((e) => phrase(e.feature, e.value)))}.`);
  if (dislikes.length) parts.push(`You tend to skip ${list(dislikes.map((e) => phrase(e.feature, e.value)))}.`);
  return parts.join(' ');
}
