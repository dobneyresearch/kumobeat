// The verse's shares for the styles that have one of their own (26 Nov): its own tune in most pieces, another mode in fewer,
// so it is sometimes so and sometimes not (the author: one way every time "leads to a hidden watermark in the music").
export const VERSE = { tune: 0.7, view: 0.4 } as const;
/** The share of pieces whose hook is written first and its chords found for it (26 Nov), where a style has the verse. */
export const HOOK_FIRST = 0.4;
/** The share of pieces whose hook, its chords chosen first, still plays a game with its rhythm (26 Nov). */
export const HOOK_GAMES = 0.15;
