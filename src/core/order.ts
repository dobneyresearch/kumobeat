// The order map, after BackgroundGenerator's core/order.js, laid over time × player instead of x × y.
// At 1 an element follows its rule exactly; at 0 it is free. Values drift smoothly, so neighbouring notes deviate
// together, as human playing does, rather than jittering independently.

import { makeNoise } from './noise.ts';
import { makeRng } from './rng.ts';
import { PPQ } from './time.ts';
import { NOISE_MAP, paintAt, rolled } from './noisemap.ts';

export interface OrderSpec {
  /** Most free value, 0–1. */
  low: number;
  /** Most ordered value, 0–1. */
  high: number;
  /** Size of the areas, in bars: larger means slower changes between tight and loose. */
  bars: number;
  seed: number;
}

export interface OrderField {
  /** Order at a tick for a player, in [low, high]. */
  at(tick: number, player: number): number;
  /** A smooth deviation in roughly [−1, 1] at a tick for a player, at beat scale. Used to humanise. */
  drift(tick: number, player: number, channel?: string): number;
}

export function makeOrderField(spec: OrderSpec): OrderField {
  const area = makeNoise(makeRng(spec.seed, 'order-area'));
  const span = spec.high - spec.low;
  const barTicks = 4 * PPQ;
  const drifts = new Map<string, ReturnType<typeof makeNoise>>();
  const driftNoise = (channel: string) => {
    let n = drifts.get(channel);
    if (!n) {
      n = makeNoise(makeRng(spec.seed, `order-drift/${channel}`));
      drifts.set(channel, n);
    }
    return n;
  };
  return {
    at(tick, player) {
      const v = 0.5 + 0.95 * area.fbm(tick / (barTicks * Math.max(0.25, spec.bars)), player * 3.7 + 0.5, 2);
      const t = Math.min(1, Math.max(0, v));
      return spec.low + span * t * t * (3 - 2 * t);
    },
    drift(tick, player, channel = 'timing') {
      // About one cycle per beat, with finer octaves on top.
      return Math.max(-1, Math.min(1, driftNoise(channel).fbm(tick / PPQ + 0.37, player * 5.3 + 0.21, 3)));
    },
  };
}

const leans = new Map<string, OrderField>();

/**
 * The composer's structured randomness (the noise map applied to choices, not only to touch): a smooth lean in
 * [−1, 1] for a piece, a purpose and a moment, drifting over phrases (about eight bars). Choices that would otherwise
 * be a fresh coin toss each bar (scat, ghost notes, ornaments, chord swaps) are weighted by it, so the music gets
 * bolder and plainer in waves rather than flickering bar to bar. Each purpose has its own lean.
 */
export function phraseLean(seed: number, tick: number, purpose: string): number {
  // As the noise map under the lid sets it: re-rolled, its areas resized, painted bolder or plainer.
  const key = `${seed}/${NOISE_MAP.reroll}/${NOISE_MAP.scale}`;
  let field = leans.get(key);
  if (!field) {
    if (leans.size > 64) leans.clear();
    field = makeOrderField({ low: 0, high: 1, bars: 8 * NOISE_MAP.scale, seed: rolled(seed) ^ 0x5bd1e995 });
    leans.set(key, field);
  }
  let h = 0;
  for (let i = 0; i < purpose.length; i++) h = (h * 31 + purpose.charCodeAt(i)) % 997;
  return Math.max(-1, Math.min(1, 2 * field.at(tick, h / 37) - 1 + 0.8 * paintAt(Math.floor(tick / (4 * PPQ)), seed)));
}
