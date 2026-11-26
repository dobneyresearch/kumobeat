// Soul and funk (19 Nov, the author: "three obvious omissions: Motown and James Brown soul and funk"): styles in the
// spirit of those sounds, not anyone's songs. They share what the 60s and 70s rhythm sections did: a busy, melodic or
// syncopated bass, guitar as rhythm (chops, the chicken scratch: the guitar's consonants), horns and strings picking
// out the accents, backing singers answering the lead.

import { VERSE } from './verse.ts';
import type { Family } from './types.ts';

export const MOTOWN: Family = {
  id: 'motown',
  // The verse: its own tune in some pieces, another mode in fewer (26 Nov).
  ownVerse: VERSE,
  name: 'Motown',
  group: 'Soul & funk',
  // Rebuilt from scratch on 20 Nov (the author: "Motown still doesn't sound like Motown at all… too much dull chords…
  // doesn't have the harmony feel or dance-ability… it needs more of the funk and gospel feel"), on what works in
  // funky soul: a dance beat with the snare on every beat, a syncopated, busy bass, a guitar chopping and scratching,
  // gospel chord moves, the group singing under every chorus and answering the lead, a lead that cries and runs.
  description:
    'Mid-60s Detroit: the snare on every beat with the tambourine and claps on two and four, a busy syncopated bass full of pickups and octave pops, a guitar chopping the backbeat, gospel chords, a harmony group under every chorus answering a lead who cries out',
  tempo: [116, 132],
  swing: [0.06, 0.12],
  // The hook written first and the chords found for it, in some pieces (26 Nov: the trial's three).
  hookFirst: 0.4,
  modes: ['ionian', 'mixolydian'],
  tonics: [0, 5, 7, 2, 10], // C, F, G, D, B♭
  progressions: [
    { degrees: [0, 3, 0, 4], barsPerChord: 1, notes: 4, colour: 'simple', weight: 4, note: 'I–IV–I–V: the gospel turn' },
    { degrees: [0, 3], barsPerChord: 2, notes: 4, colour: 'simple', weight: 3, note: 'I–IV, two bars each (the plagal vamp)' },
    { degrees: [1, 4, 0, 3], barsPerChord: 1, notes: 4, colour: 'simple', weight: 3, note: 'ii7–V7–I–IV' },
    { degrees: [0, 5, 1, 4], barsPerChord: 1, notes: 4, colour: 'simple', weight: 2, note: 'I–vi–ii–V' },
  ],
  richness: 0.45,
  scat: 0.3,
  // The lead with a crooner's feel (the author, 20 Nov): lines with room in them, held, a touch behind the beat, so
  // the group and the horns can answer each call.
  phrasing: 'crooner',
  rhythms: 'open',
  feel: { push: { hook: 10, backing: 6 } },
  melody: 'plaintive',
  melisma: 0.45,
  respond: true,
  oohs: 'chorus',
  silence: 0.5,
  sections: {
    intro: { bars: [2, 4], intent: { energy: [0.6, 0.65] }, roles: ['drums', 'bass', 'chords', 'hook'], kind: 'intro' },
    verse: { bars: [8], intent: { energy: [0.65, 0.7], density: [0.6, 0.6] }, roles: ['drums', 'bass', 'chords', 'hook'] },
    chorus: { bars: [8], intent: { energy: [0.85, 0.9], density: [0.75, 0.75] }, roles: ['drums', 'bass', 'chords', 'hook'], kind: 'drop' },
    middle: { bars: [8], intent: { energy: [0.7, 0.75] }, roles: ['drums', 'bass', 'chords'], harmony: 'bridge' },
    outro: { bars: [8], intent: { energy: [0.9, 0.7] }, roles: ['drums', 'bass', 'chords', 'hook'] },
  },
  forms: [
    ['intro', 'verse', 'chorus', 'verse', 'chorus', 'middle', 'chorus', 'outro'],
    ['intro', 'chorus', 'verse', 'chorus', 'chorus', 'outro'],
  ],
  grammar: { kick: 'motownKick', snare: 'motownSnare', hats: 'funkHats' },
  groove: 'motown',
  playing: { bass: 'jamerson', chords: 'motown', perc: 'none' },
  // The gospel organ under everything; the rhythm section set back and the group and horns forward (the author, 20
  // Nov: "the rhythm feels too dominant… should be more in the background", the accompaniment and the call and
  // response not heard).
  palette: { voiceGrit: 0.15,
    accent: 'horns', stacked: true, padUnder: true, drums: 'recorded', perc: 'recorded', chords: 'guitar', amp: 'clean', hook: 'voice', bass: 'electric', bassBody: 0.7, warm: true, pump: false, mix: 'boombap',
    levels: { kick: -3, snare: -3, clap: -3, hat: -4, perc: -3, bass: -3, keys: -4, pad: 4, backing: 4, accents: 2 },
  },
  intent: { mood: 0.7, order: 1, warmth: 0.55 },
};

