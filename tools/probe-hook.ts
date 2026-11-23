// Rogue tune notes: leaps of more than an octave's worth from both neighbours, or a semitone against a chord or bass
// note sounding with it. Usage: npx vite-node tools/probe-hook.ts <family> <seeds>
import { compose } from '../src/compose/compose.ts';
import { family } from '../src/families/index.ts';
const [id, n] = process.argv.slice(-2);
const counts: Record<string, number> = {};
for (let seed = 1; seed <= Number(n); seed++) {
  const c = compose(family(id!), seed, {});
  const all = c.all();
  const hook = all.filter((e) => e.role === 'hook').sort((a, b) => a.tick - b.tick);
  const under = all.filter((e) => e.role === 'chords' || e.role === 'bass' || e.role === 'texture');
  hook.forEach((e, i) => {
    const prev = hook[i - 1];
    const next = hook[i + 1];
    const tags: string[] = [];
    if (prev && next && Math.abs(e.pitch - prev.pitch) > 9 && Math.abs(e.pitch - next.pitch) > 9 && Math.sign(e.pitch - prev.pitch) !== Math.sign(next.pitch - e.pitch)) tags.push(`spike ${prev.pitch}>${e.pitch}>${next.pitch}`);
    for (const u of under) {
      if (u.tick < e.tick + e.length && e.tick < u.tick + u.length) {
        const d = (((e.pitch - u.pitch) % 12) + 12) % 12;
        if ((d === 1 || Math.abs(e.pitch - u.pitch) === 1) && e.length >= 120) tags.push(`rub ${u.role}/${u.voice ?? ''} ${u.pitch}`);
      }
    }
    for (const t of tags) {
      const k = t.split(' ').slice(0, 2).join(' ').replace(/[0-9>]+$/, '');
      counts[k] = (counts[k] ?? 0) + 1;
      if (seed <= 3) console.log(`seed ${seed} bar ${Math.floor(e.tick / 1920)} pitch ${e.pitch} len ${e.length} ${e.voice ?? ''} ${JSON.stringify(e.sing ?? {})}: ${t}`);
    }
  });
}
console.log(counts);
