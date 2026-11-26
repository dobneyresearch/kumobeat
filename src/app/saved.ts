// A saved piece (step 16): the recipe (style, seed, settings, key, scenery), your mix, and the notes themselves, so it
// comes back as it was left (the author, 25 Nov). As a file it is JSON, read with suspicion: it may come from anyone.

import { chordAt, TAKES } from '../compose/plan.ts';
import { ROLES, thaw, type Frozen, type FrozenChapter } from '../compose/frozen.ts';
import type { Composition } from '../compose/compose.ts';
import { SCENES } from '../compose/scenery.ts';
import { INSTRUMENT_CHOICES, type Steering } from '../engine/live.ts';
import { FAMILIES } from '../families/index.ts';
import type { Group, Trims } from '../sound/session.ts';
import { MODES } from '../theory/scales.ts';

export const FORMAT = 'kumobeat-piece';
export const SAVED_VERSION = 1;
const GROUPS: readonly Group[] = ['rhythm', 'bass', 'lead', 'drums'];
const TRIMMED = [...GROUPS, 'answers'] as const;

export interface SavedPiece {
  format: typeof FORMAT;
  version: number;
  id: string;
  name: string;
  savedAt: string;
  familyId: string;
  seed: number;
  steering: Steering;
  place?: { chapter: number; pieceBar: number; section: string };
  /** Your mix as it was: the tempo, the balance, the parts paused. */
  desk: { tempo: number; trims: Trims; paused: Group[] };
  /** The notes; a piece kept before 25 Nov 2026 has only its recipe. */
  frozen?: Frozen;
}

export class SavedError extends Error {}
const no = (why: string): never => {
  throw new SavedError(why);
};

const record = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const number = (x: unknown, lo: number, hi: number): x is number => typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi;
const whole = (x: unknown, lo: number, hi: number): x is number => number(x, lo, hi) && Number.isInteger(x);
const text = (x: unknown, most = 60): x is string => typeof x === 'string' && x.length <= most;

/** The settings, only what is known and as it should be. */
function steeringOf(x: unknown): Steering {
  if (!record(x)) return no('it has no settings');
  const unit = (k: string, or: number) => (number(x[k], 0, 1) ? (x[k] as number) : or);
  const optional = (k: string) => (number(x[k], 0, 1) ? { [k]: x[k] } : {});
  const oneOf = (k: string, of: readonly unknown[]) => (of.includes(x[k]) ? { [k]: x[k] } : {});
  const parts = record(x.parts) ? Object.fromEntries(Object.entries(x.parts).filter(([k, v]) => ['bass', 'keys', 'drums'].includes(k) && text(v, 20))) : null;
  const tweaks = record(x.tweaks) ? Object.fromEntries(Object.entries(x.tweaks).filter(([k, v]) => (TAKES as readonly string[]).includes(k) && whole(v, 0, 1e6))) : null;
  const tune = Array.isArray(x.tune) && x.tune.length === 2 && x.tune.every((p) => whole(p, 24, 108)) && (x.tune[0] as number) < (x.tune[1] as number) ? { tune: [x.tune[0], x.tune[1]] } : {};
  return {
    energy: x.energy === null ? null : unit('energy', 0.5),
    mood: unit('mood', 0.5),
    variation: unit('variation', 0.7),
    ...(text(x.hook, 20) ? { hook: x.hook } : {}),
    ...optional('evolve'),
    ...optional('richness'),
    ...optional('element'),
    ...optional('leadRange'),
    ...oneOf('words', [true, false, 'plain']),
    ...oneOf('singing', ['none', 'scat']),
    ...oneOf('singer', ['high', 'low', 'both']),
    ...(typeof x.learned === 'boolean' ? { learned: x.learned } : {}),
    ...(whole(x.tonic, 0, 11) ? { tonic: x.tonic } : {}),
    ...(typeof x.mode === 'string' && Object.hasOwn(MODES, x.mode) ? { mode: x.mode } : {}),
    ...tune,
    ...(parts ? { parts } : {}),
    ...(tweaks ? { tweaks } : {}),
  } as Steering;
}

/** A chapter's notes, every one checked, and tried: it must give a chord and an intent in every bar. */
function chapterOf(x: unknown, familyId: string): FrozenChapter {
  if (!record(x) || !record(x.sketch) || !record(x.motif)) return no('its notes are damaged');
  const s = x.sketch;
  const damaged = () => no('its notes are damaged');
  if (s.familyId !== familyId || !number(s.bpm, 20, 400) || !number(s.swing, 0, 1) || !whole(s.totalBars, 1, 1000)) damaged();
  if (!record(s.scale) || !whole(s.scale.tonic, 0, 11) || typeof s.scale.mode !== 'string' || !Object.hasOwn(MODES, s.scale.mode)) damaged();
  const sections = s.sections as unknown;
  if (!Array.isArray(sections) || !sections.length || sections.length > 100) damaged();
  let at = 0;
  for (const q of sections as unknown[]) {
    if (!record(q) || !text(q.id) || !text(q.template) || q.startBar !== at || !whole(q.bars, q.kind === 'intro' ? 0 : 1, 400) || !Array.isArray(q.roles)) return damaged();
    at += q.bars;
  }
  if (at !== s.totalBars) damaged();
  const { voices, extras, bars, intent } = x;
  if (!Array.isArray(voices) || voices.length > 200 || !voices.every((v) => text(v, 30))) return damaged();
  if (!Array.isArray(extras) || extras.length > 20000 || !extras.every(record)) return damaged();
  if (!Array.isArray(bars) || bars.length !== s.totalBars || !Array.isArray(intent) || intent.length > 500) return damaged();
  let notes = 0;
  for (const b of bars as unknown[]) {
    if (!Array.isArray(b) || (notes += b.length) > 200_000) return damaged();
    for (const n of b as unknown[]) {
      if (!Array.isArray(n) || n.length < 5 || n.length > 7) return damaged();
      if (!number(n[0], -1e5, 1e7) || !number(n[1], 0, 1e6) || !number(n[2], 0, 140) || !number(n[3], 0, 4) || !whole(n[4], 0, ROLES.length - 1)) damaged();
      if (n.length > 5 && !whole(n[5], -1, voices.length - 1)) damaged();
      if (n.length > 6 && !whole(n[6], -1, extras.length - 1)) damaged();
    }
  }
  const chapter = x as unknown as FrozenChapter;
  try {
    const c = thaw(chapter, () => null as unknown as Composition);
    for (let b = 0; b < c.sketch.totalBars; b++) {
      if (!Array.isArray(chordAt(c.sketch, b).tones)) damaged();
      for (const v of Object.values(c.intent.snapshot(b * 1920))) if (!Number.isFinite(v)) damaged();
    }
    for (const m of c.motif.segments.flat()) if (!Number.isFinite(m.pitch)) damaged();
  } catch (e) {
    if (e instanceof SavedError) throw e;
    damaged();
  }
  return chapter;
}

