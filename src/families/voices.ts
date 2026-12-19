// Voices and hands (19 Dec): a style of voice and rhythm, by the author's choice past "no new styles for the moment". Their words
// (18 Dec, LEADS 20): "how it sounds without music - just the rhythm and sounds of the voice - like reading a poem… then add music but no
// instruments (eg acapella or solo singing), then we can layer in musical background and call-and-respond… lead voice over a choir".
// And on 19 Dec: "I'd like to do 9 - particularly the style build on voice and rhythm".
//
// So: no instruments. The voice alone to begin; the verse half-spoken, told as a story, over stomps and claps; the chorus called and
// answered by a group, who sing it with the lead; a choir that grows chorus by chorus; a passage of voices alone before the last chorus.
// In the spirit of work songs, gospel's call and response, playground chants and stomp-and-clap folk; no song's words, tune or rhythm.

import type { Family } from './types.ts';

export const VOICES: Family = {
  id: 'voices',
  name: 'Voices and hands',
  group: 'Folk',
  description:
    'Nothing but people: a voice alone, then the story half-spoken over stomps and claps, a crowd answering the chorus and singing it back, a choir growing under it, and the voices alone before the last time round',
  tempo: [84, 104],
  swing: [0.02, 0.08],
  modes: ['ionian', 'mixolydian', 'dorian', 'aeolian'],
  tonics: [0, 2, 5, 7, 9], // C, D, F, G, A
  // Simple, so the voices find their parts (the choir writes its four from these).
  progressions: [
    { degrees: [0, 3, 0, 4], barsPerChord: 1, notes: 3, colour: 'simple', weight: 3, note: 'I–IV–I–V' },
    { degrees: [0, 5, 3, 4], barsPerChord: 1, notes: 3, colour: 'simple', weight: 2, note: 'I–vi–IV–V' },
    { degrees: [0, 3], barsPerChord: 2, notes: 3, colour: 'simple', weight: 2, note: 'I–IV, two bars each' },
    { degrees: [0, 6, 5, 6], barsPerChord: 1, notes: 3, colour: 'simple', weight: 1, note: 'i–VII–VI–VII (in the minor modes)' },
  ],
  richness: 0,
  adventure: 0.2,
  scat: 0,
  silence: 0.3,
  // The verse told as a story, half-spoken (the persona): its own tune in nearly every piece.
  ownVerse: { tune: 0.95, view: 0.3 },
  tells: true,
  persona: { spoken: true },
  respond: true,
  oohs: 'chorus',
  sections: {
    // The voice alone.
    intro: { bars: [2, 4], intent: { energy: [0.4, 0.45], density: [0.3, 0.3] }, roles: ['hook'], kind: 'intro' },
    verse: { bars: [8], intent: { energy: [0.5, 0.6], density: [0.45, 0.5] }, roles: ['drums', 'hook'] },
    chorus: { bars: [8], intent: { energy: [0.8, 0.9], density: [0.65, 0.7] }, roles: ['drums', 'hook'], kind: 'drop' },
    // The voices alone: the chorus's tune with the choir, no hands or feet.
    alone: { bars: [4], intent: { energy: [0.6, 0.65], density: [0.5, 0.5] }, roles: ['hook'], kind: 'drop' },
    outro: { bars: [2], intent: { energy: [0.5, 0.35] }, roles: ['hook'] },
  },
  forms: [
    ['intro', 'verse', 'chorus', 'verse', 'chorus', 'alone', 'chorus', 'outro'],
    ['intro', 'chorus', 'verse', 'chorus', 'verse', 'alone', 'chorus', 'chorus', 'outro'],
  ],
  // (The grammars aren't played: the stomp groove is hands and feet, grooves.ts.)
  grammar: { kick: 'anthemKick', snare: 'anthemSnare', hats: 'noHats' },
  groove: 'stomp',
  playing: { bass: 'beat', chords: 'strum', perc: 'none' },
  palette: { voiceGrit: 0, accent: 'none', drums: 'recorded', perc: 'recorded', chords: 'piano', hook: 'voice', bass: 'electric', gang: true, warm: true, pump: false, mix: 'boombap', levels: { hook: -2, perc: 3 } },
  intent: { mood: 0.65, order: 0.9, warmth: 0.7, space: 0.5 },
};
