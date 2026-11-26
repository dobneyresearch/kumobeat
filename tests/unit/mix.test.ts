import { beforeEach, describe, expect, it } from 'vitest';
import { describeMix, forgetDials, forgetMix, learnDials, learnedDials, setDials, learnedMix, learnMix, mixAfter, MOST_LEARNED, setMix, toTrim } from '../../src/app/mix.ts';

beforeEach(() => setMix({}));

describe('a style’s balance, learned', () => {
  it('goes up to eleven, down to twelve, in steps', () => {
    expect(toTrim(100)).toBe(11);
    expect(toTrim(10.5)).toBe(10.5);
    expect(toTrim(11 - 1.5)).toBe(9);
    expect(toTrim(-100)).toBe(-12);
    expect(toTrim(0.4)).toBe(0);
  });
  it('most of the way the first time, nearly all the next, and no further than was asked', () => {
    learnMix('euro-disco', { bass: 6 });
    expect(learnedMix('euro-disco')).toEqual({ bass: 3.5 });
    // The same listener, wanting 6 in all, turns it up by what is missing.
    learnMix('euro-disco', { bass: 2.5 });
    expect(learnedMix('euro-disco').bass).toBe(5);
    for (let i = 0; i < 6; i++) learnMix('euro-disco', { bass: 6 - learnedMix('euro-disco').bass! });
    expect(learnedMix('euro-disco').bass!).toBeGreaterThanOrEqual(5);
    expect(learnedMix('euro-disco').bass!).toBeLessThanOrEqual(6);
  });
  it('only that style, only that part; left alone nothing changes', () => {
    expect(learnMix('motown', { lead: 3 })).toEqual(['lead']);
    expect(learnedMix('soul')).toEqual({});
    expect(learnedMix('motown').bass).toBeUndefined();
    expect(learnMix('motown', {})).toEqual([]);
    expect(learnMix('motown', { lead: 0, bass: 0 })).toEqual([]);
  });
  it('turned back, it goes back, and a style at its own mix again is forgotten', () => {
    learnMix('ska', { drums: -5 });
    expect(learnedMix('ska').drums).toBe(-3);
    learnMix('ska', { drums: 5 });
    expect(learnedMix('ska')).toEqual({});
  });
  it('never past eleven; looking ahead changes nothing; said in words; forgotten when asked', () => {
    for (let i = 0; i < 10; i++) learnMix('reggae', { bass: 11 });
    expect(learnedMix('reggae').bass).toBe(MOST_LEARNED);
    expect(mixAfter('reggae', { bass: -11 }).bass).toBeLessThan(6);
    expect(learnedMix('reggae').bass).toBe(MOST_LEARNED);
    expect(describeMix((id) => id.toUpperCase())).toBe('Your balance: REGGAE bass +11.');
    forgetMix();
    expect(describeMix((id) => id)).toBe('');
  });
});

describe('the other dials, learned', () => {
  beforeEach(() => setDials({}));
  it('the tempo and variation most of the way, the range all of it; only what was turned; only that style', () => {
    expect(learnDials('reggaeton', { tempo: 1.06 })).toEqual(['tempo']);
    expect(learnedDials('reggaeton')).toEqual({ tempo: 1.04 });
    expect(learnDials('reggaeton', { variation: 0.2, range: 0.9 })).toEqual(['variation', 'range']);
    expect(learnedDials('reggaeton')).toEqual({ tempo: 1.04, variation: 0.4, range: 0.9 });
    expect(learnedDials('ska')).toEqual({});
    expect(learnDials('reggaeton', {})).toEqual([]);
  });
  it('turned back it goes back, within bounds, and at its own again is forgotten', () => {
    for (let i = 0; i < 8; i++) learnDials('metal', { tempo: 1.25 });
    expect(learnedDials('metal').tempo).toBe(1.25);
    for (let i = 0; i < 30 && learnedDials('metal').tempo; i++) learnDials('metal', { tempo: 1 / learnedDials('metal').tempo! });
    expect(learnedDials('metal').tempo ?? 1).toBeLessThan(1.02);
    learnDials('lo-fi', { variation: 0.5 });
    learnDials('lo-fi', { variation: 0.75 });
    learnDials('lo-fi', { variation: 0.7 });
    expect(learnedDials('lo-fi').variation ?? 0.7).toBeCloseTo(0.7, 1);
  });
  it('said in words', () => {
    learnDials('reggaeton', { tempo: 1.1 });
    expect(describeMix((id) => id)).toBe('Your dials: reggaeton 6% quicker.');
    forgetDials();
    expect(describeMix((id) => id)).toBe('');
  });
});

describe('answers (25 Nov)', () => {
  it('are brought to the front only where nobody sings over them, and saved with a piece', async () => {
    const { compose } = await import('../../src/compose/compose.ts');
    const { freeze, thaw } = await import('../../src/compose/frozen.ts');
    const { FAMILIES } = await import('../../src/families/index.ts');
    let fronts = 0;
    for (const id of ['motown', 'cafe-jazz', 'swing-crooner', 'soul', 'euro-pop']) {
      for (let seed = 1; seed <= 6; seed++) {
        const c = compose(FAMILIES[id]!, seed);
        const all = c.all();
        // (Scat's ghost notes are hardly sung: the arrangement takes them for a rest, as here.)
        const tune = all.filter((e) => e.role === 'hook' && !e.sing?.ghost);
        for (const e of all.filter((x) => x.front)) {
          fronts++;
          expect(['backing', 'accents']).toContain(e.role);
          const under = tune.reduce((n, t) => n + Math.max(0, Math.min(t.tick + t.length, e.tick + e.length) - Math.max(t.tick, e.tick)), 0);
          expect(under / e.length, `${id} ${seed}`).toBeLessThan(0.5);
        }
        if (seed === 1) {
          const t = thaw(JSON.parse(JSON.stringify(await freeze(c))), () => compose(FAMILIES[id]!, 99));
          expect(t.all().filter((e) => e.front).length).toBe(all.filter((e) => e.front).length);
        }
      }
    }
    expect(fronts).toBeGreaterThan(100);
  });
});
