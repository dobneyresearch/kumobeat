// How faithfully each style's theme is carried into the scenes: the share of steps moving the same way as the first
// chapter's, over seeds 1-10 and five scenes. Usage: npx vite-node tools/probe-carry.ts
import { compose } from '../src/compose/compose.ts';
import { FAMILIES } from '../src/families/index.ts';
const shape = (ps: number[]) => ps.slice(1).map((p, i) => Math.sign(p - ps[i]!));
const all: number[] = [];
for (const f of Object.values(FAMILIES))
  for (let seed = 1; seed <= 10; seed++) {
    const a = shape(compose(f, seed).motif.a.map((n) => n.pitch));
    for (const scene of ['motorway', 'backroad', 'hills', 'lake', 'castle'] as const) {
      const b = shape(compose(f, seed, { chapter: 1, evolve: 0.5, scene }).motif.a.map((n) => n.pitch));
      all.push(a.filter((d, i) => d === b[i]).length / a.length);
    }
  }
const below = all.filter((x) => x < 0.5).length;
console.log(`mean ${(all.reduce((x, y) => x + y, 0) / all.length).toFixed(3)}, under half ${below} of ${all.length}, lowest ${Math.min(...all).toFixed(2)}`);
