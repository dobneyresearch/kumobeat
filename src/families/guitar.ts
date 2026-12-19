// The guitar bands (19 Nov, the author: "The Kinks for a British feel with more guitar work, particularly rhythm
// guitar with lead on top", "grunge", "metal"): styles in the spirit of those sounds, not anyone's songs. Rhythm
// guitar is rhythm as much as harmony (the chk on 2 and 4, palm mutes), as the voice's consonants are; the lead
// sings on top, bending and shaking as a singer would.

import { VERSE } from './verse.ts';
import type { Family } from './types.ts';

export const BRITISH_BEAT: Family = {
  id: 'british-beat',
  // The verse: its own tune in some pieces, another mode in fewer (26 Nov).
  ownVerse: VERSE,
  name: 'British beat',
  group: 'Guitar bands',
  description:
    'A mid-60s British beat group: a jangly strummed guitar with the chk on 2 and 4, a lead guitar singing on top, a melodic bass, a tight kit, bright major chords and the flat seventh (I–IV–V, I–♭VII–IV)',
  tempo: [123, 131], // About 127, near Britpop's (23 Nov, the author).
  swing: [0, 0.05],
  modes: ['ionian', 'mixolydian'],
  tonics: [7, 9, 2, 4, 0], // G, A, D, E, C: the guitar's keys
  progressions: [
    { degrees: [0, 3, 4, 3], barsPerChord: 1, notes: 3, colour: 'simple', weight: 4, note: 'I–IV–V–IV' },
    { degrees: [0, 6, 3, 0], barsPerChord: 1, notes: 3, colour: 'simple', weight: 3, note: 'I–♭VII–IV–I (in mixolydian): the British beat move' },
    { degrees: [0, 5, 3, 4], barsPerChord: 1, notes: 3, colour: 'simple', weight: 2, note: 'I–vi–IV–V' },
    { degrees: [0, 3], barsPerChord: 2, notes: 3, colour: 'simple', weight: 2, note: 'I–IV, two bars each' },
    { degrees: [0, 2, 3, 4], barsPerChord: 1, notes: 4, colour: 'rich', weight: 1, note: 'I–iii–IV–V with sevenths' },
  ],
  richness: 0.15,
  scat: 0.25,
  silence: 0.6,
  sections: {
    intro: { bars: [2, 4], intent: { energy: [0.5, 0.6] }, roles: ['drums', 'chords', 'hook'], kind: 'intro' },
    verse: { bars: [8], intent: { energy: [0.55, 0.6], density: [0.5, 0.5] }, roles: ['drums', 'bass', 'chords', 'hook'] },
    chorus: { bars: [8], intent: { energy: [0.8, 0.85], density: [0.65, 0.65] }, roles: ['drums', 'bass', 'chords', 'hook'], kind: 'drop' },
    middle: { bars: [8], intent: { energy: [0.55, 0.65] }, roles: ['drums', 'bass', 'chords'], harmony: 'bridge' },
    break: { bars: [4], intent: { energy: [0.45, 0.5] }, roles: ['drums', 'bass', 'chords'], kind: 'break' },
    outro: { bars: [4], intent: { energy: [0.6, 0.45] }, roles: ['drums', 'bass', 'chords', 'hook'] },
  },
  forms: [
    ['intro', 'verse', 'chorus', 'verse', 'chorus', 'middle', 'chorus', 'outro'],
    ['intro', 'chorus', 'verse', 'chorus', 'break', 'chorus', 'outro'],
  ],
  grammar: { kick: 'rockKick', snare: 'rockSnare', hats: 'rockHats' },
  groove: 'rock',
  playing: { bass: 'beat', chords: 'strum', perc: 'none' },
  // The verse low, the chorus up.
  persona: { lowVerse: true },
  palette: { voiceGrit: 0.22, accent: 'guitar', drums: 'recorded', perc: 'none', chords: 'guitar', amp: 'jangle', hook: 'voice', bass: 'electric', warm: true, pump: false, mix: 'boombap' },
  intent: { mood: 0.7, order: 1, warmth: 0.6 },
};

