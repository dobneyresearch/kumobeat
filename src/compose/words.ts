// Words that don't matter (20 Nov, the author: "some form of lorem ipsum… where the words don't matter (eg sing in
// latin) but they help set a pattern in the music"). Each piece has its own chorus "lyric": Latin-like words, the
// same syllables on the same notes every time the chorus comes round, so the hook is learned as a sung line is. The
// words are lorem ipsum's (Cicero, by way of the printers) and old Latin's, all long out of copyright; the meaning
// is beside the point. Each syllable becomes what the voice can sing: a consonant, a vowel and a closing consonant.

import type { Consonant, Stop, Vowel } from '../core/inflection.ts';
import { makeRng } from '../core/rng.ts';

/** The word bank: lorem ipsum and Latin of songs and prayers, by syllables. */
const WORDS = [
  'lo-rem', 'ip-sum', 'do-lor', 'sit', 'a-met', 'con-se-cte-tur', 'a-di-pi-scing', 'e-lit', 'sed', 'do', 'ei-us-mod',
  'tem-por', 'in-ci-di-dunt', 'ut', 'la-bo-re', 'et', 'do-lo-re', 'ma-gna', 'a-li-qua', 'e-nim', 'mi-nim', 've-ni-am',
  'no-strud', 'lux', 'ae-ter-na', 'do-na', 'no-bis', 'pa-cem', 'a-ve', 'glo-ri-a', 'a-mor', 'lu-na', 'so-le',
  'ma-re', 'vi-ta', 'can-ta-te', 'sem-per', 'cor', 'me-um', 'ca-ri-tas', 'be-a-ta', 'lu-men', 'ter-ra', 'cae-lum',
  'stel-la', 'au-ro-ra', 've-ni', 'vo-ca', 'ma-ne', 'no-ctis', 'dul-cis', 'mun-di', 'an-ge-li', 'so-li', 'de-o',
];

export interface Syllable {
  text: string;
  consonant?: Consonant;
  vowel: Vowel;
  stop?: Stop;
}

/** Letters as the voice can say them: a tapped "r" is a quick "d", an "s" a hiss, a "v" a soft "b". */
const ONSETS: Record<string, Consonant> = {
  l: 'l', d: 'd', t: 't', c: 'k', k: 'k', q: 'k', x: 'k', g: 'g', b: 'b', p: 'p', n: 'n', m: 'n', r: 'd', s: 'sh', z: 'sh', v: 'b', f: 'h', h: 'h', w: 'w',
};
const CODAS: Record<string, Stop> = { t: 't', d: 't', p: 'p', b: 'p', c: 'k', k: 'k', x: 'k', g: 'k', m: 'm', n: 'm' };
const VOWELS: Record<string, Vowel> = { a: 'ah', e: 'eh', i: 'ee', y: 'ee', o: 'oh', u: 'oo' };

/** A written syllable as the voice sings it: its first consonant, its first vowel, and its closing consonant. */
export function sung(text: string): Syllable {
  const letters = text.toLowerCase().replace(/[^a-z]/g, '');
  const first = letters.search(/[aeiouy]/);
  const vowel = VOWELS[letters[first] ?? 'a'] ?? 'ah';
  const onset = first > 0 ? ONSETS[letters[0]!] : undefined;
  const lastVowel = letters.length - 1 - [...letters].reverse().join('').search(/[aeiouy]/);
  const coda = lastVowel < letters.length - 1 ? CODAS[letters[letters.length - 1]!] : undefined;
  return { text, vowel, ...(onset ? { consonant: onset } : {}), ...(coda ? { stop: coda } : {}) };
}

/**
 * The piece's lyric for one of its tune's phrases: `count` syllables, words chosen by the seed until the line is
 * full (the last word cut if it runs over). The same seed and phrase always give the same line.
 */
export function lyricFor(seed: number, phrase: number, count: number): Syllable[] {
  const rng = makeRng(seed, `words/${phrase}`);
  const out: Syllable[] = [];
  while (out.length < count) {
    const word = rng.pick(WORDS).split('-');
    for (const s of word) if (out.length < count) out.push(sung(s));
  }
  return out;
}
