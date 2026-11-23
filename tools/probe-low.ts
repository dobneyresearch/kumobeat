// Tune notes outside C4-A5 in a piece, with what made them. Usage: npx vite-node tools/probe-low.ts <family> <seed>
import { compose } from '../src/compose/compose.ts';
import { family } from '../src/families/index.ts';
const [id, seed] = process.argv.slice(-2);
const c = compose(family(id!), Number(seed));
for (const e of c.all().filter((e) => e.role === 'hook' && (e.pitch < 60 || e.pitch > 81))) console.log(Math.floor(e.tick / 1920), e.pitch, e.voice ?? '', e.length, JSON.stringify(e.sing ?? {}));
console.log('motif', c.motif.a.map((n) => n.pitch).join(' '), '|', c.motif.b.map((n) => n.pitch).join(' '));
