// The producers (24 Nov, the author: "Dr Dre, Nile Rodgers and Quincy Jones… in this 'producers' session", and J Dilla
// with them): a style each in the spirit of a producer's sound, never a copy of a record. Each producer's moves are
// arranged by the song's structure, never chanced (the author on the dub throws: "a produced version isn't done at
// random but with consideration").

import { houseSections } from './house.ts';
import { VERSE } from './verse.ts';
import type { Family } from './types.ts';

/**
 * Dilla swing: the drunk, behind-and-ahead feel. The hats straight, the kick swung hard and a little early, the snare
 * dragged late, the bass and the Rhodes leaning back with it: the parts disagree about where the beat is, and that's
 * the groove. Soulful ninths, a warm low bass, the loop's chords chopped and held.
 */
export const DILLA: Family = {
  id: 'dilla',
  // The verse: its own tune in some pieces, another mode in fewer (26 Nov).
  ownVerse: VERSE,
  name: 'Dilla swing',
  group: 'Hip-hop',
  description:
    'Neo-soul beats with the drunk feel: hats dead straight, the kick swung hard and early, the snare dragging late, Rhodes ninths and a warm low bass leaning back, the loop chopped from a soul record',
  tempo: [84, 94],
  swing: [0.22, 0.3],
  feel: {
    // The hats keep the grid; the kick and bass swing harder than the style; the rest takes the style's swing.
    swing: { hat: 0, kick: 1.4, bass: 1.2 },
    // The kick a touch early, the snare late (the dragging backbeat), the chords and bass behind.
    push: { kick: -8, snare: 24, clap: 24, bass: 12, chords: 14, hook: 10 },
  },
  modes: ['dorian', 'ionian', 'aeolian'],
  tonics: [5, 10, 3, 0, 7],
  progressions: [
    { degrees: [1, 4, 0, 5], barsPerChord: 1, notes: 4, colour: 'simple', weight: 4, note: 'ii–V–I–vi: the soul loop (the richness makes them ninths)' },
    { degrees: [0, 3], barsPerChord: 2, notes: 5, colour: 'rich', weight: 3, note: 'i9–iv9, two bars each' },
    { degrees: [3, 2, 1, 0], barsPerChord: 1, notes: 4, colour: 'simple', weight: 2, note: 'IV–iii–ii–I, falling' },
  ],
  richness: 0.6,
  silence: 0.4,
  sections: {
    intro: { bars: [2], intent: { energy: [0.4, 0.4] }, roles: ['chords', 'hook'], kind: 'intro' },
    verse: { bars: [8], intent: { energy: [0.55, 0.55], density: [0.5, 0.5] }, roles: ['drums', 'bass', 'chords', 'hook'] },
    hook: { bars: [8], intent: { energy: [0.65, 0.65], density: [0.6, 0.6] }, roles: ['drums', 'bass', 'chords', 'hook'], kind: 'drop' },
    outro: { bars: [4], intent: { energy: [0.5, 0.35] }, roles: ['drums', 'bass', 'chords'] },
  },
  forms: [['intro', 'hook', 'verse', 'hook', 'verse', 'hook', 'outro']],
  grammar: { kick: 'boombapKick', snare: 'boombapSnare', hats: 'houseHats' },
  playing: { bass: 'locked', chords: 'held', perc: 'none' },
  palette: { accent: 'vibes', drums: 'recorded', perc: 'none', chords: 'epiano', hook: 'vibes', bass: 'synth', warm: true, pump: false, levels: { hook: 3 } },
  intent: { mood: 0.6, order: 1, warmth: 0.7 },
};

/**
 * G-funk (in the spirit of Dr. Dre's West Coast productions): a slow, rolling funk loop, the deep synth bass sliding,
 * a hard kick and a cracking snare with a clap, 16th hats, a sparse piano riff, and the high whining synth lead
 * over the top, which comes in with the hook (the verses leave it out, so the hook lands).
 */
