// Words that don't matter (20 Nov, the author: "some form of lorem ipsum… where the words don't matter (eg sing in
// latin) but they help set a pattern in the music"). Each piece has its own chorus "lyric": Latin-like words, the
// same syllables on the same notes every time the chorus comes round, so the hook is learned as a sung line is. The
// words are lorem ipsum's (Cicero, by way of the printers) and old Latin's, all long out of copyright; the meaning
// is beside the point. Each syllable becomes what the voice can sing: a consonant, a vowel and a closing consonant.
//
// Sung like words (22 Nov, the author: the Latin "constantly runs into wah-wah… real words and singing needs
// consonants (t, d, k) and cadence and spacing — YesTerDay… borrow from scat, la-la-ing, oohs and picking out the
// rhythm points in the word, not just slurring the syllables"):
// - a word's stressed syllable falls on a strong beat where the line allows it (Latin's own rule: the second-last
//   syllable of a long word if it is heavy, otherwise the one before; the first of a short word);
// - a closing consonant carries over onto a next syllable that starts on its vowel, as singers join words
//   ("lo-re-mip-sum");
// - a line mixes its words with the singer's own sounds: a run of "la la", "da ba", "doo-bee"; and its long last
//   note sung on an open "ooh" or "ah".

import type { Consonant, Stop, Vowel } from '../core/inflection.ts';
import { makeRng } from '../core/rng.ts';
import { shareAt } from '../families/verse.ts';
import { englishLine } from './english.ts';

/**
 * The words in English (19 Dec, english.ts): common words in simple lines, rhymed, their stresses on the beats; Latin-like otherwise.
 * On since 19 Dec (round nine didn't tell them apart; the author: "I'd keep English words on - I think that needs a fuller listen over
 * time"); ?words=latin in the app and the sketch lab for the Latin-like.
 */
export const lyricTone = { english: true };

/** The word bank: lorem ipsum and Latin of songs and prayers, by syllables. */
const WORDS = [
  'lo-rem', 'ip-sum', 'do-lor', 'sit', 'a-met', 'con-se-cte-tur', 'a-di-pi-scing', 'e-lit', 'sed', 'do', 'ei-us-mod',
  'tem-por', 'in-ci-di-dunt', 'ut', 'la-bo-re', 'et', 'do-lo-re', 'ma-gna', 'a-li-qua', 'e-nim', 'mi-nim', 've-ni-am',
  'no-strud', 'lux', 'ae-ter-na', 'do-na', 'no-bis', 'pa-cem', 'a-ve', 'glo-ri-a', 'a-mor', 'lu-na', 'so-le',
  'ma-re', 'vi-ta', 'can-ta-te', 'sem-per', 'cor', 'me-um', 'ca-ri-tas', 'be-a-ta', 'lu-men', 'ter-ra', 'cae-lum',
  'stel-la', 'au-ro-ra', 've-ni', 'vo-ca', 'ma-ne', 'no-ctis', 'dul-cis', 'mun-di', 'an-ge-li', 'so-li', 'de-o',
  'spi-ri-tus', 'tu-a', 've-ri-tas', 'pax', 'sto-la', 'cum', 'om-nis', 'ad', 'fe-lix', 'ca-pe', 'in', 'de', 'per',
];

/** Words said without stress, leaning on the word after. */
const CLITICS = new Set(['et', 'ut', 'ad', 'cum', 'sed', 'in', 'de', 'per']);

/** The singer's own sounds: runs of syllables that carry rhythm, not words. */
const VOCABLES = [['la'], ['na'], ['da'], ['doo'], ['ba', 'da'], ['doo', 'bee'], ['da', 'ba'], ['sha', 'la'], ['ba', 'dum']];

/** The open sounds a long note can be sung on. */
const OPEN = ['ooh', 'ah', 'oh'];

export interface Syllable {
  text: string;
  consonant?: Consonant;
  /** An "s" hissed in front of the consonant ("stel-la"). */
  lead?: 's';
  vowel: Vowel;
  stop?: Stop;
  /** The word's stressed syllable. */
  stress?: boolean;
  /** English's own vowel and where it moves to, for the sung voice (see Inflection.shade, .glide). */
  shade?: string;
  glide?: string;
}

/** Letters as the voice can say them: "c" hard (or soft before e and i, "che"), "qu" a "k", a tapped "r". */
const ONSETS: Record<string, Consonant> = {
  l: 'l', d: 'd', t: 't', c: 'k', k: 'k', q: 'k', x: 'k', g: 'g', b: 'b', p: 'p', n: 'n', m: 'm', r: 'r', s: 's', z: 's', v: 'v', f: 'f', h: 'h', w: 'w', j: 'd', y: 'l',
};
const CODAS: Record<string, Stop> = { t: 't', d: 't', p: 'p', b: 'p', c: 'k', k: 'k', x: 'k', g: 'k', m: 'm', n: 'n', s: 's', z: 's' };
const VOWELS: Record<string, Vowel> = { a: 'ah', e: 'eh', i: 'ee', y: 'ee', o: 'oh', u: 'oo' };
/** A closing consonant said as the start of the next syllable. */
const CARRIED: Record<Stop, Consonant> = { t: 't', p: 'p', k: 'k', m: 'm', n: 'n', s: 's' };

