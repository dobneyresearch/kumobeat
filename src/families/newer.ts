// Four styles asked for on 20 Nov (the author: "Didn't we have French Chanson as a style to add? We also probably need
// Country and Reggae and BritPop"), each in the spirit of the music, not anyone's songs, and each built with the song
// as a story from the start (story.ts) and the harmony's surprises where the style likes them (harmony.ts).

import { VERSE } from './verse.ts';
import type { Family } from './types.ts';

/**
 * Modern French chanson in the swing manner: the guitar's "pompe" (a chop on every beat, the backbeat snapped), a
 * double bass on the beats, accordion and clarinet answering, a raspy voice that scats; minor-swing harmony with
 * ii–Vs and the odd surprise.
 */
export const FRENCH_CHANSON: Family = {
  id: 'french-chanson',
  // The verse: its own tune in some pieces, another mode in fewer (26 Nov).
  ownVerse: VERSE,
  name: 'French chanson',
  group: 'Folk',
  description:
    'Paris in the swing manner: the guitar’s pompe chopping every beat, a double bass on the beats, brushes, an accordion and a clarinet answering, a voice with grit that breaks into scat, minor swing and ii–V turns',
  tempo: [132, 168],
  swing: [0.22, 0.3],
  swingOn: 'eighths',
  feel: {
    swing: { hat: 1.2, chords: 1, hook: 1.1, accents: 1.1, bass: 0.6, kick: 0.4 },
    push: { chords: -6, hook: 4, bass: 3 },
  },
  modes: ['aeolian', 'dorian', 'harmonicMinor', 'ionian'],
  tonics: [2, 9, 7, 4], // D, A, G, E: the guitar's keys
  progressions: [
    { degrees: [0, 3, 4, 0], barsPerChord: 1, notes: 4, colour: 'simple', weight: 4, note: 'i–iv–V7–i: minor swing' },
    { degrees: [0, 5, 1, 4], barsPerChord: 1, notes: 4, colour: 'simple', weight: 3, note: 'i–VI–ii–V' },
    { degrees: [0, 3, 6, 2], barsPerChord: 1, notes: 4, colour: 'rich', weight: 2, note: 'i–iv–VII–III: round the circle' },
    { degrees: [0, 4], barsPerChord: 2, notes: 4, colour: 'simple', weight: 1, note: 'i–V, two bars each' },
  ],
  richness: 0.55,
  adventure: 0.5,
  scat: 0.5,
  silence: 0.45,
  sections: {
    intro: { bars: [2, 4], intent: { energy: [0.45, 0.5] }, roles: ['chords', 'hook'], kind: 'intro' },
    verse: { bars: [8], intent: { energy: [0.55, 0.6], density: [0.5, 0.5] }, roles: ['drums', 'bass', 'chords', 'hook'] },
    chorus: { bars: [8], intent: { energy: [0.8, 0.8], density: [0.65, 0.65] }, roles: ['drums', 'bass', 'chords', 'hook'], kind: 'drop' },
    middle: { bars: [8], intent: { energy: [0.6, 0.65] }, roles: ['drums', 'bass', 'chords'], harmony: 'bridge' },
    outro: { bars: [4], intent: { energy: [0.6, 0.4] }, roles: ['bass', 'chords', 'hook'] },
  },
  // (No middle, 19 Dec, the author: French chanson "doesn't need a quiet fill section or drum": every piece had eight bars with no tune
  // after its second chorus, often with a strip and a bridge after them. `chansonTrial.old` (?chanson=old) for it.)
  forms: [
    ['intro', 'verse', 'chorus', 'verse', 'chorus', 'chorus', 'outro'],
    ['intro', 'chorus', 'verse', 'chorus', 'verse', 'chorus', 'outro'],
  ],
  grammar: { kick: 'skaKick', snare: 'jazzSnare', hats: 'jazzRide' },
  groove: 'jazz',
  playing: { bass: 'walking', chords: 'pompe', perc: 'none' },
  respond: true,
  // The verses half-spoken, clipped: the chanson singer telling the story.
  persona: { spoken: true },
  // (No rasp on the voice: "too much fuzz on vocal", the author, 30 Nov; a little suits the guitar bands best.)
  // (The accordion held under the choruses, 19 Dec, the author: "Would also have an accordian in here"; it was the pad's choice, but no
  // section had a pad. And the voice 2 dB forward: "can bring the lead sound forward a bit".)
  palette: { accent: 'accordion', padUnder: 'drops', drums: 'recorded', perc: 'none', chords: 'guitar', amp: 'acoustic', hook: 'voice', bass: 'upright', warm: true, pump: false, mix: 'boombap',
    // (23 Nov, the author: "a lot of overdrive sound and beeps"; measured: the kick as loud as the bass, the pompe
    // the loudest part, 6.6 dB over the tune, the accordion's answers the brightest by 15-30 dB.) The kick feathered,
    // the pompe under the tune, the accordion back.
    levels: { keys: -1, kick: -6, accents: -4, pad: -3, hook: 2 } },
  // Clean (the grit drove the whole band, and the dark map side adds more), a small room.
  intent: { mood: 0.35, order: 1, warmth: 0.6, grit: 0.05, space: 0.4 },
};

