// The noise map under the lid (step 42; the author: "the noise-map… as an advanced option"). The music's structured
// randomness has two layers, both drawn from the order field (core/order.ts):
//
// - the touch: for each player, areas of tighter and looser playing (how far its hits stray in tone, length, level
//   and timing), changing over a couple of bars, with a beat-scale drift inside them;
// - the composer's leans: for each kind of choice (scat, ghost notes, chord swaps, silences…), a lean towards bold or
//   plain that drifts over phrases.
//
// Here are the listener's hands on it: re-roll the map (a new field, the same music otherwise), the size of its areas
// (small: it changes every bar or so; large: long stretches), and paint over bars of the piece, tighter or looser. The
// touch follows at once; the composer's leans from the next time round, when the piece is written again.

import { makeOrderField, type OrderField } from './order.ts';

export interface NoiseMapSettings {
  /** A new roll of the field (0: the piece's own). */
  reroll: number;
  /** The size of the areas, × the usual (0.25–4). */
  scale: number;
  /** Painted bars of the piece: −1 tight … +1 loose. */
  paint: Map<number, number>;
}

export const NOISE_MAP: NoiseMapSettings = { reroll: 0, scale: 1, paint: new Map() };

/** Listeners told when the map changes (the composer's leans are forgotten, the strip redrawn). */
const listeners = new Set<() => void>();
export function onNoiseMapChange(f: () => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}
export function noiseMapChanged(): void {
  touches.clear();
  for (const f of listeners) f();
}

/**
 * A picture's grain (1 Dec, the author: "we sort of have the photo as a guide to a noise-map too"): its columns read left to right
 * across the piece, busier columns looser, calmer ones tighter, for the piece of that seed. Part of the piece's recipe (its steering),
 * so a saved piece keeps it.
 */
const grains = new Map<number, { values: number[]; bars: number }>();
export function setGrain(seed: number, values: number[] | undefined, bars: number): void {
  if (values?.length) grains.set(seed, { values, bars: Math.max(1, bars) });
  else grains.delete(seed);
  if (grains.size > 32) grains.delete(grains.keys().next().value!);
}
/** The bars a picture's grain spans: about two and a half minutes at the style's middle tempo. */
export const grainBars = (family: { tempo: [number, number] }): number => Math.round((150 * (family.tempo[0] + family.tempo[1])) / 2 / 240);
/** The grain at a bar of a piece (0 where it has none; held at its last column past its end). */
export function grainAt(seed: number, bar: number): number {
  const g = grains.get(seed);
  if (!g) return 0;
  const i = Math.min(g.values.length - 1, Math.floor((bar / g.bars) * g.values.length));
  return Math.max(-1, Math.min(1, g.values[Math.max(0, i)] ?? 0));
}

/** The paint at a bar of the piece, −1…1 (0 unpainted): the listener's, with the picture's grain under it (0.6 of it). */
export function paintAt(bar: number, seed?: number): number {
  return Math.max(-1, Math.min(1, (NOISE_MAP.paint.get(bar) ?? 0) + (seed === undefined ? 0 : 0.6 * grainAt(seed, bar))));
}

/** Paint a bar tighter (−) or looser (+), adding to what's there. */
export function paint(bar: number, amount: number): void {
  const v = Math.max(-1, Math.min(1, paintAt(bar) + amount));
  if (Math.abs(v) < 0.05) NOISE_MAP.paint.delete(bar);
  else NOISE_MAP.paint.set(bar, v);
}

/** The seed of the field as re-rolled. */
export const rolled = (seed: number) => (NOISE_MAP.reroll ? (seed ^ Math.imul(NOISE_MAP.reroll, 0x9e3779b1)) >>> 0 : seed);

const touches = new Map<number, OrderField>();

/** The touch field for a piece: areas about two bars across (× the scale). */
export function touchField(seed: number): OrderField {
  let f = touches.get(seed);
  if (!f) {
    if (touches.size > 32) touches.clear();
    f = makeOrderField({ low: 0, high: 1, bars: 2 * NOISE_MAP.scale, seed: rolled(seed) });
    touches.set(seed, f);
  }
  return f;
}

/**
 * How loose a player is at a tick of the piece, × the Variation lever: 0.5 in the tightest areas to 1.5 in the
 * loosest (1 on average, as before the areas counted), and painting moves it up to 0.8 either way.
 */
export function looseness(seed: number, pieceTick: number, player: number, bar: number): number {
  const area = touchField(seed).at(pieceTick, player);
  return Math.max(0, Math.min(2, 0.5 + area + 0.8 * paintAt(bar, seed)));
}
