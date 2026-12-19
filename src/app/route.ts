// From a style's recipe to sound: which session style and sounds it uses, which recorded sets to load, and which
// instrument plays each composed note.

import { rhythmFor } from '../families/rhythm.ts';
import type { GuitarLead } from '../sound/instruments/guitar.ts';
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
  // (22 Nov) Rebalanced towards what carries the lead on real records (LEADS.md, section 1): the voice first by far,
  // then electric guitar, synth lead, piano, sax, strings, horns and harmonica; the mallets and plucks mostly ear candy.
  // Each list keeps its style's own first; the leads real records use in each style are added, and USAGE (below)
  // weights the rest by how often they really lead.
  'euro-house': ['pluck', 'piano', 'lead', 'voice', 'sax', 'violin', 'marimba', 'vibes', 'clarinet', 'glock'],
  'deep-house': ['pluck', 'piano', 'voice', 'sax', 'vibes', 'square', 'clarinet', 'harp', 'bells'],
  'afro-house': ['marimba', 'kalimba', 'voice', 'flute', 'sax', 'pluck'],
  'nu-disco': ['vibes', 'lead', 'guitar', 'violin', 'brass', 'talkbox', 'sax', 'piano', 'pluck', 'glock'],
  'uk-garage': ['pluck', 'voice', 'lead', 'piano', 'square', 'vibes', 'marimba', 'harp', 'glock'],
  'liquid-dnb': ['vibes', 'piano', 'voice', 'sax', 'flute', 'square', 'harp'],
  'boom-bap': ['vibes', 'piano', 'sax', 'horns', 'flute', 'square', 'harp'],
  'trap': ['piano', 'flute', 'lead', 'guitar', 'violin', 'voice', 'bells', 'glock'],
  'lo-fi': ['kalimba', 'piano', 'guitar', 'sax', 'vibes', 'voice', 'clarinet', 'square', 'harp'],
  'bossa-nova': ['flute', 'voice', 'sax', 'guitar', 'piano', 'clarinet', 'vibes', 'harmonica'],
  'cafe-jazz': ['sax', 'clarinet', 'piano', 'violin', 'voice', 'vibes'],
  'euro-pop': ['pluck', 'voice', 'lead', 'piano', 'guitar', 'violin', 'sax', 'brass', 'clarinet', 'marimba', 'vibes', 'harmonica', 'ocarina'],
  'amapiano': ['vibes', 'piano', 'sax', 'voice', 'flute', 'marimba', 'kalimba'],
  'reggaeton': ['marimba', 'voice', 'lead', 'guitar', 'piano', 'pluck', 'flute', 'ocarina'],
  // The voice carries the tune and the horns pick out the accents (the author, 19 Nov); or the horns take the tune.
  'ska': ['voice', 'horns', 'horns', 'sax', 'clarinet'],
  // The guitar bands: the lead guitar, or a voice ("ba ba ba", or the dark ooh of grunge), or a harmonica.
  // The style's own first; the lead guitar listed more than once comes up as often.
  'british-beat': ['voice', 'guitar', 'guitar', 'voice', 'guitar', 'harmonica'],
  'grunge': ['voice', 'guitar', 'guitar'],
  // Metal's lead is the guitar (the author, 22 Nov).
  'metal': ['guitar', 'guitar', 'guitar', 'voice'],
  'motown': ['voice', 'sax', 'violin', 'piano', 'vibes'],
  'soul': ['voice', 'horns', 'sax', 'guitar', 'piano'],
  // (23 Nov, the author: the lead "still feels strange at times, particularly outside electronic music": funk and
  // disco take real horns, not the synth brass; funk's synth lead out, its talk box kept.)
  'funk': ['voice', 'talkbox', 'guitar', 'horns', 'horns', 'sax'],
  'disco': ['voice', 'violin', 'horns', 'horns', 'piano', 'flute'],
  'euro-disco': ['voice', 'piano', 'lead', 'violin'],
  // The learned cello, oboe and horn (23 Nov) where records use them: chamber colours.
  'furniture': ['piano', 'harp', 'clarinet', 'cello', 'oboe'],
  'celtic-air': ['voice', 'flute', 'violin', 'harp', 'cello'],
  'swing-crooner': ['voice', 'sax', 'clarinet', 'piano', 'horns', 'vibes'],
  // The whistle first: the fiddle sat 7 dB under the band in this mix (20 Nov).
  'irish-jig': ['whistle', 'flute', 'violin'],
  'chanson': ['accordion', 'voice', 'guitar'],
  // (20 Nov) The new four: chanson's voice with grit, the clarinet or the accordion; country's fiddle, harmonica and
  // twangy guitar; reggae's voice and melodica-like harmonica; Britpop's voice, or the lead guitar.
  'french-chanson': ['voice', 'voice', 'clarinet', 'accordion', 'violin', 'cello'],
  // The classic chanson (23 Nov): the big voice above all; the strings or the accordion now and then.
  'classic-chanson': ['voice', 'voice', 'voice', 'violin', 'accordion', 'cello'],
  'country': ['voice', 'guitar', 'voice', 'guitar', 'violin'],
  // Voices and hands (19 Dec): only ever sung.
  'voices': ['voice'],
  // (23 Nov, the author: reggae "still getting an electronic sounding lead": the harmonica, "way too electric" before,
  // out; the sax in; the lead guitar clean.)
  // (24 Nov: the voice sounded electronic with the words off; with Latin sung its consonants help the beat, so it stays.
  // A percussive lead allowed too: the piano.)
  'reggae': ['voice', 'horns', 'sax', 'guitar', 'piano'],
  'britpop': ['voice', 'voice', 'guitar', 'guitar'],
  // (23 Nov) Stadium rock: the voice and its gang, or the lead guitar.
  'anthem': ['voice', 'voice', 'guitar', 'guitar'],
  // (24 Nov) The Wall of Sound: the girl-group voice, a sax break now and then.
  'wall-of-sound': ['voice', 'voice', 'voice', 'sax'],
  // (24 Nov, the producers) Dilla's soft mallets and keys; G-funk's high whine (or the talk box); disco funk's singer or
  // strings; pop funk's singer, the sax break now and then.
  'dilla': ['vibes', 'vibes', 'piano', 'flute'],
  'g-funk': ['whistle', 'whistle', 'lead', 'talkbox'],
  'disco-funk': ['voice', 'voice', 'violin'],
  'pop-funk': ['voice', 'voice', 'voice', 'sax'],
  // The crescendo's tune on one of the orchestra's soloists.
  'crescendo': ['flute', 'clarinet', 'oboe', 'horn', 'sax'],
  // Minimal: a long line on a cello or violin; the nocturne sings on the piano.
  'minimal': ['cello', 'cello', 'violin'],
  'nocturne': ['piano'],
  // The dance anthem's riff: a synth lead or the plucked synth, the piano now and then.
  'dance-anthem': ['lead', 'lead', 'pluck', 'piano'],
  'soul-ballad': ['voice', 'sax', 'piano', 'voice', 'horn'],
};