export const G_FUNK: Family = {
  id: 'g-funk',
  name: 'G-funk',
  group: 'Hip-hop',
  description:
    'West Coast, the early 90s: a slow rolling funk loop, a deep synth bass sliding under a hard kick and a cracking snare, 16th hats, a sparse piano riff, and a high whining synth lead that arrives with the hook',
  tempo: [88, 98],
  swing: [0.08, 0.14],
  feel: { push: { snare: 6, bass: 4 } },
  modes: ['dorian', 'mixolydian', 'aeolian'],
  tonics: [4, 7, 9, 2],
  progressions: [
    { degrees: [0, 3], barsPerChord: 2, notes: 4, colour: 'simple', weight: 4, note: 'i7–IV7, two bars each: the funk vamp' },
    { degrees: [0, 6, 5, 6], barsPerChord: 1, notes: 4, colour: 'simple', weight: 2, note: 'i–VII–VI–VII' },
    { degrees: [0, 0, 3, 4], barsPerChord: 1, notes: 4, colour: 'simple', weight: 2, note: 'i–i–iv–v' },
  ],
  richness: 0.2,
  silence: 0.35,
  sections: {
    intro: { bars: [2], intent: { energy: [0.5, 0.5] }, roles: ['drums', 'bass', 'hook'], kind: 'intro' },
    verse: { bars: [8], intent: { energy: [0.6, 0.6], density: [0.55, 0.55] }, roles: ['drums', 'bass', 'chords'] },
    hook: { bars: [8], intent: { energy: [0.75, 0.75], density: [0.65, 0.65] }, roles: ['drums', 'bass', 'chords', 'hook'], kind: 'drop' },
    outro: { bars: [4], intent: { energy: [0.6, 0.4] }, roles: ['drums', 'bass', 'hook'] },
  },
  forms: [['intro', 'hook', 'verse', 'hook', 'verse', 'hook', 'outro']],
  grammar: { kick: 'boombapKick', snare: 'rockSnare', hats: 'funkHats' },
  groove: 'funk',
  playing: { bass: 'funk', chords: 'held', perc: 'none' },
  palette: { accent: 'piano', drums: 'recorded', perc: 'none', chords: 'epiano', hook: 'whistle', bass: 'synth', warm: false, pump: false, levels: { bass: 2, kick: 1 } },
  intent: { mood: 0.5, order: 1, warmth: 0.4 },
};

/**
 * Disco funk (in the spirit of Nile Rodgers and Bernard Edwards): the guitar chucking 16ths with the chord on the
 * accents, the bass melodic and syncopated against it, ninths in dorian, strings on the chorus; and the arranged
 * breakdown: everything falls away to the bass and guitar, the drums come back, then the whole band.
 */
