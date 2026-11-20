// Three-four and six-eight (20 Nov, the author: "follow through to the 3/4 and 6/8 time"): the waltz and the jig.
//
// A bar is the same length in ticks as any other (four quarters' worth), so the scheduler, the timeline, the scenery
// and recording all work bar by bar as they do; what changes is how a bar divides: into twelve steps instead of
// sixteen, and the tempo the scheduler runs at, scaled so a bar lasts three quarter notes (3/4) or two dotted
// quarters (6/8) at the style's own beat. The players here are the triple-time ones: the waltz's oom-pah-pah and the
// jig's running eighths, its down-up-down strum and its two big beats; the tune is written in triple-time rhythms
// and sung with the same phrasing as every other tune.

import { makeRng } from '../core/rng.ts';
import { PPQ } from '../core/time.ts';
import type { Family } from '../families/types.ts';
import { avoidNotes, isChordTone, type Chord } from '../theory/chords.ts';
import { guitarVoicing } from '../theory/guitar.ts';
import { pc } from '../theory/pitch.ts';
import { planSketch, sketchIntent, type PlanOptions } from './plan.ts';
import { barContext, bassLowest, bassRoot, fullHook, inflections, type BarContext, type Motif } from './players.ts';
import type { Composition } from './compose.ts';
import type { NoteEvent, Sketch } from './types.ts';

const BAR = 4 * PPQ;
/** Twelve steps to a bar: 16ths in 3/4 (four to a beat), 16ths in 6/8 (six to a dotted-quarter beat). */
export const TRIPLE_STEPS = 12;
const STEP = BAR / TRIPLE_STEPS;
const at = (bar: number, step: number) => bar * BAR + Math.round(step * STEP);

export type Meter = '3/4' | '6/8';
/** Steps to a beat: four in 3/4, six in 6/8. */
const beatSteps = (m: Meter) => (m === '3/4' ? 4 : 6);
/** The tempo the scheduler runs at (a quarter note is PPQ ticks) so a bar lasts its beats at the style's own tempo. */
export const tickBpm = (m: Meter, beatBpm: number) => (4 * beatBpm) / (m === '3/4' ? 3 : 2);

/** Two-bar tune rhythms, [step, length], in 24 steps. */
const RHYTHMS: Record<Meter, [number, number][][]> = {
  '3/4': [
    [[0, 4], [4, 4], [8, 4], [12, 8], [20, 4]],
    [[0, 8], [8, 4], [12, 4], [16, 4], [20, 4]],
    [[0, 6], [6, 2], [8, 4], [12, 12]],
  ],
  '6/8': [
    [[0, 2], [2, 2], [4, 2], [6, 2], [8, 2], [10, 2], [12, 2], [14, 2], [16, 2], [18, 4], [22, 2]],
    [[0, 4], [4, 2], [6, 2], [8, 2], [10, 2], [12, 2], [14, 2], [16, 2], [18, 6]],
    [[0, 2], [2, 2], [4, 2], [6, 4], [10, 2], [12, 2], [14, 2], [16, 2], [18, 2], [20, 2], [22, 2]],
  ],
};

function tuneRange(sketch: Sketch): number[] {
  const s = sketch.scale;
  return Array.from({ length: 15 }, (_, i) => s.degreeMidi(i - 3, 60 + (s.tonic % 12))).filter((n) => n >= 62 && n <= 81);
}

