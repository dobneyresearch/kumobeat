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
import { chordAt, planSketch, sketchIntent, type PlanOptions, takeOf } from './plan.ts';
import { rhythmFor } from '../families/rhythm.ts';
import { clearHand, handFor, playHand } from './hand.ts';
import { tuneBounds } from './range.ts';
import { bassUnderSurprises, varyHarmony } from './harmony.ts';
import { applySilence, planSilence } from './silence.ts';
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
  const [lo, hi] = tuneBounds(sketch);
  if (sketch.tune) return Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).filter((n) => s.contains(n));
  return Array.from({ length: 15 }, (_, i) => s.degreeMidi(i - 3, 60 + (s.tonic % 12))).filter((n) => n >= lo && n <= hi);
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

/** The soul ballad's six-eight (a slow twelve-eight): its own drums, piano and bass. */
const ballad = (ctx: BarContext) => ctx.family.groove === 'ballad';

/** The waltz as it was before 19 Dec (a kick on every one, the bass leaning): ?waltz=old. */
export const waltzTrial = { old: false };

function tripleDrums(ctx: BarContext, meter: Meter): NoteEvent[] {
  if (!ctx.section.roles.includes('drums')) return [];
  const out: NoteEvent[] = [];
  const rng = ctx.rng('triple/drums');
  const e = ctx.intent.energy;
  const hit = (step: number, voice: string, pitch: number, v: number) => out.push({ tick: at(ctx.bar, step), length: STEP, pitch, velocity: Math.min(1, v), role: 'drums', voice });
  const phraseEnd = ctx.inSection % 4 === 3;
  if (meter === '3/4' && !waltzTrial.old) {
    // The waltz danced (19 Dec, the author: Musette waltz "is dull in the rhythm section - very plodding - a waltz is a graceful dance and it
    // sounds like a stomp"; the kick had hit one at 0.7-0.9 every bar under the bass and the guitar's bass note). One is a touch, not a
    // thump (the bass and the guitar's bass note have it); two and three a brush's swish, two a hair early as a dancer lifts (the Viennese
    // lilt), three lighter; the kick only at the top of a four-bar phrase.
    const early = -Math.round(0.05 * BAR / 3);
    if (ctx.inSection % 4 === 0) hit(0, 'kick', 36, 0.35 + 0.1 * e);
    const lilt = (step: number, voice: string, pitch: number, v: number) => out.push({ tick: at(ctx.bar, step) + early, length: STEP, pitch, velocity: Math.min(1, v), role: 'drums', voice });
    lilt(4, 'shaker', 70, 0.5 + 0.15 * e);
    hit(8, 'shaker', 70, 0.35 + 0.1 * e);
    lilt(4, 'snare', 38, 0.14 + 0.08 * e);
    hit(8, 'snare', 38, 0.1 + 0.06 * e);
    if (phraseEnd && rng.chance(0.5)) hit(11, 'snare', 38, 0.16);
  } else if (meter === '3/4') {
    // The waltz: a soft kick on one, brushes on two and three.
    hit(0, 'kick', 36, 0.7 + 0.2 * e);
    for (const s of [4, 8]) hit(s, 'snare', 38, 0.28 + 0.15 * e);
    if (e > 0.5) for (const s of [2, 6, 10]) hit(s, 'hat', 42, 0.3);
    if (phraseEnd && rng.chance(0.5)) hit(11, 'snare', 38, 0.22);
  } else if (ballad(ctx)) {
    // The soul ballad: the kick on one, a heavy backbeat on the second big beat, soft eighths on the hats, a fill of
    // 16ths into each phrase.
    // With funk in it (the author, 20 Nov: "a bit more funk"): the kick moving round the beat, ghost notes on the
    // snare either side of the backbeat, 16th ghosts on the hats.
    hit(0, 'kick', 36, 0.85);
    for (const st of rng.pick([[3], [9], [3, 10], [11], [5, 9]])) hit(st, 'kick', 36, 0.55);
    hit(6, 'snare', 38, 0.95);
    for (const st of [4, 5, 8, 10, 11]) if (rng.chance(0.3 + 0.3 * e)) hit(st, 'snare', 38, 0.18 + 0.08 * rng.next());
    for (let st = 0; st < 12; st++) if (st % 2 === 0 || rng.chance(0.35 + 0.3 * e)) hit(st, 'hat', 42, st % 6 === 0 ? 0.45 : st % 2 === 0 ? 0.3 : 0.18);
    if (phraseEnd) for (const st of [8, 9, 10, 11]) hit(st, 'snare', 38, 0.3 + 0.1 * (st - 8));
  } else {
    // The jig on a bodhrán (20 Nov): the open stroke booming on the two big beats, tips and pressed strokes on the
    // eighths between (the hand behind the skin moving the pitch from bar to bar), the accents shifting, triplet rolls
    // into the turn; no kit.
    const stroke = (st: number, kind: 110 | 111 | 112, v: number) => out.push({ tick: at(ctx.bar, st), length: STEP, pitch: kind, velocity: Math.min(1, v), role: 'drums', voice: 'perc' });
    const pressedBar = rng.chance(0.35);
    for (let st = 0; st < 12; st += 2) {
      const onBeat = st % 6 === 0;
      if (onBeat) stroke(st, pressedBar && st === 6 ? 111 : 110, st === 0 ? 0.95 : 0.8);
      else stroke(st, rng.chance(0.3) ? 111 : 112, 0.45 + 0.25 * rng.next() + 0.1 * e);
    }
    if (phraseEnd || rng.chance(0.25)) for (const st of [7, 9, 11]) stroke(st, 112, 0.4 + 0.1 * rng.next());
    if (phraseEnd) for (const st of [8, 9, 10, 11]) stroke(st, st === 10 ? 111 : 112, 0.5 + 0.08 * (st - 8));
    return out;
  }
  if (ctx.section.kind === 'drop' && ctx.inSection === 0) hit(0, 'crash', 49, 0.9);
  return out;
}