/**
 * Wall of sound (24 Nov, the author's producer idea: in the spirit of the early-60s Spector records): a producer's
 * style, every move arranged. The record opens on the drums alone (boom, ba-boom, crack); the verse is held back (one
 * pounding piano, the crack on four only); every chorus throws the wall open: the piano and bass doubled, strings,
 * tambourine in 8ths, castanets, the snare on two and four, everything in one big echo chamber.
 */
export const WALL_OF_SOUND: Family = {
  id: 'wall-of-sound',
  // The verse: its own tune in some pieces, another mode in fewer (26 Nov).
  ownVerse: VERSE,
  name: 'Wall of sound',
  group: 'Soul & funk',
  description:
    'Early-60s girl-group pop built as a wall: drums alone to open (boom, ba-boom, crack), a held-back verse over one pounding piano, then every chorus doubled and drenched: two pianos, two basses, strings, tambourine and castanets in one big echo chamber',
  tempo: [108, 128],
  swing: [0.03, 0.07],
  modes: ['ionian'],
  tonics: [0, 2, 4, 7, 9],
  progressions: [
    { degrees: [0, 5, 3, 4], barsPerChord: 1, notes: 3, colour: 'simple', weight: 4, note: 'I–vi–IV–V: the doo-wop turn' },
    { degrees: [0, 3, 4, 3], barsPerChord: 1, notes: 3, colour: 'simple', weight: 2, note: 'I–IV–V–IV' },
    { degrees: [0, 2, 3, 4], barsPerChord: 1, notes: 3, colour: 'simple', weight: 2, note: 'I–iii–IV–V' },
  ],
  richness: 0.3,
  scat: 0.2,
  melody: 'plaintive',
  melisma: 0.35,
  respond: true,
  oohs: 'chorus',
  silence: 0.35,
  sections: {
    intro: { bars: [2], intent: { energy: [0.6, 0.6], density: [0.5, 0.5] }, roles: ['drums', 'hook'], kind: 'intro' },
    verse: { bars: [8], intent: { energy: [0.4, 0.45], density: [0.4, 0.4] }, roles: ['drums', 'bass', 'chords', 'hook'] },
    chorus: { bars: [8], intent: { energy: [0.9, 0.9], density: [0.8, 0.8] }, roles: ['drums', 'bass', 'chords', 'hook', 'texture'], kind: 'drop' },
    middle: { bars: [8], intent: { energy: [0.65, 0.7] }, roles: ['drums', 'bass', 'chords', 'texture'], harmony: 'bridge' },
    outro: { bars: [8], intent: { energy: [0.9, 0.75], density: [0.8, 0.8] }, roles: ['drums', 'bass', 'chords', 'hook', 'texture'], kind: 'drop' },
  },
  forms: [
    ['intro', 'verse', 'chorus', 'verse', 'chorus', 'middle', 'chorus', 'outro'],
    ['intro', 'verse', 'chorus', 'verse', 'chorus', 'chorus', 'outro'],
  ],
  grammar: { kick: 'wallKick', snare: 'wallSnare', hats: 'rockHats' },
  groove: 'motown',
  playing: { bass: 'eighths', chords: 'pulse', perc: 'none' },
  palette: {
    accent: 'strings', wall: true, castanets: true, drums: 'recorded', perc: 'recorded', chords: 'piano', hook: 'voice', bass: 'electric', bassBody: 0.8, warm: true, pump: false, mix: 'house',
    levels: { hat: -4, perc: -2, bass: -2, keys: -2, pad: 3, backing: 3, accents: 1 },
  },
  // The echo chamber: big and wet.
  intent: { mood: 0.7, order: 1, warmth: 0.6, space: 0.75 },
};