/**
 * Country: the train beat (brushed 16ths on the snare, the backbeat on two and four), the bass alternating root and
 * fifth, an acoustic strum, a twangy clean guitar, fiddle or harmonica on the tune; three chords and the truth.
 */
export const COUNTRY: Family = {
  id: 'country',
  // The verse: its own tune in some pieces, another mode in fewer (26 Nov).
  // (A story told in nearly every verse, 19 Dec: the author, "country is more Rawhide or Stand by your man story telling". ?country=old.)
  ownVerse: { tune: 0.95, view: VERSE.view },
  tells: true,
  name: 'Country',
  group: 'Folk',
  description:
    'Nashville and the open road: the train beat on a brushed snare, the bass walking root to fifth, an acoustic strum, a twangy guitar, fiddle and harmonica on the tune, three chords and a lot of sky',
  tempo: [100, 124],
  swing: [0.04, 0.1],
  modes: ['ionian', 'mixolydian'],
  tonics: [7, 2, 9, 4, 0], // G, D, A, E, C
  // Heartstrings (16 Dec, the author: country is "normally playing on heartstrings"): the turn to the relative minor, the sad minor four
  // borrowed from the minor key, and in some pieces the tune's cry (a leap up to a long top note, a sigh down). (A verse in its own
  // minor chords was tried and left out: it switched off the verse in another mode, the same home note, which country already has.)
  // In the spirit of the Nashville ballad; no song's chords or tune taken.
  progressions: [
    { degrees: [0, 3, 0, 4], barsPerChord: 1, notes: 3, colour: 'simple', weight: 4, note: 'I–IV–I–V' },
    { degrees: [0, 0, 3, 4], barsPerChord: 1, notes: 3, colour: 'simple', weight: 2, note: 'I–I–IV–V' },
    { degrees: [0, 4, 5, 3], barsPerChord: 1, notes: 3, colour: 'simple', weight: 3, note: 'I–V–vi–IV' },
    { degrees: [0, 5, 3, 4], barsPerChord: 1, notes: 3, colour: 'simple', weight: 3, note: 'I–vi–IV–V: the heartbreak turn' },
    { degrees: [0, 3, [3, 'aeolian'], 0], barsPerChord: 1, notes: 3, colour: 'simple', weight: 2, note: 'I–IV–iv–I: the sad minor four' },
    { degrees: [0, 3], barsPerChord: 2, notes: 3, colour: 'simple', weight: 1, note: 'I–IV, two bars each' },
  ],
  cries: 0.45,
  richness: 0,
  adventure: 0.15,
  scat: 0,
  silence: 0.4,
  sections: {
    intro: { bars: [2, 4], intent: { energy: [0.5, 0.55] }, roles: ['drums', 'chords', 'hook'], kind: 'intro' },
    verse: { bars: [8], intent: { energy: [0.6, 0.65], density: [0.5, 0.5] }, roles: ['drums', 'bass', 'chords', 'hook'] },
    chorus: { bars: [8], intent: { energy: [0.8, 0.85], density: [0.65, 0.65] }, roles: ['drums', 'bass', 'chords', 'hook'], kind: 'drop' },
    solo: { bars: [8], intent: { energy: [0.7, 0.75] }, roles: ['drums', 'bass', 'chords'], harmony: 'bridge' },
    outro: { bars: [4], intent: { energy: [0.6, 0.4] }, roles: ['drums', 'bass', 'chords', 'hook'] },
  },
  forms: [
    ['intro', 'verse', 'chorus', 'verse', 'chorus', 'solo', 'chorus', 'outro'],
    ['intro', 'verse', 'verse', 'chorus', 'verse', 'chorus', 'chorus', 'outro'],
  ],
  // Its own drummer and bass (16 Dec, the author: "very plodding and dull… It's all in the rhythm section"): a train beat or a two-step,
  // a two-beat bass that runs into the chords; was the pub band's drummer (8th hats, tambourine, brushed 16ths) and oom-pah on every beat.
  grammar: { kick: 'skaKick', snare: 'trainSnare', hats: 'rockHats' },
  groove: 'country',
  playing: { bass: 'twobeat', chords: 'strum', perc: 'none' },
  respond: true,
  palette: { voiceGrit: 0.14, accent: 'guitar', drums: 'recorded', perc: 'recorded', chords: 'guitar', amp: 'clean', hook: 'voice', bass: 'electric', warm: true, pump: false, mix: 'boombap' },
  intent: { mood: 0.7, order: 1, warmth: 0.6, space: 0.6 },
};

