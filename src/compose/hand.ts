// The rhythm hand (24 Nov, the author: "the jangly rhythm guitar is just too dull and repetitive still. Rhythm guitar
// will play with the number of strings being played, deadening the sound, adding open power bursts, picking bass
// notes, and then on country there is fingerpicking and three string arpeggios too").
//
// Heard blind (24 Nov): the plain strum won nine of twelve, the hand "over-ornate" on its own, but "a real player might
// add in a bit of B from time to time". So a style's plain part is the ground, and the hand its ornament (`dose`): at
// the ends of phrases, a little more the second time round, always into a chorus.
//
// A rhythm guitarist doesn't strum six strings to one pattern: the hand picks a bass note, brushes the top strings,
// chokes, digs in. Each style's figures are two bars long, written in a small language of strokes, and played in
// phrases of four bars: the figure, its answer, the figure again with one thing changed, and a turn into the next
// phrase (a walk to the next chord, a fill). A verse and a chorus have figures of their own, each kept for the piece;
// the chorus opens with a burst and the bar before it lifts. All of it placed by the song, none of it tossed by the bar.

import { makeRng } from '../core/rng.ts';
import { PPQ } from '../core/time.ts';
import type { ChordPlaying } from '../families/types.ts';
import { avoidNotes } from '../theory/chords.ts';
import { guitarVoicing, powerChord } from '../theory/guitar.ts';
import { pc } from '../theory/pitch.ts';
import { chordAt } from './plan.ts';
import type { BarContext } from './players.ts';
import type { NoteEvent } from './types.ts';

const BAR = 4 * PPQ;

/**
 * The strokes, one character a 16th (a bar is 16, or 12 in three-four and six-eight); '-' the stroke before rings on,
 * '.' it is let go.
 *   D all the strings down   U up, the top ones   O a burst: all of them, hard and quick, ringing
 *   L the low three   M the middle three   T the top three   u a light up, the top two
 *   B the bass note   b its other (the fifth)   1-6 one string, from the top   P the bass and the top pinched   Q the other bass and the next
 *   x dead   h all half-muted   p the low two palm-muted
 *   s the top three with the fourth for the third   r and back   H the third hammered on from under   w a step of a walk to the next chord's root
 */
export const STROKES = 'DUOLMTuBb123456PQxhpsrHw-.';

export interface Hand {
  /** Two-bar figures: one is chosen for the piece's verses, one for its choruses. */
  verse: [string, string][];
  chorus: [string, string][];
  /** The fourth bar of a phrase. */
  turn: string[];
  /** The bar before a chorus. */
  lift: string[];
  /** How much of it is the hand's: the bars of each eight it plays (from 0), the first time round a kind of section, and
   * after; the rest is the style's plain part. Left out: all of them. */
  dose?: { first: number[]; later: number[] };
  /** Power chords (root, fifth, octave) instead of open shapes. */
  power?: boolean;
  /** Added to every stroke's level, to sit where the style's part sat; and to the full strums alone (a picked part's
   * few are brushed, not struck: they spiked). */
  level?: number;
  full?: number;
}