/**
 * The leads a real player could bring along: no synth leads, plucks or chimes. Folk and the guitar bands take only
 * these, and mostly the voice or the guitar (Irish tunes the whistle, flute or fiddle; the musette its accordion);
 * Mellow too, but for lo-fi hip-hop, whose leads are electronic (the author, 22 Nov: "nothing electronic should be
 * playing lead in this category").
 */
export const ORGANIC_LEADS: SoundOptions['hook'][] = [
  'voice', 'guitar', 'piano', 'sax', 'clarinet', 'flute', 'violin', 'whistle', 'accordion', 'harmonica', 'horns', 'vibes', 'harp', 'marimba', 'kalimba', 'cello', 'oboe', 'horn',
];
// (Reggae and ska too, 23 Nov, the author: "should not have electronic instruments (horns are fine)".)
export const ORGANIC_ONLY = (group: string, id: string) => group === 'Folk' || group === 'Guitar bands' || (group === 'Mellow' && id !== 'lo-fi') || id === 'reggae' || id === 'ska';

/**
 * How often each instrument really carries a lead (LEADS.md, section 1), as a weight on its chance: the mallets,
 * plucked toys and chimes mostly play counter-melodies and ear candy on real records, so they lead less here, except
 * in the styles where they are the real thing (USAGE_AT_HOME).
 */