export const DISCO_FUNK: Family = {
  id: 'disco-funk',
  // The verse: its own tune in some pieces, another mode in fewer (26 Nov).
  ownVerse: VERSE,
  name: 'Disco funk',
  group: 'Dance',
  description:
    'Late-70s New York disco funk: a guitar chucking 16ths, a melodic bass dancing against it, ninth chords, strings on the chorus, and the breakdown where it all falls away to bass and guitar and builds back',
  tempo: [110, 120],
  swing: [0.02, 0.05],
  modes: ['dorian', 'aeolian', 'mixolydian'],
  tonics: [4, 9, 2, 7],
  progressions: [
    { degrees: [0, 3], barsPerChord: 2, notes: 4, colour: 'simple', weight: 4, note: 'i–IV, two bars each: the dorian vamp (ninths with the richness)' },
    { degrees: [0, 6, 5, 4], barsPerChord: 1, notes: 4, colour: 'simple', weight: 2, note: 'i–VII–VI–v' },
    { degrees: [1, 4], barsPerChord: 2, notes: 5, colour: 'rich', weight: 2, note: 'ii9–V13' },
  ],
  richness: 0.5,
  scat: 0.2,
  respond: true,
  oohs: 'chorus',
  silence: 0.4,
  sections: {
    intro: { bars: [2], intent: { energy: [0.6, 0.6] }, roles: ['drums', 'bass', 'chords', 'hook'], kind: 'intro' },
    verse: { bars: [8], intent: { energy: [0.65, 0.65], density: [0.6, 0.6] }, roles: ['drums', 'bass', 'chords', 'hook'] },
    chorus: { bars: [8], intent: { energy: [0.85, 0.85], density: [0.75, 0.75] }, roles: ['drums', 'bass', 'chords', 'hook', 'texture'], kind: 'drop' },
    breakdown: { bars: [8], intent: { energy: [0.45, 0.7], density: [0.45, 0.6] }, roles: ['bass', 'chords'], kind: 'break' },
    outro: { bars: [8], intent: { energy: [0.85, 0.7] }, roles: ['drums', 'bass', 'chords', 'hook'] },
  },
  forms: [
    ['intro', 'chorus', 'verse', 'chorus', 'breakdown', 'chorus', 'outro'],
    ['intro', 'verse', 'chorus', 'verse', 'chorus', 'breakdown', 'chorus', 'outro'],
  ],
  grammar: { kick: 'houseKick', snare: 'backbeat', hats: 'rockHats' },
  groove: 'disco',
  playing: { bass: 'funk', chords: 'scratch', perc: 'house' },
  palette: { accent: 'strings', drums: 'recorded', perc: 'recorded', chords: 'guitar', amp: 'clean', hook: 'voice', bass: 'electric', bassBody: 0.45, warm: false, pump: false, mix: 'house', levels: { bass: 3, keys: 1, hook: 3 } },
  intent: { mood: 0.6, order: 1, warmth: 0.45 },
};

/**
 * Pop funk (in the spirit of Quincy Jones's late-70s and early-80s productions): polished and tight, every part
 * with its own space. A syncopated bass, the electric piano stabbing, the kick and snare tight, the singer clear on
 * top; layered by section: the verse sparse to leave the singer room, the pre-chorus adding the group, the chorus
 * bringing in the horn section punching between the lines.
 */
export const POP_FUNK: Family = {
  id: 'pop-funk',
  // The verse: its own tune in some pieces, another mode in fewer (26 Nov).
  ownVerse: VERSE,
  name: 'Pop funk',
  group: 'Soul & funk',
  description:
    'Polished late-70s and early-80s pop funk: a tight kick and snare, a syncopated bass, electric piano stabs, the singer clear on top, the group joining for the pre-chorus and the horn section punching between the lines of the chorus',
  tempo: [108, 120],
  swing: [0, 0.03],
  modes: ['dorian', 'ionian', 'aeolian'],
  tonics: [4, 9, 11, 2],
  progressions: [
    { degrees: [0, 3], barsPerChord: 2, notes: 4, colour: 'simple', weight: 4, note: 'i7–IV7, two bars each' },
    { degrees: [1, 4, 0, 5], barsPerChord: 1, notes: 5, colour: 'rich', weight: 3, note: 'ii9–V13–Imaj9–vi9' },
    { degrees: [5, 3, 4, 0], barsPerChord: 1, notes: 4, colour: 'simple', weight: 2, note: 'vi–IV–V–I' },
  ],
  richness: 0.45,
  scat: 0.2,
  respond: true,
  oohs: 'chorus',
  silence: 0.35,
  sections: {
    intro: { bars: [2], intent: { energy: [0.6, 0.6] }, roles: ['drums', 'bass', 'hook'], kind: 'intro' },
    verse: { bars: [8], intent: { energy: [0.6, 0.6], density: [0.5, 0.5] }, roles: ['drums', 'bass', 'chords', 'hook'] },
    chorus: { bars: [8], intent: { energy: [0.85, 0.85], density: [0.75, 0.75] }, roles: ['drums', 'bass', 'chords', 'hook'], kind: 'drop' },
    middle: { bars: [8], intent: { energy: [0.7, 0.75] }, roles: ['drums', 'bass', 'chords'], harmony: 'bridge' },
    outro: { bars: [8], intent: { energy: [0.85, 0.7] }, roles: ['drums', 'bass', 'chords', 'hook'] },
  },
  forms: [
    ['intro', 'verse', 'chorus', 'verse', 'chorus', 'middle', 'chorus', 'outro'],
    ['intro', 'chorus', 'verse', 'chorus', 'middle', 'chorus', 'outro'],
  ],
  grammar: { kick: 'funkKick', snare: 'funkSnare', hats: 'funkHats' },
  groove: 'funk',
  playing: { bass: 'funk', chords: 'stabs', perc: 'none' },
  palette: { accent: 'horns', tight: true, stacked: true, drums: 'recorded', perc: 'none', chords: 'epiano', hook: 'voice', bass: 'electric', bassBody: 0.5, warm: false, pump: false, mix: 'boombap', levels: { hat: -5, hook: 3, backing: 2, accents: 2 } },
  intent: { mood: 0.65, order: 1, warmth: 0.45 },
};

