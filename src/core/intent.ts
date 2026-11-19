// The intent bus: the single language between everything that steers the music (levers, taps, the taste model,
// the hit-craft critic, later sensors, the DJ and other devices) and the music engine, which reads only this.
//
// Intent is a stack of layers resolved bottom to top, as BackgroundGenerator resolves image layers. Each layer holds
// curves for some dimensions and says how it combines with what is below it.

import { valueAt, type Curve } from './curves.ts';
import { PPQ } from './time.ts';

/**
 * The colour space's dimensions (19 Nov added richness, feel and warmth: DESIGN_PLAN section 5a). Richness: stripped
 * (James Brown) ↔ rich (jazz). Feel: the pattern itself, straight (0) ↔ broken (0.5) ↔ half time (1). Warmth: clean ↔
 * warm (a softer top). Space and grit (19 Nov, the elements): air ↔ earth. Space: close and dry (0) ↔ as mixed (0.5) ↔
 vast, wide and ethereal (1). Grit: clean (0) ↔ driven, crunchy, grungy (1).
 */
export const DIMENSIONS = ['energy', 'mood', 'tension', 'order', 'density', 'tempo', 'richness', 'feel', 'warmth', 'space', 'grit'] as const;
export type Dimension = (typeof DIMENSIONS)[number];

/** Neutral values: what the music does with no intent at all. Tempo 0.5 means no push either way. */
export const NEUTRAL: Record<Dimension, number> = { energy: 0.5, mood: 0.5, tension: 0.3, order: 1, density: 0.5, tempo: 0.5, richness: 0.5, feel: 0, warmth: 0.5, space: 0.5, grit: 0 };

/**
 * How a layer combines with the layers below it:
 * - base:     sets the value (the bottom layer, usually the family's defaults).
 * - add:      adds its curve (an offset, e.g. a section that raises energy by 0.2).
 * - nudge:    pulls the value towards its curve by `weight` (0–1), e.g. the taste model leaning darker.
 * - override: replaces the value (a lever the user is holding).
 * - lead:     moves the value towards its curve no faster than `rate` per bar, from the value below; for gently
 *             leading a runner or a room rather than jumping.
 */
export type Blend = 'base' | 'add' | 'nudge' | 'override' | 'lead';

export interface IntentLayer {
  id: string;
  /** Who wrote it: 'family', 'section', 'taste', 'lever', 'sensor', 'dj'… */
  source: string;
  blend: Blend;
  curves: Partial<Record<Dimension, Curve>>;
  /** For nudge: how strongly, 0–1. */
  weight?: number;
  /** For lead: the most the value may move per bar. */
  rate?: number;
  /** Ticks the layer applies to, [from, to). Outside it the layer is ignored. */
  range?: [number, number];
}

const BAR = 4 * PPQ;
const STEP = PPQ / 4;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export interface Summary {
  min: number;
  max: number;
  mean: number;
  /** Change per bar across the range: positive when rising. */
  slope: number;
}

export class IntentBus {
  private layers: IntentLayer[] = [];
  private version = 0;
  private readonly cache = new Map<string, number>();
  /** For lead layers: resolved values per 16th from the layer's start, computed on demand. */
  private readonly leadCache = new Map<string, number[]>();

  constructor(layers: IntentLayer[] = []) {
    for (const l of layers) this.set(l);
  }

  /** Add or replace a layer (by id). Layers keep the order they were first added in. */
  set(layer: IntentLayer): void {
    const i = this.layers.findIndex((l) => l.id === layer.id);
    if (i >= 0) this.layers[i] = layer;
    else this.layers.push(layer);
    this.changed();
  }

  remove(id: string): void {
    this.layers = this.layers.filter((l) => l.id !== id);
    this.changed();
  }

  get all(): readonly IntentLayer[] {
    return this.layers;
  }

  /** The resolved value of a dimension at a tick, 0–1. */
  at(tick: number, dim: Dimension): number {
    const key = `${this.version}/${dim}/${tick}`;
    const hit = this.cache.get(key);
    if (hit !== undefined) return hit;
    const value = this.resolve(tick, dim, this.layers.length);
    if (this.cache.size > 50_000) this.cache.clear();
    this.cache.set(key, value);
    return value;
  }

  /** All dimensions at a tick. */
  snapshot(tick: number): Record<Dimension, number> {
    return Object.fromEntries(DIMENSIONS.map((d) => [d, this.at(tick, d)])) as Record<Dimension, number>;
  }

  /** How a dimension behaves across [from, to): its range, average and direction ("is tension rising here?"). */
  over(from: number, to: number, dim: Dimension): Summary {
    const values: number[] = [];
    for (let t = from; t < to; t += STEP) values.push(this.at(t, dim));
    if (values.length === 0) values.push(this.at(from, dim));
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const bars = Math.max(STEP, to - from - STEP) / BAR;
    return {
      min: Math.min(...values),
      max: Math.max(...values),
      mean,
      slope: (values[values.length - 1]! - values[0]!) / bars,
    };
  }

  private changed(): void {
    this.version += 1;
    this.cache.clear();
    this.leadCache.clear();
  }

  /** The value from the first `count` layers. */
  private resolve(tick: number, dim: Dimension, count: number): number {
    let value = NEUTRAL[dim];
    for (let i = 0; i < count; i++) {
      const layer = this.layers[i]!;
      const curve = layer.curves[dim];
      if (!curve || (layer.range && (tick < layer.range[0] || tick >= layer.range[1]))) continue;
      const v = valueAt(curve, tick);
      switch (layer.blend) {
        case 'base':
        case 'override':
          value = v;
          break;
        case 'add':
          value += v;
          break;
        case 'nudge':
          value += (v - value) * clamp01(layer.weight ?? 0.5);
          break;
        case 'lead':
          value = this.lead(layer, i, tick, dim);
          break;
      }
    }
    return clamp01(value);
  }

  /**
   * A lead layer walks from the value beneath it towards its target, a 16th at a time, never faster than its rate
   * per bar. Computed from the layer's start and cached, so any tick can be asked for in any order.
   */
  private lead(layer: IntentLayer, index: number, tick: number, dim: Dimension): number {
    const start = layer.range?.[0] ?? 0;
    const key = `${layer.id}/${dim}`;
    let walk = this.leadCache.get(key);
    if (!walk) {
      walk = [];
      this.leadCache.set(key, walk);
    }
    const n = Math.floor((tick - start) / STEP);
    const maxStep = ((layer.rate ?? 0.1) * STEP) / BAR;
    const curve = layer.curves[dim]!;
    for (let i = walk.length; i <= n; i++) {
      const t = start + i * STEP;
      if (i === 0) {
        // At its start a lead layer equals the value beneath it; it moves from there.
        walk.push(this.resolve(t, dim, index));
        continue;
      }
      const prev = walk[i - 1]!;
      const target = valueAt(curve, t);
      walk.push(prev + Math.max(-maxStep, Math.min(maxStep, target - prev)));
    }
    return walk[Math.max(0, n)]!;
  }
}