function tripleBass(ctx: BarContext, meter: Meter, tune: NoteEvent[] = []): NoteEvent[] {
  if (!ctx.section.roles.includes('bass')) return [];
  const root = bassRoot(ctx.chord, bassLowest(ctx.family));
  const fifth = ctx.chord.tones.some((t) => pc(t - ctx.chord.root) === 7);
  const low = root - 5 >= 28 ? root - 5 : root + 7;
  const clear = (p: number, tick: number, length: number) => !tune.some((t) => t.tick < tick + length && tick < t.tick + t.length && [1, 11].includes(Math.abs(t.pitch - p) % 12));
  const note = (step: number, length: number, want: number, v = 0.88) => {
    const tick = at(ctx.bar, step);
    const pitch = [want, root, low].find((p) => clear(p, tick, length * STEP)) ?? want;
    return { tick, length: length * STEP, pitch, velocity: v, role: 'bass' as const };
  };
  // (The waltz danced, waltzTrial: the bass on one lighter and lifted, not leaning on the bar.)
  if (meter === '3/4') return waltzTrial.old ? [note(0, 3.5, ctx.inSection % 2 && fifth ? low : root)] : [note(0, 2.5, ctx.inSection % 2 && fifth ? low : root, 0.74)];
  const rng = ctx.rng('triple/bass');
  // The soul ballad's bass syncopates: the root, a pickup on the 16th before the second beat, the octave or fifth on
  // it, a push before the next bar.
  if (ballad(ctx)) {
    const out = [note(0, 4.5, root), note(5, 1, root, 0.6), note(6, 2.5, rng.chance(0.5) && root + 12 <= 52 ? root + 12 : fifth ? root + 7 : root, 0.8)];
    if (rng.chance(0.5)) out.push(note(9, 1, fifth ? root + 7 : root, 0.6));
    const nx = chordAt(ctx.sketch, ctx.bar + 1);
    const target = bassRoot(nx, bassLowest(ctx.family));
    // Clear of the tune and of the chord still sounding.
    const held = ctx.chord.tones.slice(0, 4).map((t) => pc(t));
    const into = [target - 1, target + 1, target - 2].find((p) => clear(p, at(ctx.bar, 11), STEP) && !held.some((t) => [1, 11].includes((pc(p) - t + 12) % 12)));
    if (pc(nx.root) !== pc(ctx.chord.root) && into !== undefined) out.push({ tick: at(ctx.bar, 11), length: 0.9 * STEP, pitch: into, velocity: 0.7, role: 'bass' as const });
    return out;
  }
  // Six-eight: the root held from the one (no oom-pah on every beat); now and then a third or fifth on the second
  // beat, and into a new chord a pickup a step from its root.
  const out = [note(0, 5, root)];
  const third = ctx.chord.tones[1] !== undefined ? root + pc(ctx.chord.tones[1]! - ctx.chord.root) : root;
  if (rng.chance(ballad(ctx) ? 0.5 : 0.35)) out.push(note(6, 3, rng.chance(0.5) && fifth ? root + 7 : third, 0.72));
  const next = chordAt(ctx.sketch, ctx.bar + 1);
  if (pc(next.root) !== pc(ctx.chord.root) && rng.chance(0.55)) {
    const target = bassRoot(next, bassLowest(ctx.family));
    const step = [target - 2, target + 2, target - 1, target + 1].find((p) => ctx.sketch.scale.contains(p) && clear(p, at(ctx.bar, 10), 2 * STEP));
    if (step !== undefined) out.push({ tick: at(ctx.bar, 10), length: 1.8 * STEP, pitch: step, velocity: 0.75, role: 'bass' });
  }
  return out;
}

