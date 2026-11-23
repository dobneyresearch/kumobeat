// The pitches and lengths each part of a piece plays (a quick look at a style's arrangement).
// Usage: npx vite-node tools/probe-parts.ts <family> [seed]
import { compose } from '../src/compose/compose.ts';
import { family } from '../src/families/index.ts';
const [id, seed] = process.argv.slice(-2);
const c = compose(family(id!), Number(seed) || 1, {});
const by: Record<string, { p: number[]; l: number[] }> = {};
for (const e of c.all()) {
  const k = `${e.role}/${e.voice ?? ''}`;
  (by[k] ??= { p: [], l: [] }).p.push(e.pitch);
  by[k]!.l.push(e.length);
}
for (const [k, v] of Object.entries(by)) console.log(k.padEnd(16), String(v.p.length).padStart(4), 'pitch', Math.min(...v.p), '-', Math.max(...v.p), 'length', Math.min(...v.l), '-', Math.max(...v.l));
