import type { Family } from './types.ts';

const hiphopSections: Family['sections'] = {
  intro: { bars: [2, 4], intent: { energy: [0.3, 0.35] }, roles: ['chords', 'hook'], kind: 'intro' },
  verse: { bars: [8, 16], intent: { energy: [0.55, 0.6], density: [0.45, 0.5] }, roles: ['drums', 'bass', 'chords'] },
  hook: { bars: [8], intent: { energy: [0.7, 0.7], density: [0.6, 0.6] }, roles: ['drums', 'bass', 'chords', 'hook'] },
  break: { bars: [4], intent: { energy: [0.35, 0.4] }, roles: ['chords', 'hook'], kind: 'break' },
  outro: { bars: [4], intent: { energy: [0.45, 0.25] }, roles: ['chords', 'drums'] },
};

export const BOOM_BAP: Family = {
  id: 'boom-bap',
  name: 'Boom-bap',
  group: 'Hip-hop',
  description: 'Heavy swing, a dusty upright piano, a recorded kit, a low bass and a soft vibraphone hook',
  tempo: [84, 96],
  swing: [0.14, 0.24],
  modes: ['dorian', 'aeolian'],
  tonics: [9, 2, 4, 7], // A, D, E, G
  progressions: [
    { degrees: [0, 5, 2, 6], barsPerChord: 2, notes: 4, colour: 'simple', weight: 3, note: 'i–VI–III–VII, two bars each: the proof loop' },
    { degrees: [0, 3], barsPerChord: 2, notes: 4, colour: 'simple', weight: 3, note: 'i–iv: a classic sampled-loop pair' },
    { degrees: [1, 4, 0, 0], barsPerChord: 1, notes: 4, colour: 'rich', weight: 1, note: 'iiø–v–i' },
  ],
  silence: 0.4,
  sections: hiphopSections,
  forms: [['intro', 'verse', 'hook', 'verse', 'hook', 'outro']],
  grammar: { kick: 'boombapKick', snare: 'boombapSnare', hats: 'houseHats' },
  playing: { bass: 'locked', chords: 'held', perc: 'none' },
  palette: { accent: 'horns', drums: 'recorded', perc: 'none', chords: 'upright', hook: 'vibes', bass: 'synth', warm: true, pump: false },
  intent: { mood: 0.4, order: 1 },
};

export const LO_FI: Family = {
  id: 'lo-fi',
  name: 'Lo-fi hip-hop',
  group: 'Mellow',
  description: 'Lazy, warm and bright-sad: major sevenths, an upright piano, a kalimba hook, tape and dust',
  tempo: [70, 88],
  swing: [0.16, 0.26],
  modes: ['ionian', 'mixolydian', 'dorian'],
  tonics: [5, 0, 7, 10], // F, C, G, Bb
  progressions: [
    { degrees: [3, 2, 1, 0], barsPerChord: 1, notes: 4, colour: 'simple', weight: 3, note: 'IV–iii–ii–I: a falling Prinner-like line' },
    { degrees: [1, 4, 0, 5], barsPerChord: 1, notes: 4, colour: 'simple', weight: 3, note: 'ii7–V7–Imaj7–vi7' },
    { degrees: [0, 3], barsPerChord: 2, notes: 5, colour: 'rich', weight: 1, note: 'Imaj9–IVmaj9' },
  ],
  sections: hiphopSections,
  forms: [['intro', 'verse', 'hook', 'verse', 'hook', 'outro']],
  grammar: { kick: 'boombapKick', snare: 'boombapSnare', hats: 'houseHats' },
  playing: { bass: 'locked', chords: 'held', perc: 'none' },
  palette: { accent: 'vibes', drums: 'recorded', perc: 'none', chords: 'upright', hook: 'kalimba', bass: 'synth', warm: true, pump: false, levels: { kick: -1.5 } },
  intent: { mood: 0.8, order: 1, energy: 0.4 },
};
