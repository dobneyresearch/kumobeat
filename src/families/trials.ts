// The ways back from the style changes of 19 Dec (the author on Metal, Musette waltz, French chanson, Celtic air, Euro house and
// Euro-disco), so each can be heard against what it was: one flag each, or ?styles=before for all of them. Read once, at start.

import { buildTrial, discoBassTrial } from '../compose/players.ts';
import { waltzTrial } from '../compose/triple.ts';
import { metalTone } from '../sound/instruments/guitar.ts';
import { CELTIC } from './air.ts';
import { COUNTRY, FRENCH_CHANSON } from './newer.ts';
import { VERSE } from './verse.ts';

/** Each change's flag (?builds=old and so on) and what it puts back. */
export const STYLE_TRIALS: Record<string, () => void> = {
  // Every build rolling into the drop (Euro house, Metal and the rest).
  builds: () => void (buildTrial.always = true),
  // Metal's rhythm on the drive amp, its lead without the scream and the legato.
  metal: () => Object.assign(metalTone, { rhythm: false, scream: false, legato: false, taut: false }),
  // The musette's kick on every one, its bass leaning.
  waltz: () => void (waltzTrial.old = true),
  // French chanson's middle, no accordion held, the voice where it was.
  chanson: () => {
    FRENCH_CHANSON.forms = [
      ['intro', 'verse', 'chorus', 'verse', 'chorus', 'middle', 'chorus', 'outro'],
      ['intro', 'chorus', 'verse', 'chorus', 'middle', 'chorus', 'outro'],
    ];
    const { padUnder: _p, ...palette } = FRENCH_CHANSON.palette;
    FRENCH_CHANSON.palette = { ...palette, levels: { keys: -1, kick: -6, accents: -4 } };
  },
  // Celtic air's chorus as it was.
  celtic: () => {
    CELTIC.sections = { ...CELTIC.sections, hook: { ...CELTIC.sections.hook!, intent: { energy: [0.45, 0.5], density: [0.4, 0.4] } } };
    const { levels: _l, crescendo: _c, ...palette } = CELTIC.palette;
    CELTIC.palette = palette;
  },
  // Country's verse as it was (its own tune in some pieces, not told as a story).
  country: () => {
    const { tells: _t, ...rest } = COUNTRY;
    Object.assign(COUNTRY, { ...rest, ownVerse: VERSE });
    delete (COUNTRY as { tells?: boolean }).tells;
  },
  // Euro-disco's three bass rhythms.
  discobass: () => void (discoBassTrial.old = true),
};

/** Apply the flags in `params` (?styles=before: all of them). */
export function applyStyleTrials(params: URLSearchParams): string[] {
  const all = params.get('styles') === 'before';
  const on = Object.keys(STYLE_TRIALS).filter((k) => all || params.get(k) === 'old');
  for (const k of on) STYLE_TRIALS[k]!();
  return on;
}
