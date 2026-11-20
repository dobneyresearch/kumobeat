// From a style's recipe to sound: which session style and sounds it uses, which recorded sets to load, and which
// instrument plays each composed note.

import { rejectionWeight } from './rejections.ts';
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
  'euro-house': ['pluck', 'marimba', 'vibes', 'clarinet', 'violin', 'glock', 'lead', 'voice'],
  'deep-house': ['pluck', 'vibes', 'piano', 'clarinet', 'harp', 'voice', 'square', 'bells'],
  'afro-house': ['marimba', 'kalimba', 'flute', 'pluck', 'voice'],
  'nu-disco': ['vibes', 'pluck', 'violin', 'glock', 'brass', 'talkbox', 'lead'],
  'uk-garage': ['pluck', 'vibes', 'marimba', 'harp', 'glock', 'voice', 'square'],
  'liquid-dnb': ['vibes', 'piano', 'harp', 'flute', 'voice', 'square'],
  'boom-bap': ['vibes', 'piano', 'sax', 'harp', 'square'],
  'trap': ['piano', 'glock', 'flute', 'violin', 'bells', 'lead'],
  'lo-fi': ['kalimba', 'vibes', 'piano', 'harp', 'clarinet', 'square', 'voice'],
  'bossa-nova': ['flute', 'clarinet', 'vibes', 'harmonica', 'voice'],
  'cafe-jazz': ['sax', 'clarinet', 'vibes', 'violin', 'voice'],
  'euro-pop': ['pluck', 'clarinet', 'marimba', 'vibes', 'violin', 'harmonica', 'ocarina', 'lead', 'voice', 'brass'],
  'amapiano': ['vibes', 'marimba', 'kalimba', 'flute', 'voice'],
  'reggaeton': ['marimba', 'pluck', 'flute', 'ocarina', 'lead'],
  // The voice carries the tune and the horns pick out the accents (the author, 19 Nov); or the horns take the tune.
  'ska': ['voice', 'horns', 'horns', 'harmonica', 'clarinet', 'sax'],
  // The guitar bands: the lead guitar, or a voice ("ba ba ba", or the dark ooh of grunge), or a harmonica.
  // The style's own first; the lead guitar listed more than once comes up as often.
  'british-beat': ['voice', 'guitar', 'guitar', 'harmonica'],
  'grunge': ['voice', 'guitar'],
  'metal': ['voice', 'guitar', 'guitar', 'guitar'],
  'motown': ['voice', 'sax', 'violin', 'vibes'],
  'soul': ['voice', 'horns', 'sax', 'guitar'],
  'funk': ['voice', 'talkbox', 'lead', 'brass', 'sax'],
  'disco': ['voice', 'violin', 'brass', 'flute'],
  'euro-disco': ['voice', 'piano', 'violin'],
  'furniture': ['piano', 'harp', 'clarinet'],
  'celtic-air': ['voice', 'flute', 'violin', 'harp'],
  'swing-crooner': ['voice', 'sax', 'clarinet', 'vibes'],
  'pub-folk': ['voice', 'whistle', 'violin'],
  // The whistle first: the fiddle sat 7 dB under the band in this mix (20 Nov).
  'irish-jig': ['whistle', 'violin', 'flute', 'accordion'],
  'chanson': ['accordion', 'voice', 'violin', 'clarinet'],
  // (20 Nov) The new four: chanson's voice with grit, the clarinet or the accordion; country's fiddle, harmonica and
  // twangy guitar; reggae's voice and melodica-like harmonica; Britpop's voice, or the lead guitar.
  'french-chanson': ['voice', 'voice', 'clarinet', 'accordion', 'violin'],
  'country': ['voice', 'violin', 'harmonica', 'guitar'],
  'reggae': ['voice', 'voice', 'harmonica', 'horns'],
  'britpop': ['voice', 'voice', 'guitar'],
  'soul-ballad': ['voice', 'sax', 'voice'],
};

/**
 * What plays the pad in each style (where it isn't the detuned saws): the string ensemble for disco and pop, a
 * choir for the deep, liquid and mellow styles (and the lake). A piece plays one, chosen by its seed.
 */
