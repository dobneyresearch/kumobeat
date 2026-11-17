// The composer: plan a sketch, then compose it bar by bar with the five players.

import { PPQ } from '../core/time.ts';
import type { Family } from '../families/types.ts';
import { planSketch, sketchIntent, type PlanOptions } from './plan.ts';
import { bass, barContext, chords, drums, hook, planMotif, texture, type Motif } from './players.ts';
import type { NoteEvent, Sketch } from './types.ts';

export interface Composition {
  sketch: Sketch;
  motif: Motif;
  intent: ReturnType<typeof sketchIntent>;
  /** All events of one bar, in time order. Pure: the same bar always gives the same events. */
  bar(bar: number): NoteEvent[];
  /** Every event of the sketch. */
  all(): NoteEvent[];
}

export function compose(family: Family, seed: number, options: PlanOptions = {}): Composition {
  const sketch = planSketch(family, seed, options);
  const motif = planMotif(sketch);
  const intent = sketchIntent(family, sketch);
  const bar = (b: number) => {
    const ctx = barContext(sketch, family, b, intent.snapshot(b * 4 * PPQ));
    return [...drums(ctx), ...bass(ctx), ...chords(ctx), ...hook(ctx, motif), ...texture(ctx)].sort((x, y) => x.tick - y.tick);
  };
  return {
    sketch,
    motif,
    intent,
    bar,
    all: () => Array.from({ length: sketch.totalBars }, (_, b) => bar(b)).flat(),
  };
}
