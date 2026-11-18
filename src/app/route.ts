// From a style's recipe to sound: which session style and sounds it uses, which recorded sets to load, and which
// instrument plays each composed note.

import type { NoteEvent } from '../compose/types.ts';
import type { Family } from '../families/types.ts';
import { loadSampleSet, type SampleSet } from '../sound/instruments/sampler.ts';
import { requiredSets, resolveSound, type Part, type SetName, type SoundOptions, type Style } from '../sound/session.ts';

/** The family's palette as a session style and sound options. */
export function soundFor(f: Family, overrides: Partial<SoundOptions> = {}): { style: Style; sound: Partial<SoundOptions> } {
  const p = f.palette;
  return {
    style: p.mix ?? (p.pump ? 'house' : 'boombap'),
    sound: {
      drums: p.drums,
      perc: p.perc === 'recorded' ? 'recorded' : 'synth',
      keys: p.chords === 'pad' ? 'piano' : p.chords,
      hook: p.hook,
      warm: p.warm,
      bass: p.bass,
      pump: p.pump,
      ...overrides,
    },
  };
}

/** Load every recorded sample set a sound needs (each set is fetched and decoded once, then cached). */
export async function loadSetsFor(style: Style, sound: Partial<SoundOptions>): Promise<Partial<Record<SetName, SampleSet>>> {
  const names = requiredSets(resolveSound(style, sound), style);
  const sets = await Promise.all(names.map((n) => loadSampleSet(`/sounds/${n}`)));
  return Object.fromEntries(names.map((n, i) => [n, sets[i]!]));
}

/** Which session part plays a composed note, and at what pitch. Null for voices not played yet (the crash). */
export function partOf(e: NoteEvent, style: Style, padChords = false): { part: Part; pitch: number } | null {
  if (e.role === 'bass') return { part: 'bass', pitch: e.pitch };
  if (e.role === 'chords') return { part: padChords ? 'pad' : 'keys', pitch: e.pitch };
  if (e.role === 'hook') return { part: 'hook', pitch: e.pitch };
  // The build's rising arpeggio is played by the hook's instrument: quick and clear, where a pad would smear it.
  if (e.role === 'texture') return { part: e.voice === 'rise' ? 'hook' : 'pad', pitch: e.pitch };
  switch (e.voice) {
    case 'kick':
      return { part: 'kick', pitch: 36 };
    case 'clap':
      return { part: 'clap', pitch: style === 'boombap' ? 38 : 39 };
    case 'snare':
      // Boom-bap's backbeat is its snare (the "clap" channel there); house builds have a snare of their own.
      return { part: style === 'boombap' ? 'clap' : 'snare', pitch: 38 };
    case 'crash':
      return { part: 'crash', pitch: 49 };
    case 'hat':
      return { part: 'hat', pitch: 42 };
    case 'openhat':
      return { part: 'hat', pitch: 46 };
    case 'ride':
      return { part: 'hat', pitch: 51 };
    case 'pedalhat':
      return { part: 'hat', pitch: 44 };
    case 'shaker':
      return { part: 'shaker', pitch: 70 };
    case 'conga':
      return { part: 'conga', pitch: e.pitch === 63 ? 64 : 57 };
    case 'perc':
      return { part: 'perc', pitch: e.pitch };
    default:
      return null;
  }
}