/**
 * The jig's lilt (24 Nov): its threes are not even. The first eighth leans, the second comes late and light, the third
 * just after its place: long, short, middling, as a fiddler bows "diddly".
 */
export function lilted(tick: number, bar: number): number {
  const group = BAR / 2;
  const into = tick - bar * BAR;
  const g = Math.floor(into / group);
  const p = (into - g * group) / group;
  const to = p <= 1 / 3 ? p * 1.12 : p <= 2 / 3 ? 0.3733 + (p - 1 / 3) * 0.95 : 0.69 + (p - 2 / 3) * 0.93;
  return bar * BAR + Math.round((g + to) * group);
}

function tripleChords(ctx: BarContext, meter: Meter): NoteEvent[] {
  if (!ctx.section.roles.includes('chords')) return [];
  const hand = handFor(ctx.family.id, rhythmFor(ctx.family, ctx.sketch.seed).playing);
  const ornate = hand && playHand(ctx, hand, 12);
  if (ornate) return ornate;
  const voicing = guitarVoicing(ctx.chord).slice(-4);
  const out: NoteEvent[] = [];
  const stroke = (step: number, dir: 'down' | 'up', v: number, length: number, mute?: 'dead') =>
    (dir === 'up' ? [...voicing].reverse().slice(0, 3) : voicing).forEach((pitch, order) =>
      out.push({ tick: at(ctx.bar, step), length: length * STEP, pitch, velocity: v, role: 'chords', voice: 'guitar', stroke: { dir, order, ...(mute ? { mute } : {}) } }),
    );
  const e = ctx.intent.energy;
  if (ctx.section.kind === 'break') {
    stroke(0, 'down', 0.55, 11);
    return out;
  }
  const r = ctx.intent.richness;
  if (meter === '3/4') {
    // The pah-pah on two and three (just two, stripped back; a lift on the "and" of three, rich).
    for (const st of r < 0.25 ? [4] : [4, 8]) stroke(st, 'down', 0.5 + 0.2 * e, 3);
    if (r > 0.7) stroke(10, 'up', 0.4, 1.5);
    return out;
  }
  if (ballad(ctx)) {
    // The ballad's piano: the chord on every eighth, soft, the beats leaning in (the twelve-eight triplets).
    // Stacked up from the root as a pianist voices it (never the seventh next to the root); three notes stripped
    // back, the seventh too as it gets richer; only on the beats when stripped right back.
    const rootAt = 55 + pc(ctx.chord.root - 55);
    const notes = ctx.chord.intervals.slice(0, r < 0.35 ? 3 : 4).map((iv) => rootAt + iv);
    // Not a block chord on every eighth (it stomped, 20 Nov): the chord softly on each big beat, held, and the right
    // hand rolling the triplets through its upper notes one at a time, quieter still.
    for (const st of [0, 6]) for (const pitch of notes) out.push({ tick: at(ctx.bar, st), length: 5.6 * STEP, pitch, velocity: 0.36 + 0.08 * e, role: 'chords' });
    if (r >= 0.2) {
      const upper = notes.slice(1);
      // (Its way of rolling, one a piece: up and down, climbing, or leaving the second of each three.)
      const rolls: [number, number, number][][] = [[[2, 0, 0], [4, 1, 1], [8, 2, 0], [10, 3, 1]], [[2, 0, 0], [4, 1, 0], [8, 0, 1], [10, 1, 1]], [[2, 0, 1], [4, 1, 0], [8, 2, 1], [10, 0, 0]], [[4, 1, 1], [8, 2, 0], [10, 0, 1]]];
      rolls[Math.max(0, makeRng(ctx.pattern, 'triple/roll').int(-1, rolls.length - 1))]!.forEach(([st, k, up]) => out.push({ tick: at(ctx.bar, st), length: 2.6 * STEP, pitch: upper[k % upper.length]! + (up ? 12 : 0), velocity: 0.24 + 0.06 * e, role: 'chords' }));
    }
    return out;
  }
  // The jig, reworked (24 Nov, the author heard both ways of strumming it: "very boring and lacks liveliness"). A session
  // guitarist drives: down-up-down, down-up-down, the first of each three dug in and the rest brushed, the bass moving
  // under the chord (its third, its fifth) so a held chord still goes somewhere, and it builds: the first time round
  // bass notes and the chord rung under the tune, then the drive, then the drive with chops and pushes across the beat.
  const rng = ctx.rng('triple/strum');
  const at0 = ctx.sketch.sections.findIndex((x) => x.id === ctx.section.id);
  const nth = (ctx.sketch.chapter ?? 0) * 2 + ctx.sketch.sections.slice(0, Math.max(0, at0)).filter((x) => x.roles.includes('drums')).length;
  const gear = ctx.section.kind === 'intro' ? 0 : Math.min(2, nth + (fullHook(ctx.section) ? 1 : 0));
  const held = chordAt(ctx.sketch, Math.max(0, ctx.bar - 1)).symbol === ctx.chord.symbol && ctx.inSection % 2 === 1;
  const all = guitarVoicing(ctx.chord);
  // The bass under the second bar of a held chord: its third, or its fifth, below the rest.
  const turned = (k: 1 | 2) => {
    const want = ctx.chord.tones[k];
    const p = want === undefined ? undefined : [0, 1, 2, 3, 4, 5, 6, 7, 8].map((d) => all[0]! + d - 4).find((x) => x >= 40 && pc(x) === pc(want));
    return p ?? all[0]!;
  };
  const low = held ? turned(makeRng(ctx.pattern, 'triple/bassline').chance(0.6) ? 1 : 2) : all[0]!;
  const pick = (st: number, pitch: number, v: number, length: number) => out.push({ tick: at(ctx.bar, st), length: length * STEP, pitch, velocity: Math.min(1, v), role: 'chords', voice: 'guitar', stroke: { dir: 'down', order: 0, finger: true } });
  const strum = (st: number, dir: 'down' | 'up', strings: number, v: number, length: number, mute?: 'dead') => {
    const top = all.slice(-strings);
    (dir === 'up' ? [...top].reverse() : top).forEach((pitch, order) => out.push({ tick: at(ctx.bar, st), length: length * STEP, pitch, velocity: Math.max(0.2, Math.min(1, v + 0.04 * (rng.next() - 0.5))), role: 'chords', voice: 'guitar', stroke: { dir, order, spread: dir === 'up' ? 0.7 : 0.85, ...(mute ? { mute } : {}) } }));
  };
  const v = 0.42 + 0.16 * e;
  if (gear === 0) {
    // Rung under the tune: the bass, the chord answering it.
    pick(0, low, v + 0.24, 6);
    strum(2, 'down', 3, v, 4);
    pick(6, all[1] ?? low, v + 0.12, 6);
    strum(8, 'up', 3, v - 0.04, 4);
    return out;
  }
  const turn = ctx.inSection % 4 === 3;
  if (turn) {
    // Across the beat: threes against twos, digging in towards the next phrase.
    for (let k = 0; k < 6; k++) strum(2 * k, k % 2 ? 'up' : 'down', k % 2 ? 3 : 5, v + (k % 2 ? -0.06 : 0.2) + 0.015 * k, 1.7);
    if (gear === 2) strum(11, 'up', 3, v, 0.9);
    return out;
  }
  for (const half of [0, 6]) {
    // Down-up-down, the first on the bass strings.
    if (half === 0 || !held) pick(half, half ? (all[1] ?? low) : low, v + 0.22, 2);
    strum(half, 'down', half ? 4 : 5, v + (half ? 0.16 : 0.26), 1.8);
    if (gear === 2 && half === 6 && ctx.inSection % 2 === 1) {
      // A chop in place of the up, and the push: the last chord early, held over.
      strum(half + 2, 'down', 4, v, 0.8, 'dead');
      strum(half + 3, 'up', 3, v + 0.08, 0.9);
      strum(half + 4, 'down', 4, v + 0.2, 2);
    } else {
      strum(half + 2, 'up', 3, v - 0.14, 1.6);
      strum(half + 4, 'down', 3, v + 0.02, 1.6);
      if (gear === 2) strum(half + 5, 'up', 2, v - 0.12, 0.9);
    }
  }
  if (r < 0.25) return out.filter((x) => x.stroke!.dir === 'down' && !x.stroke!.mute);
  return out;
}

