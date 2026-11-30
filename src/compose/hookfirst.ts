// The hook first, then the chords found for it (26 Nov, the author: "often bands will write a hook or theme and then construct
// the song around that idea"; "keep it as a variation option"). In a share of pieces (a style's `hookFirst`) the hook's line is
// written with no chords under it, shaped only as a tune is (steps, a peak inside, a span to sing, settling on the key's steady
// notes at its ends); then each bar is given the chord from the style's own vocabulary that fits its notes best, moving as the
// style's progressions move. The rest choose the chords first, as before.

import { makeRng, type Rng } from '../core/rng.ts';
import type { Family } from '../families/types.ts';
import { avoidNotes, chordOn, isChordTone, type Chord } from '../theory/chords.ts';
import { pc } from '../theory/pitch.ts';
import { Scale, type Mode } from '../theory/scales.ts';
import { diatonicChord, noFlatNinth } from './plan.ts';
import { cry, cryScore, hookRhythm, tuneTones } from './players.ts';
import { FAMILIES } from '../families/index.ts';
import type { Sketch } from './types.ts';

type Degree = number | readonly [number, Mode];

/** A hook's line with no chords under it: 64 candidates, scored as a tune; one of the best three. */
export function freeLine(rhythm: [number, number][], tones: number[], scale: Scale, rng: Rng, plaintive = false, homeFirst = false): number[] {
  const steady = new Set([0, scale.mode === 'ionian' || scale.mode === 'mixolydian' || scale.mode === 'lydian' ? 4 : 3, 7].map((x) => pc(scale.tonic + x)));
  const strong = rhythm.map(([st, len]) => st % 4 === 0 || len >= 4);
  const scored: { pitches: number[]; score: number }[] = [];
  for (let c = 0; c < 64; c++) {
    let i = rng.int(2, Math.max(2, tones.length - 3));
    // (A third are sequences, a classical game: a figure of three or four notes, then again a step lower or higher.)
    const sequence = rng.chance(0.33) ? { cell: rng.int(3, 4), by: rng.pick([-1, -1, 1]) } : null;
    const shape = rng.chance(0.5) ? null : rng.int(0, 3);
    const span = rng.int(3, 7);
    const low = rng.int(0, Math.max(0, tones.length - 1 - span));
    const pitches = rhythm.map((_, k) => {
      if (shape === null) {
        i = Math.max(0, Math.min(tones.length - 1, i + rng.pick([-2, -1, -1, 0, 1, 1, 2])));
        return tones[i]!;
      }
      const x = rhythm.length > 1 ? k / (rhythm.length - 1) : 0;
      const y = [Math.sin(Math.PI * x), 1 - x, x, 1 - Math.sin(Math.PI * x)][shape]!;
      return tones[Math.max(0, Math.min(tones.length - 1, Math.round(low + span * y) + rng.pick([-1, 0, 0, 1])))]!;
    });
    if (sequence && pitches.length >= 2 * sequence.cell) {
      for (let k = sequence.cell; k < pitches.length; k++) {
        const j = tones.indexOf(pitches[k - sequence.cell]!) + sequence.by;
        pitches[k] = tones[Math.max(0, Math.min(tones.length - 1, j))]!;
      }
    }
    // (A plaintive style's cry, as a hook over chords chosen first has it: Motown, the soul ballad.)
    if (plaintive) pitches.splice(0, pitches.length, ...cry(pitches, rhythm, tones, true, rng));
    let score = (sequence ? 1.5 : 0) + (plaintive ? cryScore(pitches, rhythm) : 0);
    pitches.forEach((p, k) => {
      if (k > 0) {
        const d = Math.abs(p - pitches[k - 1]!);
        score += d <= 2 ? 1.5 : d <= 4 ? 0.5 : d > 7 ? -3 : -0.5;
      }
    });
    const top = Math.max(...pitches);
    const range = top - Math.min(...pitches);
    if (range >= 5 && range <= 12) score += 4;
    const peak = pitches.indexOf(top);
    if (peak > 0 && peak < pitches.length - 1) score += 3;
    // Settling at its ends on the key's steady notes; strong notes elsewhere free (the chords will be found for them).
    const firstStrong = strong.indexOf(true);
    // (Where the chorus must open on the home chord, its first bar's main notes on that chord: Britpop, Euro-disco.)
    if (firstStrong >= 0 && steady.has(pc(pitches[firstStrong]!))) score += homeFirst ? 6 : 2;
    if (homeFirst) score -= 3 * pitches.filter((p, k) => rhythm[k]![0] < 16 && (rhythm[k]![0] % 8 === 0 || rhythm[k]![1] >= 4) && !steady.has(pc(p))).length;
    if (steady.has(pc(pitches.at(-1)!))) score += 2;
    score -= 0.5 * pitches.slice(1).filter((p, k) => p === pitches[k]).length;
    // A hook implies its chords: within each bar, the notes on its main beats (one and three, and those held) a third, fifth or
    // sixth apart, as one chord's notes are, so there is a chord to be found for them.
    for (const bar of [0, 1]) {
      const main = pitches.filter((_, k) => Math.floor(rhythm[k]![0] / 16) === bar && (rhythm[k]![0] % 8 === 0 || rhythm[k]![1] >= 4));
      for (let a = 0; a < main.length; a++) for (let b = a + 1; b < main.length; b++) score += [0, 3, 4, 5, 7, 8, 9].includes(Math.abs(main[a]! - main[b]!) % 12) ? 1 : -1.5;
    }
    scored.push({ pitches, score });
  }
  scored.sort((a, b) => b.score - a.score);
  const near = scored.slice(0, 3).filter((x) => x.score >= scored[0]!.score - 2);
  return near[rng.int(0, near.length - 1)]!.pitches;
}

