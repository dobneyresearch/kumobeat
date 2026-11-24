import { expect, it } from 'vitest';
import { BALANCE } from '../../src/app/balance.ts';
import { FAMILIES } from '../../src/families/index.ts';

it('every style has its measured balance, for the dials to start from (npm run measure:balance)', () => {
  for (const id of Object.keys(FAMILIES)) expect(BALANCE[id], id).toBeDefined();
  // (They differ: the dials' starting places are the styles' own.)
  for (const g of ['rhythm', 'bass', 'lead', 'drums'] as const) expect(new Set(Object.values(BALANCE).map((b) => b[g])).size).toBeGreaterThan(8);
});
