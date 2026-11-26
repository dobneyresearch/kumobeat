// UK garage, liquid drum and bass, trap, amapiano and reggaeton: added on 18 November 2026 for more styles and
// rhythms ("starting to feel like it needs more styles and rhythms"). Each brings a groove of its own: the
// two-step's skip, a breakbeat, half time with hi-hat rolls, the log drum and shaker, the dembow's 3+3+2.

import { VERSE } from './verse.ts';
import type { Family } from './types.ts';

export const UK_GARAGE: Family = {
  id: 'uk-garage',
  name: 'UK garage',
  group: 'Dance',
  description: 'The two-step: a skipping kick, heavy shuffle, rimshots, minor sevenths on piano and a bouncing bass riff',
  tempo: [130, 136],
  swing: [0.18, 0.28],
  modes: ['dorian', 'aeolian'],
  tonics: [5, 7, 9, 0, 2], // F, G, A, C, D
  progressions: [
    { degrees: [0, 3], barsPerChord: 2, notes: 4, colour: 'simple', weight: 4, note: 'i7–iv7, two bars each' },
    { degrees: [0, 6], barsPerChord: 2, notes: 4, colour: 'simple', weight: 3, note: 'i7–VII' },
    { degrees: [0, [5, 'aeolian'], 6, 0], barsPerChord: 1, notes: 4, colour: 'simple', weight: 2, note: 'i–VI–VII–i' },
    { degrees: [0, 3, 6, 2], barsPerChord: 1, notes: 5, colour: 'rich', weight: 1, note: 'with ninths' },
  ],
  sections: {
    intro: { bars: [2, 4], intent: { energy: [0.4, 0.5] }, roles: ['drums', 'chords', 'hook'], kind: 'intro' },
    groove: { bars: [8], intent: { energy: [0.6, 0.65], density: [0.5, 0.55] }, roles: ['drums', 'bass', 'chords', 'hook'] },
    build: { bars: [4], intent: { energy: [0.6, 0.75], tension: [0.3, 0.9] }, roles: ['drums', 'chords', 'texture'], kind: 'build' },
    drop: { bars: [8, 16], intent: { energy: [0.85, 0.9], density: [0.7, 0.7] }, roles: ['drums', 'bass', 'chords', 'hook'], kind: 'drop' },
    break: { bars: [4], intent: { energy: [0.35, 0.4] }, roles: ['chords', 'hook'], kind: 'break' },
    outro: { bars: [4, 8], intent: { energy: [0.5, 0.35] }, roles: ['drums', 'bass'] },
  },
  forms: [
    ['intro', 'groove', 'build', 'drop', 'break', 'drop', 'outro'],
    ['intro', 'groove', 'drop', 'groove', 'build', 'drop', 'outro'],
  ],
  grammar: { kick: 'garageKick', snare: 'garageSnare', hats: 'garageHats' },
  groove: 'garage',
  playing: { bass: 'garage', chords: 'stabs', perc: 'none' },
  palette: { accent: 'strings', drums: 'synth', perc: 'recorded', chords: 'piano', hook: 'pluck', bass: 'synth', warm: false, pump: true },
  intent: { mood: 0.45, order: 1, density: 0.55 },
};

export const LIQUID_DNB: Family = {
  id: 'liquid-dnb',
  name: 'Drum & bass',
  group: 'Dance',
  description: 'Liquid drum and bass: a fast recorded breakbeat with ghost notes and ride, a slow deep sub, lush piano chords and a vibraphone tune',
  tempo: [170, 176],
  swing: [0.02, 0.08],
  modes: ['dorian', 'aeolian'],
  tonics: [5, 2, 7, 9, 0], // F, D, G, A, C
  progressions: [
    { degrees: [0, 5, 2, 6], barsPerChord: 2, notes: 4, colour: 'simple', weight: 4, note: 'i–VI–III–VII, two bars each' },
    { degrees: [0, 3], barsPerChord: 4, notes: 4, colour: 'simple', weight: 3, note: 'i7–iv7, four bars each' },
    { degrees: [5, 6, 0, 0], barsPerChord: 2, notes: 4, colour: 'simple', weight: 2, note: 'VI–VII–i' },
    { degrees: [0, 3, 6, 2], barsPerChord: 2, notes: 5, colour: 'rich', weight: 1, note: 'with ninths' },
  ],
  sections: {
    intro: { bars: [4, 8], intent: { energy: [0.3, 0.45] }, roles: ['chords', 'hook', 'texture'], kind: 'intro' },
    groove: { bars: [8], intent: { energy: [0.6, 0.65], density: [0.5, 0.55] }, roles: ['drums', 'bass', 'chords', 'hook'] },
    build: { bars: [4], intent: { energy: [0.6, 0.8], tension: [0.3, 0.95] }, roles: ['drums', 'chords', 'texture'], kind: 'build' },
    drop: { bars: [16], intent: { energy: [0.9, 0.9], density: [0.7, 0.7] }, roles: ['drums', 'bass', 'chords', 'hook'], kind: 'drop' },
    break: { bars: [8], intent: { energy: [0.3, 0.35] }, roles: ['chords', 'hook', 'texture'], kind: 'break' },
    outro: { bars: [8], intent: { energy: [0.5, 0.35] }, roles: ['drums', 'bass', 'chords'] },
  },
  forms: [['intro', 'groove', 'build', 'drop', 'break', 'build', 'drop', 'outro']],
  grammar: { kick: 'breakKick', snare: 'breakSnare', hats: 'breakHats' },
  groove: 'breakbeat',
  playing: { bass: 'sub', chords: 'held', perc: 'none' },
  palette: { accent: 'strings', drums: 'recorded', perc: 'recorded', chords: 'piano', hook: 'vibes', bass: 'synth', warm: false, pump: true },
  intent: { mood: 0.55, order: 1 },
};

