// The listener's balance for each style (25 Nov, the author: "mark that change for the style, but then put the changes back
// to zero for the next track. That way the system can learn the balances for the listener's preferences"): where the volume
// dials were left when a track ended moves the style's own mix that way, most of the way each time, so one odd track
// doesn't decide it and the same turn made again soon does.

import { GROUPS, type Group, type Trims } from '../sound/session.ts';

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
export function learnMix(style: string, changes: Trims): Group[] {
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

/** The styles with a learned balance, in words: "Euro-disco pop: bass +3". */
export function describeMix(name: (id: string) => string, most = 5): string {
  const parts = Object.entries(load())
    .map(([id, t]) => ({ id, size: Math.max(...GROUPS.map((g) => Math.abs(t[g] ?? 0))), text: GROUPS.filter((g) => t[g]).map((g) => `${g} ${t[g]! > 0 ? '+' : '−'}${Math.abs(t[g]!)}`).join(', ') }))
    .filter((x) => x.size >= 1)
    .sort((a, b) => b.size - a.size);
  return parts.length ? `Your balance: ${parts.slice(0, most).map((x) => `${name(x.id)} ${x.text}`).join('; ')}.` : '';
}
