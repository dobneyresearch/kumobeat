// The listener's balance for each style (25 Nov, the author: "mark that change for the style, but then put the changes back
// to zero for the next track. That way the system can learn the balances for the listener's preferences"): where the volume
// dials were left when a track ended moves the style's own mix that way, most of the way each time, so one odd track
// doesn't decide it and the same turn made again soon does.

import { learning } from './learning.ts';
import { GROUPS as PARTS_OF_MIX, type Group, type Trims } from '../sound/session.ts';

/** What the listener balances: the four groups, and the answers within the lead's (25 Nov). */
export type MixGroup = Group | 'answers';
export const GROUPS: readonly MixGroup[] = [...PARTS_OF_MIX, 'answers'];

const KEY = 'kumobeat.mix';
/** How much of a change is taken on each time. */
const EACH = 0.6;
/** The most a style's own mix is moved, and the dial's reach from there, dB. (It goes up to eleven.) */
export const MOST_LEARNED = 11;
export const TRIM_RANGE: [number, number] = [-12, 11];
export const TRIM_STEP = 1.5;

/** A turn of the dial, in its steps, within its reach. */
export const toTrim = (db: number): number => Math.max(TRIM_RANGE[0], Math.min(TRIM_RANGE[1], Math.round(db / TRIM_STEP) * TRIM_STEP));

let memory: Record<string, Trims> | null = null;
function load(): Record<string, Trims> {
  if (memory) return memory;
  const out: Record<string, Trims> = {};
  try {
    const read = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? '{}') as Record<string, Record<string, unknown>>;
    for (const [style, t] of Object.entries(read)) {
      const ok = Object.fromEntries(GROUPS.flatMap((g) => (typeof t?.[g] === 'number' && Number.isFinite(t[g]) && Math.abs(t[g]) <= MOST_LEARNED ? [[g, t[g]]] : [])));
      if (Object.keys(ok).length) out[style] = ok as Trims;
    }
  } catch {
    // Nothing kept, or not readable: the styles' own mixes.
  }
  return (memory = out);
}

/** What has been learned of a style's balance, dB over its own mix. */
export const learnedMix = (style: string): Trims => load()[style] ?? {};

/** What it would be after a track left with these changes (to the half dB). */
export function mixAfter(style: string, changes: Trims): Trims {
  const was = learnedMix(style);
  const out: Trims = {};
  for (const g of GROUPS) {
    const db = Math.max(-MOST_LEARNED, Math.min(MOST_LEARNED, Math.round(2 * ((was[g] ?? 0) + EACH * (changes[g] ?? 0))) / 2));
    if (db) out[g] = db;
  }
  return out;
}

/** A track over, its dials left so: what changed in the style's mix. */
export function learnMix(style: string, changes: Trims): MixGroup[] {
  if (!learning()) return [];
  const was = learnedMix(style);
  const now = mixAfter(style, changes);
  const moved = GROUPS.filter((g) => (was[g] ?? 0) !== (now[g] ?? 0));
  if (!moved.length) return [];
  const all = load();
  if (Object.keys(now).length) all[style] = now;
  else delete all[style];
  save();
  return moved;
}

export function forgetMix(): void {
  memory = {};
  save();
}
/** For tests. */
export function setMix(m: Record<string, Trims>): void {
  memory = structuredClone(m);
}

function save(): void {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(load()));
  } catch {
    // For this visit.
  }
}

// ---- The other dials: tempo, variation, the lead's range (25 Nov, the author: "saving the change to the dials for the other
// dials too") ---------------------------------------------------------------------------------------------------------

export interface Dials {
  /** Times the style's own tempo. */
  tempo?: number;
  /** 0–1, in place of the usual 0.7. */
  variation?: number;
  /** 0 (pop) to 1 (opera), in place of the style's own. */
  range?: number;
}
export const VARIATION = 0.7;
const DIALS_KEY = 'kumobeat.dials';
let dialMemory: Record<string, Dials> | null = null;
function loadDials(): Record<string, Dials> {
  if (dialMemory) return dialMemory;
  const out: Record<string, Dials> = {};
  const within = (x: unknown, lo: number, hi: number): x is number => typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi;
  try {
    for (const [style, d] of Object.entries(JSON.parse(globalThis.localStorage?.getItem(DIALS_KEY) ?? '{}') as Record<string, Record<string, unknown> | null>)) {
      const ok: Dials = { ...(within(d?.tempo, 0.8, 1.25) ? { tempo: d.tempo } : {}), ...(within(d?.variation, 0, 1) ? { variation: d.variation } : {}), ...(within(d?.range, 0, 1) ? { range: d.range } : {}) };
      if (Object.keys(ok).length) out[style] = ok;
    }
  } catch {
    // The styles' own.
  }
  return (dialMemory = out);
}
/** All of it, to be passed on (settings-report.ts). */
export const allLearned = (): { mix: Record<string, Trims>; dials: Record<string, Dials> } => structuredClone({ mix: load(), dials: loadDials() });
export const learnedDials = (style: string): Dials => loadDials()[style] ?? {};

