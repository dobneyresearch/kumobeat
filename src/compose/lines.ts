// How a singer places a line against the beat (16 Dec, DIRECTIONS 22; the author: "I want to continue with the phrasing. This is where
// I hope some of the watermark disappears"). Measured (`npm run measure:lines`), our verses were square: 6-7% of their notes pushed ahead
// of a beat, against about 15% in rock melody, and the few pushes mostly before the weak beats; almost no line was led into from the
// bar before. In rock (Tan, Lustig and Temperley, "Anticipatory Syncopation in Rock", 2019) a stressed syllable is often sung just
// ahead of its beat and held over it, an eighth early at most tempos, a sixteenth in slow songs (the push is about a quarter of a
// second), and mostly ahead of beats 1 and 3: the downbeat about half the times it could be, beat 3 a little more, beats 2 and 4 a
// third to two fifths.
//
// Decided per line and kept: the same verse line is sung the same way every time it comes round, as a singer settles a phrasing.
// How much a style pushes is its own (a soul or pop singer leans ahead; a folk or classical line stays on the beat); each piece
// takes it at its own amount, so some pieces push more than others.
import { makeRng } from '../core/rng.ts';
import type { Family } from '../families/types.ts';
import { shareAt } from '../families/verse.ts';
import type { Sketch } from './types.ts';

/** The share of beat notes with room that a style's singer pushes, ahead of beats 1 and 3 (2 and 4 take about three fifths of it). */
const PUSHY = 0.75;
const SOME = 0.25;
const HABIT: Record<string, number> = {
  // Sung on the beat: tunes of the dance floor's machines, the crowd's, the classical and the old folk ones.
  'celtic-air': 0, 'irish-jig': 0, nocturne: 0, furniture: 0, minimal: 0, crescendo: 0, 'dance-anthem': 0, anthem: 0.1, metal: 0.1,
  // Leaning a little: the jazz and chanson singers (who lay back as often), the ballads, reggae's laid-back line, ska's on-the-beat one.
  'bossa-nova': SOME, 'cafe-jazz': SOME, 'french-chanson': SOME, 'classic-chanson': SOME, chanson: SOME, 'swing-crooner': SOME,
  'soul-ballad': SOME, ska: 0.15, reggae: SOME, country: 0.35,
  // The soul and funk singers already lean in their own hooks: heard blind (16 Dec, lines-v1), the line as written was liked better in
  // Motown, pop funk and soul, the phrased one in Britpop, Euro pop and country ("Interesting that it splits so some of what we have
  // already also still works"). Lighter here.
  motown: SOME, 'wall-of-sound': SOME, soul: SOME, funk: SOME, 'pop-funk': SOME, 'disco-funk': SOME, 'g-funk': SOME,
};

/** How often this style's singer pushes a beat note: its own, or a pop singer's. */
export function pushHabit(family: Family): number {
  return HABIT[family.id] ?? PUSHY;
}

/** Pickups: the share of a style's verse lines led into from the bar before (a pop singer's "and I…"). */
export function pickupHabit(family: Family): number {
  const h = pushHabit(family);
  return h === 0 ? 0 : 0.2 + 0.4 * h;
}

/** This piece's amount of its style's habit, 0.6 to 1.4 of it, by Variation (more adventurous, wider). */
function amount(sketch: Sketch): number {
  const rng = makeRng(sketch.seed, 'lines/amount');
  return 1 + (2 * rng.next() - 1) * (0.2 + 0.4 * shareAt(0.5, sketch.adventure));
}

/** A push's size in 16ths: an eighth at most tempos, a sixteenth in a slow song (about a quarter of a second, either way). */
export const pushSize = (bpm: number): number => (bpm >= 100 ? 2 : 1);

type Note = { step: number; length: number; pitch: number };