export const GRUNGE: Family = {
  id: 'grunge',
  // The verse: its own tune in some pieces, another mode in fewer (26 Nov).
  ownVerse: VERSE,
  name: 'Grunge',
  group: 'Guitar bands',
  description:
    'Early-90s grunge: quiet, palm-muted verses and loud, distorted choruses on power chords, a heavy kit, driving 8th-note bass, dark and brooding minor keys',
  tempo: [92, 124],
  swing: [0, 0.03],
  modes: ['aeolian', 'dorian'],
  tonics: [4, 2, 7, 9, 0], // E, D, G, A, C
  progressions: [
    { degrees: [0, 5, 2, 6], barsPerChord: 1, notes: 3, colour: 'simple', weight: 4, note: 'i–VI–III–VII' },
    { degrees: [0, 3], barsPerChord: 2, notes: 3, colour: 'simple', weight: 3, note: 'i–iv, two bars each' },
    { degrees: [0, 6, 5, 5], barsPerChord: 1, notes: 3, colour: 'simple', weight: 3, note: 'i–VII–VI' },
    { degrees: [0, [1, 'phrygian'], 0, 6], barsPerChord: 1, notes: 3, colour: 'simple', weight: 2, note: 'i–♭II–i–VII: the half-step lurch' },
  ],
  silence: 0.5,
  sections: {
    intro: { bars: [2, 4], intent: { energy: [0.35, 0.4] }, roles: ['chords', 'hook'], kind: 'intro' },
    verse: { bars: [8], intent: { energy: [0.4, 0.45], density: [0.4, 0.4] }, roles: ['drums', 'bass', 'chords', 'hook'] },
    pre: { bars: [4], intent: { energy: [0.5, 0.65], tension: [0.4, 0.8] }, roles: ['drums', 'bass', 'chords'], kind: 'build' },
    chorus: { bars: [8], intent: { energy: [0.9, 0.9], density: [0.7, 0.7] }, roles: ['drums', 'bass', 'chords', 'hook'], kind: 'drop' },
    break: { bars: [4], intent: { energy: [0.3, 0.35] }, roles: ['chords', 'bass'], kind: 'break' },
    outro: { bars: [4], intent: { energy: [0.85, 0.5] }, roles: ['drums', 'bass', 'chords'] },
  },
  forms: [
    ['intro', 'verse', 'pre', 'chorus', 'verse', 'pre', 'chorus', 'break', 'chorus', 'outro'],
    ['intro', 'verse', 'chorus', 'verse', 'chorus', 'outro'],
  ],
  grammar: { kick: 'rockKick', snare: 'rockSnare', hats: 'rockHats' },
  groove: 'rock',
  playing: { bass: 'eighths', chords: 'power', perc: 'none' },
  // (The lead 4 dB up, 18 Dec: the new voice, the band's grit kept off it, sat 13.1 dB under this band before the rider, the old voice 5.4;
  // the rider could only bring it to -7.2.)
  palette: { accent: 'guitar', drums: 'recorded', perc: 'none', chords: 'guitar', amp: 'crunch', hook: 'voice', bass: 'electric', warm: false, pump: false, mix: 'boombap', levels: { hook: 4 } },
  // The earth: gritty, close.
  intent: { mood: 0.25, order: 1, grit: 0.5, space: 0.4 },
};

