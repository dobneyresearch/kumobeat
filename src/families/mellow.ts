// Bossa nova, café jazz and ska: added on 18 November 2026. The author likes "mellow and bossa nova and what would
// be known as café music"; ska "would be cool". Bossa and café jazz bring swung eighths and a walking bass; ska its
// off-beat skank. All three use the recorded kit.

import { VERSE } from './verse.ts';
import type { Family } from './types.ts';

const songSections: Family['sections'] = {
  intro: { bars: [2, 4], intent: { energy: [0.3, 0.35] }, roles: ['chords', 'hook'], kind: 'intro' },
  verse: { bars: [8], intent: { energy: [0.45, 0.5], density: [0.4, 0.45] }, roles: ['drums', 'bass', 'chords', 'hook'] },
  hook: { bars: [8], intent: { energy: [0.6, 0.6], density: [0.55, 0.55] }, roles: ['drums', 'bass', 'chords', 'hook'] },
  break: { bars: [4], intent: { energy: [0.3, 0.35] }, roles: ['chords', 'hook'], kind: 'break' },
  outro: { bars: [4], intent: { energy: [0.4, 0.25] }, roles: ['chords', 'bass', 'hook'] },
};

export const BOSSA_NOVA: Family = {
  id: 'bossa-nova',
  // The verse: its own tune in some pieces, another mode in fewer (26 Nov).
  ownVerse: VERSE,
  name: 'Bossa nova',
  group: 'Mellow',
  description: 'Rio in the early sixties: the clave on a side stick, a soft surdo kick, a bass that anticipates the beat, gentle piano comping and a flute tune over major sevenths',
  tempo: [112, 126], // Slowed 19 Nov: the author found some styles a bit rushed.
  swing: [0, 0.04],
  modes: ['ionian', 'dorian', 'aeolian'],
  tonics: [0, 5, 7, 2, 10], // C, F, G, D, B♭
  progressions: [
    { degrees: [0, [1, 'lydian'], 1, 4], barsPerChord: 2, notes: 4, colour: 'simple', weight: 4, note: 'Imaj7–II7–ii7–V7: the shape of the most famous bossa of all' },
    { degrees: [1, 4, 0, 0], barsPerChord: 1, notes: 4, colour: 'simple', weight: 3, note: 'ii–V–I' },
    { degrees: [0, 5, 1, 4], barsPerChord: 1, notes: 4, colour: 'simple', weight: 3, note: 'I–vi–ii–V' },
    { degrees: [0, 3], barsPerChord: 2, notes: 5, colour: 'rich', weight: 1, note: 'Imaj9–IVmaj9' },
    { degrees: [1, 4, 0, 0], barsPerChord: 1, notes: 5, colour: 'rich', weight: 2, note: 'ii9–V9–Imaj9' },
    { degrees: [0, [1, 'lydian'], 1, 4], barsPerChord: 2, notes: 5, colour: 'rich', weight: 2, note: 'the famous shape, with ninths' },
  ],
  richness: 0.5,
  scat: 0.45,
  silence: 0.3,
  sections: songSections,
  forms: [
    ['intro', 'verse', 'hook', 'verse', 'hook', 'break', 'hook', 'outro'],
    ['intro', 'hook', 'verse', 'hook', 'outro'],
  ],
  grammar: { kick: 'bossaKick', snare: 'bossaClave', hats: 'bossaHats' },
  groove: 'bossa',
  playing: { bass: 'bossa', chords: 'bossa', perc: 'none' },
  // A soft bed under everything (lighter than Motown's).
  // Two voices on the tune in unison, the Brazilian pop way.
  persona: { twin: true },
  palette: { accent: 'strings', padUnder: true, drums: 'recorded', perc: 'recorded', chords: 'piano', hook: 'flute', bass: 'synth', warm: false, pump: false, mix: 'boombap', levels: { pad: -2 } },
  intent: { mood: 0.65, order: 1, energy: 0.45 },
};