/**
 * A track over: what its dials were turned to (only those turned). The tempo and the variation are moved most of the way, as
 * the volumes are; the range all of it, as a tune only takes it up from the next track.
 */
export function learnDials(style: string, turned: Dials): (keyof Dials)[] {
  if (!learning()) return [];
  const was = learnedDials(style);
  const now: Dials = { ...was };
  if (turned.tempo !== undefined) now.tempo = Math.max(0.8, Math.min(1.25, Math.round(100 * (was.tempo ?? 1) * turned.tempo ** EACH) / 100));
  if (turned.variation !== undefined) {
    const from = was.variation ?? VARIATION;
    now.variation = Math.max(0, Math.min(1, Math.round(20 * (from + EACH * (turned.variation - from))) / 20));
  }
  if (turned.range !== undefined) now.range = Math.round(20 * turned.range) / 20;
  if (now.tempo === 1) delete now.tempo;
  if (now.variation === VARIATION) delete now.variation;
  const moved = (['tempo', 'variation', 'range'] as const).filter((k) => was[k] !== now[k]);
  if (!moved.length) return [];
  const all = loadDials();
  if (Object.keys(now).length) all[style] = now;
  else delete all[style];
  try {
    globalThis.localStorage?.setItem(DIALS_KEY, JSON.stringify(all));
  } catch {
    // For this visit.
  }
  return moved;
}
/** One dial of a style's put back to its own. */
export function forgetDial(style: string, dial: keyof Dials): void {
  const all = loadDials();
  if (!all[style]) return;
  delete all[style][dial];
  if (!Object.keys(all[style]).length) delete all[style];
  try {
    globalThis.localStorage?.setItem(DIALS_KEY, JSON.stringify(all));
  } catch {
    // For this visit.
  }
}
export function forgetDials(): void {
  dialMemory = {};
  try {
    globalThis.localStorage?.removeItem(DIALS_KEY);
  } catch {
    // Nothing kept.
  }
}
/** For tests. */
export function setDials(d: Record<string, Dials>): void {
  dialMemory = structuredClone(d);
}
/** A style's dials in words: "3% quicker, looser". */
export function dialWords(d: Dials, which: readonly (keyof Dials)[] = ['tempo', 'variation', 'range']): string {
  const pct = Math.round(100 * ((d.tempo ?? 1) - 1));
  const words: string[] = [];
  if (which.includes('tempo')) words.push(pct ? `${Math.abs(pct)}% ${pct > 0 ? 'quicker' : 'slower'}` : 'its own tempo');
  if (which.includes('variation')) words.push(d.variation === undefined ? 'its usual variation' : `variation ${Math.round(100 * d.variation)}%`);
  if (which.includes('range')) words.push(d.range === undefined ? 'its own range' : `range ${Math.round(100 * d.range)}%`);
  return words.join(', ');
}

/** The styles with a learned balance, in words: "Euro-disco pop: bass +3". */
export function describeMix(name: (id: string) => string, most = 5): string {
  const parts = Object.entries(load())
    .map(([id, t]) => ({ id, size: Math.max(...GROUPS.map((g) => Math.abs(t[g] ?? 0))), text: GROUPS.filter((g) => t[g]).map((g) => `${g} ${t[g]! > 0 ? '+' : '−'}${Math.abs(t[g]!)}`).join(', ') }))
    .filter((x) => x.size >= 1)
    .sort((a, b) => b.size - a.size);
  const dials = Object.entries(loadDials()).map(([id, d]) => `${name(id)} ${dialWords(d, (['tempo', 'variation', 'range'] as const).filter((k) => d[k] !== undefined))}`);
  return [parts.length ? `Your balance: ${parts.slice(0, most).map((x) => `${name(x.id)} ${x.text}`).join('; ')}.` : '', dials.length ? `Your dials: ${dials.slice(0, most).join('; ')}.` : ''].filter(Boolean).join(' ');
}