export const METAL: Family = {
  id: 'metal',
  // The verse: its own tune in some pieces, another mode in fewer (26 Nov).
  ownVerse: VERSE,
  name: 'Metal',
  group: 'Guitar bands',
  description:
    'Heavy metal: palm-muted 16th-note chugs and ringing power chords in a dark minor or phrygian key, a double kick, the ride and crash, and a lead guitar screaming on top',
  tempo: [100, 144],
  // Complex runs into the long notes, and pedal-point licks (23 Nov, the author).
  shred: 0.85,
  swing: [0, 0.02],
  modes: ['aeolian', 'phrygian'],
  tonics: [4, 2, 11, 9], // E, D, B, A
  progressions: [
    { degrees: [0, 5, 6, 0], barsPerChord: 1, notes: 3, colour: 'simple', weight: 4, note: 'i–VI–VII–i' },
    { degrees: [0, [1, 'phrygian']], barsPerChord: 2, notes: 3, colour: 'simple', weight: 3, note: 'i–♭II: the phrygian menace' },
    { degrees: [0, 3, 5, 6], barsPerChord: 1, notes: 3, colour: 'simple', weight: 2, note: 'i–iv–VI–VII' },
  ],
  silence: 0.5,
  sections: {
    intro: { bars: [2, 4], intent: { energy: [0.6, 0.7] }, roles: ['drums', 'chords', 'hook'], kind: 'intro' },
    verse: { bars: [8], intent: { energy: [0.55, 0.6], density: [0.5, 0.55] }, roles: ['drums', 'bass', 'chords', 'hook'] },
    pre: { bars: [4], intent: { energy: [0.6, 0.75], tension: [0.5, 0.9] }, roles: ['drums', 'bass', 'chords'], kind: 'build' },
    chorus: { bars: [8], intent: { energy: [0.95, 0.95], density: [0.8, 0.8] }, roles: ['drums', 'bass', 'chords', 'hook'], kind: 'drop' },
    riff: { bars: [8], intent: { energy: [0.85, 0.9], density: [0.7, 0.7] }, roles: ['drums', 'bass', 'chords'], harmony: 'bridge' },
    outro: { bars: [4], intent: { energy: [0.9, 0.6] }, roles: ['drums', 'bass', 'chords'] },
  },
  forms: [
    ['intro', 'verse', 'pre', 'chorus', 'verse', 'pre', 'chorus', 'riff', 'chorus', 'outro'],
    ['intro', 'verse', 'chorus', 'verse', 'chorus', 'outro'],
  ],
  grammar: { kick: 'metalKick', snare: 'metalSnare', hats: 'metalHats' },
  groove: 'metal',
  playing: { bass: 'eighths', chords: 'chug', perc: 'none' },
  // The tune 4 dB up against the wall of guitars (it sat 11 dB under the band, more than the rider's 6 dB can make
  // up).
  palette: { accent: 'guitar', drums: 'recorded', perc: 'none', chords: 'guitar', amp: 'metal', twin: true, hook: 'guitar', bass: 'electric', warm: false, pump: false, mix: 'boombap', levels: { hook: 7 }, hookTrim: 3 },
  intent: { mood: 0.15, order: 1, grit: 0.7, space: 0.45 },
};

/**
 * Stadium rock, the anthem (23 Nov, the author): a chorus for fifty thousand. Half-time verses close and low, a stomp
 * and a build into a huge chorus, driven power chords ringing, a choir and strings swelling under the last ones, the
 * voice leading a gang of backing singers, a lead guitar solo; big, never gritty.
 */