export const CAFE_JAZZ: Family = {
  id: 'cafe-jazz',
  // The verse: its own tune in some pieces, another mode in fewer (26 Nov).
  ownVerse: VERSE,
  name: 'Café jazz',
  group: 'Mellow',
  description: 'A small jazz group in the corner of a café: swung ride and brushes, a walking bass, piano comping on the Charleston rhythm and a tenor sax tune',
  tempo: [92, 116], // Slowed 19 Nov: the author found some styles a bit rushed.
  swing: [0.22, 0.3],
  swingOn: 'eighths',
  // Jazz: the ride and hats swing hardest; the walking bass sits a touch on top, the snare's comping behind.
  feel: { swing: { hat: 1.1, openhat: 1.1, bass: 0.75 }, push: { bass: -3, snare: 3 } },
  modes: ['ionian', 'dorian', 'aeolian'],
  tonics: [5, 10, 3, 0, 7], // F, B♭, E♭, C, G
  progressions: [
    { degrees: [1, 4, 0, 5], barsPerChord: 1, notes: 4, colour: 'simple', weight: 4, note: 'ii–V–I–vi: the jazz turnaround' },
    { degrees: [0, 5, 1, 4], barsPerChord: 1, notes: 4, colour: 'simple', weight: 3, note: 'I–vi–ii–V: rhythm changes' },
    { degrees: [3, [3, 'aeolian'], 0, 0], barsPerChord: 1, notes: 4, colour: 'simple', weight: 2, note: 'IV–iv–I: the wistful minor four' },
    { degrees: [2, 5, 1, 4], barsPerChord: 1, notes: 5, colour: 'rich', weight: 1, note: 'iii–vi–ii–V with ninths' },
    { degrees: [1, 4, 0, 5], barsPerChord: 1, notes: 5, colour: 'rich', weight: 3, note: 'ii9–V9–Imaj9–vi9: the turnaround, richer' },
    { degrees: [0, 5, 1, 4], barsPerChord: 1, notes: 5, colour: 'rich', weight: 2, note: 'rhythm changes with ninths' },
  ],
  richness: 0.6,
  scat: 0.6,
  silence: 0.4,
  sections: songSections,
  forms: [
    ['intro', 'verse', 'hook', 'verse', 'hook', 'break', 'hook', 'outro'],
    ['intro', 'hook', 'verse', 'hook', 'outro'],
  ],
  grammar: { kick: 'jazzKick', snare: 'jazzSnare', hats: 'jazzRide' },
  groove: 'jazz',
  playing: { bass: 'walking', chords: 'comp', perc: 'none' },
  // A soft bed under everything (lighter than Motown's).
  palette: { accent: 'horns', padUnder: true, drums: 'recorded', perc: 'none', chords: 'piano', hook: 'sax', bass: 'synth', warm: true, pump: false, mix: 'boombap', levels: { pad: -2, accents: 2.5, backing: 2 } },
  intent: { mood: 0.6, order: 1, energy: 0.45 },
};

export const SKA: Family = {
  id: 'ska',
  // The verse: its own tune in some pieces, another mode in fewer (26 Nov).
  ownVerse: VERSE,
  name: 'Ska',
  group: 'Pop & global',
  description: 'Jamaica, 1964, by way of 2 Tone: the skank on every off-beat, a walking bass, kick on 1 and 3, rimshots on 2 and 4, a trumpet and trombone on the tune, bright and bouncing',
  tempo: [118, 136], // Slowed 19 Nov ("a bit rushed"); quicker again 23 Nov ("can be increased in tempo").
  // The shuffle (19 Nov, the author: ska "has more than just the backbeat… the whole sound swing or jump"): the hats
  // and the skank swing hardest, the bass and kick least; the skank chops sit on top of the beat, the rimshot and the
  // bass lay back, which is the jump.
  swing: [0.16, 0.24],
  swingOn: 'eighths',
  feel: {
    // The tune swings with the skank and sits on top of the beat with it (it took less swing, and floated).
    swing: { hat: 1.25, openhat: 1.25, chords: 1.1, hook: 1.1, accents: 1.1, backing: 1, bass: 0.6, kick: 0.4 },
    push: { chords: -8, hook: -5, accents: -6, hat: -3, snare: 6, bass: 4 },
  },
  modes: ['ionian', 'mixolydian', 'dorian'],
  tonics: [10, 5, 0, 7, 2], // B♭, F, C, G, D
  progressions: [
    { degrees: [0, 3, 4, 3], barsPerChord: 1, notes: 3, colour: 'simple', weight: 4, note: 'I–IV–V–IV' },
    { degrees: [0, 5, 3, 4], barsPerChord: 1, notes: 3, colour: 'simple', weight: 3, note: 'I–vi–IV–V' },
    { degrees: [0, 4], barsPerChord: 2, notes: 3, colour: 'simple', weight: 2, note: 'I–V, two bars each' },
    { degrees: [0, 5, 1, 4], barsPerChord: 1, notes: 4, colour: 'rich', weight: 1, note: 'I–vi–ii–V with sevenths' },
  ],
  richness: 0.2,
  scat: 0.45,
  silence: 0.5,
  sections: {
    intro: { bars: [2, 4], intent: { energy: [0.45, 0.5] }, roles: ['drums', 'chords', 'hook'], kind: 'intro' },
    verse: { bars: [8], intent: { energy: [0.6, 0.65], density: [0.5, 0.5] }, roles: ['drums', 'bass', 'chords', 'hook'] },
    chorus: { bars: [8], intent: { energy: [0.85, 0.85], density: [0.65, 0.65] }, roles: ['drums', 'bass', 'chords', 'hook'], kind: 'drop' },
    break: { bars: [4], intent: { energy: [0.4, 0.45] }, roles: ['drums', 'bass'], kind: 'break' },
    outro: { bars: [4], intent: { energy: [0.5, 0.35] }, roles: ['drums', 'bass', 'chords'] },
  },
  forms: [
    ['intro', 'verse', 'chorus', 'verse', 'chorus', 'break', 'chorus', 'outro'],
    ['intro', 'chorus', 'verse', 'chorus', 'outro'],
  ],
  grammar: { kick: 'skaKick', snare: 'skaSnare', hats: 'skaHats' },
  groove: 'ska',
  playing: { bass: 'walking', chords: 'offbeat', perc: 'none' },
  palette: { voiceGrit: 0.2, vibraslap: true, accent: 'horns', drums: 'recorded', perc: 'none', chords: 'piano', hook: 'voice', bass: 'electric', warm: false, pump: false, mix: 'house' },
  intent: { mood: 0.75, order: 1 },
};