/**
 * Reggae: the one drop (the kick and a rimshot together on three, nothing on the one), hats swung, the guitar's skank
 * chopped on two and four, an organ bubbling underneath, a deep melodic bass with space between its notes, and echo.
 */
export const REGGAE: Family = {
  id: 'reggae',
  // The verse: its own tune in some pieces, another mode in fewer (26 Nov).
  ownVerse: VERSE,
  name: 'Reggae',
  group: 'Pop & global',
  description:
    'Kingston, the roots sound: the one drop on three, swung hats, the skank chopped on two and four, an organ bubbling under, a deep bass carrying the tune of the groove, and echo everywhere',
  // The Wailers (24 Nov, the author: "more of a beat and shuffle"): Jamming, Exodus, Could You Be Loved, 100-120.
  tempo: [96, 108], // 96-108 (24 Nov, the author: 118 too fast).
  swing: [0.18, 0.26],
  swingOn: 'sixteenths',
  feel: {
    swing: { hat: 1.2, chords: 1, hook: 1, bass: 0.5, kick: 0.3 },
    // Laid back: everything sits a little behind, the bass most.
    push: { bass: 10, snare: 8, chords: 4, hook: 6 },
  },
  modes: ['aeolian', 'dorian', 'ionian', 'mixolydian'],
  tonics: [9, 7, 2, 4, 0],
  progressions: [
    { degrees: [0, 3], barsPerChord: 2, notes: 3, colour: 'simple', weight: 4, note: 'i–iv, two bars each: the riddim' },
    { degrees: [0, 6, 5, 6], barsPerChord: 1, notes: 3, colour: 'simple', weight: 3, note: 'i–VII–VI–VII' },
    { degrees: [0, 4, 5, 3], barsPerChord: 1, notes: 3, colour: 'simple', weight: 2, note: 'I–V–vi–IV' },
    { degrees: [0, 3, 4, 3], barsPerChord: 1, notes: 3, colour: 'simple', weight: 2, note: 'I–IV–V–IV' },
  ],
  richness: 0.1,
  adventure: 0.2,
  scat: 0.15,
  silence: 0.25,
  sections: {
    intro: { bars: [2], intent: { energy: [0.4, 0.45] }, roles: ['drums', 'bass', 'chords', 'hook'], kind: 'intro' },
    verse: { bars: [8], intent: { energy: [0.55, 0.6], density: [0.5, 0.5] }, roles: ['drums', 'bass', 'chords', 'hook', 'texture'] },
    chorus: { bars: [8], intent: { energy: [0.75, 0.75], density: [0.7, 0.7] }, roles: ['drums', 'bass', 'chords', 'hook', 'texture'], kind: 'drop' },
    dub: { bars: [8], intent: { energy: [0.45, 0.5], space: [0.9, 0.9] }, roles: ['drums', 'bass', 'chords'], kind: 'break' },
    outro: { bars: [4], intent: { energy: [0.5, 0.35] }, roles: ['drums', 'bass', 'chords'] },
  },
  forms: [
    // (The chorus first, so the hook comes early.)
    ['intro', 'chorus', 'verse', 'chorus', 'dub', 'chorus', 'outro'],
    ['intro', 'chorus', 'verse', 'chorus', 'verse', 'chorus', 'outro'],
  ],
  grammar: { kick: 'wailersKick', snare: 'wailersSnare', hats: 'wailersHats' },
  groove: 'ska',
  playing: { bass: 'riddim', chords: 'skank', perc: 'house' },
  palette: { accent: 'none', padUnder: true, drums: 'recorded', perc: 'recorded', chords: 'guitar', amp: 'clean', hook: 'voice', bass: 'electric', bassBody: 1, dub: 1, warm: true, pump: false, mix: 'boombap', levels: { bass: 3, pad: -3, hook: 3 } },
  // Wide and echoing: the dub in it.
  intent: { mood: 0.55, order: 1, warmth: 0.6, space: 0.55 },
};