export const ANTHEM: Family = {
  id: 'anthem',
  name: 'Anthem',
  group: 'Guitar bands',
  // Rebuilt 24 Nov (the author: "very like British Beat… strong power chords and punchy da-ba-da-ba-da-ba-da-ba DAH DAH
  // DAH DAH, bold, uplifting melodies, driving beats, and big emotional builds designed for crowd sing-alongs"; We Will
  // Rock You, Rock and Roll Part 2, Titanium, Right Here Right Now, Get Ready for This): a stomp and a clap, power
  // chords hit on the beat, a tune of quick notes and then big ones for a crowd to shout, builds into huge choruses.
  description:
    'Crowd anthems: a stomp-stomp-clap beat turning into the kick on every beat, power chords hit hard, a tune of quick notes and then four big ones for a crowd to shout, builds that drop into huge sing-along choruses, a choir behind the last',
  tempo: [112, 132],
  swing: [0, 0.02],
  modes: ['ionian', 'mixolydian', 'aeolian'],
  tonics: [4, 9, 2, 7, 0], // E, A, D, G, C
  progressions: [
    { degrees: [0, 4, 5, 3], barsPerChord: 1, notes: 3, colour: 'simple', weight: 4, note: 'I–V–vi–IV' },
    { degrees: [5, 3, 0, 4], barsPerChord: 1, notes: 3, colour: 'simple', weight: 3, note: 'vi–IV–I–V' },
    { degrees: [0, 6, 3, 0], barsPerChord: 1, notes: 3, colour: 'simple', weight: 3, note: 'I–♭VII–IV–I' },
    { degrees: [0, 3], barsPerChord: 2, notes: 3, colour: 'simple', weight: 2, note: 'I–IV, two bars each' },
  ],
  richness: 0,
  adventure: 0.2,
  scat: 0,
  silence: 0.2,
  // (Always its own: the common cells' lilting three-three-twos don't belong in a stadium, the author, 25 Nov.)
  hookCellsShare: 1,
  hookCells: [
    // da-ba-da-ba-da-ba-da-ba DAH DAH DAH DAH
    [[0, 2], [2, 2], [4, 2], [6, 2], [8, 2], [10, 2], [12, 2], [14, 2], [16, 3], [20, 3], [24, 3], [28, 4]],
    // da-ba-da-ba-da-ba-DAH, DAH DAH DAH DAH (a push into the second bar)
    [[0, 2], [2, 2], [4, 2], [6, 2], [8, 2], [10, 2], [12, 4], [16, 3], [20, 3], [24, 3], [28, 4]],
    // the chant: DAH DAH DAH-DAH, da-ba-da-ba DAH DAH
    [[0, 4], [4, 4], [8, 2], [10, 6], [16, 2], [18, 2], [20, 2], [22, 2], [24, 4], [28, 4]],
    // da-ba-da-ba DAH, da-ba-da-ba DAH, DAH DAH DAH DAH
    [[0, 2], [2, 2], [4, 2], [6, 2], [8, 4], [12, 1], [13, 1], [14, 2], [16, 3], [20, 3], [24, 3], [28, 4]],
  ],
  sections: {
    intro: { bars: [4], intent: { energy: [0.6, 0.65], density: [0.4, 0.4] }, roles: ['drums', 'hook'], kind: 'intro' },
    verse: { bars: [8], intent: { energy: [0.6, 0.65], density: [0.45, 0.5] }, roles: ['drums', 'bass', 'chords', 'hook'], harmony: 'verse' },
    pre: { bars: [4], intent: { energy: [0.65, 0.95], tension: [0.5, 1] }, roles: ['drums', 'bass', 'chords', 'hook'], kind: 'build' },
    chorus: { bars: [8], intent: { energy: [1, 1], density: [0.8, 0.8] }, roles: ['drums', 'bass', 'chords', 'hook'], kind: 'drop' },
    // The crowd alone: the stomp and the chant, before the last build.
    chant: { bars: [4], intent: { energy: [0.7, 0.75], density: [0.4, 0.4] }, roles: ['drums', 'hook'], kind: 'break' },
    outro: { bars: [4], intent: { energy: [1, 0.8] }, roles: ['drums', 'bass', 'chords', 'hook'] },
  },
  forms: [
    ['intro', 'verse', 'pre', 'chorus', 'verse', 'pre', 'chorus', 'chant', 'pre', 'chorus', 'chorus', 'outro'],
    ['intro', 'chorus', 'verse', 'pre', 'chorus', 'chant', 'pre', 'chorus', 'outro'],
  ],
  grammar: { kick: 'anthemKick', snare: 'anthemSnare', hats: 'rockHats' },
  groove: 'rock',
  playing: { bass: 'eighths', chords: 'power', perc: 'none' },
  palette: { voiceGrit: 0.22, accent: 'guitar', padUnder: true, drums: 'recorded', perc: 'recorded', chords: 'guitar', amp: 'drive', hook: 'voice', bass: 'electric', gang: true, toms: true, warm: false, pump: false, mix: 'boombap', levels: { pad: -4, hook: 3, snare: 2, kick: 2 } },
  // Big and open.
  intent: { mood: 0.75, order: 1, warmth: 0.35, grit: 0.1, space: 0.55 },
};