function frozenOf(x: unknown, familyId: string): Frozen {
  if (!record(x) || !text(x.key, 2000) || !record(x.chapters)) return no('its notes are damaged');
  const entries = Object.entries(x.chapters);
  if (!entries.length || entries.length > 60) return no('its notes are damaged');
  const scenes = (Array.isArray(x.scenes) ? x.scenes : []).filter((e): e is [number, string] => Array.isArray(e) && whole(e[0], 0, 1000) && typeof e[1] === 'string' && Object.hasOwn(SCENES, e[1]));
  const instruments = record(x.instruments) ? Object.fromEntries(Object.entries(x.instruments).filter(([k, v]) => (INSTRUMENT_CHOICES as readonly string[]).includes(k) && text(v, 20))) : {};
  return {
    key: x.key,
    chapters: Object.fromEntries(entries.map(([n, c]) => (whole(Number(n), 0, 1000) ? [Number(n), chapterOf(c, familyId)] : no('its notes are damaged')))),
    scenes,
    wander: number(x.wander, 0, 1) ? x.wander : 0.5,
    instruments: instruments as Record<string, string>,
  };
}

/** Bring what an older Kumobeat saved up to date, a version at a time. (Version 1 is the first.) */
const MIGRATIONS: Record<number, (x: Record<string, unknown>) => Record<string, unknown>> = {};

/** A saved piece from what was parsed, checked; throws SavedError saying why it can't be opened. */
export function checkSaved(input: unknown): SavedPiece {
  if (!record(input) || input.format !== FORMAT) return no('it isn’t a Kumobeat piece');
  let x = input;
  if (!whole(x.version, 1, 1e6)) return no('it has no version');
  if (x.version > SAVED_VERSION) return no(`it was made by a newer Kumobeat (version ${x.version}; this one reads up to ${SAVED_VERSION})`);
  while ((x.version as number) < SAVED_VERSION) {
    const step = MIGRATIONS[x.version as number];
    if (!step) return no(`version ${x.version as number} can’t be brought up to date`);
    x = { ...step(x), version: (x.version as number) + 1 };
  }
  const familyId = x.familyId;
  if (typeof familyId !== 'string' || !Object.hasOwn(FAMILIES, familyId)) return no('its style isn’t in this Kumobeat');
  if (!whole(x.seed, 0, 2 ** 31)) return no('it has no seed');
  const place = record(x.place) && whole(x.place.chapter, 0, 1000) && whole(x.place.pieceBar, 0, 2000) && text(x.place.section) ? { place: { chapter: x.place.chapter, pieceBar: x.place.pieceBar, section: x.place.section } } : {};
  const desk = record(x.desk) ? x.desk : {};
  const trims = record(desk.trims) ? Object.fromEntries(TRIMMED.flatMap((g) => (number((desk.trims as Record<string, unknown>)[g], -24, 24) ? [[g, (desk.trims as Record<string, number>)[g]]] : []))) : {};
  return {
    format: FORMAT,
    version: SAVED_VERSION,
    id: text(x.id, 100) ? x.id : `${familyId}-${x.seed}`,
    name: text(x.name, 80) && x.name.trim() ? x.name : `${FAMILIES[familyId]!.name} #${x.seed}`,
    savedAt: text(x.savedAt, 40) && !Number.isNaN(Date.parse(x.savedAt)) ? x.savedAt : new Date(0).toISOString(),
    familyId,
    seed: x.seed,
    steering: steeringOf(x.steering),
    ...place,
    desk: { tempo: number(desk.tempo, 0.8, 1.25) ? desk.tempo : 1, trims, paused: GROUPS.filter((g) => Array.isArray(desk.paused) && desk.paused.includes(g)) },
    ...(x.frozen !== undefined ? { frozen: frozenOf(x.frozen, familyId) } : {}),
  };
}

export const MOST_BYTES = 30_000_000;
export function fromFile(file: string): SavedPiece {
  if (file.length > MOST_BYTES) return no('it is too big to be one');
  let parsed: unknown;
  try {
    parsed = JSON.parse(file);
  } catch {
    return no('it isn’t a Kumobeat piece');
  }
  return checkSaved(parsed);
}
export const toFile = (p: SavedPiece): string => JSON.stringify(p);

/** A file name for it: letters, digits and dashes. */
export const fileName = (p: SavedPiece): string => `${p.name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'piece'}.kumobeat`;
