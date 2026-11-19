// The turnaround into a new chapter: when the next chapter (a change of scenery, a new time round) starts on another
// chord or in another key, the last two beats of this one play that chord's dominant seventh, leading into it, as a
// band would. The engine applies it where one chapter meets the next, since only it sees both.

import { PPQ } from '../core/time.ts';
import type { Family } from '../families/types.ts';
import { chordOn, type Chord } from '../theory/chords.ts';
import { pc } from '../theory/pitch.ts';
import { Scale } from '../theory/scales.ts';
import { voiceLead } from '../theory/voicing.ts';
import { bassLowest, bassRoot } from './players.ts';
import type { NoteEvent } from './types.ts';

const STEP = PPQ / 4;
const BAR = 4 * PPQ;

/** The dominant seventh that leads into a chord. */
export function dominantOf(chord: Chord): Chord {
  return chordOn(new Scale((pc(chord.root) + 7) % 12, 'mixolydian'), 0, 4);
}

/**
 * A bar's events with its last two beats turned towards `next`: the chords play its dominant (voice-led from what
 * they were playing), the bass plays the dominant's root, a held pad lets go, and any tune note that would rub
 * against the dominant is shortened or left out. Unchanged if the chord doesn't change or already is that dominant.
 */
export function bridgeInto(events: NoteEvent[], bar: number, current: Chord, next: Chord, family: Family): NoteEvent[] {
  if (pc(current.root) === pc(next.root) && current.symbol === next.symbol) return events;
  const dom = dominantOf(next);
  // Already the dominant: unchanged. A minor chord on the same root (v) turns major (V7), as players do.
  if (pc(dom.root) === pc(current.root) && current.tones.some((t) => pc(t) === pc(dom.tones[1]!))) return events;
  const from = bar * BAR + 8 * STEP;
  const end = (bar + 1) * BAR;
  const domPcs = dom.tones.map((t) => pc(t));
  const rubs = (p: number) => domPcs.some((t) => (t - pc(p) + 12) % 12 === 1 || (pc(p) - t + 12) % 12 === 1);
  const cut = (e: NoteEvent): NoteEvent | null => (e.tick >= from ? null : e.tick + e.length > from ? { ...e, length: from - e.tick } : e);
  const chordsBefore = events.filter((e) => e.role === 'chords' && e.tick < from);
  const lastChord = chordsBefore.length ? chordsBefore.filter((e) => e.tick === chordsBefore.at(-1)!.tick).map((e) => e.pitch).sort((a, b) => a - b) : null;
  const hadChordsAfter = events.some((e) => e.role === 'chords' && e.tick + e.length > from);
  const chordVelocity = Math.max(0.5, ...events.filter((e) => e.role === 'chords').map((e) => e.velocity));
  const out: NoteEvent[] = [];
  for (const e of events) {
    if (e.role === 'chords' || (e.role === 'texture' && e.voice === 'pad')) {
      const c = cut(e);
      if (c) out.push(c);
    } else if (e.role === 'bass') {
      if (e.tick >= from) out.push({ ...e, pitch: Math.min(52, bassRoot(dom, bassLowest(family))) });
      else {
        const c = e.tick + e.length > from && rubs(e.pitch) ? cut(e) : e;
        if (c) out.push(c);
      }
    } else if (e.role === 'hook' || e.role === 'backing' || e.role === 'accents') {
      if (e.tick + e.length > from && rubs(e.pitch)) {
        const c = cut(e);
        if (c) out.push(c);
      } else out.push(e);
    } else out.push(e);
  }
  // The dominant on beat 3, held to the bar line, wherever the chords were playing.
  if (hadChordsAfter || lastChord) {
    for (const pitch of voiceLead(dom, lastChord)) out.push({ tick: from, length: end - from - STEP / 4, pitch, velocity: chordVelocity * 0.9, role: 'chords' });
  }
  return out.sort((a, b) => a.tick - b.tick);
}
