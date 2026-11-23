// A style's hook in its first chapter and carried into each scene (pitches and rhythm). Usage: npx vite-node tools/probe-theme.ts <family> <seed>
import { compose } from '../src/compose/compose.ts';
import { FAMILIES } from '../src/families/index.ts';
const args = process.argv.slice(2).filter((a) => !a.endsWith('.ts'));
const f = FAMILIES[args[0]!]!;
const seed = Number(args[1]);
const own = compose(f, seed);
console.log('rhythm', own.motif.a.map((n) => `${n.step}:${n.length}`).join(' '), 'chords', own.sketch.progression.chords.map((c) => c.symbol).join(' '));
console.log('own   ', own.motif.a.map((n) => n.pitch).join(' '));
for (const scene of ['motorway', 'backroad', 'hills', 'lake', 'castle'] as const) {
  const c = compose(f, seed, { chapter: 1, evolve: 0.5, scene });
  console.log(scene.padEnd(6), c.motif.a.map((n) => n.pitch).join(' '), c.sketch.progression.chords.map((x) => x.symbol).join(' '));
}
