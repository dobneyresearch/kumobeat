// A piece's notes, kept (step 16, 25 Nov: the author chose "recipe plus notes"): what a saved piece holds besides its
// recipe, so it stays as it was saved however the composer changes afterwards. A chapter is frozen as its sketch, its
// tune, its intent and every bar's notes; thawed, it is a Composition again. The levers (energy, richness…) still work
// while the composer still writes the same sketch; under another, the notes stay as saved.

import { IntentBus, type IntentLayer } from '../core/intent.ts';
import type { Role } from '../core/project.ts';
import { Scale, type Mode } from '../theory/scales.ts';
import type { Composition } from './compose.ts';
import type { Motif } from './players.ts';
import type { NoteEvent, Sketch } from './types.ts';

export const ROLES: readonly Role[] = ['drums', 'bass', 'chords', 'hook', 'texture', 'backing', 'accents'];

/** A note as stored: tick, length, pitch, velocity, role, then (if any) its place in the extras and voices (−1: none). */
export type StoredNote = number[];

export interface FrozenChapter {
  /** The sketch, its scale as its home note and mode. */
  sketch: Omit<Sketch, 'scale'> & { scale: { tonic: number; mode: Mode } };
  motif: Motif;
  /** Every layer of the intent, the levers' with it. */
  intent: IntentLayer[];
  voices: string[];
  /** How notes are sung or struck, each kind once. */
  extras: Pick<NoteEvent, 'sing' | 'stroke' | 'front'>[];
  bars: StoredNote[][];
}

const LEVERS = (l: IntentLayer) => l.source === 'lever';
const levers = (bus: IntentBus) => JSON.stringify(bus.all.filter(LEVERS).slice().sort((a, b) => (a.id < b.id ? -1 : 1)));

/** Freeze a chapter. `breathe` is awaited every few bars, so the page isn't held up. */
export async function freeze(c: Composition, breathe: () => Promise<void> = async () => {}): Promise<FrozenChapter> {
  const intent = JSON.parse(JSON.stringify(c.intent.all)) as IntentLayer[];
  const voices: string[] = [];
  const extras: FrozenChapter['extras'] = [];
  const extraAt = new Map<string, number>();
  const bars: StoredNote[][] = [];
  for (let b = 0; b < c.sketch.totalBars; b++) {
    bars.push(
      c.bar(b).map((e) => {
        const note = [e.tick, e.length, e.pitch, e.velocity, ROLES.indexOf(e.role)];
        let voice = -1;
        if (e.voice !== undefined) {
          voice = voices.indexOf(e.voice);
          if (voice < 0) voice = voices.push(e.voice) - 1;
        }
        let extra = -1;
        if (e.sing || e.stroke || e.front) {
          const x = { ...(e.sing ? { sing: e.sing } : {}), ...(e.stroke ? { stroke: e.stroke } : {}), ...(e.front ? { front: e.front } : {}) };
          const key = JSON.stringify(x);
          extra = extraAt.get(key) ?? -1;
          if (extra < 0) {
            extra = extras.push(JSON.parse(key) as typeof x) - 1;
            extraAt.set(key, extra);
          }
        }
        if (extra >= 0) note.push(voice, extra);
        else if (voice >= 0) note.push(voice);
        return note;
      }),
    );
    if (b % 4 === 3) await breathe();
  }
  const { scale, ...sketch } = c.sketch;
  return { sketch: { ...(JSON.parse(JSON.stringify(sketch)) as typeof sketch), scale: { tonic: scale.tonic, mode: scale.mode } }, motif: JSON.parse(JSON.stringify(c.motif)) as Motif, intent, voices, extras, bars };
}

const sketchKey = (s: FrozenChapter['sketch'] | Sketch) => JSON.stringify({ ...s, scale: { tonic: s.scale.tonic, mode: s.scale.mode } }, (_, v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));

/** A frozen chapter as a composition; `recipe` composes it afresh (for a live build, and for levers moved since). */
export function thaw(f: FrozenChapter, recipe: () => Composition): Composition {
  const intent = new IntentBus(f.intent.map((l) => ({ ...l })));
  const saved = levers(intent);
  const sketch: Sketch = { ...f.sketch, scale: new Scale(f.sketch.scale.tonic, f.sketch.scale.mode) };
  let afresh: Composition | null = null;
  let same: boolean | null = null;
  const fresh = () => (afresh ??= recipe());
  const bar = (b: number): NoteEvent[] => {
    const moved = levers(intent) !== saved;
    if (moved && (same ??= sketchKey(fresh().sketch) === sketchKey(f.sketch))) {
      const bus = fresh().intent;
      for (const l of bus.all.filter(LEVERS)) bus.remove(l.id);
      for (const l of intent.all.filter(LEVERS)) bus.set(l);
      return fresh().bar(b);
    }
    return (f.bars[b] ?? []).map(([tick, length, pitch, velocity, role, voice = -1, extra = -1]) => ({
      tick: tick!,
      length: length!,
      pitch: pitch!,
      velocity: velocity!,
      role: ROLES[role!]!,
      ...(voice >= 0 ? { voice: f.voices[voice]! } : {}),
      ...(extra >= 0 ? f.extras[extra]! : {}),
    }));
  };
  return {
    sketch,
    motif: f.motif,
    intent,
    bar,
    barAs: (b, section) => fresh().barAs(b, section),
    all: () => Array.from({ length: sketch.totalBars }, (_, b) => bar(b)).flat(),
  };
}

/** A piece's frozen notes, with what they were composed under: any other way of composing it is composed afresh. */
export interface Frozen {
  key: string;
  chapters: Record<number, FrozenChapter>;
  /** The scenery of each chapter, and how restless the journey was. */
  scenes: [number, string][];
  wander: number;
  /** What played it (hook, keys, bass…): a style's choice of instrument may change too. */
  instruments: Record<string, string | number>;
}