/** The tune: a rhythm a piece, a contour that sits on the chord on the beats, the answer coming home. */
function planTripleMotif(sketch: Sketch, meter: Meter): Motif {
  const rng = makeRng(sketch.seed, 'triple/motif');
  const rhythm = rng.pick(RHYTHMS[meter]);
  const range = tuneRange(sketch);
  const b = beatSteps(meter);
  const strong = rhythm.map(([s]) => s % b === 0);
  const { chords: cs, barsPerChord } = sketch.progression;
  const chordFor = (step: number, offsetBars = 0) => cs[Math.floor((Math.floor(step / TRIPLE_STEPS) + offsetBars) / barsPerChord) % cs.length]!;
  let best: number[] = [];
  let bestScore = -Infinity;
  for (let k = 0; k < 64; k++) {
    let i = rng.int(2, range.length - 3);
    const pitches = rhythm.map(() => {
      i = Math.max(0, Math.min(range.length - 1, i + rng.pick([-2, -1, -1, 0, 1, 1, 2])));
      return range[i]!;
    });
    let score = 0;
    pitches.forEach((p, j) => {
      if (strong[j]) score += isChordTone(chordFor(rhythm[j]![0]), p) ? 3 : -2;
      if (j > 0) {
        const d = Math.abs(p - pitches[j - 1]!);
        score += d === 0 ? 0 : d <= 2 ? 1.5 : d <= 4 ? 0.5 : -1;
      }
    });
    const span = Math.max(...pitches) - Math.min(...pitches);
    if (span >= 5 && span <= 12) score += 4;
    if (score > bestScore) {
      bestScore = score;
      best = pitches;
    }
  }
  const cycleBars = Math.max(4, Math.ceil((cs.length * barsPerChord) / 2) * 2);
  const nearest = (p: number, chord: Chord) => {
    const options = range.filter((n) => isChordTone(chord, n));
    return options.reduce((x, n) => (Math.abs(n - p) < Math.abs(x - p) ? n : x), options[0] ?? p);
  };
  const fit = (offset: number) =>
    rhythm.map(([step, length], j) => {
      const chord = chordFor(step, offset);
      const p = best[j]!;
      const pitch = strong[j] ? (isChordTone(chord, p) ? p : nearest(p, chord)) : avoidNotes(chord).has(pc(p)) ? nearest(p, chord) : p;
      return { step, length, pitch };
    });
  const segments = Array.from({ length: cycleBars / 2 }, (_, k) => fit(2 * k));
  // The answer comes home: its last note to the tonic if the chord allows, otherwise its nearest chord tone.
  const last = segments[segments.length - 1]!;
  const end = last[last.length - 1]!;
  const finalChord = chordFor(end.step, cycleBars - 2);
  const tonics = range.filter((n) => pc(n) === pc(sketch.scale.tonic));
  end.pitch = isChordTone(finalChord, sketch.scale.tonic) && tonics.length ? tonics.reduce((x, n) => (Math.abs(n - end.pitch) < Math.abs(x - end.pitch) ? n : x)) : nearest(end.pitch, finalChord);
  return { segments, a: segments[0]!, b: last };
}

/**
 * The first chapter's tune in a later chapter: each note by its step of the scale, into this chapter's key by the
 * nearest way, then onto its chords on the beats, keeping the direction the tune moved in.
 */
function carryTriple(motif: Motif, from: Sketch, to: Sketch, meter: Meter): Motif {
  const range = tuneRange(to);
  const b = beatSteps(meter);
  const { chords: cs, barsPerChord } = to.progression;
  const delta = ((to.scale.tonic - from.scale.tonic + 18) % 12) - 6;
  const degreeOf = (p: number) => {
    for (let d = -14; d <= 21; d++) if (from.scale.degreeMidi(d, 60 + (from.scale.tonic % 12)) === p) return d;
    return 0;
  };
  const segments = motif.segments.map((seg, k) => {
    const out: { step: number; length: number; pitch: number }[] = [];
    seg.forEach((n, j) => {
      const target = to.scale.degreeMidi(degreeOf(n.pitch), 60 + (from.scale.tonic % 12) + delta);
      const chord = cs[Math.floor((Math.floor(n.step / TRIPLE_STEPS) + 2 * k) / barsPerChord) % cs.length]!;
      const options = range.filter((p) => (n.step % b === 0 ? isChordTone(chord, p) : !avoidNotes(chord).has(pc(p))));
      const prev = out[j - 1];
      const way = j > 0 ? Math.sign(n.pitch - seg[j - 1]!.pitch) : 0;
      const cost = (p: number) => Math.abs(p - target) + (prev && Math.sign(p - prev.pitch) !== way ? 6 : 0);
      const pitch = options.length ? options.reduce((x, p) => (cost(p) < cost(x) ? p : x), options[0]!) : target;
      out.push({ step: n.step, length: n.length, pitch });
    });
    return out;
  });
  return { segments, a: segments[0]!, b: segments[segments.length - 1]! };
}

