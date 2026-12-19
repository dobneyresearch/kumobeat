// Words in English (19 Dec, the author: "I also want to get to consonants, English word and rhythm and rhyme"). Lines made from common
// words by a few simple patterns ("I need your light", "in the night", "call my name", "we run tonight"), each word written as the voice says
// it; of many lines with as many syllables as the phrase has notes, the one whose stresses best fit its strong beats; paired lines ending on
// words that rhyme (night, light, tonight; day, way, away). Everyday words put together by chance: no song's words, and the meaning still
// beside the point, but the sounds and the stresses of English.
//
// A word's sounds: syllables separated by "."; each "onset-vowel-coda". Onsets: b d g p t k l m n w s sh f v h y r, "th" said as a "d" (as
// singers do), and an "s" before a consonant ("st", "sl", "sk"). Vowels: ee ih eh ae ah aw oh uu oo uh er, and the moving ones: ay (eh to
// ih), eye (ah to ih), ow (ae to uu), oy (oh to ih), ar (ah to er), or (aw to er), air (eh to er), eer (ih to er), ire (ah to er). Codas: t p
// k m n s, and l (the mouth closing to an "l"); a "d" sung as its "t", a "z" as its "s", an "ng" as its "n".

import type { Consonant, Stop, Vowel } from '../core/inflection.ts';
import type { Rng } from '../core/rng.ts';
import type { Syllable } from './words.ts';

/** What a word does in a line: subject, verb, noun, adjective, determiner, preposition, an ending ("tonight", "away"), "and", a cry. */
type Kind = 'S' | 'V' | 'N' | 'A' | 'D' | 'P' | 'X' | 'C' | 'O';