export const SWING_CROONER: Family = {
  id: 'swing-crooner',
  // The verse: its own tune in some pieces, another mode in fewer (26 Nov).
  ownVerse: VERSE,
  name: 'Swing crooner',
  group: 'Mellow',
  description:
    'A late-50s big-band singer: the voice laid back behind the swing, holding the ends of its lines while the horn section and strings answer, a walking bass, the ride cymbal and brushes, a piano comping',
  tempo: [96, 132],
  swing: [0.26, 0.33],
  swingOn: 'eighths',
  feel: { swing: { hat: 1.05, bass: 0.8, hook: 0.9 }, push: { hook: 35, backing: 20, bass: -2 } },
  modes: ['ionian', 'mixolydian'],
  tonics: [5, 10, 3, 0, 7], // F, B♭, E♭, C, G: horn keys
  progressions: [
    { degrees: [0, 5, 1, 4], barsPerChord: 1, notes: 4, colour: 'simple', weight: 4, note: 'I–vi–ii–V' },
    { degrees: [1, 4, 0, 0], barsPerChord: 1, notes: 4, colour: 'simple', weight: 3, note: 'ii–V–I' },
    { degrees: [0, 3, 2, 5], barsPerChord: 1, notes: 4, colour: 'simple', weight: 2, note: 'I–IV–iii–vi' },
    { degrees: [0, 5, 1, 4], barsPerChord: 1, notes: 5, colour: 'rich', weight: 2, note: 'I–vi–ii–V with ninths' },
  ],
  richness: 0.55,
  scat: 0.2,
  phrasing: 'crooner',
  rhythms: 'open',
  respond: true,
  silence: 0.6,
  sections: {
    intro: { bars: [2, 4], intent: { energy: [0.4, 0.45] }, roles: ['drums', 'bass', 'chords', 'hook'], kind: 'intro' },
    verse: { bars: [8], intent: { energy: [0.5, 0.55], density: [0.45, 0.45] }, roles: ['drums', 'bass', 'chords', 'hook'] },
    hook: { bars: [8], intent: { energy: [0.65, 0.7], density: [0.6, 0.6] }, roles: ['drums', 'bass', 'chords', 'hook', 'texture'] },
    bridge: { bars: [8], intent: { energy: [0.55, 0.6] }, roles: ['drums', 'bass', 'chords', 'texture'], harmony: 'bridge' },
    outro: { bars: [4], intent: { energy: [0.6, 0.4] }, roles: ['drums', 'bass', 'chords', 'hook'] },
  },
  forms: [
    ['intro', 'verse', 'hook', 'verse', 'hook', 'bridge', 'hook', 'outro'],
    ['intro', 'hook', 'verse', 'hook', 'bridge', 'hook', 'outro'],
  ],
  grammar: { kick: 'jazzKick', snare: 'jazzSnare', hats: 'jazzRide' },
  groove: 'jazz',
  playing: { bass: 'walking', chords: 'comp', perc: 'none' },
  // An upright bass, set back under the voice (the bass guitar was "much too heavy", 20 Nov).
  palette: { accent: 'horns', padUnder: true, drums: 'recorded', perc: 'none', chords: 'piano', hook: 'voice', bass: 'upright', bassTrim: -4, warm: true, pump: false, mix: 'house', levels: { pad: 2 } },
  intent: { mood: 0.65, order: 1, warmth: 0.6, space: 0.55 },
};

