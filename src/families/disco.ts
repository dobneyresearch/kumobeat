// Disco and Euro-disco pop (19–20 Nov, the author: "Abba. Disco."): styles in the spirit of the sounds, not anyone's
// songs. Disco grew out of soul: four on the floor with open hats on the off-beats, the octave bass, a 16th-note
// guitar scratch, strings sweeping and punching. The Swedish pop of the late 70s put that under a pumping piano and
// stacked backing harmonies, minor-tinged verses lifting into big major choruses.

import type { Family } from './types.ts';

export const DISCO: Family = {
  id: 'disco',
  name: 'Disco',
  group: 'Dance',
  description:
    'The late-70s dance floor: four on the floor with open hats on every off-beat, the octave bass, a 16th-note guitar scratch, strings sweeping in the answers and punching the hits, backing singers on the chorus',
  tempo: [116, 128],
  swing: [0.02, 0.06],
  modes: ['dorian', 'aeolian', 'ionian'],
  tonics: [9, 2, 4, 7, 0], // A, D, E, G, C
  progressions: [
    { degrees: [0, 3], barsPerChord: 2, notes: 4, colour: 'simple', weight: 4, note: 'i7–IV7 in dorian: the disco vamp' },
    { degrees: [0, 6, 5, 6], barsPerChord: 1, notes: 4, colour: 'simple', weight: 3, note: 'i7–VII–VI–VII' },
    { degrees: [0, 5, 1, 4], barsPerChord: 1, notes: 4, colour: 'simple', weight: 2, note: 'I–vi–ii–V (in a major key)' },
    { degrees: [0, 3], barsPerChord: 2, notes: 5, colour: 'rich', weight: 1, note: 'the vamp with ninths' },
  ],
  richness: 0.2,
  scat: 0.2,
  silence: 0.3,
  sections: {
    intro: { bars: [2, 4], intent: { energy: [0.55, 0.6] }, roles: ['drums', 'bass', 'hook'], kind: 'intro' },
    verse: { bars: [8], intent: { energy: [0.65, 0.7], density: [0.55, 0.6] }, roles: ['drums', 'bass', 'chords', 'hook'] },
    chorus: { bars: [8], intent: { energy: [0.85, 0.85], density: [0.7, 0.7] }, roles: ['drums', 'bass', 'chords', 'hook', 'texture'], kind: 'drop' },
    break: { bars: [4, 8], intent: { energy: [0.55, 0.6] }, roles: ['drums', 'bass'], kind: 'break' },
    outro: { bars: [4, 8], intent: { energy: [0.8, 0.6] }, roles: ['drums', 'bass', 'chords', 'hook'] },
  },
  forms: [
    ['intro', 'verse', 'chorus', 'verse', 'chorus', 'break', 'chorus', 'outro'],
    ['intro', 'chorus', 'verse', 'chorus', 'break', 'chorus', 'chorus', 'outro'],
  ],
  grammar: { kick: 'houseKick', snare: 'backbeat', hats: 'rockHats' },
  groove: 'disco',
  playing: { bass: 'octave', chords: 'scratch', perc: 'house' },
  // Strings under everything and the group answering (what made Motown, 20 Nov); the drums stay forward to dance to.
  respond: true,
  oohs: 'chorus',
  palette: {
    accent: 'strings', padUnder: true, drums: 'recorded', perc: 'recorded', chords: 'guitar', amp: 'clean', hook: 'voice', bass: 'electric', bassBody: 0.5, warm: true, pump: false, mix: 'house',
    // The tune a little lower against the band, the bass up (checked after Euro-disco pop's, 20 Nov).
    // More bass, the tune lower and the group nearer it, as Motown's balance (20 Nov).
    hookTrim: -3,
    levels: { bass: 3, pad: 3, backing: 5 },
  },
  intent: { mood: 0.6, order: 1, warmth: 0.55 },
};

