// The choir (24 Nov, the author on harmonies and "a sense that we can generate vocal harmonies if we vary a couple of
// voices"): soprano, alto, tenor and bass written from the chords, as a chorus master would: each part in its own
// range, moving to its nearest note of the next chord, never crossing, never two parts in parallel fifths or octaves.
// Placed by the song, held back early: none in the first chorus, the two inner parts in the next, all four in the last
// (a producer's arrangement: each chorus opens out from the one before), and the styles that have one.

import { PPQ } from '../core/time.ts';
import type { Chord } from '../theory/chords.ts';
import { pc } from '../theory/pitch.ts';
import { brightness } from '../theory/scales.ts';
import { chordAt } from './plan.ts';
import { fullHook, type BarContext } from './players.ts';
import type { NoteEvent, Sketch } from './types.ts';

const STEP = PPQ / 4;
const BAR = 4 * PPQ;

export const PARTS = ['soprano', 'alto', 'tenor', 'choirbass'] as const;
export type ChoirPart = (typeof PARTS)[number];
/** Each part's range (a choir's, not a soloist's): C4–F5, G3–C5, C3–G4, F2–C4. */
export const RANGES: Record<ChoirPart, [number, number]> = { soprano: [60, 77], alto: [55, 72], tenor: [48, 67], choirbass: [41, 60] };

/** How a style's choir sings: held chords, or a gospel group's answers ("ooh, ooh-ooh"), or a wordless hum. */
export interface ChoirStyle {
  texture: 'hold' | 'answer' | 'hum';
  /** The sections it sings in (templates), if not the choruses. */
  sections?: string[];
}
export const CHOIRS: Record<string, ChoirStyle> = {
  motown: { texture: 'answer' },
  soul: { texture: 'answer' },
  'soul-ballad': { texture: 'hold' },
  'wall-of-sound': { texture: 'hold' },
  'pop-funk': { texture: 'answer' },
  'euro-disco': { texture: 'hold' },
  anthem: { texture: 'hold' },
  britpop: { texture: 'hold' },
  'celtic-air': { texture: 'hum' },
  minimal: { texture: 'hum', sections: ['full', 'grow'] },
  crescendo: { texture: 'hold', sections: ['sixth', 'last'] },
  'classic-chanson': { texture: 'hum' },
  voices: { texture: 'answer' },
};

/** A chord in four parts, bass to soprano: every way that keeps the ranges, the spacing and the chord's sense. */
export function fourParts(chord: Chord): number[][] {
  const tones = chord.tones.slice(0, 4).map(pc);
  const root = pc(chord.root);
  const third = tones[1]!;
  const seventh = tones[3];
  const inRange = (part: ChoirPart, pcs: number[]) => {
    const [lo, hi] = RANGES[part];
    return Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).filter((p) => pcs.includes(pc(p)));
  };
  const out: number[][] = [];
  for (const b of inRange('choirbass', [root]))
    for (const t of inRange('tenor', tones)) {
      if (t < b || t - b > 19) continue;
      for (const a of inRange('alto', tones)) {
        if (a < t || a - t > 12) continue;
        for (const s of inRange('soprano', tones)) {
          if (s < a || s - a > 12) continue;
          const set = [b, t, a, s].map(pc);
          if (!set.includes(third) || (seventh !== undefined && !set.includes(seventh))) continue;
          // The third (and the seventh) sung once: doubled, they stick out.
          if (set.filter((x) => x === third).length > 1 || (seventh !== undefined && set.filter((x) => x === seventh).length > 1)) continue;
          // No semitone (or minor ninth) between any two.
          if ([t - b, a - t, s - a, a - b, s - t, s - b].some((d) => d % 12 === 1)) continue;
          out.push([b, t, a, s]);
        }
      }
    }
  return out;
}

/** Two parts a perfect fifth (or octave) apart, moving together to another: what a chorus master avoids. */
export function parallels(a: number[], b: number[]): number {
  let n = 0;
  for (let i = 0; i < 4; i++)
    for (let j = i + 1; j < 4; j++) {
      const was = (a[j]! - a[i]!) % 12;
      const is = (b[j]! - b[i]!) % 12;
      if (was === is && (was === 7 || was === 0) && a[i] !== b[i] && a[j] !== b[j] && Math.sign(b[i]! - a[i]!) === Math.sign(b[j]! - a[j]!)) n++;
    }
  return n;
}

