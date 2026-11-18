// What the user keeps and how they respond, remembered in this browser. Storage can be unavailable (private
// windows, blocked site data), so every read and write is guarded and the app works without it.

import type { Steering } from '../engine/live.ts';

export interface Kept {
  id: string;
  familyId: string;
  seed: number;
  steering: Steering;
  keptAt: string;
  /** Where it was kept: the time round, and the start of the section then playing. */
  place?: { chapter: number; pieceBar: number; section: string };
}

/** 'again' and 'that-bit' are from the first toy and may still be in stored responses. */
export type ResponseKind = 'keep' | 'skip' | 'like' | 'stay' | 'record' | 'again' | 'that-bit' | 'build' | 'play';

/** A response, with where in the piece it happened: the first data for the taste model. */
export interface Response {
  kind: ResponseKind;
  familyId: string;
  seed: number;
  steering: Steering;
  section?: string;
  pieceBar?: number;
  at: string;
}

const LIBRARY = 'kumobeat.library';
const RESPONSES = 'kumobeat.responses';
const TASTE_FROM = 'kumobeat.tasteFrom';

function read<T>(key: string, fallback: T): T {
  try {
    const text = localStorage.getItem(key);
    return text ? (JSON.parse(text) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage unavailable: carry on without it.
  }
}

export function library(): Kept[] {
  return read<Kept[]>(LIBRARY, []);
}

export function keep(familyId: string, seed: number, steering: Steering, place?: Kept['place']): Kept {
  const item: Kept = { id: `${familyId}-${seed}-${Date.now()}`, familyId, seed, steering, keptAt: new Date().toISOString(), ...(place ? { place } : {}) };
  const all = library().filter((k) => !(k.familyId === familyId && k.seed === seed));
  write(LIBRARY, [item, ...all].slice(0, 200));
  return item;
}

export function forget(id: string): void {
  write(LIBRARY, library().filter((k) => k.id !== id));
}

export function respond(r: Omit<Response, 'at'>): void {
  const all = read<Response[]>(RESPONSES, []);
  write(RESPONSES, [...all, { ...r, at: new Date().toISOString() }].slice(-2000));
}

export function responses(): Response[] {
  return read<Response[]>(RESPONSES, []);
}

/** The responses the taste model learns from: those since it was last told to forget. */
export function tasteResponses(): Response[] {
  const from = read<string>(TASTE_FROM, '');
  return from ? responses().filter((r) => r.at > from) : responses();
}

/** Forget what the taste model has learned (the responses stay, for the record). */
export function forgetTaste(): void {
  write(TASTE_FROM, new Date().toISOString());
}