/** Each style's rhythm hand, by style and how its chords are played. */
export const HANDS: Record<string, Hand> = {
  'british-beat/strum': {
    dose: { first: [3, 7], later: [3, 5, 7] },
    level: 0.14,
    full: -0.08,
    verse: [
      ['B...T.U.b.TUx.U.', 'B...T.U.L-..x.TU'],
      ['B-3-2-1-T.x.U.TU', 'B-3-2-1-2-3-x.U.'],
      ['D.D.x..DL.L.x.U.', 'D.D.x..DL.L.T---'],
      ['B.T.x.TU..TUx.T.', 'B.T.x.TUs-r-x.U.'],
    ],
    chorus: [
      ['D---xUDU.UDUxUDU', 'D-DUxUDUL.L.T-xU'],
      ['D-.UD.xUD.DUxU.U', 'D..UD.xUL.T.xUTU'],
      ['D---s-r-x.DUD.xU', 'D-DUxUDUs-r-xUDU'],
    ],
    turn: ['D-.UD.xUB.w.w.w.', 'L.L.x.T.D-DUD.x.', 'D.xUD.xUs-r-D---'],
    lift: ['h.h.h.h.D-D-DUDU', 'L.L.L.L.D.D.DUDU'],
  },
  'british-beat/arpeggio': {
    dose: { first: [7], later: [2, 3, 6, 7] },
    level: 0.08,
    full: -0.26,
    verse: [
      ['B-3-2-1-2-3-2-1-', 'B-3-2-1-T---x.u.'],
      ['B-2-3-1-3-2-3-1-', 'B-2-3-1-M---2-1-'],
    ],
    chorus: [
      ['D---2-1-T.x.2-1-', 'D---s-r-T.U.x.U.'],
      ['B-3-T-x.b-3-T.xU', 'D-..T.xUL-..T.U.'],
    ],
    turn: ['B-3-2-1-B.w.w.w.', 'M---T---s-r-x.U.'],
    lift: ['h.h.h.h.D-D-DUDU'],
  },
  'britpop/strum': {
    dose: { first: [3, 7], later: [2, 3, 7] },
    level: 0.06,
    full: -0.02,
    verse: [
      ['D-..T.xUL-.UT.xU', 'D-..T.xU.UT.x.U.'],
      ['B-T-x.TUB-T-x.TU', 'B-T-x.TUs-r-x.TU'],
      ['D---x.U.D.x.L.L.', 'D---x.U.T-..x.TU'],
    ],
    chorus: [
      ['D---D-DUx-DUD-DU', 'D-DUD-xUL-DUDUDU'],
      ['D-DUs-r-x.DUD-DU', 'D-DUD-xUD---xUDU'],
      ['D--UD-xUD.DUx.DU', 'D--UD-xUL.L.DUDU'],
    ],
    turn: ['D-.UD.xUB.w.w.w.', 'D.x.D.x.L.L.DUDU', 'D-DUs-r-D---x.U.'],
    lift: ['h.h.h.h.D-D-DUDU', 'p.p.p.p.L.L.DUDU'],
  },
  'anthem/power': {
    dose: { first: [], later: [7] },
    level: 0.08,
    power: true,
    verse: [
      ['p.p.p.p.p.pxD-x.', 'p.p.pxp.p.p.L-D-'],
      ['B...x.D.B..xD.x.', 'B...x.D.L.L.D---'],
    ],
    chorus: [
      ['D---x.D.D---x.DD', 'D---x.D.L-L-D-x.'],
      ['D-------D.xxD-D-', 'D---D.x.D-------'],
    ],
    turn: ['D---D---L.L.D.D.', 'D.x.D.x.D---p.p.'],
    lift: ['p.p.p.p.L.L.D.D.', 'p.p.L.L.D.D.DDDD'],
  },
  'grunge/power': {
    dose: { first: [7], later: [7] },
    level: 0.08,
    full: -0.02,
    power: true,
    verse: [
      ['p.p.p.xxp.p.D-.x', 'p.p.p.xxL-.xD-x.'],
      ['B-.xB-.xL-.xD-x.', 'B-.xB-.xL---p.p.'],
    ],
    chorus: [
      ['D--xD-xxD--xD-DD', 'D--xD-xxL-L-D---'],
      ['D---D-x.D.x.D-DD', 'D---D-x.L.L.D-xx'],
    ],
    turn: ['D-------x.x.D.D.', 'L-L-D---xxxxD---'],
    lift: ['p.p.p.p.L.L.D.DD'],
  },
  'country/strum': {
    dose: { first: [7], later: [3, 7] },
    level: 0.13,
    full: -0.1,
    verse: [
      ['B...T.U.b...T.U.', 'B.H.T.U.b...TUx.'],
      ['B...T.xUb...T.xU', 'B...T.xUb.H.T.U.'],
    ],
    chorus: [
      ['B.TUx.TUb.TUx.TU', 'D-.UD.xUb.TUxUTU'],
      ['D-.UT.xUb-.UT.xU', 'B.TUx.TUs-r-x.TU'],
    ],
    turn: ['B...T.U.B.w.w.w.', 'B.H.T.U.T.x.D---'],
    lift: ['B...T.U.D-DUDUDU'],
  },
  'country/boomchick': {
    dose: { first: [7], later: [3, 7] },
    level: 0.06,
    full: -0.288,
    verse: [
      ['B---T-U-b---T-U-', 'B---T-.Ub-H-T-U-'],
      ['B-..T-..b-..T-xU', 'B-H-T-..b-..T-xU'],
    ],
    chorus: [
      ['B-.UT.xUb-.UT.xU', 'B-.UT.xUb-H-TUxU'],
      ['B-TUT-U-b-TUT-U-', 'B-TUT-U-L-..T-xU'],
    ],
    turn: ['B---T-U-B-w-w-w-', 'B-H-T-U-T---x.U.'],
    lift: ['B---T-U-D-DUDUDU'],
  },
  'country/travis': {
    dose: { first: [7], later: [3, 7] },
    level: 0.06,
    full: -0.28,
    verse: [
      ['P-2-b-1-B-2-b-1-', 'P-2-b-1-B-H-b-2-'],
      ['B-2-b-1-B-12b-1-', 'P-2-b-1-B-2-Q---'],
    ],
    chorus: [
      ['P-21b-2-B-21b-1-', 'P-2-b-12P-2-b-1-'],
      ['P-1-b-2-P-1-b-2-', 'P-12b-1-B-H-b-21'],
    ],
    turn: ['P-2-b-1-B-w-w-w-', 'P-21b-2-T-----u-'],
    lift: ['P-2-b-1-P-21T-u-'],
  },
  // Three-string arpeggios: the thumb's bass and the fingers rolling the top three, in threes across the beat.
  'country/three': {
    level: 0.06,
    full: -0.28,
    verse: [
      ['B-3-1-B-3-1-b-2-', 'B-2-1-b-2-1-H-2-'],
      ['B-3-2-1-b-3-2-1-', 'B-3-2-1-H-2-1-2-'],
    ],
    chorus: [
      ['P-3-2-P-3-2-Q-2-', 'P-3-21b-3-21T---'],
      ['B-321-32b-321-2-', 'P-321-32T---2-1-'],
    ],
    turn: ['B-3-1-B-w-w-w-w-', 'P-3-2-1-T-----u-'],
    lift: ['P-3-2-P-321-321-'],
  },
  'irish-jig/strum': {
    dose: { first: [1, 3, 5, 7], later: [1, 2, 3, 5, 7] },
    level: 0.04,
    full: -0.14,
    verse: [
      ['B.T.U.b.T.U.', 'B.T.x.L.T.U.'],
      ['B.x.U.b.T.U.', 'D..UT.x..UT.'],
      ['D.x.U.b.x.TU', 'B.T.U.D.x.U.'],
    ],
    chorus: [
      ['D.x.UxD..UD.', 'D.U.T.x.U.DU'],
      ['D..UD.x..UDU', 'D.x.U.L.T.xU'],
      ['D.U.x.D.U.xU', 'B.TUT.b.TUT.'],
    ],
    turn: ['D.U.D.U.D.U.', 'B.w.w.D.x.U.', 'D.D.x.D.TUTU'],
    lift: ['D.x.D.x.DUDU', 'h.h.h.D.DUDU'],
  },
  'chanson/strum': {
    dose: { first: [0, 1, 2, 3, 4, 6, 7], later: [0, 1, 2, 4, 5, 6, 7] },
    level: -0.1,
    full: -0.04,
    verse: [
      ['B---T---T---', 'B---T---T.xU'],
      ['B---T-U-T---', 'B---M---T-u-'],
    ],
    chorus: [
      ['B---D-.UD-..', 'b---D-.UT.x.'],
      ['B---T.xUT.U.', 'b---T.xUD---'],
    ],
    turn: ['B---w---w---', 'B---T-s-r---', 'B---T-x.D---'],
    lift: ['B---D-D-DUDU'],
  },
  'chanson/arpeggio': {
    dose: { first: [3, 7], later: [2, 3, 6, 7] },
    level: -0.1,
    full: -0.04,
    verse: [
      ['B-3-2-1-2-3-', 'B-3-2-1-T---'],
      ['B-2-1-3-2-1-', 'B-2-1-M---2-'],
    ],
    chorus: [
      ['P-3-2-1-2-3-', 'P-3-2-1-T-u-'],
      ['B-321-2-T---', 'b-321-2-1-2-'],
    ],
    turn: ['B-3-w---w---', 'P-3-2-1-2---'],
    lift: ['P-321-321-T-'],
  },
};

