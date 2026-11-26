// Euro pop, Afro house and nu-disco: added to widen the range (17 November 2026).

import type { Family } from './types.ts';

export const EURO_POP: Family = {
  id: 'euro-pop',
  name: 'Euro pop',
  group: 'Pop & global',
  description:
    'Dance chanson in the European tradition: a minor key with a borrowed major V pulling home (the Andalusian cadence), piano, a soft pluck, verse, build and chorus',
  tempo: [116, 126],
  swing: [0.02, 0.06],
  // A verse with its own tune; in half the pieces in another mode, darker (26 Nov: the trial's three styles).
  ownVerse: { view: 0.5 },
  modes: ['aeolian', 'phrygian'],
  tonics: [9, 4, 2, 11, 7], // A, E, D, B, G minor
  progressions: [
    { degrees: [0, 6, 5, [4, 'harmonicMinor']], barsPerChord: 1, notes: 4, colour: 'simple', weight: 4, note: 'i–VII–VI–V: the Andalusian cadence, with a borrowed major V' },
    { degrees: [0, 5, 2, [4, 'harmonicMinor']], barsPerChord: 1, notes: 4, colour: 'simple', weight: 3, note: 'i–VI–III–V' },
    { degrees: [0, 3, 0, [4, 'harmonicMinor']], barsPerChord: 1, notes: 3, colour: 'simple', weight: 2, note: 'i–iv–i–V' },
    { degrees: [5, 6, 0, [4, 'harmonicMinor']], barsPerChord: 1, notes: 5, colour: 'rich', weight: 1, note: 'VI–VII–i–V with ninths' },
  ],
  sections: {
    intro: { bars: [2, 4], intent: { energy: [0.35, 0.45] }, roles: ['chords', 'hook'], kind: 'intro' },
    verse: { bars: [8], intent: { energy: [0.5, 0.55], density: [0.4, 0.45] }, roles: ['drums', 'bass', 'chords', 'hook'] },
    pre: { bars: [4], intent: { energy: [0.55, 0.7], tension: [0.35, 0.9] }, roles: ['drums', 'chords', 'texture'], kind: 'build' },
    chorus: { bars: [8], intent: { energy: [0.85, 0.85], tension: [0.4, 0.4] }, roles: ['drums', 'bass', 'chords', 'hook', 'texture'], kind: 'drop' },
    break: { bars: [4], intent: { energy: [0.3, 0.35] }, roles: ['chords', 'texture'], kind: 'break' },
    outro: { bars: [4], intent: { energy: [0.45, 0.3] }, roles: ['drums', 'bass', 'chords'] },
  },
  forms: [['intro', 'verse', 'pre', 'chorus', 'verse', 'pre', 'chorus', 'break', 'chorus', 'outro']],
  grammar: { kick: 'houseKick', snare: 'backbeat', hats: 'houseHats' },
  playing: { bass: 'offbeat', chords: 'stabs', perc: 'house' },
  // Half-spoken verses, low, lifting into a sung chorus (the dance chanson's way).
  persona: { spoken: true, lowVerse: true },
  palette: { accent: 'strings', drums: 'synth', perc: 'synth', chords: 'piano', hook: 'pluck', bass: 'synth', warm: false, pump: true },
  intent: { mood: 0.3, order: 1 },
};

