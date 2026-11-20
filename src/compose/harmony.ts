// The chords varied on repeats (the author, 19 Nov: "the underlying chords can feel a little repetitive now"). A
// loop of four chords for three minutes is the style in house, but players keep it alive: on a later pass a chord is
// swapped for a near relative that shares two of its notes (I becomes vi, IV becomes ii), a major four turns minor
// for a bar (the wistful borrowed iv), or the last bar of a section turns to the dominant so the next one lands. The
// first time round is always as written, so the progression can be learned, and the tune always still fits: a swap
// is only made where every note of the tune over that bar sits in the new chord (on the beats) or clear of it (between).

import { phraseLean } from '../core/order.ts';
import { makeRng } from '../core/rng.ts';
import { PPQ } from '../core/time.ts';
import type { Family } from '../families/types.ts';
import { avoidNotes, chordOn, isChordTone, isDiminished, type Chord } from '../theory/chords.ts';
import { pc } from '../theory/pitch.ts';
import { Scale, type Mode } from '../theory/scales.ts';
import { diatonicChord } from './plan.ts';
import type { Motif } from './players.ts';
import type { PlannedSection, Sketch } from './types.ts';

const MAJORISH: Mode[] = ['ionian', 'lydian', 'mixolydian'];

/** The tune's notes over one bar of a section, as [step in the bar, pitch], or none where it rests. */
function tuneIn(motif: Motif, section: PlannedSection, bar: number, full: boolean, per = 16): [number, number][] {
  if (!section.roles.includes('hook')) return [];
  const cycle = motif.segments.length * 2;
  const inCycle = (bar - section.startBar) % cycle;
  const segment = Math.floor(inCycle / 2);
  if (!full && segment !== 0) return [];
  const half = inCycle % 2;
  return motif.segments[segment]!.filter((n) => Math.floor(n.step / per) === half).map((n) => [n.step - per * half, n.pitch]);
}

/** Whether a chord sits under these tune notes: chord tones on the beats, nothing a semitone above a chord tone. */
function fits(chord: Chord, notes: [number, number][], beat = 4): boolean {
  if (isDiminished(chord)) return false;
  const avoid = avoidNotes(chord);
  return notes.every(([step, p]) => (step % beat === 0 ? isChordTone(chord, p) : true) && !avoid.has(pc(p)));
}

/** Near relatives of a chord in the key: the chords a third away that share two notes, and a borrowed minor four. */
function relatives(scale: Scale, chord: Chord): Chord[] {
  // As sevenths: vi7 holds every note of I (Am7 is C with an A under it), so the tune fits it wherever it fit I.
  const notes = 4;
  const degree = scale.steps.findIndex((s) => (scale.tonic + s) % 12 === pc(chord.root));
  if (degree < 0) return [];
  const out: Chord[] = [];
  // A third below (I → vi, IV → ii, V → iii) and a third above (I → iii, IV → vi).
  for (const d of [degree + 5, degree + 2]) out.push(diatonicChord(scale, d % 7, notes));
  // In a major key, the four turned minor: the chord borrowed from the parallel minor.
  if (degree === 3 && MAJORISH.includes(scale.mode)) out.push(chordOn(new Scale(scale.tonic, 'aeolian'), 3, notes));
  return out.filter((c) => pc(c.root) !== pc(chord.root) && !c.tones.some((t) => !scale.contains(t) && !isBorrowedFour(scale, c)));
}

const isBorrowedFour = (scale: Scale, c: Chord) => pc(c.root) === pc(scale.tonic + 5);

/** The dominant of the key, as a seventh: major in minor keys too (borrowed from the harmonic minor), as players do. */
function dominant(scale: Scale): Chord {
  return chordOn(new Scale(scale.tonic, MAJORISH.includes(scale.mode) ? 'ionian' : 'harmonicMinor'), 4, 4);
}

/**
 * The chords that differ from the progression, by bar. Each section after the first time round may vary one chord
 * in a pass (two, in the richer styles), more often the richer the style and the later the chapter; the tonic, the
 * home chord, is left alone. And a section's last bar may turn to the dominant when the next section starts at home.
 */