/**
 * Crescendo (24 Nov, the author's classical idea: a Boléro build, in its spirit, its own tune): one ostinato on the
 * snare, the same figure in every bar, one long tune said again and again unchanged, and the only story is the build:
 * each statement adds a layer and grows louder (the tune alone over the snare; the bass; the strings; the low
 * kick like a timpani; the full orchestra), to a last statement with everything. A form that is the piece: never
 * varied.
 */
export const CRESCENDO: Family = {
  id: 'crescendo',
  name: 'Crescendo',
  group: 'Classical',
  description:
    'One tune said again and again over one side-drum figure that never changes, every statement adding a layer and growing louder, from a whisper to the full orchestra: the build is the piece',
  tempo: [66, 76],
  swing: [0, 0],
  modes: ['ionian', 'aeolian'],
  tonics: [0, 2, 7, 9],
  progressions: [
    { degrees: [0, 4], barsPerChord: 2, notes: 3, colour: 'simple', weight: 4, note: 'I–V, two bars each: the drone of the ostinato' },
    { degrees: [0, 3, 4, 0], barsPerChord: 1, notes: 3, colour: 'simple', weight: 2, note: 'I–IV–V–I' },
  ],
  // 6-7 minutes (24 Nov, the author): each statement 16 bars, the tune twice; the track as long as the piece.
  fixedForm: true,
  richness: 0,
  adventure: 0,
  silence: 0,
  sections: {
    intro: { bars: [2], intent: { energy: [0.15, 0.15], density: [0.1, 0.1] }, roles: ['drums', 'hook'], kind: 'intro' },
    first: { bars: [16], intent: { energy: [0.2, 0.25], density: [0.15, 0.2] }, roles: ['drums', 'hook'], kind: 'drop' },
    second: { bars: [16], intent: { energy: [0.3, 0.35], density: [0.3, 0.35] }, roles: ['drums', 'bass', 'hook'], kind: 'drop' },
    third: { bars: [16], intent: { energy: [0.45, 0.5], density: [0.45, 0.5] }, roles: ['drums', 'bass', 'chords', 'hook'], kind: 'drop' },
    fourth: { bars: [16], intent: { energy: [0.6, 0.65], density: [0.6, 0.65] }, roles: ['drums', 'bass', 'chords', 'hook', 'texture'], kind: 'drop' },
    fifth: { bars: [16], intent: { energy: [0.75, 0.8], density: [0.75, 0.8] }, roles: ['drums', 'bass', 'chords', 'hook', 'texture'], kind: 'drop' },
    sixth: { bars: [16], intent: { energy: [0.85, 0.9], density: [0.85, 0.9] }, roles: ['drums', 'bass', 'chords', 'hook', 'texture'], kind: 'drop' },
    last: { bars: [16], intent: { energy: [0.95, 1], density: [0.95, 1] }, roles: ['drums', 'bass', 'chords', 'hook', 'texture'], kind: 'drop' },
    outro: { bars: [2], intent: { energy: [1, 1], density: [1, 1] }, roles: ['drums', 'bass', 'chords'] },
  },
  forms: [['intro', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'last', 'outro']],
  grammar: { kick: 'ostinatoKick', snare: 'ostinatoSnare', hats: 'noHats' },
  playing: { bass: 'oompah', chords: 'held', perc: 'none' },
  palette: { accent: 'horns', passTune: true, orchestral: true, drums: 'recorded', perc: 'none', chords: 'pad', hook: 'flute', bass: 'upright', crescendo: 12, warm: false, pump: false, mix: 'house', levels: { snare: -4, kick: -6 } },
  intent: { mood: 0.5, order: 1, warmth: 0.5, space: 0.6 },
};

