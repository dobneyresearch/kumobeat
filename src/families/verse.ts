// The verse's shares for the styles that have one of their own (26 Nov): its own tune in most pieces, another mode in fewer,
// so it is sometimes so and sometimes not (the author: one way every time "leads to a hidden watermark in the music").
export const VERSE = { tune: 0.7, view: 0.4 } as const;
/** The share of pieces whose hook is written first and its chords found for it (26 Nov), where a style has the verse. */
// (0.65 since 30 Nov, the author: "I like the variety more than the simpler hooks - so we should have a bias towards the hook driving
// the chords (but with some simple variations)".)
export const HOOK_FIRST = 0.65;
/** The share of pieces whose hook, its chords chosen first, still plays a game with its rhythm (26 Nov). */
export const HOOK_GAMES = 0.15;

/**
 * How adventurous a piece is, from the Variation dial as it starts (30 Nov, the author: "Make Variation reach the song variety too"):
 * each device's share of pieces scaled by it. At the usual 0.7 as before; turned down, plainer, to none at 0; turned up, more, by up to
 * 60% at 1, never more than nine pieces in ten (so none is in every piece: a watermark).
 */
export const USUAL_ADVENTURE = 0.7;
export function shareAt(share: number, adventure: number = USUAL_ADVENTURE): number {
  const a = Math.max(0, Math.min(1, adventure));
  const k = a <= USUAL_ADVENTURE ? a / USUAL_ADVENTURE : 1 + ((a - USUAL_ADVENTURE) / (1 - USUAL_ADVENTURE)) * 0.6;
  return Math.min(0.9, share * k);
}