function tripleHook(ctx: BarContext, motif: Motif, meter: Meter): NoteEvent[] {
  if (!ctx.section.roles.includes('hook')) return [];
  const cycle = motif.segments.length * 2;
  const inCycle = ctx.inSection % cycle;
  const segment = Math.floor(inCycle / 2);
  const full = fullHook(ctx.section);
  if (!full && segment !== 0) return [];
  const half = inCycle % 2;
  const notes = motif.segments[segment]!.filter((n) => Math.floor(n.step / TRIPLE_STEPS) === half).map((n) => ({ ...n, step: n.step - half * TRIPLE_STEPS }));
  if (!notes.length) return [];
  const first = ctx.sketch.sections.find(fullHook);
  const straight = !ctx.sketch.chapter && (!first || ctx.section.id === first.id || ctx.section.kind === 'intro');
  // Sung with the same phrasing as every tune (the inflections read steps four to a beat, which a waltz has; a jig
  // has six, so its strong beats lean on the beat's own accents below).
  const singing = inflections(ctx, notes, straight);
  const rng = ctx.rng('triple/feel');
  const base = ctx.section.kind === 'intro' ? 0.62 : full ? 0.8 : 0.68;
  const b = beatSteps(meter);
  return notes.map((n, i) => {
    const accent = n.step % b === 0 ? (n.step === 0 ? 0.08 : 0.05) : -0.04;
    // The jig's tune is light and detached; the waltz sings across its bars.
    // The jig's tune lightly detached, the waltz's sung across its bars (clipped harder, they sounded chopped, 20 Nov).
    const length = meter === '6/8' ? Math.max(1, n.length * 0.88) : n.length * (straight ? 1 : 0.97);
    return { tick: at(ctx.bar, n.step), length: length * STEP, pitch: n.pitch, velocity: Math.max(0.3, Math.min(1, base + accent + 0.06 * (rng.next() - 0.5))), role: 'hook' as const, sing: singing[i] };
  });
}

function tripleDrums(ctx: BarContext, meter: Meter): NoteEvent[] {
  if (!ctx.section.roles.includes('drums')) return [];
  const out: NoteEvent[] = [];
  const rng = ctx.rng('triple/drums');
  const e = ctx.intent.energy;
  const hit = (step: number, voice: string, pitch: number, v: number) => out.push({ tick: at(ctx.bar, step), length: STEP, pitch, velocity: Math.min(1, v), role: 'drums', voice });
  if (meter === '3/4') {
    // The waltz: a soft kick on one, brushes on two and three.
    hit(0, 'kick', 36, 0.7 + 0.2 * e);
    for (const s of [4, 8]) hit(s, 'snare', 38, 0.28 + 0.15 * e);
    if (e > 0.5) for (const s of [2, 6, 10]) hit(s, 'hat', 42, 0.3);
    if (ctx.inSection % 4 === 3 && rng.chance(0.5)) hit(11, 'snare', 38, 0.22);
  } else {
    // The jig: the bodhrán's two big beats, the eighths between, a lift into the next bar.
    for (const s of [0, 6]) hit(s, 'kick', 36, s === 0 ? 0.9 : 0.75);
    for (let s = 0; s < 12; s += 2) hit(s, 'hat', 42, s % 6 === 0 ? 0.55 : 0.35);
    if (e > 0.55) for (const s of [3, 9]) hit(s, 'snare', 38, 0.5);
    if (rng.chance(0.4)) hit(rng.pick([5, 11]), 'snare', 38, 0.3);
    if (ctx.inSection % 4 === 3) for (const s of [8, 9, 10, 11]) hit(s, 'snare', 38, 0.35 + 0.08 * (s - 8));
  }
  if (ctx.section.kind === 'drop' && ctx.inSection === 0) hit(0, 'crash', 49, 0.9);
  return out;
}

function tripleBass(ctx: BarContext, meter: Meter, tune: NoteEvent[] = []): NoteEvent[] {
  if (!ctx.section.roles.includes('bass')) return [];
  const root = bassRoot(ctx.chord, bassLowest(ctx.family));
  const fifth = ctx.chord.tones.some((t) => pc(t - ctx.chord.root) === 7);
  const low = root - 5 >= 28 ? root - 5 : root + 7;
  // The oom: one bass note a bar in the waltz (the fifth on alternate bars); both beats in the jig.
  const steps = meter === '3/4' ? [0] : [0, 6];
  const length = STEP * (meter === '3/4' ? 3.5 : 3);
  // Never a semitone from the tune sounding with it: the other of root and fifth instead.
  const clear = (p: number, tick: number) => !tune.some((t) => t.tick < tick + length && tick < t.tick + t.length && [1, 11].includes(Math.abs(t.pitch - p) % 12));
  return steps.map((step, i) => {
    const tick = at(ctx.bar, step);
    const want = (meter === '3/4' ? ctx.inSection % 2 : i) && fifth ? low : root;
    const pitch = [want, want === root ? low : root].find((p) => clear(p, tick)) ?? want;
    return { tick, length, pitch, velocity: 0.88, role: 'bass' as const };
  });
}

