// The words in English (19 Dec, compose/english.ts): a syllable a note, paired lines rhyming, every sound one the voice can make.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { makeRng } from '../../src/core/rng.ts';
import { englishLine } from '../../src/compose/english.ts';
import { lyricFor, lyricTone, rhymeFor } from '../../src/compose/words.ts';
import { compose } from '../../src/compose/compose.ts';
import { FAMILIES } from '../../src/families/index.ts';

const notes = (n: number) => Array.from({ length: n }, (_, i) => ({ step: 2 * i, length: 2 }));
const VOWELS = new Set(['oo', 'oh', 'ah', 'eh', 'ee', 'mm']);

describe('English lines', () => {
  it('a syllable a note, for phrases of 1 to 14 notes, the same every time', () => {
    for (let n = 1; n <= 14; n++)
      for (let seed = 1; seed <= 20; seed++) {
        const a = englishLine(makeRng(seed, 'x'), notes(n), seed % 5);
        expect(a.length).toBe(n);
        expect(englishLine(makeRng(seed, 'x'), notes(n), seed % 5)).toEqual(a);
        for (const s of a) expect(VOWELS.has(s.vowel), JSON.stringify(s)).toBe(true);
      }
  });
  it('paired lines end alike: the same rhyme family, a word from it last', () => {
    let rhymed = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const [a, b] = [englishLine(makeRng(seed, 'a'), notes(6), seed), englishLine(makeRng(seed, 'b'), notes(5), seed)];
      const end = (l: typeof a) => `${l.at(-1)!.vowel}/${l.at(-1)!.glide ?? ''}/${l.at(-1)!.stop ?? ''}`;
      if (end(a) === end(b)) rhymed++;
    }
    expect(rhymed).toBeGreaterThan(30);
  });
  it('mostly real lines, not filled with "oh": under a tenth of syllables padded', () => {
    let oh = 0;
    let all = 0;
    for (let n = 2; n <= 10; n++)
      for (let seed = 1; seed <= 30; seed++) {
        const l = englishLine(makeRng(seed, 'p'), notes(n), seed);
        all += l.length;
        oh += l.filter((s) => s.text === 'oh').length;
      }
    expect(oh / all).toBeLessThan(0.1);
  });
});

describe('the switch', () => {
  let was = true;
  beforeAll(() => void ((was = lyricTone.english), (lyricTone.english = true)));
  afterAll(() => void (lyricTone.english = was));
  it('lyricFor sings English when on; a piece composes with it', () => {
    const l = lyricFor(7, 'chorus', notes(6), rhymeFor(7, 'chorus'));
    expect(l.length).toBe(6);
    expect(l.some((s) => s.shade || s.glide || s.consonant === 'rr' || s.consonant === 'y' || ['you', 'the', 'I', 'we', 'my', 'your'].includes(s.text))).toBe(true);
    const c = compose(FAMILIES.motown!, 18831, { words: true });
    const sung = Array.from({ length: 24 }, (_, b) => c.bar(b)).flat().filter((e) => e.role === 'hook' && e.sing?.text);
    expect(sung.length).toBeGreaterThan(10);
  });
});
