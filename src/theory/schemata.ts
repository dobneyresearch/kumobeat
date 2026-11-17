// Galant schemata: stock patterns 18th-century composers built music from (Gjerdingen, Music in the Galant Style).
// Each pairs a bass line with a melody line, as scale degrees, and has a known job. They work as chord loops and
// hooks in pop too.

import type { Scale } from './scales.ts';

/** A scale degree (0 = tonic), or a degree with a chromatic alteration in semitones (e.g. [0, 1] is a raised tonic). */
export type SchemaNote = number | [degree: number, alter: number];

export interface Schema {
  name: string;
  /** What it does. */
  job: string;
  bass: SchemaNote[];
  melody: SchemaNote[];
}

export const SCHEMATA: Record<string, Schema> = {
  romanesca: {
    name: 'Romanesca',
    job: 'An opening: a stately falling bass under a stepwise falling melody, as in Pachelbel’s Canon (bass 1–5–6–3, melody 3–2–1–7)',
    bass: [0, -3, -2, -5],
    melody: [2, 1, 0, -1],
  },
  prinner: {
    name: 'Prinner',
    job: 'A gentle answer: the melody steps down 6–5–4–3 over a bass falling 4–3–2–1',
    bass: [3, 2, 1, 0],
    melody: [5, 4, 3, 2],
  },
  fonte: {
    name: 'Fonte',
    job: 'A falling sequence: 4–3 in the key of ii, then 4–3 in the home key, for release (bass ♯1–2, 7–1)',
    bass: [[0, 1], 1, -1, 0],
    melody: [4, 3, 3, 2],
  },
  monte: {
    name: 'Monte',
    job: 'A rising sequence: 4–3 in the key of IV, then in the key of V, for a lift (bass 3–4, ♯4–5)',
    bass: [2, 3, [3, 1], 4],
    melody: [[6, -1], 5, 7, 6],
  },
};

const degree = (n: SchemaNote) => (typeof n === 'number' ? n : n[0]);
const alter = (n: SchemaNote) => (typeof n === 'number' ? 0 : n[1]);

/** A schema made into notes in a scale: bass and melody as MIDI notes. */
export function realise(schema: Schema, scale: Scale, bassRoot: number, melodyRoot: number) {
  return schema.bass.map((b, i) => {
    const m = schema.melody[i]!;
    return {
      bass: scale.degreeMidi(degree(b), bassRoot) + alter(b),
      melody: scale.degreeMidi(degree(m), melodyRoot) + alter(m),
    };
  });
}
