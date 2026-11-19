// The hit-craft critic: scores a composed piece on what makes music catch, so the composer can make several
// candidates and play the strongest. Each measure is 0–1 with a name a person can read, so a choice can be
// explained. The weights come from the design plan's hit craft and the author's listening (17–18 Nov): a catchy
// start ("if it's dull you give up"), a singable hook, simple chords, nothing jarring.

import { PPQ } from '../core/time.ts';
import { isChordTone } from '../theory/chords.ts';
import { syncopation } from '../theory/rhythm.ts';
import type { Composition } from './compose.ts';
import { chordAt } from './plan.ts';
import { fullHook } from './players.ts';
import { FAMILIES } from '../families/index.ts';

const STEP = PPQ / 4;

export interface Measure {
  /** What it measures, in words. */
  name: string;
  /** 0 (poor) to 1 (strong). */
  value: number;
  weight: number;
}

export interface Critique {
  /** Weighted mean of the measures, 0–1. */
  score: number;
  measures: Measure[];
}

const clamp = (x: number) => Math.max(0, Math.min(1, x));

/** The hook's phrase notes as (bar offset, step, pitch, length), from the motif's two-bar segments. */
function hookNotes(c: Composition) {
  return c.motif.segments.flatMap((seg, i) => seg.map((n) => ({ bar: i * 2 + Math.floor(n.step / 16), step: n.step % 16, pitch: n.pitch, length: n.length })));
}

export function critique(c: Composition): Critique {
  const { sketch } = c;
  const measures: Measure[] = [];
  const add = (name: string, value: number, weight: number) => measures.push({ name, value: clamp(value), weight });

  // A catchy start: the full hook early. 15 s or sooner is ideal; 40 s is the limit the planner keeps to.
  const first = sketch.sections.find(fullHook) ?? sketch.sections.find((s) => s.roles.includes('hook'));
  const seconds = first ? (first.startBar * 4 * 60) / sketch.bpm : 60;
  add('the hook arrives early', 1 - (seconds - 15) / 25, 2);

  // A singable hook: within about an octave, mostly by step, with a clear high point.
  const notes = hookNotes(c);
  const pitches = notes.map((n) => n.pitch);
  const span = Math.max(...pitches) - Math.min(...pitches);
  add('the hook is singable', span >= 4 && span <= 12 ? 1 : span < 4 ? 0.5 : 1 - (span - 12) / 8, 1.5);
  const steps = pitches.slice(1).map((p, i) => Math.abs(p - pitches[i]!));
  add('the hook moves mostly by step', steps.length ? steps.filter((d) => d <= 2).length / steps.length / 0.6 : 0.5, 1);

  // The hook agrees with the chords on the strong beats.
  const startBar = first?.startBar ?? 0;
  const strong = notes.filter((n) => n.step % 4 === 0);
  const agree = strong.filter((n) => isChordTone(chordAt(sketch, startBar + n.bar), n.pitch)).length;
  add('the hook sits on the chords', strong.length ? agree / strong.length : 0.5, 1.5);

  // Rhythm with some life: a little syncopation in the hook, not none and not a scramble.
  const pattern = new Array(16).fill(0);
  for (const n of notes) if (n.bar % 2 === 0) pattern[n.step] = 1;
  const sync = syncopation(pattern);
  add('the hook has a lilt', sync === 0 ? 0.3 : sync <= 8 ? 1 : 1 - (sync - 8) / 10, 1);

  // Chords that suit the style: simple, as the author prefers, except where a style lives on richer harmony.
  const lean = FAMILIES[sketch.familyId]?.richness ?? 0;
  add('the chords suit the style', sketch.progression.notes >= 5 ? 0.35 + 0.65 * Math.min(1, 2 * lean) : 1 - 0.4 * lean, 1);

  // Nothing jarring: semitone rubs between hook, chords and bass in the first full hook section.
  let rubs = 0;
  const bars = Math.min(first?.bars ?? 8, 8);
  for (let b = startBar; b < startBar + bars; b++) {
    const ev = c.bar(b).filter((e) => e.role !== 'drums');
    for (const a of ev) {
      for (const x of ev) {
        if (x.pitch <= a.pitch) continue;
        const overlap = Math.min(a.tick + a.length, x.tick + x.length) - Math.max(a.tick, x.tick);
        if (overlap >= STEP && (x.pitch - a.pitch) % 12 === 1) rubs++;
      }
    }
  }
  add('nothing jarring', 1 - rubs / bars / 1.5, 2);

  // The tune comes home: the answer ends on the key's home note (or at least on its chord), which is what makes a
  // hook feel finished and makes you want it again.
  const last = c.motif.b[c.motif.b.length - 1];
  const lastBar = startBar + c.motif.segments.length * 2 - 1;
  const home = last && (last.pitch - sketch.scale.tonic + 120) % 12 === 0;
  add('the tune comes home', home ? 1 : last && isChordTone(chordAt(sketch, lastBar), last.pitch) ? 0.6 : 0.2, 1);

  const total = measures.reduce((t, m) => t + m.weight, 0);
  return { score: measures.reduce((t, m) => t + m.value * m.weight, 0) / total, measures };
}
