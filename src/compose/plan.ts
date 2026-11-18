// The planner: from a family and a seed, decide key, mode, tempo, swing, progression and form, and the intent
// curves each section contributes. Pure and deterministic.

import { ramp } from '../core/curves.ts';
import { IntentBus, type Dimension } from '../core/intent.ts';
import { makeRng } from '../core/rng.ts';
import { PPQ } from '../core/time.ts';
import type { Family } from '../families/types.ts';
import { chordOn, isDiminished, type Chord } from '../theory/chords.ts';
import { BRIGHTNESS, modeForMood, Scale, type Mode } from '../theory/scales.ts';
import type { PlannedSection, Sketch } from './types.ts';

const BAR = 4 * PPQ;

export interface PlanOptions {
  /** 0 dark – 1 bright; defaults to the family's mood. */
  mood?: number;
  /** Prefer simple progressions (default) or allow rich ones as often as their weights say. */
  colour?: 'simple' | 'any';
  /** A short intro (the default: get to the music quickly) or the longest the family allows. */
  intro?: 'short' | 'long';
}

function weighted<T extends { weight: number }>(items: readonly T[], r: number): T {
  const total = items.reduce((a, b) => a + b.weight, 0);
  let x = r * total;
  for (const it of items) {
    x -= it.weight;
    if (x < 0) return it;
  }
  return items[items.length - 1]!;
}

export function planSketch(family: Family, seed: number, options: PlanOptions = {}): Sketch {
  const rng = makeRng(seed, `plan/${family.id}`);
  const mood = options.mood ?? family.intent.mood ?? 0.5;
  const mode = modeForMood(mood, family.modes);
  const tonic = rng.pick(family.tonics);
  const scale = new Scale(tonic, mode);
  const bpm = Math.round(rng.range(family.tempo[0], family.tempo[1]));
  const swing = Math.round(rng.range(family.swing[0], family.swing[1]) * 100) / 100;
  const candidates = options.colour === 'any' ? family.progressions : family.progressions.filter((p) => p.colour === 'simple');
  const prog = weighted(candidates.length ? candidates : family.progressions, rng.next());
  const form = rng.pick(family.forms);
  const sections: PlannedSection[] = [];
  let bar = 0;
  // Hit craft: get to the full hook quickly. Every section before the first drop or hook takes its shortest length.
  const firstHook = form.findIndex((n) => family.sections[n]!.kind === 'drop' || n === 'hook');
  form.forEach((name, i) => {
    const t = family.sections[name]!;
    const pick = rng.pick(t.bars);
    const shortest = Math.min(...t.bars);
    const bars =
      t.kind === 'intro' ? (options.intro === 'long' ? Math.max(...t.bars) : shortest) : i < firstHook ? shortest : pick;
    sections.push({ id: `${name}-${i}`, template: name, kind: t.kind, startBar: bar, bars, roles: [...t.roles] });
    bar += bars;
  });
  // Borrowed chords come from another mode on the same tonic (e.g. the major V of harmonic minor).
  const chords: Chord[] = prog.degrees.map((d) =>
    typeof d === 'number' ? diatonicChord(scale, d, prog.notes) : chordOn(new Scale(tonic, d[1]), d[0], prog.notes),
  );
  return {
    familyId: family.id,
    seed,
    bpm,
    swing,
    scale,
    sections,
    totalBars: bar,
    progression: { chords, barsPerChord: prog.barsPerChord, notes: prog.notes, note: prog.note },
  };
}

/**
 * A chord on a degree of the scale, unless the mode makes it diminished there (the sixth in dorian, the fifth in
 * phrygian): progressions are written as degrees, and a mood change can turn a minor chord into a sour one. Then
 * the same degree is borrowed from the nearest mode where it isn't, darker first (dorian's sixth becomes aeolian's
 * major sixth), never from phrygian or locrian. Deliberate borrowings are written with their mode and left alone.
 */
export function diatonicChord(scale: Scale, degree: number, notes: number): Chord {
  const own = chordOn(scale, degree, notes);
  if (!isDiminished(own)) return own;
  const safe: Mode[] = ['ionian', 'mixolydian', 'dorian', 'aeolian'];
  const here = BRIGHTNESS.indexOf(scale.mode);
  const order = safe
    .filter((m) => m !== scale.mode)
    .sort((a, b) => {
      const da = BRIGHTNESS.indexOf(a) - here;
      const db = BRIGHTNESS.indexOf(b) - here;
      return Math.abs(da) - Math.abs(db) || db - da; // nearer first; on a tie, the darker
    });
  for (const m of order) {
    const c = chordOn(new Scale(scale.tonic, m), degree, notes);
    if (!isDiminished(c)) return c;
  }
  return own;
}

/** The section playing in a bar. */
export function sectionAt(sketch: Sketch, bar: number): PlannedSection {
  return sketch.sections.find((s) => bar >= s.startBar && bar < s.startBar + s.bars) ?? sketch.sections[sketch.sections.length - 1]!;
}

/** The chord in a bar. The progression restarts at each section, so every section begins on its first chord. */
export function chordAt(sketch: Sketch, bar: number): Chord {
  const s = sectionAt(sketch, bar);
  const { chords, barsPerChord } = sketch.progression;
  const i = Math.floor((bar - s.startBar) / barsPerChord) % chords.length;
  return chords[i]!;
}

/** The intent for a sketch: the family's defaults, then each section's ramps. */
export function sketchIntent(family: Family, sketch: Sketch): IntentBus {
  const base: Partial<Record<Dimension, ReturnType<typeof ramp>>> = {};
  for (const [dim, v] of Object.entries(family.intent) as [Dimension, number][]) base[dim] = [{ tick: 0, value: v }];
  const bus = new IntentBus([{ id: 'family', source: 'family', blend: 'base', curves: base }]);
  for (const s of sketch.sections) {
    const t = family.sections[s.template]!;
    const from = s.startBar * BAR;
    const to = (s.startBar + s.bars) * BAR;
    const curves: Partial<Record<Dimension, ReturnType<typeof ramp>>> = {};
    for (const [dim, [a, b]] of Object.entries(t.intent) as [Dimension, [number, number]][]) {
      curves[dim] = ramp(a, b, from, to - 1);
    }
    bus.set({ id: `section/${s.id}`, source: 'section', blend: 'override', curves, range: [from, to] });
  }
  return bus;
}
