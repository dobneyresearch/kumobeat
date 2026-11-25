// Where saved pieces live in this browser: IndexedDB (a piece with its notes is a few hundred kB, too much for
// localStorage). Without it (a private window, blocked site data) they last as long as the page.

import { FAMILIES } from '../families/index.ts';
import { forget, library } from './store.ts';
import { checkSaved, FORMAT, SAVED_VERSION, type SavedPiece } from './saved.ts';

const DB = 'kumobeat';
const PIECES = 'pieces';
const AUTO = 'auto';
let opening: Promise<IDBDatabase | null> | null = null;
/** Used while there is no database. */
const held = new Map<string, SavedPiece>();
let heldAuto: SavedPiece | null = null;

function open(): Promise<IDBDatabase | null> {
  return (opening ??= new Promise((done) => {
    try {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => {
        r.result.createObjectStore(PIECES, { keyPath: 'id' });
        r.result.createObjectStore(AUTO);
      };
      r.onsuccess = () => {
        // (Another tab with a newer Kumobeat may need to change it.)
        r.result.onversionchange = () => r.result.close();
        done(r.result);
      };
      r.onerror = () => done(null);
      r.onblocked = () => done(null);
    } catch {
      done(null);
    }
  }));
}

/** A request in a transaction; undefined if it fails. */
async function ask<T>(store: string, mode: IDBTransactionMode, make: (s: IDBObjectStore) => IDBRequest<T>): Promise<{ ok: boolean; value?: T }> {
  const db = await open();
  if (!db) return { ok: false };
  return new Promise((done) => {
    try {
      const t = db.transaction(store, mode);
      const r = make(t.objectStore(store));
      t.oncomplete = () => done({ ok: true, value: r.result });
      t.onerror = t.onabort = () => done({ ok: false });
    } catch {
      done({ ok: false });
    }
  });
}

/** Whether pieces last beyond this page. */
export const lasting = async (): Promise<boolean> => (await open()) !== null;

const readable = (x: unknown): SavedPiece | null => {
  try {
    return checkSaved(x);
  } catch {
    // (Left where it is: a later Kumobeat may read it.)
    return null;
  }
};

/** The pieces kept before they held their notes: moved in as their recipes. */
async function moveOld(): Promise<void> {
  for (const k of library()) {
    if (!Object.hasOwn(FAMILIES, k.familyId)) continue;
    const p = readable({ format: FORMAT, version: SAVED_VERSION, id: k.id, name: `${FAMILIES[k.familyId]!.name} #${k.seed}`, savedAt: k.keptAt, familyId: k.familyId, seed: k.seed, steering: k.steering, place: k.place, desk: {} });
    if (p && (await putPiece(p))) forget(k.id);
  }
}
let moved: Promise<void> | null = null;

/** Every piece, the newest first. */
export async function pieces(): Promise<SavedPiece[]> {
  await (moved ??= moveOld().catch(() => undefined));
  const r = await ask<unknown[]>(PIECES, 'readonly', (s) => s.getAll());
  const all = r.ok ? (r.value ?? []).map(readable).filter((p) => p !== null) : [...held.values()];
  return all.sort((a, b) => (a.savedAt < b.savedAt ? 1 : -1));
}

/** Keep a piece; false if it will only last as long as the page. */
export async function putPiece(p: SavedPiece): Promise<boolean> {
  const { ok } = await ask(PIECES, 'readwrite', (s) => s.put(p));
  if (!ok) held.set(p.id, p);
  return ok;
}

export async function removePiece(id: string): Promise<void> {
  held.delete(id);
  await ask(PIECES, 'readwrite', (s) => s.delete(id));
}

/** The piece that was playing, to carry on with. */
export async function putAuto(p: SavedPiece): Promise<void> {
  heldAuto = p;
  await ask(AUTO, 'readwrite', (s) => s.put(p, 'playing'));
}
export async function getAuto(): Promise<SavedPiece | null> {
  const r = await ask<unknown>(AUTO, 'readonly', (s) => s.get('playing') as IDBRequest<unknown>);
  return r.ok ? readable(r.value) : heldAuto;
}