export function varyHarmony(sketch: Sketch, family: Family, motif: Motif, fullHook: (s: PlannedSection) => boolean): Record<number, Chord> {
  const out: Record<number, Chord> = {};
  const scale = sketch.scale;
  const firstFull = sketch.sections.find(fullHook);
  const lean = family.richness ?? 0;
  const chapter = sketch.chapter ?? 0;
  // Bars of twelve steps in 3/4 and 6/8 (a beat every four, or six).
  const per = sketch.meter ? 12 : 16;
  const beat = sketch.meter?.name === '6/8' ? 6 : 4;
  sketch.sections.forEach((s, k) => {
    // (Not under a verse in its own colour: the tune there is refitted to it already.)
    if (s.kind === 'intro' || s.kind === 'build' || s.harmony === 'verse') return;
    const { chords, barsPerChord } = s.harmony === 'bridge' && sketch.bridge ? sketch.bridge : sketch.progression;
    const passBars = chords.length * barsPerChord;
    if (passBars < 2) return;
    const rng = makeRng(sketch.seed, `harmony/${chapter}/${s.id}`);
    const full = fullHook(s);
    // The first statement of the hook, and the first time round in any section of the first chapter, as written.
    const plain = !chapter && s === firstFull;
    const passes = Math.ceil(s.bars / passBars);
    const chance = Math.min(0.95, 0.65 + 0.3 * lean + 0.1 * Math.min(3, chapter));
    // A section heard before (the second chorus) may vary from its first pass; a new one is first heard as written.
    const heard = chapter > 0 || sketch.sections.slice(0, k).some((x) => x.template === s.template);
    for (let pass = heard ? 0 : 1; pass < passes && !plain; pass++) {
      // Weighted by the noise map: chords wander in stretches, not a fresh toss each pass.
      const lean = phraseLean(sketch.seed + 7919 * chapter, (s.startBar + pass * passBars) * 4 * PPQ, 'harmony');
      if (!rng.chance(chance * (1 + 0.5 * lean))) continue;
      // Which chord of the loop: never the first, nor the home chord.
      const slots = chords.map((_, i) => i).filter((i) => i > 0 && pc(chords[i]!.root) !== pc(scale.tonic));
      // Two in a pass now and then: in the richer styles, and more as the journey goes on.
      const howMany = rng.chance((lean >= 0.5 ? 0.4 : 0) + 0.15 * Math.min(3, chapter)) ? 2 : 1;
      for (const i of slots.sort(() => rng.next() - 0.5).slice(0, howMany)) {
        const base = chords[i]!;
        const bars = Array.from({ length: barsPerChord }, (_, b) => s.startBar + pass * passBars + i * barsPerChord + b).filter((b) => b < s.startBar + s.bars);
        if (!bars.length) continue;
        const options = relatives(scale, base).filter((c) => bars.every((b) => fits(c, tuneIn(motif, s, b, full, per), beat)));
        if (!options.length) continue;
        const pick = options[Math.floor(rng.next() * options.length)]!;
        // A chord held for two bars changes only for its second: the change leads on to the next chord.
        for (const b of barsPerChord > 1 ? bars.slice(-1) : bars) out[b] = pick;
      }
    }
    // Into a section that starts at home, the last bar may turn to the dominant (a half cadence), if the tune allows.
    const next = sketch.sections[k + 1];
    const last = s.startBar + s.bars - 1;
    if (!plain && next && pc(sketch.progression.chords[0]!.root) === pc(scale.tonic) && next.harmony !== 'bridge') {
      const dom = dominant(scale);
      const from = out[last] ?? chords[Math.floor((last - s.startBar) / barsPerChord) % chords.length]!;
      if (pc(from.root) !== pc(dom.root) && pc(from.root) !== pc(scale.tonic) && fits(dom, tuneIn(motif, s, last, full, per), beat) && rng.chance(0.25 + 0.4 * lean)) out[last] = dom;
    }
  });
  return out;
}