export const USAGE: Partial<Record<SoundOptions['hook'], number>> = {
  vibes: 0.6, marimba: 0.45, kalimba: 0.45, harp: 0.45, glock: 0.5, bells: 0.6, ocarina: 0.5, pluck: 0.7, square: 0.7,
};
/** Where a mallet or a pluck is the style's own lead, at full weight. */
const USAGE_AT_HOME: Record<string, SoundOptions['hook'][]> = {
  'afro-house': ['marimba', 'kalimba'],
  'cafe-jazz': ['vibes'],
  'boom-bap': ['vibes'],
  'amapiano': ['vibes', 'marimba'],
  'euro-house': ['pluck'],
  'deep-house': ['pluck'],
  'uk-garage': ['pluck'],
};

/** How much an instrument's real-world use weighs its chance in a style. */
export function usageWeight(h: SoundOptions['hook'], style: string): number {
  return USAGE_AT_HOME[style]?.includes(h) ? 1 : (USAGE[h] ?? 1);
}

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
  'french-chanson': ['accordion'],
  'classic-chanson': ['strings'],
  'reggae': ['organ'],
  // Ska's organ (a real band's, not the synth's saws).
  'ska': ['organ'],
  'britpop': ['strings'],
  'anthem': ['choir', 'strings', 'organ'],
  'wall-of-sound': ['strings'],
  'dilla': ['strings', 'organ'],
  'g-funk': ['saw', 'strings'],
  'disco-funk': ['strings'],
  'pop-funk': ['strings', 'saw'],
  'crescendo': ['strings'],
  'minimal': ['strings'],
  'nocturne': ['strings'],
};

/**
 * The lead guitarist each style has (the guitar plan, 22 Nov): blues-rock bends for the beat groups and Britpop, metal
 * for metal, a Telecaster's twang (or a slide, one piece in three) for country, a jazz box for soul, funk, nu-disco,
 * lo-fi and the musette's gypsy-jazz turn, the Spanish guitar for bossa nova, reggaeton, trap and the chanson, a steel-
 * string acoustic for pub folk. Not listed: from the rhythm guitar's amp.
 */
