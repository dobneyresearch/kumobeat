// Folk (20 Nov). (Pub folk, the raw Pogues-and-Dubliners sound, dropped 24 Nov: the author, "we haven't really captured
// the folk essence".) The polka
// and the reel are in two and four, so they need no new metre (jigs, in six-eight, come with it).

import type { Family } from './types.ts';

export const IRISH_JIG: Family = {
  id: 'irish-jig',
  name: 'Irish jig',
  group: 'Folk',
  description:
    'A session tune in six-eight: the fiddle or whistle running in eighths ("diddly-dee"), a guitar strumming down-up-down on each beat, a bodhrán-like drum on the two big beats, a bass on them, modal and lifting',
  meter: '6/8',
  tempo: [104, 124], // dotted quarters
  swing: [0, 0],
  modes: ['ionian', 'mixolydian', 'dorian'],
  tonics: [2, 7, 9, 4], // D, G, A, E
  progressions: [
    { degrees: [0, 4], barsPerChord: 2, notes: 3, colour: 'simple', weight: 4, note: 'I–V, two bars each' },
    { degrees: [0, 3, 0, 4], barsPerChord: 1, notes: 3, colour: 'simple', weight: 3, note: 'I–IV–I–V' },
    { degrees: [0, 6], barsPerChord: 2, notes: 3, colour: 'simple', weight: 3, note: 'i–VII (in dorian): the modal jig' },
  ],
  scat: 0,
  silence: 0.3,
  sections: {
    intro: { bars: [2, 4], intent: { energy: [0.6, 0.65] }, roles: ['chords', 'hook'], kind: 'intro' },
    a: { bars: [8], intent: { energy: [0.7, 0.75], density: [0.6, 0.6] }, roles: ['drums', 'bass', 'chords', 'hook'] },
    // The second part of the tune (a session has no crash cymbal to land a drop on).
    hook: { bars: [8], intent: { energy: [0.85, 0.85], density: [0.7, 0.7] }, roles: ['drums', 'bass', 'chords', 'hook'] },
    outro: { bars: [4], intent: { energy: [0.85, 0.6] }, roles: ['drums', 'bass', 'chords', 'hook'] },
  },
  forms: [['intro', 'a', 'hook', 'a', 'hook', 'hook', 'outro']],
  grammar: { kick: 'rockKick', snare: 'rockSnare', hats: 'rockHats' },
  playing: { bass: 'oompah', chords: 'strum', perc: 'none' },
  // The guitar back under the tune (it was too prominent, 20 Nov); grit for the fiddle's scratch and the whistle's
  // breath (an organic, rough session).
  palette: { accent: 'none', drums: 'recorded', perc: 'none', chords: 'guitar', amp: 'acoustic', hook: 'whistle', bass: 'electric', warm: false, pump: false, mix: 'boombap', levels: { keys: -4 } },
  intent: { mood: 0.65, order: 1, grit: 0.35 },
};

export const CHANSON: Family = {
  id: 'chanson',
  name: 'Musette waltz',
  group: 'Folk',
  description:
    'A Paris café waltz in three-four: the accordion carrying the tune, a bass on one and a guitar on two and three (oom-pah-pah), brushes, a minor key with the major dominant pulling home',
  meter: '3/4',
  tempo: [138, 176], // quarters
  swing: [0, 0],
  modes: ['aeolian', 'ionian'],
  tonics: [9, 2, 4, 7], // A, D, E, G
  progressions: [
    { degrees: [0, [4, 'harmonicMinor'], [4, 'harmonicMinor'], 0], barsPerChord: 1, notes: 3, colour: 'simple', weight: 4, note: 'i–V–V–i: the musette' },
    { degrees: [0, 3, [4, 'harmonicMinor'], 0], barsPerChord: 1, notes: 3, colour: 'simple', weight: 3, note: 'i–iv–V–i' },
    { degrees: [0, 5, 3, [4, 'harmonicMinor']], barsPerChord: 1, notes: 4, colour: 'simple', weight: 2, note: 'i–VI–iv–V' },
  ],
  scat: 0,
  silence: 0.3,
  sections: {
    intro: { bars: [2, 4], intent: { energy: [0.4, 0.45] }, roles: ['bass', 'chords', 'hook'], kind: 'intro' },
    verse: { bars: [8], intent: { energy: [0.5, 0.55], density: [0.45, 0.45] }, roles: ['drums', 'bass', 'chords', 'hook'] },
    refrain: { bars: [8], intent: { energy: [0.65, 0.7], density: [0.55, 0.55] }, roles: ['drums', 'bass', 'chords', 'hook'], kind: 'drop' },
    outro: { bars: [4], intent: { energy: [0.5, 0.35] }, roles: ['bass', 'chords', 'hook'] },
  },
  forms: [['intro', 'verse', 'refrain', 'verse', 'refrain', 'refrain', 'outro']],
  grammar: { kick: 'rockKick', snare: 'rockSnare', hats: 'rockHats' },
  playing: { bass: 'oompah', chords: 'strum', perc: 'none' },
  palette: { accent: 'none', drums: 'recorded', perc: 'none', chords: 'guitar', amp: 'acoustic', hook: 'accordion', bass: 'electric', warm: true, pump: false, mix: 'boombap' },
  intent: { mood: 0.35, order: 1, warmth: 0.6 },
};
