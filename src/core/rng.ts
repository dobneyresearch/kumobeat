// Seeded randomness, ported from BackgroundGenerator. Nothing in the composer may call Math.random, so a project
// and seed always produce the same music.

export function hashString(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function mulberry32(a: number): () => number {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Rng {
  next(): number;
  /** Uniform float in [a, b). */
  range(a?: number, b?: number): number;
  /** Uniform integer in [a, b], inclusive. */
  int(a: number, b: number): number;
  pick<T>(list: readonly T[]): T;
  chance(p: number): boolean;
  /** Approximately normal, mean 0 and standard deviation 1. */
  gauss(): number;
  /** An independent stream, so adding a draw to one part never disturbs another. */
  fork(subKey: string): Rng;
}

/** A generator whose stream depends only on seed and key. */
export function makeRng(seed: number, key = ''): Rng {
  const next = mulberry32(hashString(`${seed}|${key}`));
  return {
    next,
    range: (a = 0, b = 1) => a + next() * (b - a),
    int: (a, b) => a + Math.floor(next() * (b - a + 1)),
    pick: (list) => list[Math.floor(next() * list.length)]!,
    chance: (p) => next() < p,
    gauss: () => (next() + next() + next() + next() + next() + next() - 3) / 0.7071,
    fork: (subKey) => makeRng(seed, `${key}/${subKey}`),
  };
}