/**
 * A line (a two-bar phrase, steps of a 16th from its start) with some of its beat notes sung ahead of the beat and held over it.
 * A note is pushed only where there is room (the note before cut short for it, never below a 16th) and only if it lasts at least an
 * eighth; never the line's first note. `key` names the line, so it is pushed the same way each time. Pushed notes are marked.
 */
export function pushLine<N extends Note>(sketch: Sketch, family: Family, line: readonly N[], key: string): (N & { pushed?: boolean })[] {
  const habit = pushHabit(family) * amount(sketch);
  if (habit <= 0 || sketch.meter || sketch.plainLines) return [...line];
  const size = pushSize(sketch.bpm);
  const out: (N & { pushed?: boolean })[] = line.map((n) => ({ ...n }));
  for (let i = 1; i < out.length; i++) {
    const n = out[i]!;
    if (n.step % 4 !== 0 || n.length < 2 || n.step % 1 !== 0) continue;
    const strong = n.step % 8 === 0;
    if (!makeRng(sketch.seed, `lines/push/${key}/${n.step}`).chance(Math.min(0.9, habit * (strong ? 1 : 0.4)))) continue;
    const to = n.step - size;
    const prev = out[i - 1]!;
    if (prev.step >= to) continue;
    if (prev.step + prev.length > to) {
      if (to - prev.step < 1) continue;
      out[i - 1] = { ...prev, length: to - prev.step };
    }
    out[i] = { ...n, step: to, length: n.length + size, pushed: true };
  }
  return out;
}

/** Whether a line is led into from the bar before (kept per line). */
export function picksUp(sketch: Sketch, family: Family, key: string): boolean {
  if (sketch.meter || sketch.plainLines) return false;
  return makeRng(sketch.seed, `lines/pickup/${key}`).chance(Math.min(0.8, pickupHabit(family) * amount(sketch)));
}

// ---- The chorus's lines, breathing (16 Dec) -------------------------------------------------------------------------------------
// Measured: 96% of hook phrases held their last note to the bar line, so the next line came in with no breath; 79% began on the one;
// and every phrase of a hook had one rhythm (the answer changed only its notes), so the first chorus's bars repeated the rhythm of one
// or two bars before 79% of the time. A singer breathes at the end of a line, longer at the end of a pair of lines; and a chorus's
// second line usually comes home differently from its first.

/** How long the breath after a line is, in 16ths: an eighth after the call, a beat at the end of the pair (the answer). */
export const breathAfter = (answer: boolean): number => (answer ? 4 : 2);

/** Whether this piece's answer comes home early: the short note before its last left out, the last note arriving there. */
export function landsEarly(sketch: Sketch): boolean {
  return !sketch.plainLines && !sketch.meter && makeRng(sketch.seed, 'lines/answer').chance(shareAt(0.6, sketch.adventure));
}

/**
 * A chorus's line (a two-bar phrase), sung with a breath at its end: its last note let go before the bar line where it was held to
 * it (never shorter than an eighth). The answer, where `early`, comes home sooner: the note just before its last, a beat or shorter (in its second
 * bar, off the bar's first beat) left out and the last note sung there instead, on the same note.
 */
export function breathed<N extends Note>(line: readonly N[], answer: boolean, early: boolean): N[] {
  let out = [...line];
  const L = out.length - 1;
  if (L < 1) return out;
  if (answer && early && L >= 2) {
    const before = out[L - 1]!;
    const last = out[L]!;
    if (before.length <= 4 && before.step >= 16 && before.step % 16 !== 0 && before.step % 1 === 0 && last.step % 1 === 0) {
      out = [...out.slice(0, L - 1), { ...last, step: before.step, length: last.step + last.length - before.step }];
    }
  }
  const k = out.length - 1;
  const last = out[k]!;
  const end = last.step + last.length;
  if (end < 32 - 1e-6) return out;
  const length = 32 - breathAfter(answer) - last.step;
  if (length < 2) return out;
  out[k] = { ...last, length };
  return out;
}