export const STYLE_PADS: Record<string, SoundOptions['pad'][]> = {
  'euro-house': ['saw', 'strings'],
  'deep-house': ['saw', 'choir'],
  'nu-disco': ['strings', 'saw'],
  'uk-garage': ['saw', 'choir'],
  'liquid-dnb': ['choir', 'saw', 'strings'],
  'lo-fi': ['saw', 'choir'],
  'bossa-nova': ['strings', 'choir'],
  'cafe-jazz': ['strings'],
  'euro-pop': ['strings', 'saw'],
  'amapiano': ['saw', 'choir'],
  'trap': ['saw', 'choir'],
  'celtic-air': ['choir'],
  'swing-crooner': ['strings'],
  'motown': ['organ'],
  'disco': ['strings'],
  'euro-disco': ['strings', 'choir'],
  'soul-ballad': ['organ'],
  'pub-folk': ['accordion'],
  'french-chanson': ['accordion'],
  'reggae': ['organ'],
  'britpop': ['strings'],
};

/** Styles where the bass is sometimes an acid line (one piece in five), and the synth bass otherwise. */
export const ACID_STYLES = ['euro-house', 'deep-house'];

/**
 * How often each tune instrument comes up when nobody has chosen one, relative to the rest. The author finds plinky
 * or squeaky sounds grating (19 Nov: the glockenspiel, ocarina, harmonica and the soft synth pluck), so they come up
 * rarely; chosen under More controls, any instrument plays.
 */
export const HOOK_PREFERENCE: Partial<Record<SoundOptions['hook'], number>> = { glock: 0.1, ocarina: 0.1, harmonica: 0.1, pluck: 0.2, bells: 0.2 };

/**
 * The tune instrument a piece plays when the listener hasn't chosen one: one of its style's, by its seed. The style's
 * own counts three times as much as each of the others (unless it is one of the author's dislikes, which count
 * for little wherever they are).
 */
export function hookFor(f: Family, seed: number): SoundOptions['hook'] {
  const choices = STYLE_HOOKS[f.id] ?? [f.palette.hook];
  // Less often what the listener has rejected with the Lead tweaker (the rejection model, 20 Nov).
  const weights = choices.map((h, i) => (HOOK_PREFERENCE[h] ?? (i === 0 ? 3 : 1)) * rejectionWeight('lead', h, f.id));
  let x = makeRng(seed, 'hook-sound').next() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < choices.length; i++) if ((x -= weights[i]!) < 0) return choices[i]!;
  return choices[choices.length - 1]!;
}

/** The pad a piece plays: one of its style's, by its seed (the detuned saws where the style has no others). */
export function padFor(f: Family, seed: number): SoundOptions['pad'] {
  const choices = STYLE_PADS[f.id] ?? ['saw'];
  return choices[Math.floor(makeRng(seed, 'pad-sound').next() * choices.length)]!;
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
      ...(p.amp ? { amp: p.amp } : {}),
      ...(p.accent ? { accent: p.accent } : {}),
      ...(p.bassTrim ? { bassTrim: p.bassTrim } : {}),
      ...(p.levels ? { levels: p.levels } : {}),
      ...(p.bassBody !== undefined ? { bassBody: p.bassBody } : {}),
      ...(p.hookTrim ? { hookTrim: p.hookTrim } : {}),
      ...(p.looseness ? { looseness: p.looseness } : {}),
      hook: seed === undefined ? p.hook : hookFor(f, seed),
      pad: seed === undefined ? 'saw' : padFor(f, seed),
      warm: p.warm,
      bass: seed !== undefined && ACID_STYLES.includes(f.id) && (p.bass ?? 'synth') === 'synth' && makeRng(seed, 'acid').chance(0.2) ? 'acid' : p.bass,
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
  if (e.role === 'backing') return { part: 'backing', pitch: e.pitch };
  if (e.role === 'accents') return { part: 'accents', pitch: e.pitch };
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
    case 'tom':
      // The kit's toms, played on the snare's channel (the kit part maps them to its tom samples).
      return { part: 'snare', pitch: e.pitch };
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