export const SOUL: Family = {
  id: 'soul',
  noLift: true,
  name: 'Funky soul',
  group: 'Soul & funk',
  description:
    'Late-60s funky soul: everything on the one, a single ninth chord vamped for bars on end, a chicken-scratch guitar, a syncopated bass with space in it, ghost notes on the snare, and horn hits; stripped back to the groove',
  tempo: [104, 120],
  swing: [0.04, 0.1],
  modes: ['mixolydian', 'dorian'],
  tonics: [2, 4, 9, 7], // D, E, A, G
  progressions: [
    { degrees: [0], barsPerChord: 4, notes: 5, colour: 'simple', weight: 4, note: 'the one-chord vamp, a ninth' },
    { degrees: [0, 3], barsPerChord: 2, notes: 4, colour: 'simple', weight: 3, note: 'I7–IV7, two bars each' },
    { degrees: [0, 0, 0, 3], barsPerChord: 1, notes: 5, colour: 'simple', weight: 2, note: 'three bars on the one, then the four' },
  ],
  scat: 0.6,
  silence: 0.7,
  sections: {
    intro: { bars: [2, 4], intent: { energy: [0.6, 0.7] }, roles: ['drums', 'chords', 'hook'], kind: 'intro' },
    groove: { bars: [8, 16], intent: { energy: [0.7, 0.75], density: [0.6, 0.65] }, roles: ['drums', 'bass', 'chords', 'hook'] },
    hits: { bars: [8], intent: { energy: [0.9, 0.9], density: [0.75, 0.75] }, roles: ['drums', 'bass', 'chords', 'hook'], kind: 'drop' },
    bridge: { bars: [4, 8], intent: { energy: [0.75, 0.85] }, roles: ['drums', 'bass', 'chords'], harmony: 'bridge' },
    break: { bars: [4], intent: { energy: [0.6, 0.7] }, roles: ['drums', 'bass'], kind: 'break' },
    outro: { bars: [4], intent: { energy: [0.85, 0.7] }, roles: ['drums', 'bass', 'chords'] },
  },
  forms: [
    ['intro', 'groove', 'hits', 'groove', 'bridge', 'hits', 'break', 'hits', 'outro'],
    ['intro', 'groove', 'hits', 'break', 'hits', 'outro'],
  ],
  grammar: { kick: 'funkKick', snare: 'funkSnare', hats: 'funkHats' },
  groove: 'funk',
  playing: { bass: 'funk', chords: 'scratch', perc: 'none' },
  palette: { voiceGrit: 0.3, vibraslap: true, accent: 'horns', drums: 'recorded', perc: 'none', chords: 'guitar', amp: 'clean', hook: 'voice', bass: 'electric', warm: true, pump: false, mix: 'boombap' },
  // Stripped back: the groove and the riff (the stripped end of the richness range is this style).
  intent: { mood: 0.55, order: 1, richness: 0.3 },
};

