"""Writes src/app/balance.ts from docs/feasibility/balance.json (npm run measure:balance)."""
import json

data = json.load(open('docs/feasibility/balance.json'))
out = [
    "// How loud each group sits in each style's own mix, dB against the whole (npm run measure:balance, which writes this",
    '// file): where the dials on the front start. null: the style has none.',
    "import type { Group } from '../sound/session.ts';",
    '',
    'export const BALANCE: Record<string, Record<Group, number | null>> = {',
]
for k, v in data.items():
    out.append(f"  '{k}': {{ " + ', '.join(f"{g}: {'null' if v[g] is None else v[g]}" for g in ('rhythm', 'bass', 'lead', 'drums')) + ' },')
out.append('};')
open('src/app/balance.ts', 'w').write('\n'.join(out) + '\n')