export const TRAP: Family = {
  id: 'trap',
  name: 'Trap',
  group: 'Hip-hop',
  description: 'Half time: a clap on beat 3, rolling hi-hats, sparse kicks under a long 808, dark pads and a piano tune',
  tempo: [132, 150],
  swing: [0, 0.04],
  modes: ['aeolian', 'phrygian'],
  tonics: [1, 2, 5, 7, 9], // C♯, D, F, G, A
  progressions: [
    { degrees: [0, 5], barsPerChord: 2, notes: 3, colour: 'simple', weight: 4, note: 'i–VI, two bars each' },
    { degrees: [0, 6, 5, 6], barsPerChord: 1, notes: 3, colour: 'simple', weight: 3, note: 'i–VII–VI–VII' },
    { degrees: [0, 3, 5, 4], barsPerChord: 1, notes: 3, colour: 'simple', weight: 2, note: 'i–iv–VI–v' },
    { degrees: [0, [4, 'harmonicMinor']], barsPerChord: 2, notes: 4, colour: 'rich', weight: 1, note: 'i–V, the dark pull home' },
  ],
  sections: {
    intro: { bars: [2, 4], intent: { energy: [0.3, 0.4] }, roles: ['chords', 'hook'], kind: 'intro' },
    verse: { bars: [8], intent: { energy: [0.55, 0.6], density: [0.45, 0.5] }, roles: ['drums', 'bass', 'chords'] },
    hook: { bars: [8], intent: { energy: [0.75, 0.75], density: [0.65, 0.65] }, roles: ['drums', 'bass', 'chords', 'hook'] },
    break: { bars: [4], intent: { energy: [0.35, 0.4] }, roles: ['chords', 'hook'], kind: 'break' },
    outro: { bars: [4], intent: { energy: [0.45, 0.3] }, roles: ['chords', 'bass'] },
  },
  forms: [
    ['intro', 'hook', 'verse', 'hook', 'verse', 'hook', 'outro'],
    ['intro', 'verse', 'hook', 'verse', 'hook', 'outro'],
  ],
  grammar: { kick: 'trapKick', snare: 'trapSnare', hats: 'trapHats' },
  groove: 'trap',
  playing: { bass: '808', chords: 'pad', perc: 'none' },
  palette: { accent: 'strings', drums: 'synth', perc: 'recorded', chords: 'pad', hook: 'piano', bass: '808', warm: false, pump: false, mix: 'house' },
  intent: { mood: 0.25, order: 1 },
};