/**
 * Britpop: rock drums with the tambourine shaking through the choruses, crunchy strummed guitars, a string section
 * on the big choruses, an 8th-note bass, and chords that borrow (♭VII, the minor iv): the most adventurous of the
 * guitar styles.
 */
export const BRITPOP: Family = {
  id: 'britpop',
  // The verse: its own tune in some pieces, another mode in fewer (26 Nov).
  ownVerse: VERSE,
  name: 'Britpop',
  group: 'Guitar bands',
  description:
    'Mid-90s guitar pop: big strummed guitars, a tambourine shaking through the choruses, strings swelling on the last one, a driving bass, Beatles-ish chord turns that borrow from the minor, and a chorus for a crowd to sing',
  tempo: [120, 128], // About 124 (23 Nov, the author).
  swing: [0, 0.04],
  modes: ['ionian', 'mixolydian'],
  tonics: [0, 7, 2, 9, 4],
  progressions: [
    { degrees: [0, 6, 3, 0], barsPerChord: 1, notes: 3, colour: 'simple', weight: 4, note: 'I–♭VII–IV–I (in mixolydian)' },
    { degrees: [0, 4, 5, 3], barsPerChord: 1, notes: 3, colour: 'simple', weight: 3, note: 'I–V–vi–IV' },
    { degrees: [0, 2, 3, 4], barsPerChord: 1, notes: 3, colour: 'simple', weight: 3, note: 'I–iii–IV–V' },
    { degrees: [5, 3, 0, 4], barsPerChord: 1, notes: 3, colour: 'simple', weight: 2, note: 'vi–IV–I–V' },
  ],
  verseProgressions: [
    { degrees: [0, 2, 5, 3], barsPerChord: 1, notes: 3, colour: 'simple', weight: 3, note: 'I–iii–vi–IV' },
    { degrees: [0, 3, 0, 4], barsPerChord: 1, notes: 3, colour: 'simple', weight: 2, note: 'I–IV–I–V' },
  ],
  richness: 0.1,
  adventure: 0.55,
  scat: 0,
  silence: 0.35,
  sections: {
    intro: { bars: [2, 4], intent: { energy: [0.55, 0.6] }, roles: ['drums', 'bass', 'chords', 'hook'], kind: 'intro' },
    verse: { bars: [8], intent: { energy: [0.6, 0.65], density: [0.5, 0.5] }, roles: ['drums', 'bass', 'chords', 'hook'], harmony: 'verse' },
    pre: { bars: [4], intent: { energy: [0.65, 0.8], tension: [0.4, 0.8] }, roles: ['drums', 'bass', 'chords', 'hook'], kind: 'build' },
    chorus: { bars: [8], intent: { energy: [0.85, 0.9], density: [0.7, 0.7] }, roles: ['drums', 'bass', 'chords', 'hook'], kind: 'drop' },
    middle: { bars: [8], intent: { energy: [0.6, 0.7] }, roles: ['drums', 'bass', 'chords'], harmony: 'bridge' },
    outro: { bars: [4], intent: { energy: [0.8, 0.5] }, roles: ['drums', 'bass', 'chords', 'hook'] },
  },
  forms: [
    ['intro', 'verse', 'pre', 'chorus', 'verse', 'pre', 'chorus', 'middle', 'chorus', 'outro'],
    ['intro', 'chorus', 'verse', 'chorus', 'middle', 'chorus', 'chorus', 'outro'],
  ],
  grammar: { kick: 'rockKick', snare: 'rockSnare', hats: 'rockHats' },
  groove: 'folk',
  playing: { bass: 'eighths', chords: 'strum', perc: 'none' },
  // The verse low and close, the chorus an octave up, for the crowd.
  persona: { lowVerse: true },
  palette: { accent: 'strings', twin: true, drums: 'recorded', perc: 'recorded', chords: 'guitar', amp: 'crunch', hook: 'voice', bass: 'electric', warm: false, pump: false, mix: 'boombap', levels: { keys: 1 } },
  intent: { mood: 0.65, order: 1, warmth: 0.45, grit: 0.25 },
};

