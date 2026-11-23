import type { Family } from './types.ts';

export const houseSections: Family['sections'] = {
  // The intro is a catch: chords and a taste of the hook straight away (the author: "if it's dull you give up").
  intro: { bars: [2, 4], intent: { energy: [0.35, 0.45], tension: [0.2, 0.3] }, roles: ['chords', 'hook'], kind: 'intro' },
  groove: { bars: [8, 16], intent: { energy: [0.55, 0.6] }, roles: ['drums', 'bass', 'chords', 'hook', 'texture'] },
  build: { bars: [4, 8], intent: { energy: [0.55, 0.75], tension: [0.3, 0.95] }, roles: ['drums', 'chords', 'texture'], kind: 'build' },
  drop: { bars: [8, 16], intent: { energy: [0.9, 0.9], tension: [0.4, 0.4] }, roles: ['drums', 'bass', 'chords', 'hook', 'texture'], kind: 'drop' },
  break: { bars: [4, 8], intent: { energy: [0.3, 0.35], tension: [0.35, 0.5] }, roles: ['chords', 'texture'], kind: 'break' },
  outro: { bars: [4, 8], intent: { energy: [0.45, 0.3] }, roles: ['drums', 'bass'] },
};

export const EURO_HOUSE: Family = {
  id: 'euro-house',
  name: 'Euro house',
  group: 'Dance',
  description: 'Minor-key melancholy over a dance beat: piano stabs, deep bass, synthesised drums and percussion',
  tempo: [118, 126],
  swing: [0.04, 0.1],
  modes: ['dorian', 'aeolian', 'phrygian'],
  tonics: [9, 4, 2, 7, 0], // A, E, D, G, C minor
  progressions: [
    { degrees: [0, 5, 2, 6], barsPerChord: 1, notes: 4, colour: 'simple', weight: 4, note: 'i–VI–III–VII: the proof loop' },
    { degrees: [0, 6, 5, 6], barsPerChord: 1, notes: 4, colour: 'simple', weight: 3, note: 'i–VII–VI–VII' },
    { degrees: [5, 6, 0, 0], barsPerChord: 1, notes: 4, colour: 'simple', weight: 2, note: 'VI–VII–i' },
    { degrees: [0, 3, 5, 4], barsPerChord: 1, notes: 4, colour: 'simple', weight: 2, note: 'i–iv–VI–v' },
    { degrees: [0, 3, 5, 4], barsPerChord: 1, notes: 5, colour: 'rich', weight: 1, note: 'the same with ninths' },
  ],
  // House plays longer: three and a half to five minutes.
  track: [210, 300],
  sections: houseSections,
  forms: [
    ['intro', 'groove', 'build', 'drop', 'break', 'drop'],
    ['intro', 'groove', 'build', 'drop'],
  ],
  grammar: { kick: 'houseKick', snare: 'backbeat', hats: 'houseHats' },
  playing: { bass: 'offbeat', chords: 'stabs', perc: 'house' },
  palette: { accent: 'brass', drums: 'synth', perc: 'synth', chords: 'piano', hook: 'pluck', bass: 'synth', warm: false, pump: true },
  intent: { mood: 0.35, order: 1 },
};

export const DEEP_HOUSE: Family = {
  id: 'deep-house',
  name: 'Deep house',
  group: 'Dance',
  description: 'Warm and patient: minor sevenths and ninths, two-chord vamps, swung hats, a soft pad',
  tempo: [118, 124],
  swing: [0.06, 0.14],
  modes: ['dorian', 'aeolian'],
  tonics: [5, 0, 7, 2], // F, C, G, D
  progressions: [
    { degrees: [0, 3], barsPerChord: 2, notes: 4, colour: 'simple', weight: 3, note: 'i7–IV7 in dorian: the deep-house vamp' },
    { degrees: [0, 6], barsPerChord: 2, notes: 4, colour: 'simple', weight: 2, note: 'i7–VII' },
    { degrees: [0, 3], barsPerChord: 2, notes: 5, colour: 'rich', weight: 2, note: 'the vamp with ninths' },
    { degrees: [3, 2, 1, 0], barsPerChord: 1, notes: 5, colour: 'rich', weight: 1, note: 'a falling Prinner-like line' },
  ],
  // House plays longer: three and a half to five minutes.
  track: [210, 300],
  sections: houseSections,
  forms: [['intro', 'groove', 'build', 'drop', 'break', 'drop']],
  grammar: { kick: 'houseKick', snare: 'backbeat', hats: 'houseHats' },
  playing: { bass: 'offbeat', chords: 'stabs', perc: 'house' },
  palette: { accent: 'strings', drums: 'synth', perc: 'synth', chords: 'piano', hook: 'pluck', bass: 'synth', warm: false, pump: true },
  intent: { mood: 0.4, order: 1, density: 0.45 },
};
