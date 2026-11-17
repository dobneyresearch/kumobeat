// Curves: values over musical time, as keyframes. Used for intent (energy, mood, tension…) and automation.

export type Ease = 'step' | 'linear' | 'smooth';

export interface Keyframe {
  tick: number;
  value: number;
  /** How the curve arrives at this keyframe from the previous one. Default: linear. */
  ease?: Ease;
}

export type Curve = readonly Keyframe[];

/** Value at a tick. Before the first keyframe it holds the first value; after the last, the last. */
export function valueAt(curve: Curve, tick: number): number {
  if (curve.length === 0) return 0;
  const first = curve[0]!;
  if (tick <= first.tick) return first.value;
  // Binary search for the last keyframe at or before the tick.
  let lo = 0;
  let hi = curve.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (curve[mid]!.tick <= tick) lo = mid;
    else hi = mid - 1;
  }
  const a = curve[lo]!;
  const b = curve[lo + 1];
  if (!b) return a.value;
  const t = (tick - a.tick) / (b.tick - a.tick);
  switch (b.ease ?? 'linear') {
    case 'step':
      return a.value;
    case 'smooth':
      return a.value + (b.value - a.value) * (t * t * (3 - 2 * t));
    default:
      return a.value + (b.value - a.value) * t;
  }
}

/** Keyframes sorted by tick, with later duplicates at the same tick replacing earlier ones. */
export function normaliseCurve(keys: readonly Keyframe[]): Keyframe[] {
  const byTick = new Map<number, Keyframe>();
  for (const k of keys) byTick.set(k.tick, k);
  return [...byTick.values()].sort((a, b) => a.tick - b.tick);
}

/** A constant curve. */
export const constant = (value: number): Curve => [{ tick: 0, value }];

/** A ramp from one value to another between two ticks. */
export const ramp = (from: number, to: number, start: number, end: number, ease: Ease = 'linear'): Curve => [
  { tick: start, value: from },
  { tick: end, value: to, ease },
];