/** The choir's four parts through a run of chords: the smoothest way (the least movement in all, no parallels). */
export function lead(chords: Chord[]): number[][] {
  type Way = { v: number[]; cost: number; from: number };
  const cols: Way[][] = [];
  chords.forEach((c, k) => {
    const all = fourParts(c);
    // In the middle of the voices, the soprano not too high.
    const rest = (v: number[]) => 0.15 * (Math.abs(v[3]! - 69) + Math.abs(v[2]! - 64) + Math.abs(v[1]! - 57) + 0.5 * Math.abs(v[0]! - 48)) + (v.some((p, i) => i > 0 && p === v[i - 1]) ? 2 : 0);
    if (k === 0) return void cols.push(all.map((v) => ({ v, cost: rest(v), from: -1 })));
    const prev = cols[k - 1]!;
    const same = chords[k - 1]!.symbol === c.symbol;
    cols.push(
      all.map((v) => {
        let best = { cost: Infinity, from: 0 };
        prev.forEach((p, i) => {
          if (p.cost >= best.cost) return;
          let move = 0;
          for (let x = 0; x < 4; x++) {
            const d = Math.abs(v[x]! - p.v[x]!);
            move += (x === 0 ? 0.5 : 1) * d + (d > (x === 0 ? 7 : 4) ? 3 : 0);
          }
          // (A chord held on stays as it is.)
          const cost = p.cost + (same ? 4 * move : move) + 25 * parallels(p.v, v);
          if (cost < best.cost) best = { cost, from: i };
        });
        return { v, cost: best.cost + rest(v), from: best.from };
      }),
    );
  });
  if (cols.some((c) => !c.length)) return [];
  const out: number[][] = [];
  let i = cols[cols.length - 1]!.reduce((b, w, k, all) => (w.cost < all[b]!.cost ? k : b), 0);
  for (let k = cols.length - 1; k >= 0; k--) {
    out.unshift(cols[k]![i]!.v);
    i = cols[k]![i]!.from;
  }
  return out;
}

/** Which parts sing in a section: none, the two inner ones, or all four. */
export function choirParts(sketch: Sketch, familyId: string, sectionId: string): ChoirPart[] {
  const style = CHOIRS[familyId];
  if (!style || sketch.meter) return [];
  const sings = (s: Sketch['sections'][number]) => (style.sections ? style.sections.includes(s.template) : fullHook(s));
  const mine = sketch.sections.filter(sings);
  const k = mine.findIndex((s) => s.id === sectionId);
  if (k < 0) return [];
  // A style's own sections are already late ones. Otherwise: the first chorus without, the last with everyone, the ones
  // between with the inner parts (a later time round starts where the last left off).
  if (style.sections) return style.sections[0] === mine[k]!.template || mine.length === 1 ? [...PARTS] : ['alto', 'tenor'];
  const later = (sketch.chapter ?? 0) > 0;
  if (k === mine.length - 1 && (mine.length > 1 || later)) return [...PARTS];
  return k === 0 && !later ? [] : ['alto', 'tenor'];
}

const written = new WeakMap<Sketch, Map<string, number[][]>>();
function partsFor(sketch: Sketch, section: Sketch['sections'][number]): number[][] {
  let all = written.get(sketch);
  if (!all) written.set(sketch, (all = new Map()));
  let v = all.get(section.id);
  if (!v) all.set(section.id, (v = lead(Array.from({ length: section.bars }, (_, i) => chordAt(sketch, section.startBar + i)))));
  return v;
}

/** The choir's notes for a bar. */
export function choir(ctx: BarContext): NoteEvent[] {
  const { sketch, section } = ctx;
  const parts = choirParts(sketch, ctx.family.id, section.id);
  if (!parts.length) return [];
  const bars = partsFor(sketch, section);
  const here = bars[ctx.inSection];
  if (!here) return [];
  const style = CHOIRS[ctx.family.id]!;
  const bright = 0.7 * brightness(sketch.scale.mode) + 0.3 * ctx.intent.mood >= 0.45;
  const full = parts.length === 4;
  const vowel = style.texture === 'hum' ? (full ? 'oo' : 'mm') : full && bright ? 'ah' : 'oo';
  const base = ctx.bar * BAR;
  const changes = chordAt(sketch, Math.min(ctx.bar + 1, sketch.totalBars - 1)).symbol !== ctx.chord.symbol || ctx.inSection === section.bars - 1;
  const v = (style.texture === 'hum' ? 0.3 : 0.36) + 0.1 * ctx.intent.energy;
  const out: NoteEvent[] = [];
  // [step, length]: held through the bar (a breath before a new chord); or a group's answers, leaving the tune its one.
  const rhythm: [number, number, boolean][] =
    style.texture === 'answer' ? (ctx.inSection % 2 ? [[2, 3, true], [6, 2, true], [10, 5.5, false]] : [[4, 4, true], [8, 7.5, false]]) : [[0, changes ? 14.5 : 15.8, false]];
  for (const part of parts) {
    const pitch = here[3 - PARTS.indexOf(part)]!;
    for (const [step, length, short] of rhythm)
      out.push({ tick: base + step * STEP, length: length * STEP, pitch, velocity: v * (short ? 1.1 : 1), role: 'backing', voice: part, sing: { vowel, ...(style.texture === 'answer' ? { consonant: short ? ('d' as const) : ('w' as const) } : { swell: 0.35 }), vibrato: short ? 0 : 0.5 } });
  }
  return out;
}
