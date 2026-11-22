// The lead instruments biased towards real use (22 Nov, LEADS.md section 1): across the styles, the voice and the
// real leads (guitar, synth lead, piano, sax, strings, horns, harmonica) carry most tunes; the mallets, plucked toys
// and chimes are the minority, except where they are a style's own.

import { describe, expect, it } from 'vitest';
import { hookFor } from '../../src/app/route.ts';
import { FAMILIES } from '../../src/families/index.ts';

const EAR_CANDY = new Set(['vibes', 'marimba', 'kalimba', 'harp', 'glock', 'bells', 'ocarina']);
const REAL_LEADS = new Set(['voice', 'guitar', 'lead', 'piano', 'sax', 'violin', 'horns', 'brass', 'harmonica', 'talkbox', 'flute', 'clarinet', 'trumpet', 'accordion', 'whistle']);

describe('leads by real-world use', () => {
  it('across all styles, real leads carry most tunes and ear candy few', () => {
    const picks = Object.values(FAMILIES).flatMap((f) => Array.from({ length: 200 }, (_, i) => hookFor(f, i + 1)));
    const share = (set: Set<string>) => picks.filter((h) => set.has(h)).length / picks.length;
    expect(share(REAL_LEADS)).toBeGreaterThan(0.75);
    expect(share(EAR_CANDY)).toBeLessThan(0.15);
  });

  it("a mallet that is a style's own still leads it often (Afro house's marimba, café jazz's vibes)", () => {
    const share = (id: string, h: string) => Array.from({ length: 300 }, (_, i) => hookFor(FAMILIES[id]!, i + 1)).filter((x) => x === h).length / 300;
    expect(share('afro-house', 'marimba')).toBeGreaterThan(0.2);
    expect(share('cafe-jazz', 'vibes')).toBeGreaterThan(0.05);
  });
});
