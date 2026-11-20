// Structural silence (20 Nov, the author: "structural silence (perhaps as an alternative or add-on to build and
// drop)"): tension from emptiness rather than from rising. Four moves, placed at the joins between sections:
//
// - stop-time: the band hits the one and holds off for two bars while the voice carries on alone (Motown, soul, rock
//   and roll, folk);
// - a pause: the last beat before a chorus left silent, the whole band taking a breath;
// - a cappella: the first bar of a chorus with only the voices, the band crashing back in on the next;
// - a false ending: before the last chorus, a final hit and a bar of nothing, as if it were over, then it comes back.
//
// Chosen by the style's appetite for them (its `silence`, default 0.3), the noise map's lean and a seeded toss; never
// in the intro or the first statement of the tune; at most one move at each join.

import { phraseLean } from '../core/order.ts';
import { makeRng } from '../core/rng.ts';
import { PPQ } from '../core/time.ts';
import type { Family } from '../families/types.ts';
import { fullHook } from './players.ts';
import type { NoteEvent, Sketch } from './types.ts';

const BAR = 4 * PPQ;
const STEP = PPQ / 4;

export type Silence = 'stop' | 'pause' | 'acappella' | 'false-end' | 'gone';

/** The silences of a sketch, by bar. */
export function planSilence(sketch: Sketch, family: Family): Record<number, Silence> {
  const out: Record<number, Silence> = {};
  const appetite = family.silence ?? 0.3;
  if (appetite <= 0) return out;
  const firstFull = sketch.sections.find(fullHook);
  const chorusIndexes = sketch.sections.map((s, i) => (fullHook(s) ? i : -1)).filter((i) => i >= 0);
  const lastChorus = chorusIndexes[chorusIndexes.length - 1] ?? -1;
  sketch.sections.forEach((s, i) => {
    if (i === 0 || s.kind === 'intro' || s.kind === 'build') return;
    const prev = sketch.sections[i - 1]!;
    if (prev.kind === 'build') return;
    const rng = makeRng(sketch.seed, `silence/${sketch.chapter ?? 0}/${s.id}`);
    const lean = 1 + 0.5 * phraseLean(sketch.seed + 7919 * (sketch.chapter ?? 0), s.startBar * BAR, 'silence');
    const chance = (p: number) => rng.chance(Math.min(0.9, p * appetite * lean));
    const intoChorus = fullHook(s);
    const isFirst = !sketch.chapter && s === firstFull;
    // Before the last chorus, now and then, the false ending: the last two bars of the section before.
    if (i === lastChorus && i > 1 && prev.bars >= 8 && prev.roles.includes('drums') && chance(0.35)) {
      out[prev.startBar + prev.bars - 2] = 'false-end';
      out[prev.startBar + prev.bars - 1] = 'gone';
      return;
    }
    if (intoChorus && !isFirst && chance(0.5)) {
      // The voices alone for the chorus's first bar, where there are voices; otherwise a breath before it.
      if (s.roles.includes('hook') && s.kind !== 'drop' && rng.chance(0.4)) out[s.startBar] = 'acappella';
      else out[prev.startBar + prev.bars - 1] = 'pause';
      return;
    }
    if (intoChorus && chance(0.45)) {
      out[prev.startBar + prev.bars - 1] = 'pause';
      return;
    }
    // Out of a chorus into a verse: stop-time for its first two bars, the voice carrying on over the hits.
    if (fullHook(prev) && !intoChorus && s.roles.includes('hook') && s.bars >= 4 && chance(0.5)) {
      out[s.startBar] = 'stop';
      out[s.startBar + 1] = 'stop';
    }
  });
  return out;
}

const band = (e: NoteEvent) => e.role !== 'hook' && e.role !== 'backing';

/** A bar's events as its silence plays them. */
export function applySilence(events: NoteEvent[], silence: Silence | undefined, bar: number, meter?: '3/4' | '6/8'): NoteEvent[] {
  if (!silence) return events;
  const start = bar * BAR;
  const step = (e: NoteEvent) => (e.tick - start) / STEP;
  switch (silence) {
    case 'stop':
      // The band on the one only, short and together (and a crash on the first); the voice carries on.
      return events
        .filter((e) => !band(e) || (step(e) < 0.5 && e.voice !== 'hat' && e.voice !== 'openhat'))
        .map((e) => (band(e) ? { ...e, length: Math.min(e.length, 1.5 * STEP), velocity: Math.min(1, e.velocity * 1.1) } : e));
    case 'pause': {
      // Everything stops for the last beat: a beat of nothing before the chorus (the third in 3/4, the second half of
      // a 6/8 bar).
      const cut = start + (meter === '3/4' ? (2 * BAR) / 3 : meter === '6/8' ? BAR / 2 : 12 * STEP);
      return events.filter((e) => e.tick < cut).map((e) => (e.tick + e.length > cut ? { ...e, length: Math.max(STEP / 2, cut - e.tick) } : e));
    }
    case 'acappella':
      // Only the voices (the tune and the backing singers).
      return events.filter((e) => !band(e));
    case 'false-end':
      // A final hit on the one, held, then nothing: as if the song were over.
      return events.filter((e) => step(e) < 0.5).map((e) => ({ ...e, length: Math.min(e.length, 6 * STEP), velocity: Math.min(1, e.velocity * 1.1) }));
    case 'gone':
      return [];
  }
}