export const FUNK: Family = {
  id: 'funk',
  noLift: true,
  name: 'Funk',
  group: 'Soul & funk',
  description:
    '70s funk: a syncopated, popping bass, an electric piano stabbing round the beat, 16th hats with an open hat lifting into each bar, synth brass on the hits, minor and dorian sevenths, a deep pocket',
  tempo: [96, 112],
  swing: [0.06, 0.14],
  modes: ['dorian', 'mixolydian'],
  tonics: [4, 9, 2, 7], // E, A, D, G
  progressions: [
    { degrees: [0, 3], barsPerChord: 2, notes: 4, colour: 'simple', weight: 4, note: 'i7–IV7 in dorian, two bars each' },
    { degrees: [0], barsPerChord: 4, notes: 5, colour: 'simple', weight: 3, note: 'the i9 vamp' },
    { degrees: [0, 6, 3, 0], barsPerChord: 1, notes: 4, colour: 'simple', weight: 2, note: 'i7–VII7–IV7–i7' },
    { degrees: [0, 3], barsPerChord: 2, notes: 5, colour: 'rich', weight: 1, note: 'the vamp with ninths' },
  ],
  richness: 0.2,
  scat: 0.45,
  silence: 0.6,
  sections: {
    intro: { bars: [2, 4], intent: { energy: [0.55, 0.65] }, roles: ['drums', 'bass', 'hook'], kind: 'intro' },
    groove: { bars: [8, 16], intent: { energy: [0.65, 0.7], density: [0.6, 0.6] }, roles: ['drums', 'bass', 'chords', 'hook'] },
    chorus: { bars: [8], intent: { energy: [0.85, 0.85], density: [0.75, 0.75] }, roles: ['drums', 'bass', 'chords', 'hook'], kind: 'drop' },
    break: { bars: [4], intent: { energy: [0.55, 0.6] }, roles: ['drums', 'bass'], kind: 'break' },
    outro: { bars: [4, 8], intent: { energy: [0.75, 0.55] }, roles: ['drums', 'bass', 'chords'] },
  },
  forms: [
    ['intro', 'groove', 'chorus', 'groove', 'break', 'chorus', 'outro'],
    ['intro', 'groove', 'chorus', 'chorus', 'outro'],
  ],
  grammar: { kick: 'funkKick', snare: 'funkSnare', hats: 'funkHats' },
  groove: 'funk',
  playing: { bass: 'funk', chords: 'stabs', perc: 'none' },
  palette: { voiceGrit: 0.28, vibraslap: true, accent: 'brass', drums: 'recorded', perc: 'none', chords: 'epiano', hook: 'voice', bass: 'electric', warm: true, pump: false, mix: 'boombap' },
  intent: { mood: 0.4, order: 1, warmth: 0.6 },
};

export const SOUL_BALLAD: Family = {
  id: 'soul-ballad',
  name: 'Soul ballad',
  group: 'Soul & funk',
  description:
    'A slow 60s soul ballad in twelve-eight: the piano in triplets, a heavy backbeat on the second big beat, the bass walking into each chord, a voice crying out with gospel runs',
  meter: '6/8',
  tempo: [50, 64], // dotted quarters
  swing: [0, 0],
  modes: ['ionian', 'mixolydian'],
  tonics: [7, 2, 9, 5, 0], // G, D, A, F, C
  progressions: [
    { degrees: [0, 5, 3, 4], barsPerChord: 1, notes: 4, colour: 'simple', weight: 4, note: 'I–vi–IV–V' },
    { degrees: [0, 3], barsPerChord: 2, notes: 4, colour: 'simple', weight: 3, note: 'I–IV, two bars each' },
    { degrees: [0, 2, 3, 4], barsPerChord: 1, notes: 4, colour: 'simple', weight: 2, note: 'I–iii–IV–V' },
  ],
  melody: 'plaintive',
  melisma: 0.5,
  scat: 0,
  silence: 0.4,
  sections: {
    intro: { bars: [2], intent: { energy: [0.35, 0.4] }, roles: ['bass', 'chords', 'hook'], kind: 'intro' },
    verse: { bars: [8], intent: { energy: [0.45, 0.5], density: [0.4, 0.4] }, roles: ['drums', 'bass', 'chords', 'hook'] },
    chorus: { bars: [8], intent: { energy: [0.65, 0.7], density: [0.55, 0.55] }, roles: ['drums', 'bass', 'chords', 'hook'], kind: 'drop' },
    outro: { bars: [4], intent: { energy: [0.55, 0.35] }, roles: ['bass', 'chords', 'hook'] },
  },
  forms: [['intro', 'verse', 'chorus', 'verse', 'chorus', 'chorus', 'outro']],
  grammar: { kick: 'rockKick', snare: 'rockSnare', hats: 'rockHats' },
  groove: 'ballad',
  playing: { bass: 'oompah', chords: 'pulse', perc: 'none' },
  // The organ under everything, the group under the choruses and answering the lead (what made Motown, 20 Nov).
  respond: true,
  oohs: 'chorus',
  palette: { voiceGrit: 0.18,
    accent: 'none', padUnder: true, drums: 'recorded', perc: 'none', chords: 'piano', hook: 'voice', bass: 'electric', warm: true, pump: false, mix: 'boombap',
    levels: { kick: -2, snare: -2, hat: -2, pad: 3, backing: 3 },
  },
  intent: { mood: 0.6, order: 1, warmth: 0.65 },
};
