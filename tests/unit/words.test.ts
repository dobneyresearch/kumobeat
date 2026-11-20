// Words that don't matter (words.ts): the chorus sings the same Latin-like syllables on the same notes every time.

import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { fullHook } from '../../src/compose/players.ts';
import { PPQ } from '../../src/core/time.ts';
import { lyricFor, sung } from '../../src/compose/words.ts';
import { FAMILIES } from '../../src/families/index.ts';

const BAR = 4 * PPQ;

describe('the chorus has words (when asked for)', () => {
  it('off by default: no words anywhere', () => {
    expect(compose(FAMILIES.motown!, 2).all().some((e) => e.sing?.text)).toBe(false);
  });

  it('letters become what the voice sings', () => {
    expect(sung('lux')).toEqual({ text: 'lux', consonant: 'l', vowel: 'oo', stop: 'k' });
    expect(sung('a')).toEqual({ text: 'a', vowel: 'ah' });
    expect(sung('rem')).toMatchObject({ consonant: 'd', vowel: 'eh', stop: 'm' });
    expect(lyricFor(3, 0, 7).length).toBe(7);
    expect(lyricFor(3, 0, 7)).toEqual(lyricFor(3, 0, 7));
  });

  it('every chorus sings the same syllables where it plays the same notes; the verses have none', () => {
    for (const id of ['euro-pop', 'motown', 'british-beat', 'bossa-nova']) {
      for (let seed = 1; seed <= 4; seed++) {
        const c = compose(FAMILIES[id]!, seed, { words: true });
        const all = c.all().filter((e) => e.role === 'hook' && !e.sing?.ghost);
        const choruses = c.sketch.sections.filter(fullHook);
        const words = (s: (typeof choruses)[number]) =>
          new Map(all.filter((e) => e.tick >= s.startBar * BAR && e.tick < (s.startBar + 2) * BAR && e.sing?.text).map((e) => [`${e.tick - s.startBar * BAR}/${e.pitch}`, e.sing!.text]));
        const first = words(choruses[0]!);
        expect(first.size, `${id} ${seed}`).toBeGreaterThan(0);
        for (const s of choruses.slice(1)) {
          const later = words(s);
          for (const [k, t] of later) if (first.has(k)) expect(t, `${id} ${seed} ${s.id}`).toBe(first.get(k));
        }
        const verses = c.sketch.sections.filter((s) => !fullHook(s));
        for (const s of verses) expect(all.some((e) => e.tick >= s.startBar * BAR && e.tick < (s.startBar + s.bars) * BAR && e.sing?.text)).toBe(false);
      }
    }
  });
});