/**
 * The classic chanson (the author, 22 Nov: "La Mer, Non je ne regrette rien… ours is grimey and loud"; 23 Nov: the
 * orchestral one, beside the gypsy-swing French chanson): a big voice over piano and strings, the bass walking under,
 * brushes barely there, the accordion answering; verses told close, refrains opening out, the last one with the whole
 * orchestra. In the spirit of Trenet's and Piaf's records, never a copy.
 */
export const CLASSIC_CHANSON: Family = {
  id: 'classic-chanson',
  // The verse: its own tune in some pieces, another mode in fewer (26 Nov).
  ownVerse: VERSE,
  name: 'Classic chanson',
  group: 'Folk',
  description:
    'The great Paris chanson: a big voice over piano and strings, the bass walking underneath, brushes barely there, the accordion answering, verses told close and refrains opening out to the whole orchestra',
  tempo: [84, 108],
  swing: [0.04, 0.1],
  modes: ['ionian', 'aeolian', 'harmonicMinor'],
  tonics: [0, 5, 7, 2, 9], // C, F, G, D, A
  progressions: [
    { degrees: [0, 5, 1, 4], barsPerChord: 1, notes: 4, colour: 'simple', weight: 4, note: 'I–vi–ii–V: the turnaround' },
    { degrees: [0, 3, 4, 0], barsPerChord: 1, notes: 4, colour: 'simple', weight: 3, note: 'i–iv–V–i (minor, the major dominant)' },
    { degrees: [0, 2, 5, 4], barsPerChord: 1, notes: 4, colour: 'rich', weight: 2, note: 'I–iii–vi–V' },
    { degrees: [0, 3, 1, 4], barsPerChord: 1, notes: 4, colour: 'rich', weight: 2, note: 'I–IV–ii–V' },
  ],
  verseProgressions: [
    { degrees: [0, 4], barsPerChord: 2, notes: 4, colour: 'simple', weight: 3, note: 'I–V, two bars each: the story told' },
  ],
  richness: 0.6,
  adventure: 0.45,
  melody: 'plaintive',
  melisma: 0.15,
  scat: 0,
  silence: 0.35,
  sections: {
    intro: { bars: [2], intent: { energy: [0.35, 0.4] }, roles: ['chords', 'hook'], kind: 'intro' },
    verse: { bars: [8], intent: { energy: [0.4, 0.45], density: [0.35, 0.35] }, roles: ['drums', 'bass', 'chords', 'hook'], harmony: 'verse' },
    refrain: { bars: [8], intent: { energy: [0.7, 0.75], density: [0.6, 0.6] }, roles: ['drums', 'bass', 'chords', 'hook'], kind: 'drop' },
    middle: { bars: [8], intent: { energy: [0.55, 0.65] }, roles: ['drums', 'bass', 'chords'], harmony: 'bridge' },
    final: { bars: [8], intent: { energy: [0.9, 0.9], density: [0.75, 0.75] }, roles: ['drums', 'bass', 'chords', 'hook'], kind: 'drop' },
    outro: { bars: [4], intent: { energy: [0.6, 0.35] }, roles: ['bass', 'chords', 'hook'] },
  },
  forms: [
    ['intro', 'verse', 'refrain', 'verse', 'refrain', 'middle', 'final', 'outro'],
    ['intro', 'refrain', 'verse', 'refrain', 'middle', 'final', 'outro'],
  ],
  grammar: { kick: 'rockKick', snare: 'jazzSnare', hats: 'jazzRide' },
  groove: 'ballad',
  playing: { bass: 'walking', chords: 'pulse', perc: 'none' },
  respond: true,
  persona: { lowVerse: true },
  palette: {
    accent: 'accordion', padUnder: true, drums: 'recorded', perc: 'none', chords: 'piano', hook: 'voice', bass: 'upright', bassTrim: -4, hookTrim: 2, warm: true, pump: false, mix: 'boombap',
    // A crooner's balance (24 Nov, the author): the voice up, the rhythm and bass further back; the strings behind
    // the voice, the drums back to brushes and a soft kick.
    // (24 Nov, again: the rhythm further back still, the chorus singers up nearer the lead.)
    levels: { kick: -16, snare: -7, hat: -6, keys: -10, pad: 6, accents: -4, backing: 5 },
  },
  intent: { mood: 0.55, order: 1, warmth: 0.6, grit: 0, space: 0.55 },
};
