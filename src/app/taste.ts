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
import { hookFor } from './route.ts';
import type { Response, ResponseKind } from './store.ts';

export type Feature = 'style' | 'group' | 'tempo' | 'mood' | 'chords' | 'tune';

export interface Features {
  style: string;
  /** The style's group (Dance, Mellow, Guitar bands…): a liking for one style says something about its neighbours. */
  group: string;
  tempo: 'slow' | 'medium' | 'fast';
  mood: 'dark' | 'in between' | 'bright';
  chords: 'simple' | 'rich';
  tune: string;
}

/** How much each response says about the listener's taste. A skip early in a piece says more than one later. */
export function signal(r: Pick<Response, 'kind' | 'pieceBar' | 'dial' | 'stars' | 'share'>): number {
  const weights: Partial<Record<ResponseKind, number>> = {
    keep: 2, record: 1.5, like: 1, groove: 1, calm: 0.8, stay: 0.5, again: 0.5, 'that-bit': 0.5, samey: -0.7, wrong: -0.4, off: -0.5, ugh: -0.5,
  };
  if (r.kind === 'skip') return (r.pieceBar ?? 0) < 8 ? -1 : -0.3;
  // The dial: how far from neutral it sat over the piece. A dial left at neutral says nothing.
  if (r.kind === 'dial') return Math.abs(r.dial ?? 0) < 0.05 ? 0 : 1.5 * (r.dial ?? 0);
  // Stars are the listener's whole opinion of a track: three is neither way.
  if (r.kind === 'stars') return [0, -2, -1, 0, 1.2, 2.2][r.stars ?? 0] ?? 0;
  // Listened to its end: a little (they may only have been in the room). Left early is a skip's to say.
  if (r.kind === 'heard') return (r.share ?? 0) >= 0.9 ? 0.2 : 0;
  return weights[r.kind] ?? 0;
}

export function featuresOf(sketch: Sketch, tune: string): Features {
  const mode = brightness(sketch.scale.mode);
  return {
    style: sketch.familyId,
    group: FAMILIES[sketch.familyId]?.group ?? '',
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
    f = featuresOf(planSketch(family, r.seed, { mood: r.steering.mood }), r.steering.hook ?? hookFor(family, r.seed));
    cache.set(key, f);
  }
  return f;
}

export interface Taste {
  /** Learned leaning per feature value, about −1 (avoids) to 1 (loves). */
  leaning: Map<string, number>;
  /** Where in a piece the dial goes up or down: mean dial per kind of section, −1 to 1. */
  sections: Map<string, number>;
  /** Styles that got a Groove reaction, and how often. */
  moves: Map<string, number>;
  /** How many responses with a signal it has learned from. */
  evidence: number;
}

const keyOf = (feature: Feature, value: string) => `${feature}:${value}`;

export function learn(responses: readonly Response[]): Taste {
  const sums = new Map<string, number>();
  const counts = new Map<string, number>();
  let evidence = 0;
  const n = responses.length;
  const sectionSums = new Map<string, { sum: number; n: number }>();
  const moves = new Map<string, number>();
  for (const r of responses) {
    for (const [name, v] of Object.entries(r.bySection ?? {})) {
      const t = sectionSums.get(name) ?? { sum: 0, n: 0 };
      sectionSums.set(name, { sum: t.sum + v, n: t.n + 1 });
    }
    if (r.kind === 'groove') moves.set(r.familyId, (moves.get(r.familyId) ?? 0) + 1);
  }
  // (A track's stars changed: the last say.)
  const rated = new Map<string, number>();
  responses.forEach((r, i) => r.kind === 'stars' && rated.set(`${r.familyId}/${r.seed}`, i));
  responses.forEach((r, i) => {
    if (r.kind === 'stars' && rated.get(`${r.familyId}/${r.seed}`) !== i) return;
    const s = signal(r);
    if (!s) return;
    const f = featuresFor(r);
    if (!f) return;
    // (What it has to go on: what was said, not only what was sat through.)
    if (Math.abs(s) >= 0.3) evidence++;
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
  const sections = new Map<string, number>();
  for (const [name, t] of sectionSums) if (t.n >= 2) sections.set(name, t.sum / t.n);
  return { leaning, sections, moves, evidence };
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
  sax: 'tenor sax', horns: 'horns', clarinet: 'clarinet', violin: 'violin', harp: 'harp', glock: 'glockenspiel',
  harmonica: 'harmonica', ocarina: 'ocarina',
};

function phrase(feature: Feature, value: string): string {
  switch (feature) {
    case 'style':
      return FAMILIES[value]?.name ?? value;
    case 'group':
      return value === 'Pop & global' ? 'pop and global styles' : value === 'Guitar bands' ? 'guitar bands' : value === 'Soul & funk' ? 'soul and funk' : value === 'Folk' ? 'folk' : value === 'Classical' ? 'classical pieces' : `${value.toLowerCase()} styles`;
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

/** Section kinds in the plural, for sentences. */
const SECTION_WORDS: Record<string, string> = {
  intro: 'intros', groove: 'grooves', build: 'builds', drop: 'drops', break: 'breaks', outro: 'outros', verse: 'verses',
  pre: 'pre-choruses', chorus: 'choruses', hook: 'hooks', bridge: 'middle eights', strip: 'breakdowns', drumbreak: 'drum breaks',
};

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
  const parts: string[] = [];
  if (likes.length) parts.push(`You lean towards ${list(likes.map((e) => phrase(e.feature, e.value)))}.`);
  if (dislikes.length) parts.push(`You tend to skip ${list(dislikes.map((e) => phrase(e.feature, e.value)))}.`);
  const movers = [...taste.moves.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 2);
  if (movers.length) parts.push(`${list(movers.map(([id]) => FAMILIES[id]?.name ?? id))} ${movers.length > 1 ? 'make' : 'makes'} you move.`);
  const peaks = [...taste.sections.entries()].sort((a, b) => b[1] - a[1]);
  const up = peaks.filter(([, v]) => v >= 0.2).slice(0, 2).map(([name]) => SECTION_WORDS[name] ?? name);
  const down = peaks.filter(([, v]) => v <= -0.2).slice(-2).map(([name]) => SECTION_WORDS[name] ?? name);
  if (up.length) parts.push(`Your dial rises in ${list(up)}.`);
  if (down.length) parts.push(`It drops in ${list(down)}.`);
  return parts.length ? parts.join(' ') : 'Still learning: nothing stands out yet.';
}