export const STYLE_GUITAR_LEAD: Record<string, GuitarLead> = {
  'british-beat': 'blues', britpop: 'blues', grunge: 'blues', metal: 'metal', anthem: 'blues', 'euro-pop': 'blues', country: 'country',
  soul: 'jazz', funk: 'jazz', 'nu-disco': 'jazz', 'lo-fi': 'jazz', chanson: 'jazz', motown: 'jazz',
  'bossa-nova': 'nylon', reggaeton: 'nylon', trap: 'nylon', 'french-chanson': 'nylon', reggae: 'jazz',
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
  const listed = STYLE_HOOKS[f.id] ?? [f.palette.hook];
  // (Folk, the guitar bands and Mellow but lo-fi: a real player's lead only, whatever the lists say.)
  const organic = ORGANIC_ONLY(f.group, f.id) ? listed.filter((h) => ORGANIC_LEADS.includes(h)) : listed;
  const choices = organic.length ? organic : ['voice' as SoundOptions['hook']];
  // Less often what the listener has rejected with the Lead tweaker (the rejection model, 20 Nov).
  const weights = choices.map((h, i) => (HOOK_PREFERENCE[h] ?? (i === 0 ? 3 : 1)) * usageWeight(h, f.id) * rejectionWeight('lead', h, f.id));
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
/**
 * The styles whose records are mostly sung by men (24 Nov, the author: the voice too high for reggae): the low
 * singer sings their tune, an octave down. The rest keep the high singer. The listener can swap (Vocal, clicked again).
 */
export const LOW_SINGER: readonly string[] = [
  'reggae', 'ska', 'swing-crooner', 'classic-chanson', 'french-chanson', 'chanson', 'country', 'soul', 'soul-ballad', 'motown', 'funk',
  'british-beat', 'britpop', 'grunge', 'metal', 'anthem', 'bossa-nova', 'cafe-jazz', 'boom-bap', 'dilla', 'g-funk', 'voices',
];

/**
 * A style's own place for its lead, 0 (a pop singer's range and manner) to 1 (opera, or an instrument's): where records
 * in it sit. The classical styles, the airs, jigs and the musette keep the instrument's range (24 Nov).
 */
const GROUP_RANGE: Record<Family['group'], number> = { Dance: 0.4, 'Hip-hop': 0.35, Mellow: 0.5, 'Pop & global': 0.4, 'Guitar bands': 0.35, 'Soul & funk': 0.45, Folk: 0.4, Classical: 1 };
const STYLE_RANGE: Record<string, number> = { 'celtic-air': 1, 'irish-jig': 1, chanson: 1 };
export const leadRangeFor = (f: Family): number => STYLE_RANGE[f.id] ?? GROUP_RANGE[f.group];

export function soundFor(f: Family, overrides: Partial<SoundOptions> = {}, seed?: number): { style: Style; sound: Partial<SoundOptions> } {
  const p = f.palette;
  return {
    style: p.mix ?? (p.pump ? 'house' : 'boombap'),
    sound: {
      drums: p.drums,
      perc: p.perc === 'recorded' ? 'recorded' : 'synth',
      keys: p.chords === 'pad' ? 'piano' : p.chords,
      // (The piece's rhythm guitarist's instrument: a banjo, a ukulele, a nylon-string, where its style has more than one.)
      ...(rhythmFor(f, seed).amp ? { amp: rhythmFor(f, seed).amp } : {}),
      ...(p.accent ? { accent: p.accent } : {}),
      ...(p.bassTrim ? { bassTrim: p.bassTrim } : {}),
      ...(p.levels ? { levels: p.levels } : {}),
      ...(p.bassBody !== undefined ? { bassBody: p.bassBody } : {}),
      ...(p.hookTrim ? { hookTrim: p.hookTrim } : {}),
      ...(p.looseness ? { looseness: p.looseness } : {}),
      ...(p.dub ? { dub: p.dub } : {}),
      ...(p.wall ? { wall: true } : {}),
      ...(p.voiceGrit ? { voiceGrit: p.voiceGrit } : {}),
      ...(p.orchestral ? { orchestral: true } : {}),
      ...(p.crescendo ? { crescendo: p.crescendo } : {}),
      hook: seed === undefined ? p.hook : hookFor(f, seed),
      ...(STYLE_GUITAR_LEAD[f.id] ? { guitarLead: f.id === 'country' && seed !== undefined && makeRng(seed, 'slide').chance(0.33) ? ('slide' as const) : STYLE_GUITAR_LEAD[f.id] } : {}),
      pad: seed === undefined ? 'saw' : padFor(f, seed),
      warm: p.warm,
      bass: seed !== undefined && ACID_STYLES.includes(f.id) && (p.bass ?? 'synth') === 'synth' && makeRng(seed, 'acid').chance(0.2) ? 'acid' : p.bass,
      pump: p.pump,
      singer: LOW_SINGER.includes(f.id) ? 'low' : 'high',
      leadRange: leadRangeFor(f),
      ...overrides,
    },
  };
}

/** Load every recorded sample set a sound needs (each set is fetched and decoded once, then cached). */
export async function loadSetsFor(style: Style, sound: Partial<SoundOptions>): Promise<Partial<Record<SetName, SampleSet>>> {
  const names = requiredSets(resolveSound(style, sound), style);
  // (Under the site's base: the app is shared from a sub-path, /kumobeat/.)
  const sets = await Promise.all(names.map((n) => loadSampleSet(`${import.meta.env.BASE_URL}sounds/${n}`)));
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