/**
 * The arrangement in triple time (the soul ballad, 20 Nov: what made Motown): a pad (the organ) holding the chord
 * under every section that has one, the group singing oohs under each chorus, and an answer where the lead's line
 * ends early in a bar (the end of its call, sung back on the chord). Nothing that rubs with the tune, the bass or
 * the chords.
 */
function tripleBacking(ctx: BarContext, motif: Motif, meter: Meter, tune: NoteEvent[], band: NoteEvent[]): NoteEvent[] {
  const f = ctx.family;
  const out: NoteEvent[] = [];
  const tones = ctx.chord.intervals.slice(0, 4);
  const full = fullHook(ctx.section);
  const vowel = ctx.intent.mood < 0.45 ? 'oo' : 'ah';
  const barLength = TRIPLE_STEPS * STEP - STEP / 2;
  if (f.palette.padUnder && ctx.section.roles.includes('chords') && ctx.section.kind !== 'intro' && (f.palette.padUnder !== 'drops' || ctx.section.kind === 'drop')) {
    // The organ: the root low, the chord stacked above it.
    const root = 48 + pc(ctx.chord.root - 48);
    for (const iv of [0, ...tones.slice(1)]) out.push({ tick: at(ctx.bar, 0), length: barLength, pitch: root + iv + (iv ? 12 : 0), velocity: 0.55, role: 'texture', voice: 'pad' });
  }
  if (f.oohs === 'chorus' && full) {
    const pcs = tones.map((iv) => pc(ctx.chord.root + iv));
    const notes = Array.from({ length: 17 }, (_, i) => 55 + i).filter((p) => pcs.includes(pc(p)));
    const pick = notes.length <= 3 ? notes : [notes[0]!, notes[Math.floor(notes.length / 2)]!, notes[notes.length - 1]!];
    for (const pitch of pick) out.push({ tick: at(ctx.bar, 0), length: barLength, pitch, velocity: 0.42, role: 'backing', voice: 'ooh', sing: { vowel, swell: 0.4 } });
  }
  if (f.respond && ctx.section.roles.includes('hook') && ctx.section.kind !== 'intro') {
    const here = tune.filter((n) => n.tick < (ctx.bar + 1) * BAR);
    const end = here.length ? Math.max(...here.map((n) => (n.tick + n.length - ctx.bar * BAR) / STEP)) : 0;
    if (end <= TRIPLE_STEPS / 2) {
      // The call's end, sung back on the chord from just after the line ends.
      const tail = motif.a.slice(-2);
      const from = Math.max(Math.ceil(end) + 1, here.length ? 0 : beatSteps(meter));
      tail.forEach((n, k) => {
        const step = from + 2 * k;
        if (step >= TRIPLE_STEPS) return;
        const options = Array.from({ length: 9 }, (_, d) => n.pitch - 4 + d).filter((p) => isChordTone(ctx.chord, p));
        const pitch = options.reduce((x, p) => (Math.abs(p - n.pitch) < Math.abs(x - n.pitch) ? p : x), options[0] ?? n.pitch);
        out.push({ tick: at(ctx.bar, step), length: Math.min(3, TRIPLE_STEPS - step) * STEP - STEP / 4, pitch, velocity: 0.45 - 0.05 * k, role: 'backing', voice: 'echo', sing: { vowel } });
      });
    }
  }
  const sounding = [...tune, ...band];
  const rubs = (e: NoteEvent) => sounding.some((x) => x.tick < e.tick + e.length && e.tick < x.tick + x.length && [1, 11].includes(Math.abs(x.pitch - e.pitch) % 12));
  return out.filter((e) => !rubs(e));
}