export const AMAPIANO: Family = {
  id: 'amapiano',
  name: 'Amapiano',
  group: 'Pop & global',
  description: 'From South Africa: the log drum’s growling tune, a shaker running through, woodblocks, jazzy piano chords and a slow, rolling groove',
  tempo: [110, 115],
  swing: [0.05, 0.12],
  modes: ['ionian', 'dorian', 'aeolian'],
  tonics: [2, 5, 7, 9, 0], // D, F, G, A, C
  progressions: [
    { degrees: [0, 3], barsPerChord: 2, notes: 4, colour: 'simple', weight: 4, note: 'I–IV with sevenths, two bars each' },
    { degrees: [1, 4, 0, 5], barsPerChord: 1, notes: 4, colour: 'simple', weight: 3, note: 'ii–V–I–vi' },
    { degrees: [5, 3, 0, 4], barsPerChord: 1, notes: 4, colour: 'simple', weight: 2, note: 'vi–IV–I–V' },
    { degrees: [0, 3, 2, 1], barsPerChord: 1, notes: 5, colour: 'rich', weight: 1, note: 'with ninths' },
  ],
  sections: {
    intro: { bars: [4], intent: { energy: [0.35, 0.45] }, roles: ['drums', 'chords', 'hook'], kind: 'intro' },
    groove: { bars: [8, 16], intent: { energy: [0.55, 0.6] }, roles: ['drums', 'bass', 'chords', 'hook'] },
    build: { bars: [4], intent: { energy: [0.55, 0.7], tension: [0.3, 0.85] }, roles: ['drums', 'chords', 'texture'], kind: 'build' },
    drop: { bars: [8, 16], intent: { energy: [0.8, 0.85], density: [0.65, 0.65] }, roles: ['drums', 'bass', 'chords', 'hook'], kind: 'drop' },
    break: { bars: [4, 8], intent: { energy: [0.35, 0.4] }, roles: ['drums', 'chords', 'hook'], kind: 'break' },
    outro: { bars: [4, 8], intent: { energy: [0.5, 0.35] }, roles: ['drums', 'bass', 'chords'] },
  },
  forms: [
    ['intro', 'groove', 'build', 'drop', 'break', 'drop', 'outro'],
    ['intro', 'groove', 'drop', 'break', 'groove', 'drop', 'outro'],
  ],
  grammar: { kick: 'amapianoKick', snare: 'amapianoSnare', hats: 'amapianoHats' },
  groove: 'amapiano',
  playing: { bass: 'log', chords: 'stabs', perc: 'none' },
  palette: { accent: 'piano', drums: 'synth', perc: 'recorded', chords: 'piano', hook: 'vibes', bass: 'log', warm: false, pump: false, mix: 'house' },
  intent: { mood: 0.6, order: 1, density: 0.5 },
};

export const REGGAETON: Family = {
  id: 'reggaeton',
  // The verse: its own tune in some pieces, another mode in fewer (26 Nov).
  ownVerse: VERSE,
  name: 'Reggaeton',
  group: 'Pop & global',
  description: 'The dembow: boom-ch-boom-chick, a 3+3+2 strum on piano, a bass on the same lilt, and a marimba tune',
  // Faster (the author, 22 Nov: "Reggaeton (at least for Spain) should be faster"): today's Spanish reggaeton and
  // urbano sit around 95-105, the dembow driving.
  // Then about 120 (25 Nov, the author: "more pop-y"): Latin pop's dance floor rather than urbano's.
  tempo: [117, 123],
  swing: [0, 0.05],
  modes: ['aeolian', 'dorian'],
  tonics: [9, 4, 2, 11, 7], // A, E, D, B, G
  progressions: [
    { degrees: [0, 5, 2, 6], barsPerChord: 1, notes: 3, colour: 'simple', weight: 4, note: 'i–VI–III–VII' },
    { degrees: [0, 6, 5, 6], barsPerChord: 1, notes: 3, colour: 'simple', weight: 3, note: 'i–VII–VI–VII' },
    { degrees: [5, 3, 0, 6], barsPerChord: 1, notes: 3, colour: 'simple', weight: 2, note: 'VI–iv–i–VII' },
    { degrees: [0, 5, 2, [4, 'harmonicMinor']], barsPerChord: 1, notes: 4, colour: 'rich', weight: 1, note: 'i–VI–III–V' },
  ],
  sections: {
    intro: { bars: [2, 4], intent: { energy: [0.35, 0.45] }, roles: ['chords', 'hook'], kind: 'intro' },
    verse: { bars: [8], intent: { energy: [0.55, 0.6], density: [0.45, 0.5] }, roles: ['drums', 'bass', 'chords', 'hook'] },
    pre: { bars: [4], intent: { energy: [0.55, 0.7], tension: [0.35, 0.85] }, roles: ['drums', 'chords', 'texture'], kind: 'build' },
    chorus: { bars: [8], intent: { energy: [0.85, 0.85], density: [0.7, 0.7] }, roles: ['drums', 'bass', 'chords', 'hook'], kind: 'drop' },
    break: { bars: [4], intent: { energy: [0.3, 0.35] }, roles: ['chords', 'hook'], kind: 'break' },
    outro: { bars: [4], intent: { energy: [0.45, 0.3] }, roles: ['drums', 'bass', 'chords'] },
  },
  forms: [
    ['intro', 'verse', 'pre', 'chorus', 'verse', 'pre', 'chorus', 'break', 'chorus', 'outro'],
    ['intro', 'chorus', 'verse', 'pre', 'chorus', 'outro'],
  ],
  grammar: { kick: 'dembowKick', snare: 'dembowSnare', hats: 'dembowHats' },
  groove: 'dembow',
  playing: { bass: 'tresillo', chords: 'tresillo', perc: 'none' },
  palette: { vibraslap: true, accent: 'brass', drums: 'synth', perc: 'recorded', chords: 'piano', hook: 'marimba', bass: 'synth', warm: false, pump: false, mix: 'house' },
  intent: { mood: 0.4, order: 1 },
};
