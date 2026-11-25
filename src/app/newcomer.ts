// A first-time listener's first three tracks are electronic (25 Nov, the author: it is "more what you are expecting and
// has some punch, while some of the organic styles are a little bit 'marmite'… so don't make a good initial impact").
// After them Surprise me picks from everything, as ever. A style they choose themselves is theirs, whatever it is.

/** The electronic styles: synthesised, with a beat that drives. (Disco and disco funk are players in a room.) */
export const ELECTRONIC = ['euro-house', 'dance-anthem', 'nu-disco', 'euro-pop', 'deep-house', 'afro-house', 'uk-garage', 'liquid-dnb'] as const;
export const FIRST_TRACKS = 3;
/** A track counts as heard after this long, seconds (one skipped at once isn't). */
export const HEARD_SECONDS = 30;

/**
 * What a surprise may choose from for the track after `before` others: for a newcomer's first three, the electronic
 * styles on their playlist (and not skipped this visit); otherwise, or with none of those left, the playlist as it is.
 */
export function newcomerPlaylist(before: number, playlist: ReadonlySet<string> | null, skipped: ReadonlySet<string> = new Set()): ReadonlySet<string> | null {
  if (before >= FIRST_TRACKS) return playlist;
  const on = ELECTRONIC.filter((id) => (!playlist || playlist.has(id)) && !skipped.has(id));
  return on.length ? new Set(on) : playlist;
}

/** Tracks heard so far, from what is stored; someone who has been here before isn't a newcomer. */
export function heardSoFar(stored: string | null, beenBefore: boolean): number {
  const n = stored === null ? NaN : Number(stored);
  return Number.isInteger(n) && n >= 0 ? n : beenBefore ? FIRST_TRACKS : 0;
}