/** The chords a style uses: every degree in its progressions (its simple ones, unless it leans rich). */
function vocabulary(family: Family): Degree[] {
  const progs = family.richness ? family.progressions : family.progressions.filter((p) => p.colour === 'simple');
  const out = new Map<string, Degree>();
  for (const p of progs.length ? progs : family.progressions) for (const d of p.degrees) out.set(JSON.stringify(d), d);
  return [...out.values()];
}

/** How the style moves from chord to chord: each pair of neighbours in its progressions (round the loop too). */
function moves(family: Family): Set<string> {
  const out = new Set<string>();
  for (const p of family.progressions) p.degrees.forEach((d, i) => out.add(`${JSON.stringify(d)}>${JSON.stringify(p.degrees[(i + 1) % p.degrees.length])}`));
  return out;
}

/**
 * A piece's sketch with its hook written first and its progression found for it: a chord a bar, over the hook's cycle (four
 * bars, or eight where the hook is long). Unchanged for a piece that chooses its chords first.
 */
export function hookFirst(sketch: Sketch, family: Family): Sketch {
  if (!sketch.hookFirst || sketch.meter || sketch.newChords) return sketch;
  const scale = sketch.scale;
  const tonic = scale.tonic;
  // (The rhythm as the tune will have it: the same stream planMotif draws it from.)
  const rhythm = hookRhythm(sketch, makeRng(sketch.seed, 'hook/motif'));
  const tones = tuneTones(sketch);
  const line = freeLine(rhythm, tones, scale, makeRng(sketch.seed, 'hook/first'), FAMILIES[sketch.familyId]?.melody === 'plaintive', !!family.verseProgressions?.length);
  const long = sketch.hookShape === 'long';
  const bars = long ? 8 : 4;
  // The whole cycle's notes, bar by bar: the line in each two-bar phrase (the third a third higher where the hook is long), the
  // last one ending home.
  const higher = line.map((p) => tones[Math.min(tones.length - 1, tones.indexOf(p) + 2)] ?? p);
  const homeNotes = tones.filter((p) => pc(p) === pc(tonic));
  const ended = [...line];
  if (homeNotes.length) ended[ended.length - 1] = homeNotes.reduce((x, p) => (Math.abs(p - line.at(-1)!) < Math.abs(x - line.at(-1)!) ? p : x));
  const notesIn = (bar: number) => {
    const k = Math.floor(bar / 2);
    const pitches = k === bars / 2 - 1 ? ended : long && k === 2 ? higher : line;
    return rhythm.map(([step, length], j) => ({ step, length, pitch: pitches[j]! })).filter((n) => Math.floor(n.step / 16) === bar % 2);
  };
  const notes = sketch.progression.notes;
  const vocab = vocabulary(family);
  const chordOf = (d: Degree): Chord =>
    typeof d === 'number' ? noFlatNinth(diatonicChord(scale, d, notes), d, scale, tonic) : noFlatNinth(chordOn(new Scale(tonic, d[1]), d[0], notes), d, scale, tonic);
  const chords = vocab.map(chordOf);
  const fits = (bar: number, c: Chord) => {
    let s = 0;
    for (const n of notesIn(bar)) {
      const strong = n.step % 4 === 0 || n.length >= 4;
      const w = strong ? 1 + n.length / 4 : 0.3;
      if (isChordTone(c, n.pitch)) s += 3 * w;
      else if (avoidNotes(c).has(pc(n.pitch))) s -= 3 * w;
      else if (strong) s -= 2 * w;
    }
    return s;
  };
  const style = moves(family);
  const noise = makeRng(sketch.seed, 'hook/first/chords');
  const at = Array.from({ length: bars }, (_, b) =>
    // (A style whose chorus is the lift out of a minor verse opens it on the home chord: Euro-disco's major chorus.)
    vocab.map((d, i) => fits(b, chords[i]!) + (b === 0 && typeof d === 'number' && d === 0 ? (family.verseProgressions?.length ? 100 : 2) : 0) + (b === bars - 1 && pc(chords[i]!.root) === pc(tonic) ? 1.5 : 0) + 0.4 * (noise.next() - 0.5)),
  );
  const step = (a: number, b: number) => {
    if (a === b) return -0.8;
    let s = style.has(`${JSON.stringify(vocab[a])}>${JSON.stringify(vocab[b])}`) ? 0.7 : 0;
    const by = (pc(chords[b]!.root) - pc(chords[a]!.root) + 12) % 12;
    if (by === 5) s += 0.6;
    else if (by === 2 || by === 10) s += 0.2;
    return s;
  };
  // The best way through, bar by bar (and back round to the first: it loops).
  const best: number[][] = [at[0]!.map((x) => x)];
  const from: number[][] = [];
  for (let b = 1; b < bars; b++) {
    best.push(vocab.map((_, j) => {
      let top = -Infinity;
      let arg = 0;
      vocab.forEach((_, i) => {
        const v = best[b - 1]![i]! + step(i, j) + (b === bars - 1 ? step(j, 0) * 0.5 : 0);
        if (v > top) [top, arg] = [v, i];
      });
      (from[b] ??= [])[j] = arg;
      return top + at[b]![j]!;
    }));
  }
  let j = best[bars - 1]!.reduce((x, v, i, a) => (v > a[x]! ? i : x), 0);
  const path = [j];
  for (let b = bars - 1; b > 0; b--) path.unshift((j = from[b]![j]!));
  return {
    ...sketch,
    hookLine: { seed: sketch.seed, pitches: line },
    progression: { chords: path.map((i) => chords[i]!), barsPerChord: 1, notes, note: 'found for the hook' },
  };
}
