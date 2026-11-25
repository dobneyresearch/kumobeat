// Rhythms for the tune that are the style's own (25 Nov, the author: "a lot of our leads are on the beat… triplets or
// polyrhythms or tuplets or bell-patterns - like Tresillo or Dembow"). Measured: every style drew its tune from the same
// cells, half its notes on the beat and nine in ten on plain 8ths, whatever its drums did. Each is two bars, [step, length]
// in 16ths; a triplet's steps are thirds (4/3 an 8th-note triplet, 8/3 a quarter-note one).

export type Cell = [number, number][];
const T = 4 / 3;
const Q = 8 / 3;
/** `n` notes a `by` apart from a step. */
const run = (from: number, n: number, by: number): Cell => Array.from({ length: n }, (_, k) => [from + k * by, by]);

/** Tresillo: three, three, two (Cuba, New Orleans, reggaeton, house and half of modern pop). */
export const TRESILLO: Cell[] = [
  [[0, 3], [3, 3], [6, 2], [8, 3], [11, 3], [14, 2], [16, 3], [19, 3], [22, 10]],
  [[0, 3], [3, 3], [6, 6], [12, 4], [16, 3], [19, 3], [22, 10]],
  [[3, 3], [6, 2], [8, 3], [11, 5], [19, 3], [22, 2], [24, 8]],
  [[0, 2], [2, 1], [3, 3], [6, 2], [8, 2], [10, 1], [11, 5], [16, 3], [19, 3], [22, 10]], // cinquillo-like
];
/** Dembow: with the snare, on the 4th and 7th of each half bar. */
export const DEMBOW: Cell[] = [
  [[0, 3], [3, 3], [6, 5], [11, 3], [14, 2], [16, 3], [19, 3], [22, 5], [27, 5]],
  [[3, 3], [6, 2], [11, 3], [14, 2], [19, 3], [22, 2], [24, 3], [27, 5]],
  [[0, 2], [3, 2], [6, 2], [8, 2], [11, 2], [14, 5], [19, 3], [22, 10]],
];
/** The claves: the son, the rumba and the bossa, a line on their five strokes. */
export const CLAVE: Cell[] = [
  [[0, 6], [6, 6], [12, 8], [20, 6], [26, 6]], // the bossa's, over both bars
  [[0, 3], [3, 3], [6, 4], [10, 2], [12, 4], [16, 3], [19, 3], [22, 4], [26, 6]], // the son's, a bar each
  [[0, 3], [3, 4], [7, 3], [10, 2], [12, 4], [16, 3], [19, 4], [23, 9]], // the rumba's
  [[6, 2], [8, 2], [10, 4], [14, 6], [20, 2], [22, 2], [24, 2], [26, 6]], // leaning over the bar
];
/** West African bells: gahu, shiko, soukous, and the standard bell's twelve against the four. */
export const BELL: Cell[] = [
  [[0, 3], [3, 3], [6, 4], [10, 4], [14, 2], [16, 3], [19, 3], [22, 4], [26, 6]], // gahu
  [[0, 4], [4, 2], [6, 4], [10, 2], [12, 4], [16, 4], [20, 2], [22, 4], [26, 6]], // shiko
  [[0, 3], [3, 3], [6, 4], [10, 1], [11, 5], [16, 3], [19, 3], [22, 4], [26, 6]], // soukous
  [[0, 2 * T], [2 * T, 2 * T], [4 * T, T], [5 * T, 2 * T], [7 * T, 2 * T], [9 * T, 2 * T], [11 * T, T], [16, 2 * T], [16 + 2 * T, 2 * T], [16 + 4 * T, T], [16 + 5 * T, 7 * T]], // the standard bell
];
/** Threes across the fours: groups of three 16ths that come round against the beat. */
export const THREES: Cell[] = [
  [[0, 3], [3, 3], [6, 3], [9, 3], [12, 4], [16, 3], [19, 3], [22, 3], [25, 7]],
  [[0, 3], [3, 3], [6, 3], [9, 3], [12, 3], [15, 3], [18, 3], [21, 3], [24, 8]],
  [[2, 3], [5, 3], [8, 3], [11, 5], [18, 3], [21, 3], [24, 8]],
];
/** Triplets: three quarters in the time of two, and triplet 8ths. */
export const TRIPLETS: Cell[] = [
  [...run(0, 3, Q), [8, 8], ...run(16, 3, Q), [24, 8]],
  [[0, 4], [4, 4], ...run(8, 3, Q), [16, 4], [20, 12]],
  [...run(0, 3, T), [4, 4], ...run(8, 3, T), [12, 4], ...run(16, 3, Q), [24, 8]],
  [[0, 8], ...run(8, 6, T), [16, 6], [22, 10]],
];
/** A singer's triplets: the slow ones, three across two beats, in a line that is otherwise plain (25 Nov, soul and pop). */
export const SUNG_TRIPLETS: Cell[] = [
  [[0, 2], [2, 2], [4, 4], ...run(8, 3, Q), [16, 2], [18, 2], [20, 12]],
  [[2, 2], [4, 4], ...run(8, 3, Q), [16, 8], [24, 8]],
  [[0, 4], [4, 4], [8, 4], [12, 4], ...run(16, 3, Q), [24, 8]],
];
/** Trap's triplet flow: strings of triplet 8ths, then room. */
export const FLOW: Cell[] = [
  [...run(0, 6, T), [8, 4], ...run(12, 3, T), [16, 4], [20, 12]],
  [...run(4, 9, T), [16, 3], [19, 3], [22, 10]],
  [[0, 3], [3, 3], [6, 2], ...run(8, 6, T), [16, 6], [22, 10]],
];
/** Two-step's skip. */
export const SKIP: Cell[] = [
  [[0, 2], [3, 1], [4, 2], [7, 3], [10, 2], [13, 3], [16, 2], [19, 3], [22, 2], [25, 7]],
  [[2, 1], [3, 3], [7, 3], [10, 3], [13, 3], [18, 1], [19, 3], [22, 10]],
  [[0, 3], [3, 2], [6, 1], [7, 3], [11, 2], [14, 5], [20, 3], [23, 9]],
];
/** The broken beat's: in the gaps of a breakbeat. */
export const BROKEN: Cell[] = [
  [[0, 2], [3, 3], [6, 4], [10, 3], [13, 3], [16, 6], [22, 10]],
  [[3, 3], [6, 3], [9, 5], [14, 5], [19, 3], [22, 10]],
  [[0, 6], [6, 3], [9, 3], [12, 2], [14, 5], [19, 3], [22, 10]],
];
/** Funk's 16ths: on the one, then anywhere but the beat. */
export const SIXTEENTHS: Cell[] = [
  [[0, 1], [3, 1], [6, 2], [9, 1], [10, 2], [13, 3], [16, 1], [19, 1], [22, 2], [25, 7]],
  [[0, 2], [2, 1], [3, 2], [6, 1], [7, 3], [11, 1], [13, 3], [16, 2], [19, 3], [22, 10]],
  [[2, 1], [3, 1], [5, 1], [6, 2], [10, 1], [11, 3], [14, 2], [16, 1], [18, 1], [19, 3], [22, 10]],
];
/** Pushed: a singer's phrase leaning ahead of the beats, over the bar line. */
export const PUSHED: Cell[] = [
  [[0, 2], [2, 2], [4, 3], [7, 4], [11, 3], [14, 6], [20, 2], [22, 10]],
  [[2, 2], [4, 2], [6, 2], [8, 3], [11, 3], [14, 8], [22, 10]],
  [[0, 2], [2, 1], [3, 4], [7, 2], [10, 4], [14, 2], [16, 2], [18, 2], [22, 10]],
];
/** Off the beat altogether: with the skank. */
export const OFFBEAT: Cell[] = [
  [[2, 2], [6, 2], [10, 2], [14, 4], [18, 2], [20, 2], [22, 10]],
  [[2, 2], [4, 2], [6, 4], [10, 2], [12, 2], [14, 6], [22, 10]],
  [[2, 4], [6, 2], [10, 4], [14, 4], [18, 2], [22, 10]],
];
/** The Charleston and its kin. */
export const CHARLESTON: Cell[] = [
  [[0, 3], [6, 2], [8, 4], [14, 2], [16, 2], [18, 4], [22, 10]],
  [[2, 2], [6, 2], [10, 4], [18, 2], [22, 10]],
  [[0, 2], [2, 2], [6, 4], [10, 2], [14, 6], [20, 2], [22, 10]],
];
/** Laid over a loop: syncopated, with room. */
export const LAID: Cell[] = [
  [[0, 2], [3, 3], [6, 2], [11, 5], [16, 2], [19, 3], [22, 10]],
  [[2, 1], [3, 3], [7, 3], [10, 6], [18, 1], [19, 3], [23, 9]],
  [[0, 3], [3, 3], [6, 6], [14, 5], [19, 3], [22, 10]],
];
/** Metal's lead: gallops, triplets, threes across the fours; never four to the bar. */
export const METAL: Cell[] = [
  [[0, 2], [2, 1], [3, 1], [4, 2], [6, 1], [7, 1], [8, 4], [12, 2], [14, 1], [15, 1], [16, 2], [18, 1], [19, 1], [20, 2], [22, 2], [24, 8]],
  [[0, 1], [1, 1], [2, 2], [4, 1], [5, 1], [6, 2], [8, 1], [9, 1], [10, 1], [11, 1], [12, 4], [16, 1], [17, 1], [18, 2], [20, 2], [22, 2], [24, 8]],
  [...run(0, 6, T), [8, 4], ...run(12, 3, T), ...run(16, 3, Q), [24, 8]],
  [...run(0, 12, T), [16, 3], [19, 3], [22, 2], [24, 8]],
  [[0, 2], [2, 1], [3, 2], [5, 1], [6, 2], [8, 1], [9, 2], [11, 1], [12, 4], [16, 3], [19, 3], [22, 2], [24, 8]],
  [[0, 3], [3, 1], [4, 2], [6, 3], [9, 1], [10, 2], [12, 1], [13, 1], [14, 2], [16, 3], [19, 1], [20, 2], [22, 2], [24, 8]],
];

