// The composer: plan a sketch, then compose it bar by bar with the five players.

import { PPQ } from '../core/time.ts';
import type { Family } from '../families/types.ts';
import { planSketch, sketchIntent, type PlanOptions } from './plan.ts';
import { bass, barContext, buildPlan, catches, chords, drums, hook, planMotif, texture, themeOf, type Motif } from './players.ts';
import { sectionAt } from './plan.ts';
import { playFeel, playScene } from './scenery.ts';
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
  // A later chapter carries the piece's theme: the tune of its first chapter, in this chapter's key and chords.
  const planned = planSketch(family, seed, options);
  const sketch = options.chapter ? { ...planned, theme: themeOf(planSketch(family, seed, { ...options, chapter: 0, scene: undefined, from: undefined })) } : planned;
  const motif = planMotif(sketch);
  const intent = sketchIntent(family, sketch);
  const play = (b: number, section?: import('./types.ts').PlannedSection) => {
    const ctx = barContext(sketch, family, b, intent.snapshot(b * 4 * PPQ), section);
    let events = [...drums(ctx), ...bass(ctx), ...chords(ctx), ...hook(ctx, motif), ...catches(ctx, motif), ...texture(ctx)];
    // A breath before the drop: the last half beat of some builds is silent.
    const s = section ?? sectionAt(sketch, b);
    if (s.kind === 'build' && b - s.startBar === s.bars - 1 && buildPlan(sketch, family, s.id).breath) {
      const cut = b * 4 * PPQ + 14 * (PPQ / 4);
      events = events.filter((e) => e.tick < cut);
    }
    const placed = playScene(events.sort((x, y) => x.tick - y.tick), sketch.scene, b, sketch.seed, { from: sketch.fromScene, start: sketch.sections[1]?.startBar ?? 0 });
    // The feel of the pattern (straight, broken, half time), read continuously from the intent.
    return playFeel(placed, intent.at(b * 4 * PPQ, 'feel'), b, sketch.seed);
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
