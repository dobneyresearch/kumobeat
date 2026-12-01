// Writes each style's beat into src/compose/beats.ts (npm run measure:beats). See beats.ts.
import { readFileSync, writeFileSync } from 'node:fs';
import { FAMILIES } from '../src/families/index.ts';
import { measureBeat } from '../src/compose/beats.ts';

const file = new URL('../src/compose/beats.ts', import.meta.url);
const text = readFileSync(file, 'utf8');
const rows = Object.values(FAMILIES).map((f) => `  '${f.id}': [${measureBeat(f).join(', ')}],`);
const table = `// BEATS START\nexport const BEATS: Record<string, number[]> = {\n${rows.join('\n')}\n};\n// BEATS END`;
writeFileSync(file, text.replace(/\/\/ BEATS START[\s\S]*\/\/ BEATS END/, table));
console.log(`${rows.length} styles' beats written`);
