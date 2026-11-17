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
  /**
   * A bar composed as if it belonged to another section, e.g. a build the user asked for. The chords are still
   * the sketch's own for that bar.
   */
  barAs(bar: number, section: import('./types.ts').PlannedSection): NoteEvent[];
  /** Every event of the sketch. */
  all(): NoteEvent[];
}

export function compose(family: Family, seed: number, options: PlanOptions = {}): Composition {
  const sketch = planSketch(family, seed, options);
  const motif = planMotif(sketch);
  const intent = sketchIntent(family, sketch);
  const play = (b: number, section?: import('./types.ts').PlannedSection) => {
    const ctx = barContext(sketch, family, b, intent.snapshot(b * 4 * PPQ), section);
    return [...drums(ctx), ...bass(ctx), ...chords(ctx), ...hook(ctx, motif), ...texture(ctx)].sort((x, y) => x.tick - y.tick);
  };
  const bar = (b: number) => play(b);
  return {
    sketch,
    motif,
    intent,
    bar,
    barAs: (b, section) => play(b, section),
    all: () => Array.from({ length: sketch.totalBars }, (_, b) => bar(b)).flat(),
  };
}
