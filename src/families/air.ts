// The air styles (19 Nov, the author: "something more ethereal: either Clannad or in towards classical like Satie
// (furniture music)"): styles in the spirit of those sounds, not anyone's music. Both live at the air end of the
// palette: wide, slow, with space between the notes and a long hall around them; no drums.

import { VERSE } from './verse.ts';
import type { Family } from './types.ts';

export const FURNITURE: Family = {
  id: 'furniture',
  name: 'Furniture music',
  group: 'Classical',
  description:
    'Music to be in the room with, after the French piano miniatures of the 1880s–1910s: slow, no drums, a low bass note held under soft seventh chords that sway between two without resolving, a plain tune on the piano, lots of space',
  tempo: [60, 76],
  swing: [0, 0],
  modes: ['ionian', 'lydian', 'dorian', 'mixolydian'],
  tonics: [2, 7, 0, 5], // D, G, C, F
  progressions: [
    { degrees: [3, 0], barsPerChord: 1, notes: 4, colour: 'simple', weight: 4, note: 'IVmaj7–Imaj7, swaying, never resolving' },
    { degrees: [0, 1], barsPerChord: 2, notes: 4, colour: 'simple', weight: 3, note: 'I–ii, two bars each' },
    { degrees: [0, 6], barsPerChord: 2, notes: 4, colour: 'simple', weight: 2, note: 'I–♭VII (in mixolydian)' },
    { degrees: [0, 5, 3, 0], barsPerChord: 2, notes: 4, colour: 'rich', weight: 1, note: 'I–vi–IV–I, two bars each' },
  ],
  richness: 0.4,
  scat: 0,
  silence: 0.1,
  // Furniture music, made to be lived with, plays longest: up to the limit.
  track: [240, 360],
  sections: {
    intro: { bars: [2, 4], intent: { energy: [0.15, 0.2] }, roles: ['bass', 'chords', 'hook'], kind: 'intro' },
    hook: { bars: [8], intent: { energy: [0.22, 0.25], density: [0.2, 0.2] }, roles: ['bass', 'chords', 'hook'] },
    // The other chords, the tune resting (it was fitted to the main ones).
    b: { bars: [8], intent: { energy: [0.2, 0.25] }, roles: ['bass', 'chords'], harmony: 'bridge' },
    rest: { bars: [4], intent: { energy: [0.15, 0.15] }, roles: ['bass', 'chords'], kind: 'break' },
    outro: { bars: [4], intent: { energy: [0.2, 0.1] }, roles: ['bass', 'chords'] },
  },
  forms: [
    ['intro', 'hook', 'b', 'hook', 'rest', 'hook', 'outro'],
    ['intro', 'hook', 'hook', 'rest', 'b', 'hook', 'outro'],
  ],
  grammar: { kick: 'houseKick', snare: 'backbeat', hats: 'rockHats' },
  playing: { bass: 'sub', chords: 'sway', perc: 'none' },
  palette: { accent: 'none', drums: 'synth', perc: 'none', chords: 'upright', hook: 'piano', bass: 'synth', bassTrim: -8, warm: true, pump: false, mix: 'house' },
  // The air: vast and still; barely an arrangement (a piano alone, mostly).
  arrange: 0.25,
  intent: { mood: 0.5, order: 1, energy: 0.2, density: 0.2, space: 0.8 },
};

export const CELTIC: Family = {
  id: 'celtic-air',
  // The verse: its own tune in some pieces, another mode in fewer (26 Nov).
  ownVerse: VERSE,
  name: 'Celtic air',
  group: 'Mellow',
  description:
    'An Irish air through a long hall: a drone on the home note, a soft choir, a harp answering, a voice carrying a modal tune with layered harmonies around it, slow and wide, no drums',
  tempo: [68, 88],
  swing: [0, 0.03],
  modes: ['dorian', 'aeolian', 'mixolydian'],
  tonics: [2, 9, 4, 7], // D, A, E, G
  progressions: [
    { degrees: [0, 6], barsPerChord: 2, notes: 3, colour: 'simple', weight: 4, note: 'i–VII, two bars each, over the drone' },
    { degrees: [0, 6, 5, 6], barsPerChord: 2, notes: 3, colour: 'simple', weight: 3, note: 'i–VII–VI–VII' },
    { degrees: [0, 2, 6, 0], barsPerChord: 2, notes: 3, colour: 'simple', weight: 2, note: 'i–III–VII–i' },
  ],
  scat: 0,
  silence: 0.1,
  sections: {
    intro: { bars: [4], intent: { energy: [0.2, 0.25] }, roles: ['bass', 'chords', 'hook'], kind: 'intro' },
    verse: { bars: [8], intent: { energy: [0.3, 0.35], density: [0.3, 0.3] }, roles: ['bass', 'chords', 'hook'] },
    // (The chorus opening out more, 19 Dec, the author: Celtic air's "chorus could come up more into the sound - too much in the background":
    // its tune had a thousand harmony notes around it, the backing singers nearly as strong. The energy up from 0.45-0.5, the tune 2 dB
    // up and the backing 2 dB back, and the fader ridden with the energy (crescendo 8: the chorus about 2.4 dB over the verse; the energy
    // and the levels alone moved it 0.2 dB, measured), below. ?celtic=old for as before.)
    hook: { bars: [8], intent: { energy: [0.58, 0.62], density: [0.45, 0.45] }, roles: ['bass', 'chords', 'hook'] },
    rest: { bars: [4], intent: { energy: [0.2, 0.2] }, roles: ['bass', 'chords'], kind: 'break' },
    outro: { bars: [4, 8], intent: { energy: [0.3, 0.15] }, roles: ['bass', 'chords', 'hook'] },
  },
  forms: [
    ['intro', 'verse', 'hook', 'verse', 'hook', 'rest', 'hook', 'outro'],
    ['intro', 'hook', 'verse', 'hook', 'outro'],
  ],
  grammar: { kick: 'houseKick', snare: 'backbeat', hats: 'rockHats' },
  playing: { bass: 'drone', chords: 'pad', perc: 'none' },
  palette: { accent: 'harp', stacked: true, drums: 'synth', perc: 'none', chords: 'pad', hook: 'voice', bass: 'synth', warm: false, pump: false, mix: 'house', levels: { hook: 2, backing: -2 }, crescendo: 8 },
  // Layers of voices: more of the arrangement than anywhere.
  arrange: 1.4,
  intent: { mood: 0.45, order: 1, energy: 0.3, density: 0.3, space: 0.9, warmth: 0.55 },
};
