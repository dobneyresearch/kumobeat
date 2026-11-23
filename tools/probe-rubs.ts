// Notes a minor ninth or semitone above the bass, overlapping a 16th or more (the scenery test's measure), with what
// made them. Usage: npx vite-node tools/probe-rubs.ts <family> <scene> [chapter]
import { compose } from '../src/compose/compose.ts';
import { FAMILIES } from '../src/families/index.ts';
import { PPQ } from '../src/core/time.ts';
const STEP = PPQ / 4;
import type { Scene } from '../src/compose/scenery.ts';
const args = process.argv.slice(2).filter((a) => !a.endsWith('.ts'));
const [id, scene] = args;
for (let seed = 1; seed <= 4; seed++) {
  const c = compose(FAMILIES[id!]!, seed, { chapter: 1, evolve: 0.5, scene: scene as Scene });
  const ev = c.all().filter((e) => e.role !== 'drums');
  for (const a of ev.filter((e) => e.role === 'bass'))
    for (const b of ev) {
      if (b.pitch <= a.pitch) continue;
      const overlap = Math.min(a.tick + a.length, b.tick + b.length) - Math.max(a.tick, b.tick);
      if (overlap < STEP || (b.pitch - a.pitch) % 12 !== 1) continue;
      console.log(`seed ${seed} bar ${Math.floor(b.tick / 1920)} step ${(b.tick % 1920) / STEP} ${b.role}/${b.voice ?? ''} ${b.pitch} len ${b.length / STEP} over bass ${a.pitch} at step ${(a.tick % 1920) / STEP} len ${a.length / STEP}`);
    }
}