/** A written syllable as the voice sings it: its first consonant, its first vowel, and its closing consonant. */
export function sung(text: string): Syllable {
  // ("Ooh" is an oo, not an oh: 16 Dec.)
  const letters = text.toLowerCase().replace(/[^a-z]/g, '').replace(/qu/g, 'k').replace(/oo/g, 'u').replace(/ae|oe/g, 'e').replace(/ei/g, 'e').replace(/au/g, 'a');
  const first = letters.search(/[aeiouy]/);
  const vowel = VOWELS[letters[first] ?? 'a'] ?? 'ah';
  const onset = first > 0 ? letters.slice(0, first) : '';
  let consonant: Consonant | undefined;
  let lead: 's' | undefined;
  if (onset) {
    // "St", "sp", "sc": the s hissed in front of the stop.
    const soft = onset.at(-1) === 'c' && /[ei]/.test(letters[first]!);
    // "Gn" is said "n"; a "c" before e or i is soft ("pa-che-m"), and "sc" there is "sh" ("pi-shing").
    if (soft) consonant = 'sh';
    else {
      const body = onset.length > 1 && onset[0] === 's' ? onset.slice(1) : onset;
      if (body !== onset) lead = 's';
      consonant = body === 'gn' ? 'n' : ONSETS[body[0]!];
    }
  }
  const lastVowel = letters.length - 1 - [...letters].reverse().join('').search(/[aeiouy]/);
  const coda = lastVowel < letters.length - 1 ? (letters.endsWith('ng') ? 'n' : CODAS[letters[letters.length - 1]!]) : undefined;
  return { text, vowel, ...(consonant ? { consonant } : {}), ...(lead && consonant ? { lead } : {}), ...(coda ? { stop: coda } : {}) };
}

/** A word's syllables as sung, its stressed one marked (Latin's rule; the vocables on their first). */
export function word(spelt: string): Syllable[] {
  const parts = spelt.split('-');
  const out = parts.map(sung);
  // The little words lean on the next: unstressed, a pickup onto the beat ("et LUX", "ut A-mor").
  if (CLITICS.has(spelt)) return out;
  const n = out.length;
  // Heavy: closed by a consonant ("ter"), or a long vowel written double ("ae").
  const heavy = (i: number) => /[^aeiouy]$/.test(parts[i]!) || /ae|au|ei|oe/.test(parts[i]!);
  const stressed = n <= 2 ? 0 : heavy(n - 2) ? n - 2 : n - 3;
  out[stressed]!.stress = true;
  return out;
}

/** A note of the line, for fitting words to it: where it falls in the bar's 16ths and how long it is. */
export interface Slot {
  step: number;
  length: number;
}

const strong = (s: Slot) => s.step % 4 === 0;

/**
 * The piece's lyric for one of its tune's phrases, one syllable a note. With the notes' places (`slots`), the words
 * are fitted to the rhythm: each next word chosen so its stressed syllable falls on a strong beat and its weak ones
 * between, runs of quick notes sometimes sung on the singer's own sounds ("la la", "doo-bee"), and a long last note
 * on an open "ooh" or "ah" now and then. The same seed and phrase always give the same line.
 */
export function lyricFor(seed: number, phrase: number | string, slots: number | Slot[], rhyme: Rhyme | null = null): Syllable[] {
  const notes: Slot[] = typeof slots === 'number' ? Array.from({ length: slots }, (_, i) => ({ step: 4 * i, length: 4 })) : slots;
  const count = notes.length;
  const rng = makeRng(seed, `words/${phrase}`);
  if (lyricTone.english) return joined(englishLine(makeRng(seed, `words/english/${phrase}`), notes, rhyme ? rhymeIndex(rhyme) : null));
  const out: Syllable[] = [];
  // How much of the line is the singer's own sounds, per piece: some lyrics nearly all words, some half "la la".
  const vocal = 0.15 + 0.3 * makeRng(seed, 'words/vocal').next();
  while (out.length < count) {
    const at = out.length;
    const left = count - at;
    const last = notes[count - 1]!;
    // The last note, long: an open vowel, held.
    if (left === 1 && last.length >= 6 && rng.chance(0.4)) {
      out.push({ ...sung(rng.pick(OPEN)), stress: true });
      continue;
    }
    // A run of quick notes: the singer's syllables, now and then.
    const quick = notes.slice(at, at + 2).every((n) => n.length <= 2);
    if (quick && strong(notes[at]!) && rng.chance(vocal)) {
      const v = rng.pick(VOCABLES).map((t, i) => ({ ...sung(t), ...(i === 0 ? { stress: true } : {}) }));
      for (const s of v) if (out.length < count) out.push(s);
      continue;
    }
    // A word: of a few drawn, the one whose stresses best fit the beats it would fall on (and that fits the line).
    let best: Syllable[] = [];
    let bestScore = -Infinity;
    for (let k = 0; k < 10; k++) {
      const w = word(rng.pick(WORDS));
      let score = 0;
      w.forEach((s, i) => {
        const n = notes[at + i];
        if (!n) return void (score -= 1.5);
        if (s.stress) score += strong(n) ? 2 : n.length >= 3 ? 0.5 : -1.5;
        else if (strong(n) && n.length >= 4) score -= 0.7;
        // A closing t, p or k wants a short note (the consonant is the rhythm: "sit", "et", "ut").
        if (s.stop && ['t', 'p', 'k'].includes(s.stop)) score += n.length <= 2 ? 0.5 : -0.3;
      });
      score += 0.1 * rng.next();
      if (score > bestScore) [best, bestScore] = [w, score];
    }
    for (const s of best) if (out.length < count) out.push(s);
  }
  // Rhymed (16 Dec): the line's last syllable on the rhyme's vowel and ending, and where that syllable is unstressed, the one before on
  // its vowel too ("a-MO-re / do-LO-re").
  if (rhyme && out.length) {
    const n = out.length - 1;
    const end = out[n]!;
    if (OPEN.includes(end.text)) out[n] = OPEN_ON[rhyme.vowel] ? { ...sung(OPEN_ON[rhyme.vowel]!), stress: true } : { ...respell({ ...end, vowel: rhyme.vowel, ...(rhyme.stop ? { stop: rhyme.stop } : {}) }, !rhyme.stop), stress: true };
    else out[n] = respell({ ...end, vowel: rhyme.vowel, ...(rhyme.stop ? { stop: rhyme.stop } : {}) }, !rhyme.stop);
    if (rhyme.before && n > 0 && !out[n]!.stress && !OPEN.includes(out[n]!.text)) out[n - 1] = respell({ ...out[n - 1]!, vowel: rhyme.before }, false);
  }
  return joined(out);
}

