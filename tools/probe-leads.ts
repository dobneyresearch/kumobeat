// Which leads each style picks over many pieces (hookFor, the app's own choice). Usage: npx vite-node tools/probe-leads.ts [n]
import { hookFor } from '../src/app/route.ts';
import { FAMILIES } from '../src/families/index.ts';
const n = Number(process.argv[process.argv.length - 1]) || 200;
for (const f of Object.values(FAMILIES)) {
  const count: Record<string, number> = {};
  for (let seed = 1; seed <= n; seed++) count[hookFor(f, seed)] = (count[hookFor(f, seed)] ?? 0) + 1;
  const list = Object.entries(count).sort((a, b) => b[1] - a[1]).map(([h, c]) => `${h} ${Math.round((100 * c) / n)}%`).join(', ');
  console.log(`${f.group.padEnd(13)} ${f.name.padEnd(18)} ${list}`);
}