/** For comparing (the listening page): the rhythm hand off, and the strums as they were; or playing every bar. */
export const rhythmHand = { on: true, full: false };

export function handFor(familyId: string, playing: ChordPlaying): Hand | null {
  return rhythmHand.on ? HANDS[`${familyId}/${playing}`] ?? null : null;
}

/** The pattern a bar plays: its place in the phrase, the section and the song (see the top). */
export function handPattern(ctx: BarContext, hand: Hand, steps: number): string | null {
  const { section, sketch } = ctx;
  const ring = `D${'-'.repeat(steps - 1)}`;
  if (section.kind === 'break') return ring;
  const chorus = section.kind === 'drop' || section.template === 'hook';
  const pick = <T>(list: T[], purpose: string): T => list[makeRng(sketch.seed, `hand/${purpose}`).int(0, list.length - 1)]!;
  const at = sketch.sections.findIndex((s) => s.id === section.id);
  const next = at >= 0 ? sketch.sections[at + 1] : undefined;
  const last = ctx.inSection === section.bars - 1;
  const into = !!next && (next.kind === 'drop' || next.template === 'hook') && !chorus;
  // Building: half-muted 8ths, opening in the last bar.
  if (last && (into || section.kind === 'build')) return pick(hand.lift, 'lift');
  // Where it isn't the hand's bar, the plain part (null).
  const times = sketch.sections.slice(0, Math.max(0, at)).filter((s) => s.template === section.template).length + (sketch.chapter ?? 0);
  const dose = rhythmHand.full ? null : hand.dose;
  if (dose && !(times ? dose.later : dose.first).includes(ctx.inSection % 8)) return null;
  if (section.kind === 'build') return (hand.power ? 'p.' : 'h.').repeat(steps / 2);
  const figures = chorus ? hand.chorus : hand.verse;
  // The piece's figure for this kind of section; a later time round, the next one along now and then comes in for the
  // second half (a second verse isn't the first again).
  const nth = sketch.sections.slice(0, Math.max(0, at)).filter((s) => s.template === section.template).length + (sketch.chapter ?? 0);
  const main = makeRng(sketch.seed, `hand/${chorus ? 'chorus' : 'verse'}`).int(0, figures.length - 1);
  const phrase = Math.floor(ctx.inSection / 4);
  const figure = figures[(main + (nth > 0 && phrase % 2 === 1 ? nth : 0)) % figures.length]!;
  const bar = ctx.inSection % 4;
  if (bar === 3 || (last && section.bars < 4)) {
    const turns = hand.turn;
    return turns[(makeRng(sketch.seed, `hand/turn/${section.template}`).int(0, turns.length - 1) + phrase + nth) % turns.length]!;
  }
  let p = figure[bar % 2]!;
  // The chorus opens with a burst.
  if (chorus && ctx.inSection === 0) p = `O${p.slice(1)}`;
  // The third bar is the first with one thing changed: its second half answers with the other bar's.
  if (bar === 2) p = p.slice(0, steps / 2) + figure[1]!.slice(steps / 2);
  return p;
}

