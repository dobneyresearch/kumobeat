// From a style's recipe to sound: which session style and sounds it uses, which recorded sets to load, and which
// instrument plays each composed note.

import type { NoteEvent } from '../compose/types.ts';
import { makeRng } from '../core/rng.ts';
import type { Family } from '../families/types.ts';
import { loadSampleSet, type SampleSet } from '../sound/instruments/sampler.ts';
import { requiredSets, resolveSound, type Part, type SetName, type SoundOptions, type Style } from '../sound/session.ts';

/**
 * The tune instruments that suit each style, its own first. A piece plays one of them, chosen by its seed, so the
 * tune isn't always the same few sounds (the author, 19 Nov: "we need more hook sounds").
 */
export const STYLE_HOOKS: Record<string, SoundOptions['hook'][]> = {
  'euro-house': ['pluck', 'marimba', 'vibes', 'clarinet', 'violin', 'glock'],
  'deep-house': ['pluck', 'vibes', 'piano', 'clarinet', 'harp'],
  'afro-house': ['marimba', 'kalimba', 'flute', 'pluck'],
  'nu-disco': ['vibes', 'pluck', 'violin', 'glock'],
  'uk-garage': ['pluck', 'vibes', 'marimba', 'harp', 'glock'],
  'liquid-dnb': ['vibes', 'piano', 'harp', 'flute'],
  'boom-bap': ['vibes', 'piano', 'sax', 'harp'],
  'trap': ['piano', 'glock', 'flute', 'violin'],
  'lo-fi': ['kalimba', 'vibes', 'piano', 'harp', 'clarinet'],
  'bossa-nova': ['flute', 'clarinet', 'vibes', 'harmonica'],
  'cafe-jazz': ['sax', 'clarinet', 'vibes', 'violin'],
  'euro-pop': ['pluck', 'clarinet', 'marimba', 'vibes', 'violin', 'harmonica', 'ocarina'],
  'amapiano': ['vibes', 'marimba', 'kalimba', 'flute'],
  'reggaeton': ['marimba', 'pluck', 'flute', 'ocarina'],
  'ska': ['horns', 'harmonica', 'clarinet', 'sax'],
};

/**
 * How often each tune instrument comes up when nobody has chosen one, relative to the rest. The author finds plinky
 * or squeaky sounds grating (19 Nov: the glockenspiel, ocarina, harmonica and the soft synth pluck), so they come up
 * rarely; chosen under More controls, any instrument plays.
 */
export const HOOK_PREFERENCE: Partial<Record<SoundOptions['hook'], number>> = { glock: 0.1, ocarina: 0.1, harmonica: 0.1, pluck: 0.2 };

/**
 * The tune instrument a piece plays when the listener hasn't chosen one: one of its style's, by its seed. The style's
 * own counts three times as much as each of the others (unless it is one of the author's dislikes, which count
 * for little wherever they are).
 */
export function hookFor(f: Family, seed: number): SoundOptions['hook'] {
  const choices = STYLE_HOOKS[f.id] ?? [f.palette.hook];
  const weights = choices.map((h, i) => HOOK_PREFERENCE[h] ?? (i === 0 ? 3 : 1));
  let x = makeRng(seed, 'hook-sound').next() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < choices.length; i++) if ((x -= weights[i]!) < 0) return choices[i]!;
  return choices[choices.length - 1]!;
}

/** The family's palette as a session style and sound options (with a seed, the piece's own tune instrument). */
export function soundFor(f: Family, overrides: Partial<SoundOptions> = {}, seed?: number): { style: Style; sound: Partial<SoundOptions> } {
  const p = f.palette;
  return {
    style: p.mix ?? (p.pump ? 'house' : 'boombap'),
    sound: {
      drums: p.drums,
      perc: p.perc === 'recorded' ? 'recorded' : 'synth',
      keys: p.chords === 'pad' ? 'piano' : p.chords,
      hook: seed === undefined ? p.hook : hookFor(f, seed),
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
