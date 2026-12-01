// The rejection model (20 Nov, the author: "a rejection model will then act to filter out things that are disliked
// and is easier than a selection model where you have to interact more when actually you just want to sit back and
// enjoy"). Each rejection lowers the chance of what was rejected coming back: a tune instrument, a bass, what plays
// the rhythm, a drum kit (by the tweakers), a style or a scene (by Change it). Nothing is ever ruled out entirely,
// and old rejections fade (half as strong after three weeks), so the music can be given another chance.
//
// Stored in this browser beside the responses; Forget it clears it with the rest of what Kumobeat has learned.

import { learning } from './learning.ts';

/** What can be rejected: the four tweakers' parts, a style, a scene. */
export type Rejected = 'lead' | 'bass' | 'rhythm' | 'drums' | 'style' | 'scene';

export interface Rejection {
  at: string;
  what: Rejected;
  /** The instrument, style or scene rejected. */
  value: string;
  /** The style playing at the time. */
  style: string;
}

const KEY = 'kumobeat.rejections';
const HALF_LIFE_DAYS = 21;
/** Each full-strength rejection multiplies the chance by this. */
const EACH = 0.45;
/** Never below this share of the usual chance. */
const FLOOR = 0.05;

let memory: Rejection[] | null = null;

function load(): Rejection[] {
  if (memory) return memory;
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    memory = raw ? (JSON.parse(raw) as Rejection[]) : [];
  } catch {
    memory = [];
  }
  return memory;
}

function save(): void {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(load().slice(-500)));
  } catch {
    // Kept for this page only.
  }
}

export function reject(what: Rejected, value: string, style: string, now = new Date()): void {
  if (!learning()) return;
  load().push({ at: now.toISOString(), what, value, style });
  save();
}

/** Take back the last rejection of something (a thumb lifted). */
export function unreject(what: Rejected, value: string, style: string): void {
  if (!learning()) return;
  const list = load();
  for (let i = list.length - 1; i >= 0; i--) {
    const r = list[i]!;
    if (r.what === what && r.value === value && r.style === style) {
      list.splice(i, 1);
      return save();
    }
  }
}

export function rejections(): readonly Rejection[] {
  return load();
}

export function forgetRejections(): void {
  memory = [];
  save();
}

/** For tests: start from a given list (or none). */
export function setRejections(list: Rejection[]): void {
  memory = [...list];
}

/**
 * How much less likely something is now, 0.05–1: each rejection of it multiplies its chance by 0.45, fading with age.
 * An instrument rejected in another style counts half (a squeaky ocarina is squeaky anywhere, but a bass that didn't
 * suit funk may suit folk). Styles and scenes count wherever they were rejected.
 */
export function rejectionWeight(what: Rejected, value: string, style?: string, now = Date.now()): number {
  let score = 0;
  for (const r of load()) {
    if (r.what !== what || r.value !== value) continue;
    const days = Math.max(0, (now - Date.parse(r.at)) / 86400000);
    const fade = 0.5 ** (days / HALF_LIFE_DAYS);
    const here = what === 'style' || what === 'scene' || !style || r.style === style ? 1 : 0.5;
    score += fade * here;
  }
  return Math.max(FLOOR, EACH ** score);
}

/** Pick from options, each weighted by its own weight times how little it has been rejected. */
export function pickAvoiding<T extends string>(options: readonly T[], what: Rejected, style: string, random: () => number, weight: (o: T) => number = () => 1): T | null {
  if (!options.length) return null;
  const w = options.map((o) => weight(o) * rejectionWeight(what, o, style));
  let x = random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < options.length; i++) if ((x -= w[i]!) < 0) return options[i]!;
  return options[options.length - 1]!;
}

/** The things rejected most, for "What Kumobeat has learned": e.g. ["ocarina", "Metal", "the quarry"]. */
export function mostRejected(name: (r: Rejection) => string, n = 4, now = Date.now()): string[] {
  const score = new Map<string, number>();
  for (const r of load()) {
    const k = name(r);
    score.set(k, (score.get(k) ?? 0) + 0.5 ** (Math.max(0, now - Date.parse(r.at)) / 86400000 / HALF_LIFE_DAYS));
  }
  return [...score].filter(([, s]) => s >= 0.9).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k);
}
