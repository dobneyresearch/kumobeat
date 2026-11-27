// Proposals: the computer proposes, and gets better at it. Each new piece is the best of several candidates by the
// hit-craft critic and the listener's taste; a share of proposals always explores, so taste never narrows into the
// bland (design plan, section 7).

import { rejectionWeight } from './rejections.ts';
import { compose } from '../compose/compose.ts';
import { critique } from '../compose/critic.ts';
import { FAMILIES } from '../families/index.ts';
import { hookFor } from './route.ts';
import { appeal, featuresOf, type Taste } from './taste.ts';

export interface Proposal {
  familyId: string;
  seed: number;
  /** What was done, in words, for the line under the timeline. */
  why: string;
  /** For checks: each candidate's seed and scores. */
  candidates: { seed: number; craft: number; taste: number; total: number }[];
}

export interface ProposeOptions {
  familyId: string;
  taste: Taste;
  mood: number;
  /** The tune instrument the listener chose, if any. */
  hook?: string;
  /** How many candidates to compose (default 6). */
  candidates?: number;
  /** Share of proposals that explore instead of choosing the best (default 0.2). */
  explore?: number;
  /** Random numbers 0–1 (Math.random by default; seeded in tests). */
  random?: () => number;
}

/** How much taste counts against craft: craft is 0–1, taste a sum of leanings of about −5 to 5. */
const TASTE_WEIGHT = 0.08;

export function proposePiece(o: ProposeOptions): Proposal {
  const random = o.random ?? Math.random;
  const family = FAMILIES[o.familyId]!;
  const n = o.candidates ?? 6;
  const candidates = Array.from({ length: n }, () => {
    const seed = 1 + Math.floor(random() * 99999);
    const c = compose(family, seed, { mood: o.mood });
    const craft = critique(c).score;
    const taste = appeal(o.taste, featuresOf(c.sketch, o.hook ?? hookFor(family, seed)), ['style']);
    return { seed, craft, taste, total: craft + TASTE_WEIGHT * taste };
  });
  const explores = random() < (o.explore ?? 0.2);
  const best = candidates.reduce((a, b) => (b.total > a.total ? b : a));
  const pick = explores ? candidates[Math.floor(random() * n)]! : best;
  const learned = o.taste.evidence >= 3;
  const why = explores
    ? `Something a little different, to explore (one of ${n} new pieces).`
    : `Picked the catchiest of ${n} new pieces${learned ? ', leaning towards what you like' : ''}.`;
  return { familyId: o.familyId, seed: pick.seed, why, candidates };
}

/** A style to surprise with: leaning towards the styles the listener enjoys, but often somewhere new. */
/**
 * How much less likely a style just played is to come round again (23 Nov, the author: Surprise me should rarely pick
 * the same style; a liked style's weight, e^(3 × its leaning), had brought it back every other track). By how many
 * tracks ago: the one before this, then two, then three.
 */
export const RECENT_WEIGHT = [0.08, 0.2, 0.4, 0.6, 0.8];
/**
 * A group just heard is held back too (27 Nov, the author: "I seemed to get stuck in Dance and then repeating styles… it feels unbalanced
 * as a listener expecting to roughly around the styles"; measured for a dance-leaning taste, 72% of tracks were Dance, up to fifteen in a
 * row): the last track's group, and the two before it.
 */
export const GROUP_RECENT = [0.3, 0.6, 0.85];

export function proposeStyle(taste: Taste, current: string, random: () => number = Math.random, explore = 0.3, skipped: ReadonlySet<string> = new Set(), recent: readonly string[] = [], playlist: ReadonlySet<string> | null = null): string {
  // The listener's playlist (24 Nov): nothing outside it, ever; with only the style playing on it, that one again.
  const all = Object.keys(FAMILIES).filter((id) => !playlist || playlist.has(id));
  if (!all.some((id) => id !== current)) return all[0] ?? current;
  // Never a style skipped with Change it this visit (greyed on the road, 22 Nov), unless every other one has been.
  const open = all.filter((id) => id !== current && !skipped.has(id));
  const ids = open.length ? open : all.filter((id) => id !== current);
  // Styles skipped with Change it come round less often, whether exploring or not (the rejection model, 20 Nov).
  // And the styles just played, newest last, come round less often for a few tracks.
  const lately = (id: string) => {
    const ago = recent.length - 1 - recent.lastIndexOf(id);
    return recent.includes(id) ? (RECENT_WEIGHT[ago] ?? 1) : 1;
  };
  const heard = [...recent, current];
  const groupLately = (id: string) => heard.slice(-3).reverse().reduce((w, x, k) => (FAMILIES[x]?.group === FAMILIES[id]!.group ? w * GROUP_RECENT[k]! : w), 1);
  const avoided = (id: string) => rejectionWeight('style', id) * lately(id) * groupLately(id);
  if (random() < explore || taste.evidence < 3) {
    const w = ids.map(avoided);
    let x = random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < ids.length; i++) if ((x -= w[i]!) < 0) return ids[i]!;
    return ids[ids.length - 1]!;
  }
  // Softmax over the style leanings: liked styles come up most, unknown ones still do.
  // A style's own leaning, and its group's: liking bossa nova says something about café jazz. (Gentler since 27 Nov: a group liked
  // came round so often it was heard more, starred more, and came round more still.)
  const weights = ids.map((id) => avoided(id) * Math.exp(2 * ((taste.leaning.get(`style:${id}`) ?? 0) + 0.6 * (taste.leaning.get(`group:${FAMILIES[id]!.group}`) ?? 0))));
  let x = random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < ids.length; i++) if ((x -= weights[i]!) < 0) return ids[i]!;
  return ids[ids.length - 1]!;
}