/** Words joined as sung: a closing consonant carries over to a next syllable that starts on its vowel. */
function joined(out: Syllable[]): Syllable[] {
  for (let i = 0; i + 1 < out.length; i++) {
    const [a, b] = [out[i]!, out[i + 1]!];
    if (a.stop && !b.consonant && !OPEN.includes(b.text)) {
      out[i + 1] = { ...b, consonant: CARRIED[a.stop] };
      const { stop: _carried, ...rest } = a;
      out[i] = rest;
    }
  }
  return out;
}

/** A rhyme as a number (the English words' rhyme family): the same for the same rhyme, so paired lines share it. */
function rhymeIndex(r: Rhyme): number {
  let h = 7;
  for (const c of `${r.vowel}/${r.stop ?? ''}/${r.before ?? ''}`) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

// ---- Rhyme by vowel, and the verses' words (16 Dec) ------------------------------------------------------------------------------
// The author: "Do the rhyme by vowel and the verse words". Words that mean nothing still sound like a lyric when paired lines end alike:
// the same vowel and closing sound on the last syllable (and, where that falls unstressed, the same vowel on the one before). The
// chorus's two lines rhyme; a verse's lines rhyme in pairs, each pair its own sound; each verse has words of its own on the same tune, as
// a song's verses do, where the chorus sings the same words every time.

/** A rhyme: the last syllable's vowel and closing consonant, and (for a two-syllable ending) the vowel before it. */
export interface Rhyme {
  vowel: Vowel;
  stop?: Stop;
  before?: Vowel;
}

const OPEN_ON: Partial<Record<Vowel, string>> = { oo: 'ooh', ah: 'ah', oh: 'oh' };
const SPELL: Record<Vowel, string> = { ah: 'a', eh: 'e', ee: 'i', oh: 'o', oo: 'u', mm: 'm' };
const STOP_SPELL: Record<Stop, string> = { t: 't', p: 'p', k: 'c', m: 'm', n: 'n', s: 's' };

/** A syllable written again for its new vowel and ending (its consonant kept). */
function respell(s: Syllable, open: boolean): Syllable {
  const onset = s.text.toLowerCase().match(/^[^aeiouy]*/)?.[0] ?? '';
  const { stop, ...rest } = s;
  const keep = open ? undefined : stop;
  return { ...rest, text: `${onset}${SPELL[s.vowel]}${keep ? STOP_SPELL[keep] : ''}`, ...(keep ? { stop: keep } : {}) };
}

/** Whether a piece's words rhyme (most pieces; by Variation, now and then not). */
export function rhymes(seed: number, adventure?: number): boolean {
  return makeRng(seed, 'words/rhymes').chance(shareAt(0.85, adventure));
}

/** A rhyme sound for one of a piece's pairs of lines, the same every time (`pair` names the pair). */
export function rhymeFor(seed: number, pair: string): Rhyme {
  const rng = makeRng(seed, `words/rhyme/${pair}`);
  const vowel = rng.pick<Vowel>(['ah', 'ah', 'ee', 'oh', 'eh', 'oo']);
  const stop = rng.pick<Stop | undefined>([undefined, undefined, 'n', 's', 'm', 't']);
  const before = rng.chance(0.6) ? rng.pick<Vowel>(['ah', 'oh', 'eh', 'ee', 'oo']) : undefined;
  return { vowel, ...(stop ? { stop } : {}), ...(before ? { before } : {}) };
}