/** A bar by the rhythm hand. */
export function playHand(ctx: BarContext, hand: Hand, steps: 12 | 16): NoteEvent[] | null {
  // (A bar is the same length in every metre: in three-four and six-eight a step is a twelfth of it.)
  const STEP = BAR / steps;
  const played = handPattern(ctx, hand, steps);
  if (!played) return null;
  let pattern = played;
  const r = ctx.intent.richness ?? 0.5;
  // Stripped back: no ups, no dead strokes, the fingers' in-between notes left out. Rich: a light up in the gaps.
  if (r < 0.35) pattern = [...pattern].map((c, i) => (/[Uux]/.test(c) || (/[1-6]/.test(c) && i % 4 !== 0) ? '.' : c)).join('');
  else if (r > 0.65) pattern = [...pattern].map((c, i) => ((c === '.' || c === '-') && i % 4 === 2 ? 'u' : c)).join('');
  const chord = ctx.chord;
  const v = hand.power ? powerChord(chord) : guitarVoicing(chord);
  const n = v.length;
  const third = chord.tones[1];
  const fifth = v[0]! - 5 >= 40 && chord.tones.some((t) => pc(t - chord.root) === 7) ? v[0]! - 5 : v.find((p, i) => i > 0 && p <= v[0]! + 9) ?? v[0]!;
  const string = (k: number) => v[Math.max(0, n - k)]!;
  const next = chordAt(ctx.sketch, Math.min(ctx.bar + 1, ctx.sketch.totalBars - 1));
  const scale = ctx.sketch.scale;
  const level = 0.5 + 0.28 * ctx.intent.energy + (hand.level ?? 0);
  const all = level + (hand.full ?? 0);
  const out: NoteEvent[] = [];
  const base = ctx.bar * BAR;
  // A little give in every stroke (the hand, not a toss of what it plays).
  const rng = ctx.rng('hand');
  const strike = (step: number, length: number, pitches: number[], dir: 'down' | 'up', vel: number, o: { mute?: 'dead' | 'palm'; spread?: number; pick?: boolean } = {}) =>
    pitches.forEach((pitch, order) => {
      // (The strings met first are met hardest.)
      const lean = pitches.length > 2 ? 0.03 * (1 - (2 * order) / (pitches.length - 1)) : 0;
      const velocity = Math.max(0.2, Math.min(1, vel + lean + 0.06 * (rng.next() - 0.5)));
      out.push({ tick: base + step * STEP, length: Math.max(STEP / 2, length), pitch, velocity, role: 'chords', voice: 'guitar', ...(o.pick ? { stroke: { dir, order: 0, finger: true } } : { stroke: { dir, order, ...(o.mute ? { mute: o.mute } : {}), ...(o.spread ? { spread: o.spread } : {}) } }) });
    });
  // The walk: the steps of it in this bar, ending a step from the next chord's root.
  const walks = [...pattern].filter((c) => c === 'w').length;
  const target = 40 + ((pc(next.root) - 40 + 120) % 12);
  const from = Math.abs(v[0]! - target) <= 12 ? v[0]! : target + 4;
  const line: number[] = [];
  if (walks) {
    // Scale steps into the target from the side it is on.
    const side = from === target ? -1 : Math.sign(from - target);
    let p = target;
    for (let k = 0; k < walks; k++) {
      do p += side;
      while (!scale.contains(p));
      line.unshift(p);
    }
  }
  let walked = 0;
  // Where a chord note sits out of its key's way over this chord: never walked on (the last step may lead).
  const avoid = avoidNotes(chord);
  for (let step = 0; step < steps; step++) {
    const c = pattern[step]!;
    if (c === '-' || c === '.') continue;
    let end = step + 1;
    while (end < steps && pattern[end] === '-') end++;
    // Let go at '.': choked, half a step in.
    const length = (end - step) * STEP - STEP / 6;
    const accent = steps === 12 && ctx.sketch.meter?.name === '6/8' ? (step % 6 === 0 ? 0.14 : step % 6 === 4 ? 0.02 : -0.12) : step % (steps === 12 ? 6 : 8) === 0 ? 0.07 : step % 4 === 0 ? 0.04 : step % 2 === 0 ? 0 : -0.05;
    const l = level + accent;
    const lf = all + accent;
    switch (c) {
      case 'D': strike(step, length, v, 'down', lf); break;
      case 'O': strike(step, length, v, 'down', lf + 0.16, { spread: 0.5 }); break;
      case 'U': strike(step, length, v.slice(hand.power ? -2 : n > 5 ? -4 : -3).reverse(), 'up', l); break;
      case 'u': strike(step, length, v.slice(-2).reverse(), 'up', l - 0.16); break;
      case 'L': strike(step, length, v.slice(0, hand.power ? 2 : 3), 'down', lf + 0.06); break;
      case 'M': strike(step, length, n > 4 ? v.slice(1, 4) : v.slice(0, 3), 'down', l, { spread: 1.3 }); break;
      case 'T': strike(step, length, v.slice(hand.power ? -2 : -3), 'down', l + 0.1, { spread: 0.8 }); break;
      case 'B': strike(step, Math.max(length, 2 * STEP), [v[0]!], 'down', l + 0.02, { pick: true }); break;
      case 'b': strike(step, Math.max(length, 2 * STEP), [fifth], 'down', l - 0.02, { pick: true }); break;
      case 'P': strike(step, length, [v[0]!, string(1)], 'down', l + 0.02, { pick: true }); break;
      case 'Q': strike(step, length, [fifth, string(2)], 'down', l, { pick: true }); break;
      case 'x': strike(step, STEP, v.slice(-Math.min(4, n)), 'down', l - 0.12, { mute: 'dead' }); break;
      case 'h': strike(step, Math.min(length, 2 * STEP), v, 'down', lf - 0.08, { mute: 'palm', spread: 0.6 }); break;
      case 'p': strike(step, Math.min(length, 2 * STEP), v.slice(0, 2), 'down', l + 0.02, { mute: 'palm' }); break;
      case 's': {
        // The fourth for the third, on the top three (where the fourth is in the key).
        const top = v.slice(-3).map((p) => (third !== undefined && pc(p) === pc(third) && scale.contains(p + (pc(third - chord.root) === 4 ? 1 : 2)) ? p + (pc(third - chord.root) === 4 ? 1 : 2) : p));
        strike(step, length, top, 'down', l + 0.02);
        break;
      }
      case 'r': strike(step, length, v.slice(-3), 'down', l - 0.04, { spread: 0.7 }); break;
      case 'H': {
        // The third hammered on from the scale's note under it.
        const p = v.find((x) => third !== undefined && pc(x) === pc(third));
        if (p === undefined) break;
        let under = p - 1;
        while (!scale.contains(under)) under--;
        strike(step, STEP * 0.9, [under], 'down', l + 0.06, { pick: true });
        strike(step + 1, Math.max(STEP, length - STEP), [p], 'down', l - 0.04, { pick: true });
        break;
      }
      case 'w': {
        const p = line[walked++]!;
        if (p !== undefined && p >= 38 && (!avoid.has(pc(p)) || walked === walks)) strike(step, length, [p], 'down', l + 0.1, { pick: true });
        break;
      }
      default: strike(step, Math.max(length, 2 * STEP), [string(Number(c))], 'down', l + (Number(c) === 1 ? 0.06 : 0), { pick: true });
    }
  }
  return out.filter((e) => e.tick < base + steps * STEP).map((e) => ({ ...e, length: Math.min(e.length, base + steps * STEP - e.tick) }));
}

