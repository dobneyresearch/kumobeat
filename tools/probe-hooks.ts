// How varied a style's hooks are (23 Nov, the author: "the hook root itself becomes over-familiar"): over many seeds,
// the distinct rhythms and the distinct contours (each step up, down or same) of the hook's first phrase, and the
// average range. Usage: npx vite-node tools/probe-hooks.ts <family|all> [seeds]
import { compose } from '../src/compose/compose.ts';
import { FAMILIES, family } from '../src/families/index.ts';
const [id, n] = process.argv.slice(-2);
const seeds = Number(n) || 100;
const ids = id === 'all' ? Object.keys(FAMILIES) : [id!];
let totalR = 0;
let totalC = 0;
for (const f of ids) {
  const rhythms = new Set<string>();
  const contours = new Set<string>();
  const shapes = new Set<string>();
  for (let seed = 1; seed <= seeds; seed++) {
    const a = compose(family(f), seed).motif.a;
    rhythms.add(a.map((x) => `${x.step}:${x.length}`).join(' '));
    const c = a.slice(1).map((x, i) => Math.sign(x.pitch - a[i]!.pitch)).join('');
    contours.add(c);
    shapes.add(`${a.map((x) => `${x.step}:${x.length}`).join(' ')}|${c}`);
  }
  totalR += rhythms.size;
  totalC += contours.size;
  console.log(`${f.padEnd(16)} rhythms ${String(rhythms.size).padStart(3)}  contours ${String(contours.size).padStart(3)}  hooks ${String(shapes.size).padStart(3)} of ${seeds}`);
}
if (ids.length > 1) console.log(`mean: rhythms ${(totalR / ids.length).toFixed(1)}, contours ${(totalC / ids.length).toFixed(1)}`);
