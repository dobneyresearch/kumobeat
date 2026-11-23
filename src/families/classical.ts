// Classical (24 Nov, the author's classical idea: "popular level… Bach, Beethoven, Chopin"; and Minimal, Einaudi and
// Glass), styles in the spirit of those composers' piano music, never their pieces. (The crescendo, the Boléro build,
// is in producers.ts.)

import type { Family } from './types.ts';

/**
 * Minimal (in the spirit of Einaudi and Glass): a piano rippling one broken-chord figure in steady 8ths, the same cell
 * the whole piece (chosen once), slow chords two bars each, a long simple tune on a cello or violin over it, layers
 * coming in one at a time and thinning away: the change is in what joins, not in the figure.
 */
export const MINIMAL: Family = {
  id: 'minimal',
  name: 'Minimal',
  group: 'Classical',
  description:
    'Contemporary minimal piano: one broken-chord figure rippling in steady 8ths the whole way through, slow chords, a long simple tune on a cello or violin, strings joining one layer at a time and thinning away',
  tempo: [92, 112],
  swing: [0, 0],
  modes: ['aeolian', 'ionian', 'dorian'],
  tonics: [9, 4, 2, 7, 0],
  progressions: [
    { degrees: [0, 5, 2, 6], barsPerChord: 2, notes: 3, colour: 'simple', weight: 4, note: 'i–VI–III–VII, two bars each' },
    { degrees: [0, 4, 5, 3], barsPerChord: 2, notes: 3, colour: 'simple', weight: 3, note: 'I–V–vi–IV, two bars each' },
    { degrees: [5, 3, 0, 4], barsPerChord: 2, notes: 3, colour: 'simple', weight: 2, note: 'vi–IV–I–V, two bars each' },
  ],
  richness: 0.1,
  adventure: 0.25,
  scat: 0,
  silence: 0.45,
  melody: 'plaintive',
  sections: {
    intro: { bars: [4], intent: { energy: [0.2, 0.25] }, roles: ['chords', 'hook'], kind: 'intro' },
    hook: { bars: [8], intent: { energy: [0.3, 0.35], density: [0.3, 0.3] }, roles: ['bass', 'chords', 'hook'] },
    grow: { bars: [8], intent: { energy: [0.45, 0.55], density: [0.45, 0.5] }, roles: ['bass', 'chords', 'hook', 'texture'] },
    alone: { bars: [4], intent: { energy: [0.25, 0.25] }, roles: ['chords'], kind: 'break' },
    full: { bars: [8], intent: { energy: [0.6, 0.65], density: [0.6, 0.6] }, roles: ['bass', 'chords', 'hook', 'texture'] },
    outro: { bars: [4], intent: { energy: [0.3, 0.15] }, roles: ['chords'] },
  },
  forms: [
    ['intro', 'hook', 'grow', 'alone', 'full', 'hook', 'outro'],
    ['intro', 'hook', 'alone', 'grow', 'full', 'outro'],
  ],
  grammar: { kick: 'noHats', snare: 'noHats', hats: 'noHats' },
  playing: { bass: 'sub', chords: 'ripple', perc: 'none' },
  palette: { accent: 'none', drums: 'synth', perc: 'none', chords: 'piano', hook: 'cello', bass: 'upright', bassTrim: -6, warm: false, pump: false, mix: 'house', levels: { pad: -2 } },
  intent: { mood: 0.4, order: 1, warmth: 0.5, space: 0.6 },
};

/**
 * Nocturne (in the spirit of Chopin's): a singing tune on the piano, ornamented and leaning on its long notes, over a
 * left hand sweeping up two octaves from a low root under the pedal; slow, the harmony richer and turning (secondary
 * dominants, the minor's own colours), a middle section darker and more restless, the tune coming home.
 */
export const NOCTURNE: Family = {
  id: 'nocturne',
  name: 'Nocturne',
  group: 'Classical',
  description:
    'A Romantic piano nocturne: a singing, ornamented tune over a left hand sweeping wide under the pedal, slow and rubato, the harmony turning through richer chords, a darker middle, and home',
  tempo: [60, 72],
  swing: [0, 0],
  modes: ['ionian', 'aeolian', 'harmonicMinor'],
  // The middle on chords of its own (the verse progression), darker and more restless.
  verseProgressions: [
    { degrees: [5, 1, 4, 0], barsPerChord: 1, notes: 4, colour: 'simple', weight: 3, note: 'vi–ii–V–I' },
    { degrees: [3, 4, 2, 5], barsPerChord: 1, notes: 4, colour: 'simple', weight: 2, note: 'IV–V–iii–vi' },
  ],
  tonics: [3, 10, 1, 8, 4], // E♭, B♭, D♭, A♭, E: the pianist's keys
  progressions: [
    { degrees: [0, 5, 1, 4], barsPerChord: 1, notes: 4, colour: 'simple', weight: 4, note: 'I–vi–ii–V' },
    { degrees: [0, 3, 4, 0], barsPerChord: 1, notes: 3, colour: 'simple', weight: 3, note: 'I–IV–V–I' },
    { degrees: [0, 2, 3, 4], barsPerChord: 1, notes: 4, colour: 'rich', weight: 2, note: 'I–iii–IV–V7' },
  ],
  richness: 0.4,
  adventure: 0.5,
  scat: 0,
  silence: 0.3,
  phrasing: 'crooner',
  melody: 'plaintive',
  melisma: 0.6,
  sections: {
    intro: { bars: [2], intent: { energy: [0.2, 0.25] }, roles: ['chords', 'hook'], kind: 'intro' },
    hook: { bars: [8], intent: { energy: [0.35, 0.4], density: [0.35, 0.35] }, roles: ['chords', 'hook'] },
    middle: { bars: [8], intent: { energy: [0.5, 0.6], tension: [0.4, 0.7] }, roles: ['chords', 'hook'], harmony: 'verse' },
    outro: { bars: [4], intent: { energy: [0.3, 0.1] }, roles: ['chords'] },
  },
  forms: [['intro', 'hook', 'hook', 'middle', 'hook', 'outro']],
  grammar: { kick: 'noHats', snare: 'noHats', hats: 'noHats' },
  playing: { bass: 'sub', chords: 'nocturne', perc: 'none' },
  palette: { accent: 'none', drums: 'synth', perc: 'none', chords: 'upright', hook: 'piano', bass: 'upright', warm: true, pump: false, mix: 'house', levels: { keys: 7, hook: -2 } },
  intent: { mood: 0.45, order: 1, warmth: 0.6, space: 0.55 },
};