/** Which a style draws on, and how often (the rest of its pieces draw on the common cells, as before). */
export const FEELS: Record<string, { share: number; cells: Cell[] }> = {
  reggaeton: { share: 0.85, cells: [...TRESILLO, ...DEMBOW] },
  'bossa-nova': { share: 0.8, cells: [...CLAVE, CLAVE[0]!, ...CHARLESTON] },
  'afro-house': { share: 0.8, cells: [...BELL, ...THREES] },
  amapiano: { share: 0.75, cells: [...BELL.slice(0, 3), ...THREES, TRESILLO[2]!] },
  'uk-garage': { share: 0.75, cells: SKIP },
  'liquid-dnb': { share: 0.7, cells: [...BROKEN, THREES[0]!, THREES[2]!] },
  trap: { share: 0.8, cells: [...FLOW, ...FLOW, TRIPLETS[0]!] },
  'euro-house': { share: 0.5, cells: [...TRESILLO.slice(0, 3), THREES[0]!] },
  'deep-house': { share: 0.5, cells: [...TRESILLO.slice(1, 3), ...THREES, PUSHED[2]!] },
  'nu-disco': { share: 0.5, cells: [...SIXTEENTHS.slice(0, 2), ...PUSHED] },
  'euro-pop': { share: 0.5, cells: [...TRESILLO.slice(0, 3), ...PUSHED] },
  disco: { share: 0.4, cells: [...PUSHED, SIXTEENTHS[1]!] },
  'disco-funk': { share: 0.6, cells: [...SIXTEENTHS, PUSHED[0]!] },
  funk: { share: 0.7, cells: SIXTEENTHS },
  'pop-funk': { share: 0.6, cells: [...SIXTEENTHS, ...PUSHED] },
  soul: { share: 0.55, cells: [...PUSHED, SIXTEENTHS[1]!, SUNG_TRIPLETS[0]!, SUNG_TRIPLETS[1]!] },
  motown: { share: 0.42, cells: [...PUSHED, SUNG_TRIPLETS[0]!, SUNG_TRIPLETS[2]!] },
  'euro-disco': { share: 0.4, cells: [...PUSHED, TRESILLO[0]!] },
  ska: { share: 0.6, cells: OFFBEAT },
  reggae: { share: 0.6, cells: [...OFFBEAT, TRIPLETS[1]!] },
  'cafe-jazz': { share: 0.7, cells: [...CHARLESTON, ...TRIPLETS] },
  'swing-crooner': { share: 0.35, cells: [TRIPLETS[0]!, TRIPLETS[1]!, CHARLESTON[0]!] },
  'boom-bap': { share: 0.6, cells: [...LAID, TRIPLETS[3]!] },
  'lo-fi': { share: 0.6, cells: [...LAID, CHARLESTON[0]!, TRIPLETS[1]!] },
  dilla: { share: 0.7, cells: [...LAID, TRIPLETS[0]!, TRIPLETS[2]!] },
  'g-funk': { share: 0.6, cells: [...LAID, ...SIXTEENTHS.slice(1), TRIPLETS[1]!] },
  grunge: { share: 0.4, cells: [...PUSHED, THREES[0]!] },
  britpop: { share: 0.4, cells: [...PUSHED, SUNG_TRIPLETS[1]!, SUNG_TRIPLETS[2]!] },
  'british-beat': { share: 0.3, cells: [PUSHED[0]!, TRESILLO[1]!, TRIPLETS[1]!] },
  metal: { share: 0.9, cells: METAL },
};

const OWN = new Set<Cell>(Object.values(FEELS).flatMap((f) => f.cells));
/** Whether a rhythm is one of these. */
export const isFeel = (rhythm: Cell): boolean => OWN.has(rhythm);
/**
 * The notes heard as the tune's main ones, so sat on the chord: on the beat, or held a beat; in these, where the accents
 * are off the beat, a dotted 8th too. (Not each note of a triplet: the line passes through them, and keeps its shape.)
 */
export const mainNotes = (rhythm: Cell): boolean[] => rhythm.map(([st, len]) => st % 4 === 0 || len >= (isFeel(rhythm) ? 2.9 : 4));