/**
 * The hand keeps out of the way: a note of its that isn't in the bar's chord (a walk, a hammer-on, the fourth of a sus)
 * or is picked on its own is left out where it would rub, a semitone from the bass, the tune or the rest of the band.
 */
export function clearHand(events: NoteEvent[], tones: number[]): NoteEvent[] {
  const chordTones = new Set(tones.map(pc));
  const guitar = (e: NoteEvent) => e.role === 'chords' && e.voice === 'guitar';
  const band = events.filter((e) => e.role === 'bass' || e.role === 'hook' || e.role === 'texture' || (e.role === 'chords' && !guitar(e)));
  const rubs = (e: NoteEvent) => band.some((x) => Math.min(e.tick + e.length, x.tick + x.length) - Math.max(e.tick, x.tick) >= PPQ / 8 && [1, 11].includes(Math.abs(e.pitch - x.pitch) % 12));
  return events.filter((e) => !guitar(e) || e.stroke?.mute || (e.stroke && !e.stroke.finger && chordTones.has(pc(e.pitch))) || !rubs(e));
}

/** One string (or key) sounds one note: a chord's note given twice at once (a hit after a pause, over the strum; an answer over
 * the comping) is played once, the harder. */
export function onceEach(events: NoteEvent[]): NoteEvent[] {
  const at = new Map<string, NoteEvent[]>();
  for (const e of events) if (e.role === 'chords') at.set(`${e.tick}/${e.pitch}`, [...(at.get(`${e.tick}/${e.pitch}`) ?? []), e]);
  return events.flatMap((e) => {
    const same = e.role === 'chords' ? at.get(`${e.tick}/${e.pitch}`)! : [e];
    if (same.length === 1) return [e];
    // (The strum's own note, with its stroke, at the harder's level.)
    if (e !== (same.find((x) => x.stroke && !x.stroke.mute) ?? same[0])) return [];
    return [{ ...e, velocity: Math.max(...same.map((x) => x.velocity)), length: Math.max(...same.map((x) => x.length)) }];
  });
}