/** [written, its sounds, its stressed syllable (-1: none, a little word), its kind]. */
const BANK: [string, string, number, Kind][] = [
  ['I', '-eye-', 0, 'S'], ['you', 'y-oo-', 0, 'S'], ['we', 'w-ee-', 0, 'S'],
  ['the', 'th-uh-', -1, 'D'], ['my', 'm-eye-', -1, 'D'], ['your', 'y-or-', -1, 'D'], ['this', 'th-ih-s', -1, 'D'],
  ['in', '-ih-n', -1, 'P'], ['on', '-aw-n', -1, 'P'], ['to', 't-uh-', -1, 'P'], ['for', 'f-er-', -1, 'P'], ['by', 'b-eye-', -1, 'P'], ['with', 'w-ih-', -1, 'P'],
  ['and', '-uh-n', -1, 'C'], ['oh', '-oh-', 0, 'O'], ['yeah', 'y-air-', 0, 'O'], ['so', 's-oh-', -1, 'O'],
  ['need', 'n-ee-t', 0, 'V'], ['feel', 'f-ee-l', 0, 'V'], ['know', 'n-oh-', 0, 'V'], ['see', 's-ee-', 0, 'V'], ['call', 'k-aw-l', 0, 'V'],
  ['say', 's-ay-', 0, 'V'], ['stay', 'st-ay-', 0, 'V'], ['find', 'f-eye-n', 0, 'V'], ['keep', 'k-ee-p', 0, 'V'], ['take', 't-ay-k', 0, 'V'],
  ['make', 'm-ay-k', 0, 'V'], ['go', 'g-oh-', 0, 'V'], ['come', 'k-uh-m', 0, 'V'], ['sing', 's-ih-n', 0, 'V'], ['shine', 'sh-eye-n', 0, 'V'],
  ['wait', 'w-ay-t', 0, 'V'], ['turn', 't-er-n', 0, 'V'], ['burn', 'b-er-n', 0, 'V'], ['hide', 'h-eye-t', 0, 'V'], ['ride', 'r-eye-t', 0, 'V'],
  ['run', 'r-uh-n', 0, 'V'], ['fall', 'f-aw-l', 0, 'V'], ['dance', 'd-ae-n', 0, 'V'], ['hold', 'h-oh-l', 0, 'V'], ['want', 'w-aw-n', 0, 'V'],
  ['start', 'st-ar-t', 0, 'V'], ['love', 'l-uh-', 0, 'V'], ['hear', 'h-eer-', 0, 'V'], ['look', 'l-uu-k', 0, 'V'], ['sleep', 'sl-ee-p', 0, 'V'],
  ['night', 'n-eye-t', 0, 'N'], ['light', 'l-eye-t', 0, 'N'], ['day', 'd-ay-', 0, 'N'], ['way', 'w-ay-', 0, 'N'], ['heart', 'h-ar-t', 0, 'N'],
  ['time', 't-eye-m', 0, 'N'], ['home', 'h-oh-m', 0, 'N'], ['sun', 's-uh-n', 0, 'N'], ['moon', 'm-oo-n', 0, 'N'], ['sky', 'sk-eye-', 0, 'N'],
  ['fire', 'f-ire-', 0, 'N'], ['rain', 'r-ay-n', 0, 'N'], ['road', 'r-oh-t', 0, 'N'], ['sea', 's-ee-', 0, 'N'], ['town', 't-ow-n', 0, 'N'],
  ['song', 's-aw-n', 0, 'N'], ['door', 'd-or-', 0, 'N'], ['name', 'n-ay-m', 0, 'N'], ['eyes', '-eye-s', 0, 'N'], ['hand', 'h-ae-n', 0, 'N'],
  ['wind', 'w-ih-n', 0, 'N'], ['dawn', 'd-aw-n', 0, 'N'], ['stone', 'st-oh-n', 0, 'N'], ['line', 'l-eye-n', 0, 'N'], ['star', 'st-ar-', 0, 'N'],
  ['soul', 's-oh-l', 0, 'N'], ['world', 'w-er-l', 0, 'N'], ['dream', 'd-ee-m', 0, 'N'], ['sound', 's-ow-n', 0, 'N'], ['room', 'r-oo-m', 0, 'N'],
  ['shore', 'sh-or-', 0, 'N'],
  ['river', 'r-ih-.v-er-', 0, 'N'], ['morning', 'm-or-.n-ih-n', 0, 'N'], ['shadow', 'sh-ae-.d-oh-', 0, 'N'], ['summer', 's-uh-.m-er-', 0, 'N'],
  ['city', 's-ih-.t-ee-', 0, 'N'], ['heaven', 'h-eh-.v-uh-n', 0, 'N'], ['ocean', '-oh-.sh-uh-n', 0, 'N'], ['window', 'w-ih-n.d-oh-', 0, 'N'],
  ['higher', 'h-ire-', 0, 'N'], ['lady', 'l-ay-.d-ee-', 0, 'N'], ['baby', 'b-ay-.b-ee-', 0, 'N'], ['island', '-eye-.l-uh-n', 0, 'N'],
  ['good', 'g-uu-t', 0, 'A'], ['new', 'n-oo-', 0, 'A'], ['long', 'l-aw-n', 0, 'A'], ['wild', 'w-eye-l', 0, 'A'], ['slow', 'sl-oh-', 0, 'A'],
  ['cold', 'k-oh-l', 0, 'A'], ['warm', 'w-or-m', 0, 'A'], ['dark', 'd-ar-k', 0, 'A'], ['sweet', 'sw-ee-t', 0, 'A'], ['last', 'l-ae-s', 0, 'A'],
  ['golden', 'g-oh-l.d-uh-n', 0, 'A'], ['silver', 's-ih-l.v-er-', 0, 'A'], ['easy', '-ee-.s-ee-', 0, 'A'], ['lonely', 'l-oh-n.l-ee-', 0, 'A'],
  ['tonight', 't-uh-.n-eye-t', 1, 'X'], ['away', '-uh-.w-ay-', 1, 'X'], ['again', '-uh-.g-ay-n', 1, 'X'], ['alone', '-uh-.l-oh-n', 1, 'X'],
  ['now', 'n-ow-', 0, 'X'], ['below', 'b-ih-.l-oh-', 1, 'X'], ['apart', '-uh-.p-ar-t', 1, 'X'],
  ['today', 't-uh-.d-ay-', 1, 'X'], ['soon', 's-oo-n', 0, 'X'], ['goodbye', 'g-uu-t.b-eye-', 1, 'X'], ['more', 'm-or-', 0, 'X'],
  ['tune', 't-oo-n', 0, 'N'], ['forever', 'f-er-.-eh-.v-er-', 1, 'X'], ['inside', '-ih-n.s-eye-t', 1, 'X'], ['so high', 's-oh-.h-eye-', 1, 'X'],
];

/** Words ending alike, for paired lines: each by the sound it ends on (nouns, verbs and endings: what a line can end on). */
const RHYMES: string[][] = [
  ['night', 'light', 'tonight', 'inside'],
  ['day', 'way', 'away', 'stay', 'say', 'today'],
  ['moon', 'soon', 'tune'],
  ['know', 'go', 'below'],
  ['shine', 'line', 'find'],
  ['alone', 'stone'],
  ['heart', 'apart', 'start'],
  ['rain', 'again'],
  ['fire', 'higher'],
  ['sea', 'baby', 'city', 'see'],
  ['sky', 'so high', 'goodbye'],
  ['door', 'shore', 'more'],
];

/** Lines' patterns, by kind. */
const PATTERNS: Kind[][] = [
  ['S', 'V', 'D', 'N'], ['S', 'V', 'D', 'A', 'N'], ['P', 'D', 'N'], ['P', 'D', 'A', 'N'], ['V', 'D', 'N'], ['N', 'C', 'N'], ['S', 'V', 'X'],
  ['V', 'X'], ['S', 'V'], ['D', 'A', 'N'], ['A', 'N'], ['S', 'V', 'P', 'D', 'N'], ['O', 'S', 'V', 'X'], ['V', 'P', 'D', 'N'], ['O', 'V', 'X'],
  // (A phrase of a note or two.)
  ['N'], ['X'], ['O', 'N'],
];