function tripleChords(ctx: BarContext, meter: Meter): NoteEvent[] {
  if (!ctx.section.roles.includes('chords')) return [];
  const voicing = guitarVoicing(ctx.chord).slice(-4);
  const out: NoteEvent[] = [];
  const stroke = (step: number, dir: 'down' | 'up', v: number, length: number) =>
    (dir === 'up' ? [...voicing].reverse().slice(0, 3) : voicing).forEach((pitch, order) =>
      out.push({ tick: at(ctx.bar, step), length: length * STEP, pitch, velocity: v, role: 'chords', voice: 'guitar', stroke: { dir, order } }),
    );
  const e = ctx.intent.energy;
  if (ctx.section.kind === 'break') {
    stroke(0, 'down', 0.55, 11);
    return out;
  }
  // Stripped back, fewer strokes; richer, a pickup or more.
  const r = ctx.intent.richness;
  if (meter === '3/4') {
    // The pah-pah on two and three (just two, stripped back; a lift on the "and" of three, rich).
    for (const s of r < 0.25 ? [4] : [4, 8]) stroke(s, 'down', 0.5 + 0.2 * e, 3);
    if (r > 0.7) stroke(10, 'up', 0.4, 1.5);
  } else {
    // Down-up-down on each beat's three eighths (only the beats' downs, stripped back; a 16th lift, rich).
    const all = [[0, 'down'], [2, 'up'], [4, 'down'], [6, 'down'], [8, 'up'], [10, 'down']] as const;
    // Light, under the fiddle (it measured 7 dB under the band strummed harder).
    for (const [s, dir] of r < 0.25 ? all.filter(([s]) => s % 6 === 0) : all) stroke(s, dir, (s % 6 === 0 ? 0.5 : 0.36) + 0.1 * e, 1.6);
    if (r > 0.7) stroke(11, 'up', 0.4, 0.9);
  }
  return out;
}

/** Compose a piece in three-four or six-eight. */
export function composeTriple(family: Family, seed: number, options: PlanOptions = {}): Composition {
  const meter = family.meter!;
  const planned = planSketch(family, seed, options);
  const beatBpm = planned.bpm;
  const sketch: Sketch = { ...planned, bpm: Math.round(tickBpm(meter, beatBpm)), meter: { name: meter, beatBpm } };
  // A later chapter carries the first chapter's tune (the same car), moved into its key and onto its chords.
  const first = options.chapter ? planSketch(family, seed, { ...options, chapter: 0, scene: undefined, from: undefined }) : null;
  const motif = first ? carryTriple(planTripleMotif({ ...first, meter: sketch.meter }, meter), first, sketch, meter) : planTripleMotif(sketch, meter);
  const intent = sketchIntent(family, sketch);
  const play = (b: number, section?: import('./types.ts').PlannedSection) => {
    const ctx = barContext(sketch, family, b, intent.snapshot(b * BAR), section);
    const tune = tripleHook(ctx, motif, meter);
    const events = [...tripleDrums(ctx, meter), ...tripleBass(ctx, meter, tune), ...tripleChords(ctx, meter), ...tune];
    // The chords give way to the tune: a note a semitone from a tune note sounding with it is left out.
    const rubs = (e: NoteEvent) => tune.some((t) => t.tick < e.tick + e.length && e.tick < t.tick + t.length && [1, 11].includes(Math.abs(t.pitch - e.pitch) % 12));
    return events.filter((e) => e.role !== 'chords' || !rubs(e)).sort((x, y) => x.tick - y.tick);
  };
  return {
    sketch,
    motif,
    intent,
    bar: (b) => play(b),
    barAs: (b, section) => play(b, section),
    all: () => Array.from({ length: sketch.totalBars }, (_, b) => play(b)).flat(),
  };
}
