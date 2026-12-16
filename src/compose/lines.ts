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
 * `carry`: the short syllables carried earlier with a push may land on a beat (where the caller fits the beats to the chord again).
 */
export function pushLine<N extends Note>(sketch: Sketch, family: Family, line: readonly N[], key: string, carry = false): (N & { pushed?: boolean })[] {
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
    // The notes it would run into: short unstressed syllables just before it move earlier with it (up to three: "fun-ny" sung early
    // together), and the note before them gives up the time, never below a 16th.
    const moved = new Map<number, number>();
    let edge = to;
    let j = i - 1;
    let ok = false;
    while (j >= 0) {
      const p = out[j]!;
      if (p.step + p.length <= edge) {
        ok = true;
        break;
      }
      if (p.length <= 2 && j > 0 && moved.size < 3 && p.step - size > out[j - 1]!.step && p.step % 1 === 0 && (carry || (p.step - size) % 4 !== 0)) {
        moved.set(j, p.step - size);
        edge = p.step - size;
        j--;
        continue;
      }
      if (edge - p.step >= 1 && !moved.has(j)) {
        out[j] = { ...p, length: edge - p.step };
        ok = true;
      }
      break;
    }
    if (!ok) continue;
    for (const [k, step] of moved) out[k] = { ...out[k]!, step };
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

// ---- Words first: a verse line from a hidden stress pattern (16 Dec) -------------------------------------------------------------
// The author: "words first, then push" (DIRECTIONS 22). In a song the line's rhythm mostly comes from the words: the stressed syllables
// fall on the strong beats, the unstressed ones fill between, the last stressed word of a line is held and a breath taken; lines come
// in pairs on one metre. Our verses had drawn their rhythm from seven fixed patterns, the same in every style. Here a line is made the
// way a line of verse is scanned, without any words: three or four stresses to its two bars, on the half bars, each followed by none to
// three unstressed syllables (DA, DA-da, DA-da-da: the feet of English verse), the last stress held. Nothing of any song or poem is
// used, only that shape. The pushes and pickups above then move it as the style's singer does.

/** A line's metre: stresses in each of a pair of lines (4-4, or the hymn and ballad metre, 4-3, whose short line holds longer). */
export type Metre = [number, number];

/** How many unstressed syllables follow a stress, weighted: one or two most often, as in English speech. */
const FEET = [0, 1, 1, 1, 2, 2, 2, 3];

/**
 * A two-bar line, [step, length] in 16ths, from `stresses` stresses (3 or 4) and the unstressed syllables after each (`after`, one per
 * stress but the last). Stresses on the half bars from the line's start (0, 8, 16, 24; a line of three may start after the one, on the
 * second beat, with an unstressed syllable or two ahead of it). The unstressed syllables are eighths before the next stress (a short
 * one between two stresses alone); the stressed note holds until them. The last stress is held to a breath before the bar line.
 */
export function scanned(stresses: number, after: readonly number[], late = false): [number, number][] {
  const start = late && stresses === 3 ? 4 : 0;
  const out: [number, number][] = [];
  // (A late line's lead-in: unstressed syllables on the eighths before its first stress.)
  if (start) for (let u = Math.min(2, after[0] ?? 1); u > 0; u--) out.push([start - 2 * u, 2]);
  for (let k = 0; k < stresses; k++) {
    const at = start + 8 * k;
    if (k === stresses - 1) {
      // The held word: to a breath before the bar line (a beat), at least a beat and a half.
      out.push([at, Math.max(6, 28 - at)]);
      break;
    }
    const u = Math.min(3, after[k] ?? 1);
    out.push([at, 8 - 2 * u]);
    for (let j = u; j > 0; j--) out.push([at + 8 - 2 * j, 2]);
  }
  return out;
}

/** This piece's verse metre, and the two lines of its pair (the second keeping the first's feet but for one; `spare` under a busy hook). */
export function verseLines(sketch: Sketch, spare = false): [[number, number][], [number, number][]] {
  const rng = makeRng(sketch.seed, 'lines/words');
  const metre: Metre = rng.chance(0.4) ? [4, 3] : rng.chance(0.3) ? [3, 3] : [4, 4];
  // (Under a busy hook, sparer: a stress alone or with one syllable.)
  const foot = () => Math.min(spare ? 1 : 3, FEET[rng.int(0, FEET.length - 1)]!);
  const feet = Array.from({ length: 3 }, foot);
  const late = rng.chance(0.35);
  const second = [...feet];
  // (The second line keeps the first's feet but for one, as a verse's lines scan alike but not identically.)
  const change = rng.int(0, second.length - 1);
  second[change] = foot();
  return [scanned(metre[0], feet), scanned(metre[1], second, late)];
}

/** Whether this piece's verse is made words first (about two pieces in three, by Variation). */
export function wordsFirst(sketch: Sketch): boolean {
  return !sketch.plainLines && !sketch.meter && makeRng(sketch.seed, 'lines/words/on').chance(shareAt(0.65, sketch.adventure));
}

// ---- Gospel's runs, placed by the song (16 Dec) ----------------------------------------------------------------------------------
// The author: "Though gospel has strong links to pop music" (DIRECTIONS 22). A singer with gospel in them ends a chorus with a run on
// its last held word: a quick turn of notes down the five-note scale and up into the word, the one syllable carried through them. Placed
// by the song, never rolled per note: at the end of every chorus after the first (the first is sung plain, so it can be learned), in
// the pieces that have it, decided once a piece. Most often in the soul and gospel-rooted styles, often with the dance floor's divas,
// now and then in pop and the café styles; never in the folk, the classical or the machines' tunes.
const RUNS: Record<string, number> = {
  motown: 0.75, 'wall-of-sound': 0.75, 'soul-ballad': 0.8, soul: 0.75, funk: 0.6, 'pop-funk': 0.6, 'disco-funk': 0.6,
  disco: 0.5, 'euro-disco': 0.5, 'nu-disco': 0.45, 'deep-house': 0.45, 'euro-house': 0.4, 'uk-garage': 0.5, 'afro-house': 0.35,
  amapiano: 0.3, reggaeton: 0.3, 'euro-pop': 0.4, 'liquid-dnb': 0.4, 'g-funk': 0.3,
  britpop: 0.2, country: 0.25, 'british-beat': 0.15, 'classic-chanson': 0.2, 'french-chanson': 0.15, 'cafe-jazz': 0.25,
  'swing-crooner': 0.2, 'bossa-nova': 0.15, reggae: 0.2,
};

/** Whether this piece's singer ends its choruses with a run (decided once a piece, by its style's share and Variation). */
export function runs(sketch: Sketch, family: Family): boolean {
  const share = RUNS[family.id] ?? 0;
  return share > 0 && !sketch.plainLines && !sketch.meter && makeRng(sketch.seed, 'lines/runs').chance(shareAt(share, sketch.adventure));
}

/**
 * A run into `target`, `count` notes before it, on the key's five-note scale: down from the notes above, one below and up into it (a
 * turn); or, where the tune has no room above, up from below and over the top into it. `tones` the notes the tune may use, low to high;
 * `fivefold` the five-note scale's pitch classes.
 */
export function runInto(target: number, tones: readonly number[], fivefold: readonly number[], count: number): number[] {
  const five = tones.filter((p) => fivefold.includes(((p % 12) + 12) % 12));
  const above = five.filter((p) => p > target);
  const below = five.filter((p) => p < target);
  if (above.length >= count - 1 && below.length) return [...above.slice(0, count - 1).reverse(), below[below.length - 1]!];
  if (below.length >= count - 1 && above.length) return [...below.slice(-(count - 1)), above[0]!];
  return [];
}