/** Compose a piece in three-four or six-eight. */
export function composeTriple(family: Family, seed: number, options: PlanOptions = {}): Composition {
  const meter = family.meter!;
  const planned = planSketch(family, seed, options);
  const beatBpm = planned.bpm;
  const sketch: Sketch = { ...planned, bpm: Math.round(tickBpm(meter, beatBpm)), meter: { name: meter, beatBpm } };
  // A later chapter carries the first chapter's tune (the same car), moved into its key and onto its chords.
  const first = options.chapter ? planSketch(family, seed, { ...options, chapter: 0, scene: undefined, from: undefined }) : null;
  const motif0 = first ? carryTriple(planTripleMotif(takeOf({ ...first, meter: sketch.meter }, options.tweaks?.tune), meter), first, sketch, meter) : planTripleMotif(takeOf(sketch, options.tweaks?.tune), meter);
  // Chords varied on repeats where the tune fits, and the silences, as in four-four (20 Nov).
  const varied: Sketch = { ...sketch, varied: varyHarmony(sketch, family, motif0, fullHook) };
  Object.assign(sketch, varied, { silences: planSilence(varied, family) });
  const motif = motif0;
  const intent = sketchIntent(family, sketch);
  const jig = meter === '6/8' && family.groove !== 'ballad';
  const handed = !!handFor(family.id, rhythmFor(family, seed).playing);
  const play = (b: number, section?: import('./types.ts').PlannedSection) => {
    const ctx = barContext(sketch, family, b, intent.snapshot(b * BAR), section);
    // (Another take of a part: its own choices drawn afresh, as in four-four.)
    const take = (part: 'drums' | 'bass' | 'rhythm' | 'arrange'): typeof ctx => {
      const t = options.tweaks?.[part];
      return t ? { ...ctx, pattern: takeOf(sketch, t).seed, rng: (purpose: string) => makeRng(takeOf(sketch, t).seed, `${part}/${ctx.section.id}/${b}/${purpose}`) } : ctx;
    };
    const tune = tripleHook(ctx, motif, meter);
    const band = [...tripleBass(take('bass'), meter, tune), ...tripleChords(take('rhythm'), meter)];
    const events = [...tripleDrums(take('drums'), meter), ...band, ...tune, ...tripleBacking(take('arrange'), motif, meter, tune, band)];
    // The chords give way to the tune: a note a semitone from a tune note sounding with it is left out.
    const rubs = (e: NoteEvent) => tune.some((t) => t.tick < e.tick + e.length && e.tick < t.tick + t.length && [1, 11].includes(Math.abs(t.pitch - e.pitch) % 12));
    const kept = events.filter((e) => e.role !== 'chords' || !rubs(e)).sort((x, y) => x.tick - y.tick).map((e) => (jig ? { ...e, tick: lilted(e.tick, b), length: Math.max(STEP / 4, Math.min(e.length, (b + 1) * BAR - lilted(e.tick, b))) } : e));
    return applySilence(bassUnderSurprises(handed ? clearHand(kept, ctx.chord.tones) : kept, sketch, b), section ? undefined : sketch.silences?.[b], b, meter);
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
