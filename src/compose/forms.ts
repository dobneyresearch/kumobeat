// Structural variety: section kinds every style can use, and moves that vary a style's form, the way songs differ
// from each other while keeping to their genre: a middle eight with its own chords, a breakdown to piano and
// melody, a drum break, a doubled last chorus, a shorter road to the hook.

import type { Rng } from '../core/rng.ts';
import type { Family, SectionTemplate } from '../families/types.ts';

/** Sections any style can use, alongside its own. */
export const SHARED_SECTIONS: Record<string, SectionTemplate> = {
  // The middle eight: new chords, no hook, rising tension, so the hook's return feels like coming home.
  bridge: { bars: [8], intent: { energy: [0.55, 0.7], tension: [0.4, 0.8] }, roles: ['drums', 'bass', 'chords', 'texture'], harmony: 'bridge' },
  // A breakdown to the chords and the whole hook, softly: the tune laid bare.
  strip: { bars: [4, 8], intent: { energy: [0.3, 0.4] }, roles: ['chords', 'hook'], kind: 'break' },
  // A pre-chorus (30 Nov): the climb from the verse into the chorus, its chords ending on the chorus's V, the energy rising.
  pre: { bars: [4], intent: { energy: [0.6, 0.85], density: [0.5, 0.7] }, roles: ['drums', 'bass', 'chords', 'hook'], harmony: 'pre' },
  // A tag (30 Nov): one bar after a chorus, the band alone, so not every section is an even number of bars (a watermark).
  tag: { bars: [1], intent: { energy: [0.6, 0.6] }, roles: ['drums', 'bass', 'chords'] },
  // Drums and bass alone: the groove laid bare.
  drumbreak: { bars: [4], intent: { energy: [0.6, 0.65], density: [0.5, 0.5] }, roles: ['drums', 'bass'] },
};

/** A section template by name: the style's own, or a shared one. */
/** Does the style have drums at all (furniture music and the Celtic air don't)? */
export const hasDrums = (family: Family) => Object.values(family.sections).some((t) => t.roles.includes('drums'));
/** Does the style ever play this part (Voices and hands has no bass or chords, 19 Dec)? */
const plays = (family: Family, role: 'bass' | 'chords') => Object.values(family.sections).some((t) => t.roles.includes(role));

export function templateOf(family: Family, name: string): SectionTemplate {
  const own = family.sections[name];
  const t = own ?? SHARED_SECTIONS[name];
  if (!t) throw new Error(`No section '${name}' in ${family.id}`);
  // A shared section in a style without drums plays without them; without a bass or chords (voices alone), without those.
  if (own) return t;
  // (Only where there is neither: a nocturne's piano has no bass of its own but its shared sections keep one, as they always have.)
  const band = plays(family, 'bass') || plays(family, 'chords');
  const lacks = (r: string) => (r === 'drums' && !hasDrums(family)) || ((r === 'bass' || r === 'chords') && !band);
  return t.roles.some(lacks) ? { ...t, roles: t.roles.filter((r) => !lacks(r)) } : t;
}

/** Is this section where the hook plays in full (a drop, a chorus, a hook)? */
export const isPayoff = (family: Family, name: string) => templateOf(family, name).kind === 'drop' || name === 'hook' || name === 'chorus';

type Move = (form: string[], family: Family, rng: Rng) => string[] | null;

const lastPayoff = (form: string[], family: Family) => form.reduce((at, n, i) => (isPayoff(family, n) ? i : at), -1);
/** Where the last chorus is, if it isn't also the first: insertions go there, never delaying the first hook. */
const laterPayoff = (form: string[], family: Family) => {
  const last = lastPayoff(form, family);
  return last > form.findIndex((n) => isPayoff(family, n)) ? last : -1;
};

const MOVES: Record<string, Move> = {
  // A middle eight before the last chorus.
  bridge: (form, family) => {
    // (Its point is new chords: not where nobody plays chords.)
    if (!plays(family, 'chords')) return null;
    const at = laterPayoff(form, family);
    if (at < 0 || form.includes('bridge')) return null;
    return [...form.slice(0, at), 'bridge', ...form.slice(at)];
  },
  // The breakdown becomes the tune laid bare, or one is added before the last chorus.
  strip: (form, family) => {
    if (form.includes('strip')) return null;
    const br = form.indexOf('break');
    if (br >= 0) return form.map((n, i) => (i === br ? 'strip' : n));
    const at = laterPayoff(form, family);
    return at >= 0 ? [...form.slice(0, at), 'strip', ...form.slice(at)] : null;
  },
  // A drum break after a chorus that isn't the last.
  drumbreak: (form, family, rng) => {
    if (!hasDrums(family)) return null;
    const payoffs = form.map((n, i) => (isPayoff(family, n) && i < lastPayoff(form, family) ? i : -1)).filter((i) => i >= 0);
    // Not where the drums are soft (jazz brushes, a bossa side stick): there a drum break is a bass on its own, which
    // sounded odd (the author, café jazz, 19 Nov).
    if (family.groove === 'jazz' || family.groove === 'bossa') return null;
    if (!payoffs.length || form.includes('drumbreak')) return null;
    const at = rng.pick(payoffs) + 1;
    return [...form.slice(0, at), 'drumbreak', ...form.slice(at)];
  },
  // The last chorus twice.
  double: (form, family) => {
    const at = lastPayoff(form, family);
    if (at < 0 || form[at + 1] === form[at]) return null;
    return [...form.slice(0, at + 1), form[at]!, ...form.slice(at + 1)];
  },
  // A shorter road: the second verse (or groove) goes.
  shorter: (form) => {
    for (const name of ['verse', 'groove']) {
      const all = form.map((n, i) => (n === name ? i : -1)).filter((i) => i >= 0);
      if (all.length >= 2) return form.filter((_, i) => i !== all[1]);
    }
    return null;
  },
};

/** The form varied by up to `moves` moves, chosen at random from those that fit. */
export function varyForm(form: readonly string[], family: Family, rng: Rng, moves: number): string[] {
  let out = [...form];
  // A built form (the crescendo) is the piece: nothing inserted, nothing taken out.
  if (family.fixedForm) return out;
  const names = Object.keys(MOVES);
  for (let k = 0; k < moves; k++) {
    const order = [...names];
    for (let i = order.length - 1; i > 0; i--) {
      const j = rng.int(0, i);
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    for (const name of order) {
      const next = MOVES[name]!(out, family, rng);
      if (next) {
        out = next;
        break;
      }
    }
  }
  return out;
}
