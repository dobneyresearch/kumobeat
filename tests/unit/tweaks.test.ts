import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { FAMILIES } from '../../src/families/index.ts';

describe('the tweakers', () => {
  it('a tweaked part plays another take; the tune is untouched', () => {
    for (const id of ['funk', 'bossa-nova', 'euro-house', 'british-beat']) {
      const f = FAMILIES[id]!;
      const plain = compose(f, 5).all();
      for (const part of ['drums', 'bass', 'rhythm'] as const) {
        const tweaked = compose(f, 5, { tweaks: { [part]: 1 } }).all();
        const role = part === 'rhythm' ? 'chords' : part;
        const sig = (ev: typeof plain, r: string) => JSON.stringify(ev.filter((e) => e.role === r).map((e) => [e.tick, e.pitch, Math.round(e.velocity * 100)]));
        expect(sig(tweaked, role), `${id} ${part}`).not.toBe(sig(plain, role));
        expect(sig(tweaked, 'hook'), `${id} ${part}: the tune`).toBe(sig(plain, 'hook'));
      }
    }
  });
});

describe('another take of one player (step 10)', () => {
  const sig = (ev: ReturnType<ReturnType<typeof compose>['all']>, roles: string[]) => JSON.stringify(ev.filter((e) => roles.includes(e.role)).map((e) => [e.tick, e.pitch, e.voice]));
  const ROLES = { drums: ['drums'], bass: ['bass'], rhythm: ['chords'], tune: ['hook'], arrange: ['backing', 'accents'] } as const;
  it.each(Object.keys(FAMILIES))('%s: the drums, bass, rhythm or arrangement taken again leave the tune and the drums as they were', (id) => {
    const f = FAMILIES[id]!;
    const plain = compose(f, 11).all();
    for (const part of ['drums', 'bass', 'rhythm', 'arrange'] as const) {
      const again = compose(f, 11, { tweaks: { [part]: 2 } }).all();
      expect(sig(again, ['hook']) === sig(plain, ['hook']), `${part}: the tune`).toBe(true);
      if (part !== 'drums') expect(sig(again, ['drums']) === sig(plain, ['drums']), `${part}: the drums`).toBe(true);
    }
    // (The keys' little answers to the tune are the arrangement's.)
    // (And round a chord from outside the key, a bass note moves off one it would rub with: its rhythm is its own.)
    const band = (ev: typeof plain) => sig(ev.filter((e) => e.voice !== 'answer'), ['chords', 'texture']) + JSON.stringify(ev.filter((e) => e.role === 'bass').map((e) => e.tick));
    expect(band(compose(f, 11, { tweaks: { arrange: 2 } }).all()) === band(plain)).toBe(true);
  });
  it('a take is repeatable, different from the last, and changes its own part in most styles', () => {
    const changed: Record<string, number> = {};
    for (const f of Object.values(FAMILIES)) {
      const plain = compose(f, 11).all();
      for (const part of ['drums', 'bass', 'rhythm', 'tune', 'arrange'] as const) {
        const one = compose(f, 11, { tweaks: { [part]: 1 } }).all();
        expect(JSON.stringify(compose(f, 11, { tweaks: { [part]: 1 } }).all())).toBe(JSON.stringify(one));
        if (sig(one, [...ROLES[part]]) !== sig(plain, [...ROLES[part]])) changed[part] = (changed[part] ?? 0) + 1;
      }
    }
    const n = Object.keys(FAMILIES).length;
    console.log('styles whose part changes with one new take', changed, 'of', n);
    expect(changed.tune).toBeGreaterThan(0.95 * n);
    for (const part of ['drums', 'bass', 'rhythm', 'arrange']) expect(changed[part], part).toBeGreaterThan(0.5 * n);
  });
});