export const EURO_DISCO: Family = {
  id: 'euro-disco',
  name: 'Euro-disco pop',
  group: 'Pop & global',
  description:
    'Late-70s Swedish pop: a pumping piano in straight 8ths, a melodic bass, a disco beat, strings on the accents, backing singers stacked in three-part harmony, and verses in the minor that lift into a major chorus',
  tempo: [100, 124],
  swing: [0, 0.04],
  // The chorus in the major; the verses in its relative minor (the minor verse lifting into a major chorus, the
  // author, 20 Nov: "the major and minor mix").
  modes: ['ionian'],
  tonics: [0, 5, 7, 2, 10], // C, F, G, D, B♭
  progressions: [
    { degrees: [0, 4, 5, 3], barsPerChord: 1, notes: 3, colour: 'simple', weight: 4, note: 'I–V–vi–IV' },
    { degrees: [0, 3, 4, 4], barsPerChord: 1, notes: 3, colour: 'simple', weight: 3, note: 'I–IV–V' },
    { degrees: [0, 5, 3, 4], barsPerChord: 1, notes: 3, colour: 'simple', weight: 3, note: 'I–vi–IV–V' },
    { degrees: [0, 2, 3, 4], barsPerChord: 1, notes: 4, colour: 'rich', weight: 1, note: 'I–iii–IV–V with sevenths' },
  ],
  verseProgressions: [
    { degrees: [5, 3, 4, 5], barsPerChord: 1, notes: 3, colour: 'simple', weight: 4, note: 'vi–IV–V–vi: the minor verse' },
    { degrees: [5, 2, 3, 4], barsPerChord: 1, notes: 3, colour: 'simple', weight: 3, note: 'vi–iii–IV–V' },
    { degrees: [5, 1, 4, 5], barsPerChord: 1, notes: 3, colour: 'simple', weight: 2, note: 'vi–ii–V–vi' },
  ],
  richness: 0.25,
  silence: 0.4,
  sections: {
    intro: { bars: [2, 4], intent: { energy: [0.5, 0.6] }, roles: ['drums', 'chords', 'hook'], kind: 'intro' },
    verse: { bars: [8], intent: { energy: [0.55, 0.6], density: [0.5, 0.5] }, roles: ['drums', 'bass', 'chords', 'hook'], harmony: 'verse' },
    pre: { bars: [4], intent: { energy: [0.6, 0.75], tension: [0.4, 0.85] }, roles: ['drums', 'bass', 'chords', 'texture'], kind: 'build' },
    chorus: { bars: [8], intent: { energy: [0.85, 0.85], density: [0.7, 0.7] }, roles: ['drums', 'bass', 'chords', 'hook', 'texture'], kind: 'drop' },
    middle: { bars: [8], intent: { energy: [0.55, 0.65] }, roles: ['drums', 'bass', 'chords', 'texture'], harmony: 'bridge' },
    outro: { bars: [4], intent: { energy: [0.75, 0.5] }, roles: ['drums', 'bass', 'chords', 'hook'] },
  },
  forms: [
    ['intro', 'verse', 'pre', 'chorus', 'verse', 'pre', 'chorus', 'middle', 'chorus', 'outro'],
    ['intro', 'verse', 'chorus', 'verse', 'chorus', 'chorus', 'outro'],
  ],
  grammar: { kick: 'houseKick', snare: 'backbeat', hats: 'rockHats' },
  groove: 'disco',
  playing: { bass: 'motown', chords: 'pulse', perc: 'none' },
  // Strings under everything, the group answering the lead, some tunes with room for it, the harmony in front of the
  // rhythm (what made Motown, 20 Nov).
  respond: true,
  oohs: 'chorus',
  rhythms: 'mixed',
  palette: {
    accent: 'strings', stacked: true, padUnder: true, drums: 'recorded', perc: 'none', chords: 'piano', hook: 'voice', bass: 'electric', bassBody: 0.6, warm: false, pump: false, mix: 'house',
    // The beat at full strength and more bass under it, the tune sitting lower against the band (the author, 20
    // Nov: "needs more bass and better balance… the lead is too strong over the beat").
    // More bass again, the tune lower still and the group nearer it, as Motown's balance (20 Nov).
    hookTrim: -4,
    levels: { bass: 4, keys: -1.5, pad: 2, backing: 5, accents: 1 },
  },
  intent: { mood: 0.55, order: 1 },
};