const ONSET: Record<string, Consonant> = { b: 'b', d: 'd', g: 'g', p: 'p', t: 't', k: 'k', l: 'l', m: 'm', n: 'n', w: 'w', s: 's', sh: 'sh', f: 'f', v: 'v', h: 'h', y: 'y', r: 'rr', th: 'd' };
/** A vowel's code: the nearest of the six, English's own (for the sung voice), where it moves to. */
const VOWEL: Record<string, [Vowel, string?, string?]> = {
  ee: ['ee'], ih: ['ee', 'ih'], eh: ['eh'], ae: ['eh', 'ae'], ah: ['ah'], aw: ['oh', 'aw'], oh: ['oh'], uu: ['oo', 'uu'], oo: ['oo'],
  uh: ['ah', 'uh'], er: ['eh', 'er'], ay: ['eh', 'eh', 'ih'], eye: ['ah', 'ah', 'ih'], ow: ['ah', 'ae', 'uu'], oy: ['oh', 'oh', 'ih'],
  ar: ['ah', 'ah', 'er'], or: ['oh', 'aw', 'er'], air: ['eh', 'eh', 'er'], eer: ['ee', 'ih', 'er'], ire: ['ah', 'ah', 'er'],
};
const CODA: Record<string, Stop> = { t: 't', p: 'p', k: 'k', m: 'm', n: 'n', s: 's' };

/** A word's syllables as the voice sings them, its stressed one marked. */
function sounds(written: string, spec: string, stress: number): Syllable[] {
  const parts = written.split(/[ -]/);
  return spec.split('.').map((syl, i) => {
    const [on = '', v = 'uh', co = ''] = syl.split('-');
    const lead = on.length === 2 && on[0] === 's' && on !== 'sh';
    const consonant = ONSET[lead ? on.slice(1) : on];
    const [vowel, shade, glide] = VOWEL[v] ?? ['ah'];
    const stop = CODA[co];
    return {
      text: parts.length === spec.split('.').length ? parts[i]! : i === 0 ? written : '',
      vowel,
      ...(consonant ? { consonant } : {}),
      ...(lead && consonant ? { lead: 's' as const } : {}),
      ...(shade && shade !== vowel ? { shade } : {}),
      ...(co === 'l' ? { glide: 'l' } : glide ? { glide } : {}),
      ...(stop ? { stop } : {}),
      ...(i === stress ? { stress: true } : {}),
    };
  });
}

const BY_KIND = new Map<Kind, [string, string, number, Kind][]>();
for (const w of BANK) BY_KIND.set(w[3], [...(BY_KIND.get(w[3]) ?? []), w]);
const BY_WORD = new Map(BANK.map((w) => [w[0], w] as const));

/** A note's place, for fitting: where it falls in the bar's 16ths and how long it is. */
interface Slot {
  step: number;
  length: number;
}

/** How well a line's stresses fall on the strong beats (the Latin's measure, the line as a whole). */
function fit(line: Syllable[], notes: Slot[]): number {
  let score = 0;
  line.forEach((s, i) => {
    const n = notes[i]!;
    const strong = n.step % 4 === 0;
    if (s.stress) score += strong ? 2 : n.length >= 3 ? 0.5 : -1.5;
    else if (strong && n.length >= 4) score -= 0.7;
    if (s.stop && ['t', 'p', 'k'].includes(s.stop)) score += n.length <= 2 ? 0.5 : -0.3;
  });
  return score;
}

/**
 * A line in English for a phrase's notes: of lines drawn from the patterns (two joined where the phrase is long), those with a syllable
 * a note, the one whose stresses best fit the beats; its last word from `rhyme`'s words where it has one (the same family for paired
 * lines). Where no line fits exactly, the nearest shorter one with "oh" in front.
 */
export function englishLine(rng: Rng, notes: Slot[], rhyme: number | null): Syllable[] {
  const count = notes.length;
  const ends = rhyme === null ? null : RHYMES[rhyme % RHYMES.length]!;
  let best: Syllable[] | null = null;
  let bestScore = -Infinity;
  let near: Syllable[] = [];
  for (let k = 0; k < 160; k++) {
    const pattern = [...rng.pick(PATTERNS), ...(count > 7 && rng.chance(0.7) ? rng.pick(PATTERNS) : [])];
    const words = pattern.map((kind, i) => {
      const last = i === pattern.length - 1;
      const pool = last && ends ? ends.map((e) => BY_WORD.get(e)).filter((w): w is [string, string, number, Kind] => !!w && w[3] === kind) : BY_KIND.get(kind)!;
      return pool.length ? rng.pick(pool) : null;
    });
    if (words.some((w) => !w)) continue;
    const line = words.flatMap((w) => sounds(w![0], w![1], w![2]));
    if (line.length === count) {
      const score = fit(line, notes) + 0.1 * rng.next();
      if (score > bestScore) [best, bestScore] = [line, score];
    } else if (line.length < count && line.length > near.length) near = line;
  }
  if (best) return best;
  const oh = sounds('oh', '-oh-', 0);
  const padded = [...near];
  while (padded.length < count) padded.unshift({ ...oh[0]! });
  return padded.slice(0, count);
}