/**
 * Dance anthem (24 Nov, the author's anthem list, the club side: Get Ready for This, Everybody Dance Now, Right Here
 * Right Now, the KLF, Eiffel 65, Titanium, Praise You): a hands-in-the-air floor-filler. A pounding kick on every beat,
 * a big synth riff of quick notes and then four huge ones, piano stabs, the bass bouncing off the beat, a build that
 * rolls and rises into a drop where the whole crowd is in it, a breakdown with the riff alone before the last.
 */
export const DANCE_ANTHEM: Family = {
  id: 'dance-anthem',
  name: 'Dance anthem',
  group: 'Dance',
  description:
    'Hands in the air: a pounding four-to-the-floor, a big synth riff of quick notes then four huge ones, piano stabs, a bouncing bass, builds that roll and rise into drops the whole crowd is in, a breakdown with the riff alone',
  tempo: [124, 132],
  swing: [0, 0.03],
  modes: ['aeolian', 'ionian', 'dorian'],
  tonics: [9, 4, 2, 7, 0],
  progressions: [
    { degrees: [0, 5, 2, 6], barsPerChord: 1, notes: 3, colour: 'simple', weight: 4, note: 'i–VI–III–VII' },
    { degrees: [0, 4, 5, 3], barsPerChord: 1, notes: 3, colour: 'simple', weight: 3, note: 'I–V–vi–IV' },
    { degrees: [5, 3, 0, 4], barsPerChord: 1, notes: 3, colour: 'simple', weight: 3, note: 'vi–IV–I–V' },
  ],
  richness: 0,
  scat: 0,
  silence: 0.15,
  track: [180, 240],
  hookCells: [
    [[0, 2], [2, 2], [4, 2], [6, 2], [8, 2], [10, 2], [12, 2], [14, 2], [16, 3], [20, 3], [24, 3], [28, 4]],
    [[0, 2], [2, 2], [4, 2], [6, 2], [8, 2], [10, 2], [12, 4], [16, 3], [20, 3], [24, 3], [28, 4]],
    [[0, 3], [3, 3], [6, 2], [8, 2], [10, 2], [12, 4], [16, 3], [20, 3], [24, 3], [28, 4]],
  ],
  sections: houseSections,
  forms: [
    ['intro', 'groove', 'build', 'drop', 'break', 'build', 'drop'],
    ['intro', 'build', 'drop', 'groove', 'build', 'drop'],
  ],
  grammar: { kick: 'houseKick', snare: 'backbeat', hats: 'houseHats' },
  playing: { bass: 'offbeat', chords: 'stabs', perc: 'house' },
  palette: { accent: 'brass', drums: 'synth', perc: 'synth', chords: 'piano', hook: 'lead', bass: 'synth', warm: false, pump: true },
  intent: { mood: 0.65, order: 1, energy: 0.75 },
};
