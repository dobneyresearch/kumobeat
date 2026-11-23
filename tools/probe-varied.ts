// The share of bars whose chord is varied on a repeat, per style, over many pieces. Usage: npx vite-node tools/probe-varied.ts [seeds]
import { compose } from '../src/compose/compose.ts';
import { FAMILIES } from '../src/families/index.ts';
const n = Number(process.argv[process.argv.length - 1]) || 40;
const out: string[] = [];
for (const id of Object.keys(FAMILIES)) {
  let varied = 0;
  let bars = 0;
  for (let s = 1; s <= n; s++) {
    const c = compose(FAMILIES[id]!, s);
    varied += Object.keys(c.sketch.varied ?? {}).length;
    bars += c.sketch.totalBars;
  }
  out.push(`${id} ${((100 * varied) / bars).toFixed(1)}%`);
}
console.log(out.join(', '));