export const AFRO_HOUSE: Family = {
  id: 'afro-house',
  name: 'Afro house',
  group: 'Dance',
  description:
    'A live percussion section (congas, bongos, shakers, agogo bells, claves on the son clave) over a deep four-on-the-floor, warm pad chords, a marimba hook and a syncopated bass',
  tempo: [118, 124],
  swing: [0.06, 0.12],
  modes: ['dorian', 'aeolian'],
  tonics: [9, 2, 7, 4, 5], // A, D, G, E, F
  progressions: [
    { degrees: [0, 6], barsPerChord: 2, notes: 4, colour: 'simple', weight: 4, note: 'i–VII, two bars each' },
    { degrees: [0, 3], barsPerChord: 2, notes: 4, colour: 'simple', weight: 3, note: 'i–iv (i–IV in dorian)' },
    // VI borrowed from aeolian: in dorian the sixth chord is half-diminished, too tense for this loop.
    { degrees: [0, [5, 'aeolian'], 6, 0], barsPerChord: 1, notes: 4, colour: 'simple', weight: 2, note: 'i–VI–VII–i' },
    { degrees: [0, 3, 6, 2], barsPerChord: 1, notes: 5, colour: 'rich', weight: 1, note: 'with ninths' },
  ],
  // House plays longer: three and a half to five minutes.
  track: [210, 300],
  sections: {
    intro: { bars: [2, 4], intent: { energy: [0.35, 0.45] }, roles: ['drums', 'chords', 'hook'], kind: 'intro' },
    groove: { bars: [8, 16], intent: { energy: [0.6, 0.65] }, roles: ['drums', 'bass', 'chords', 'hook'] },
    build: { bars: [4, 8], intent: { energy: [0.6, 0.75], tension: [0.3, 0.9] }, roles: ['drums', 'chords', 'texture'], kind: 'build' },
    drop: { bars: [8, 16], intent: { energy: [0.9, 0.9], tension: [0.4, 0.4] }, roles: ['drums', 'bass', 'chords', 'hook'], kind: 'drop' },
    break: { bars: [4, 8], intent: { energy: [0.35, 0.4] }, roles: ['drums', 'chords', 'hook'], kind: 'break' },
    outro: { bars: [4, 8], intent: { energy: [0.5, 0.35] }, roles: ['drums', 'bass'] },
  },
  forms: [
    ['intro', 'groove', 'build', 'drop', 'break', 'drop', 'outro'],
    ['intro', 'groove', 'build', 'drop', 'outro'],
  ],
  grammar: { kick: 'houseKick', snare: 'backbeat', hats: 'houseHats' },
  playing: { bass: 'afro', chords: 'pad', perc: 'afro' },
  palette: { accent: 'horns', drums: 'synth', perc: 'recorded', chords: 'pad', hook: 'marimba', bass: 'synth', warm: false, pump: true },
  intent: { mood: 0.45, order: 1, density: 0.55 },
};

export const NU_DISCO: Family = {
  id: 'nu-disco',
  name: 'Nu-disco',
  scat: 0.3,
  group: 'Dance',
  description: 'Bright and major: an octave-jumping disco bass, off-beat piano stabs, open hats and a vibraphone hook',
  tempo: [116, 124],
  swing: [0.02, 0.06],
  modes: ['ionian', 'mixolydian', 'dorian'],
  tonics: [0, 5, 7, 2, 10], // C, F, G, D, Bb
  progressions: [
    { degrees: [0, 3], barsPerChord: 2, notes: 4, colour: 'simple', weight: 3, note: 'I–IV, two bars each' },
    { degrees: [0, 5, 3, 4], barsPerChord: 1, notes: 4, colour: 'simple', weight: 3, note: 'I–vi–IV–V' },
    { degrees: [1, 4, 0, 0], barsPerChord: 1, notes: 4, colour: 'simple', weight: 2, note: 'ii–V–I' },
    { degrees: [3, 2, 1, 0], barsPerChord: 1, notes: 5, colour: 'rich', weight: 1, note: 'IV–iii–ii–I with ninths' },
  ],
  // House plays longer: three and a half to five minutes.
  track: [210, 300],
  sections: {
    intro: { bars: [2, 4], intent: { energy: [0.4, 0.5] }, roles: ['chords', 'hook'], kind: 'intro' },
    groove: { bars: [8, 16], intent: { energy: [0.6, 0.65] }, roles: ['drums', 'bass', 'chords', 'hook', 'texture'] },
    build: { bars: [4], intent: { energy: [0.6, 0.75], tension: [0.3, 0.9] }, roles: ['drums', 'chords', 'texture'], kind: 'build' },
    drop: { bars: [8, 16], intent: { energy: [0.9, 0.9], tension: [0.4, 0.4] }, roles: ['drums', 'bass', 'chords', 'hook', 'texture'], kind: 'drop' },
    break: { bars: [4, 8], intent: { energy: [0.35, 0.4] }, roles: ['chords', 'texture'], kind: 'break' },
    outro: { bars: [4, 8], intent: { energy: [0.5, 0.35] }, roles: ['drums', 'bass'] },
  },
  forms: [['intro', 'groove', 'build', 'drop', 'break', 'drop', 'outro']],
  grammar: { kick: 'houseKick', snare: 'backbeat', hats: 'houseHats' },
  playing: { bass: 'octave', chords: 'offbeat', perc: 'house' },
  palette: { accent: 'strings', drums: 'synth', perc: 'synth', chords: 'piano', hook: 'vibes', bass: 'synth', warm: false, pump: true },
  intent: { mood: 0.8, order: 1 },
};
