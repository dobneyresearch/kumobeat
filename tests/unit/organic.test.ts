// Folk, the guitar bands and Mellow (but lo-fi hip-hop) are led by what a real player brings: no synth lead, pluck or
// chime (the author, 22 Nov: "nothing electronic should be playing lead in this category"); metal by its guitar.

import { describe, expect, it } from 'vitest';
import { hookFor, ORGANIC_LEADS, ORGANIC_ONLY, STYLE_HOOKS } from '../../src/app/route.ts';
import { FAMILIES } from '../../src/families/index.ts';

describe('organic leads', () => {
  const families = Object.values(FAMILIES);

  it('Folk, Guitar bands and Mellow (not lo-fi) list and pick only organic leads', () => {
    const ruled = families.filter((f) => ORGANIC_ONLY(f.group, f.id));
    expect(ruled.length).toBeGreaterThan(10);
    for (const f of ruled) {
      for (const h of STYLE_HOOKS[f.id] ?? [f.palette.hook]) expect(ORGANIC_LEADS, `${f.id}: ${h}`).toContain(h);
      for (let seed = 1; seed <= 40; seed++) expect(ORGANIC_LEADS, `${f.id} seed ${seed}`).toContain(hookFor(f, seed));
    }
  });

  it('Folk and the guitar bands are led mostly by the voice or the guitar (Irish tunes by the whistle, flute or fiddle; the musette by its accordion)', () => {
    for (const f of families.filter((x) => x.group === 'Folk' || x.group === 'Guitar bands')) {
      const picks = Array.from({ length: 60 }, (_, i) => hookFor(f, i + 1));
      const share = (hs: string[]) => picks.filter((h) => hs.includes(h)).length / picks.length;
      if (f.id === 'irish-jig') expect(share(['whistle', 'flute', 'violin']), f.id).toBe(1);
      // (The chansons, moved to Folk on 24 Nov, keep their café band: the accordion, clarinet and strings.)
      else if (f.id === 'french-chanson' || f.id === 'classic-chanson') expect(share(['voice', 'accordion', 'clarinet', 'violin', 'cello', 'guitar']), f.id).toBe(1);
      else if (f.id === 'chanson') expect(share(['accordion', 'voice', 'guitar']), f.id).toBe(1);
      else expect(share(['voice', 'guitar']), f.id).toBeGreaterThan(0.75);
    }
  });

  it('metal is led by its guitar', () => {
    const metal = FAMILIES['metal']!;
    expect(metal.palette.hook).toBe('guitar');
    const picks = Array.from({ length: 60 }, (_, i) => hookFor(metal, i + 1));
    expect(picks.filter((h) => h === 'guitar').length / picks.length).toBeGreaterThan(0.7);
  });

  it('lo-fi hip-hop keeps its electronic leads', () => {
    expect(STYLE_HOOKS['lo-fi']).toContain('square');
  });
});
