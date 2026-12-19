// The sound session: instruments and mix for a style, built on an audio context (live or offline), playing notes
// by part. Everything Kumobeat plays goes through here: the toy, the composed sketches and the lab's proof loops.

import { LearnedVoice } from './instruments/voice-net.ts';
import { Modelled, type ModelledName } from './instruments/modelled.ts';
import { looseness, touchField } from '../core/noisemap.ts';
import { PPQ } from '../core/time.ts';
import { Clap, Conga, HiHat, Kick, PercussionRouter, Shaker, SideDrum, Snare, Timpani } from './instruments/drums.ts';
import { Sampler, type SampleSet, type SamplerOptions } from './instruments/sampler.ts';
import { Accordion, Acid, Bells, Lead, Organ, SoftSquare, Strings, SynthBrass, TalkBox, Whistle } from './instruments/classic.ts';
import { Bass, Bass808, ElectricPiano, LogDrum, Pad, Pluck } from './instruments/synths.ts';
import { neutralColour, type Colour, type Instrument, type Note } from './instruments/types.ts';
import { atHome, atHomeOctave, Backing, Duet, singerFor, Choir, JOIN_OF, PLAYINGS, Voice, voiceTone, type Singer, type Tongue } from './instruments/voice.ts';
import { metalTone, Guitar, LEAD_TONE, type Amp, type GuitarLead } from './instruments/guitar.ts';
import { Mixer, type ChannelSettings } from './mix/mixer.ts';
import { throwsHere, vocalChain } from './fx/vocal.ts';
import riderUrl from './worklets/rider.worklet.ts?worker&url';
import { prepareSung } from './instruments/sung.ts';

const riders = new WeakMap<BaseAudioContext, Promise<void>>();

/**
 * Make a context ready for sessions with a hook rider (an audio worklet, loaded once per context). Sessions built on
 * a context that hasn't been prepared play without one.
 */
export async function prepareSessions(ctx: BaseAudioContext): Promise<void> {
  if (!riders.has(ctx)) riders.set(ctx, ctx.audioWorklet.addModule(riderUrl).catch(() => undefined));
  await Promise.all([riders.get(ctx), prepareSung(ctx)]);
  ridable.add(ctx);
}
const ridable = new WeakSet<BaseAudioContext>();

/** The tune's level above the rest of the band that the rider keeps, dB (measured above 150 Hz). */
export const HOOK_ABOVE_BAND = -2;

/** The tunes that can be played by their learned models (a single voice each; the horns keep their recordings). */
export const LEARNED_HOOKS: ModelledName[] = ['clarinet', 'sax', 'flute', 'violin', 'harmonica'];

/**
 * The tunes with no recordings of their own, only a learned network (23 Nov, from Iowa's players): the cello, the
 * oboe and the French horn. Always learned, whatever Lead sound says; the session needs their model (prepareModelled).
 */
export type LearnedOnly = 'cello' | 'oboe' | 'horn';
export const LEARNED_ONLY: LearnedOnly[] = ['cello', 'oboe', 'horn'];
export const isLearnedOnly = (h: string): h is LearnedOnly => (LEARNED_ONLY as string[]).includes(h);

/** The instruments a session has, one mixer channel each. */
export type Part = 'kick' | 'clap' | 'snare' | 'hat' | 'shaker' | 'conga' | 'perc' | 'crash' | 'bass' | 'keys' | 'pad' | 'hook' | 'backing' | 'accents';

/**
 * The listener's mixer (20 Nov, the author: "these could be mixer sliders or levels… the user can adjust the balance
 * for themselves"): four groups of parts, each with a trim in dB over the style's own mix, and a meter.
 */
export type Group = 'rhythm' | 'bass' | 'lead' | 'drums';
/** The answers: the backing singers and choir, and what answers the lead (horns, strings…). In the lead's group, and their own besides. */
export type Trims = Partial<Record<Group | 'answers', number>> & {
  /** The instruments' answers alone (horns, strings…), not the singers: for the voice lab's a cappella (16 Dec). */
  accents?: number;
};
export const ANSWERS: readonly Part[] = ['backing', 'accents'];
export const GROUP_OF: Partial<Record<Part, Group>> = {
  kick: 'drums', clap: 'drums', snare: 'drums', hat: 'drums', shaker: 'drums', conga: 'drums', perc: 'drums', crash: 'drums',
  bass: 'bass', keys: 'rhythm', pad: 'rhythm', hook: 'lead', backing: 'lead', accents: 'lead',
};
export const GROUPS: Group[] = ['rhythm', 'bass', 'lead', 'drums'];

/** How the mix is built: house (pumping, bright) or boom-bap (no pumping, dusty, the snare in a room). */
export type Style = 'house' | 'boombap';

export interface SoundOptions {
  /** Tape-like warmth, a room on the percussion, and softer keys. */
  warm: boolean;
  /** Master high shelf at 7 kHz, dB. */
  air: number;
  /** Hi-hat low-pass, Hz. */
  hatTop: number;
  /** What plays the chords. */
  keys: 'epiano' | 'piano' | 'upright' | 'guitar';
  /** What plays the arrangement's accents (punches and answering fills); none if not set. */
  accent?: 'horns' | 'strings' | 'brass' | 'guitar' | 'vibes' | 'piano' | 'harp' | 'accordion' | 'whistle' | 'none';
  /** The guitar's amp, for guitar chords and the lead guitar (clean if not set). */
  amp?: Amp;
  /** How the lead guitar plays, and so its tone (the style's; from the rhythm's amp if not set). */
  guitarLead?: GuitarLead;
  /** Who sings when the voice leads: the high (female) singer, or the low (male), an octave down (24 Nov). */
  singer?: Singer | 'both';
  /** The singer's own rasp on the notes they push (Palette.voiceGrit). */
  voiceGrit?: number;
  /** The lead's range, 0 (pop) to 1 (opera): how the voice sings (singerFor; 24 Nov). */
  leadRange?: number;
  /** The tune's notes, for a singer to be at home in (atHome). */
  sings?: number[];
  /** An orchestra's percussion (Crescendo, 24 Nov): timpani for the kick, a side drum for the snare and clap. */
  orchestral?: boolean;
  /** What plays the hook. */
  hook: 'pluck' | 'piano' | 'vibes' | 'kalimba' | 'marimba' | 'flute' | 'sax' | 'horns' | WindOrString | SynthHook | LearnedOnly;
  /** What plays the pad: the detuned saws, a string ensemble or a choir. */
  pad: 'saw' | 'strings' | 'choir' | 'organ' | 'accordion';
  /** Per-part level trims for the style, dB (Motown sets its rhythm section back and its group forward). */
  levels?: Partial<Record<Part, number>>;
  /** Kick, hi-hats (and the boom-bap snare): synthesised or the recorded drum kit. */
  drums: 'synth' | 'recorded';
  /** House clap, shaker and congas: synthesised or recorded hand percussion. */
  perc: 'synth' | 'recorded';
  /** What plays the bass: the plucked synth, an 808 or a log drum. */
  bass: 'synth' | '808' | 'log' | 'acid' | 'electric' | 'upright';
  /** The bass's level against the style's mix, dB (a crooner's bass sits back under the voice). */
  bassTrim?: number;
  /** How far each player drifts in time, as a share of the usual (2: a loose pub band). */
  looseness?: number;
  /** Where the hook rider holds the tune against the band, dB from the usual (negative: the tune sits lower). */
  hookTrim?: number;
  /**
   * The tune played by its learned instrument (a harmonic-plus-noise model, DDSP-lite: LEADS.md section 4) where it
   * has one (clarinet, sax, flute, violin), instead of its recordings. Needs the model passed in `models`.
   */
  learned?: boolean;
  /** The Wall of Sound's doubled piano and bass in the choruses (see Palette.wall). */
  wall?: boolean;
  /** The whole mix ridden up with the energy, this many dB (see Palette.crescendo). */
  crescendo?: number;
  /** The dub producer's echo throws, 0–1 (see Palette.dub). */
  dub?: number;
  /**
   * The sung lead produced as a pop vocal, 0–1 (16 Dec; `fx/vocal.ts`): 0 as it was sung; about half, compressed, brought
   * forward and on a plate; 1 the full treatment, with a double in the choruses and echoes thrown off the ends of lines.
   * Only the voice (the synthesised singer) is produced; every other lead is as it was.
   */
  produced?: number;
  /** The bass guitar's body, 0–1 (default 1): less is picked and punchy (disco, Euro-disco pop). */
  bassBody?: number;
  /** House mixes duck the music on each kick; styles that don't pump turn it off. */
  pump: boolean;
}

/** After listening tests 1 and 2: a darker top, and grand piano chords with the synth pluck hook. */
export const DEFAULT_SOUND: SoundOptions = {
  warm: false, air: -6, hatTop: 9000, keys: 'piano', hook: 'pluck', pad: 'saw', drums: 'synth', perc: 'synth', bass: 'synth', pump: true,
};

/** What each style sounds like unless told otherwise. */
export const STYLE_SOUND: Record<Style, Partial<SoundOptions>> = {
  house: {},
  boombap: { keys: 'upright', hook: 'vibes', warm: true, air: -3, drums: 'recorded' },
};

/** Tune instruments added 19 Nov, each a recorded set of its own name. */
export type WindOrString = 'clarinet' | 'violin' | 'harp' | 'glock' | 'harmonica' | 'ocarina';
export const MORE_HOOKS: WindOrString[] = ['clarinet', 'violin', 'harp', 'glock', 'harmonica', 'ocarina'];

/** Synthesised tune voices (step 24): the classic synths and the wordless voice. */
export type SynthHook = 'lead' | 'square' | 'brass' | 'voice' | 'talkbox' | 'bells' | 'guitar' | 'whistle' | 'accordion';
export const SYNTH_HOOKS: SynthHook[] = ['lead', 'square', 'brass', 'voice', 'talkbox', 'bells', 'guitar', 'whistle', 'accordion'];
const isSynthHook = (h: string): h is SynthHook => (SYNTH_HOOKS as string[]).includes(h);

/**
 * The recorded tune instruments that bend their notes as a singer would, and how wide their vibrato is next to a
 * voice's. Struck and plucked instruments can't, so they play the tune as written.
 */
export const SINGING_SETS: Partial<Record<SetName, number>> = {
  clarinet: 0.35, violin: 0.75, flute: 0.5, sax: 0.8, harmonica: 0.5, ocarina: 0.45, trumpet: 0.45, trombone: 0.4,
};

/** How each of them sounds the tune's consonants: tongued (winds, reeds, brass) or bitten by the bow. */
export const TONGUED_SETS: Partial<Record<SetName, Tongue>> = {
  clarinet: 'reed', violin: 'bow', flute: 'wind', sax: 'reed', harmonica: 'reed', ocarina: 'wind', trumpet: 'brass', trombone: 'brass',
};

/**
 * Where each recorded tune instrument can play, MIDI: a tune note outside it moves by octaves to fit, as a player
 * would (a glockenspiel sounds two octaves above the written tune anyway).
 */
export const HOOK_RANGE: Partial<Record<SoundOptions['hook'], [number, number]>> = {
  clarinet: [52, 88], violin: [55, 93], harp: [40, 96], glock: [79, 105], harmonica: [60, 91], ocarina: [69, 85],
  flute: [60, 93], sax: [44, 77],
  // The learned only, to their recorded ranges (the cello's singing middle, the horn's written range sounding).
  cello: [43, 79], oboe: [58, 91], horn: [48, 74],
};

export type SetName =
  | 'piano' | 'upright' | 'drumkit' | 'percussion' | 'vibes' | 'kalimba' | 'marimba' | 'trumpet' | 'trombone' | 'flute' | 'sax'
  | WindOrString;

/** The recorded sample sets a sound needs, so they can be loaded before building a session. */
export function requiredSets(sound: SoundOptions, style: Style): SetName[] {
  const sets = new Set<SetName>();
  if (sound.keys === 'piano' || sound.hook === 'piano') sets.add('piano');
  if (sound.keys === 'upright') sets.add('upright');
  if (sound.hook === 'vibes') sets.add('vibes');
  if (sound.hook === 'kalimba') sets.add('kalimba');
  if (sound.hook === 'flute') sets.add('flute');
  if (sound.hook === 'sax') sets.add('sax');
  if (sound.hook === 'horns') {
    sets.add('trumpet');
    sets.add('trombone');
  }
  if (sound.hook === 'marimba') sets.add('marimba');
  if (sound.accent === 'horns') {
    sets.add('trumpet');
    sets.add('trombone');
  }
  if (sound.accent === 'vibes') sets.add('vibes');
  if (sound.accent === 'piano') sets.add('piano');
  if (sound.accent === 'harp') sets.add('harp');
  if ((MORE_HOOKS as string[]).includes(sound.hook)) sets.add(sound.hook as WindOrString);
  // The drum kit always loads: every style crashes into its drops with its recorded crash cymbal.
  sets.add('drumkit');
  if (sound.perc === 'recorded') sets.add('percussion');
  return [...sets];
}

export function resolveSound(style: Style, sound: Partial<SoundOptions> = {}): SoundOptions {
  return { ...DEFAULT_SOUND, ...STYLE_SOUND[style], ...sound };
}

/**
 * Channel trims (dB) for recorded instruments, measured so each matches the loudness in the mix of the synth it
 * replaces (stems, ±1 LU), which keeps listening tests fair. See `?auto=calibrate` in the sound lab.
 */
export const RECORDED_TRIM: Record<Style, Partial<Record<Part, number>>> = {
  // The recorded snare (drum and bass's backbeat) measured 3 to 4 LU under a house clap (18 Nov).
  house: { kick: 10.6, hat: -3.7, clap: 6.3, shaker: -2.8, conga: -2.7, snare: 4 },
  boombap: { kick: 8.1, hat: -7.8, clap: -6.3 },
};

/** Channel levels that put sampled keys and hooks at the loudness of the synths they replace. */
export const PIANO_LEVELS = { keys: -11, hook: -13.9 };

/**
 * House hook levels by instrument, measured so every hook sits about 1 LU under the piano chords (stems, 17 Nov;
 * horns 18 Nov; flute and sax set from their boom-bap-mix measurements):
 * the grand-piano hook had been 7 LU under, the kalimba 10.
 */
export const HOUSE_HOOK_FADER: Record<SoundOptions['hook'], number> = {
  pluck: 2.4, vibes: -15.6, kalimba: 2.4, piano: -8, marimba: 2, flute: 1, sax: -10, horns: -12,
  // Marimba raised 8 dB on 19 Nov (see the boom-bap mix). Measured 19 Nov against the flute (stems, Euro house): all within half a LU of it; the glockenspiel 2 LU under,
  // as it is so bright.
  clarinet: -7, violin: -8.5, cello: -8.5, oboe: -7, horn: -7, harp: -4.5, glock: -4.5, harmonica: -4.8, ocarina: -10,
  // The synth voices (step 24), measured against the band with the hook rider off (stems, 19 Nov).
  lead: 2.4, square: 2.4, brass: 2.4, voice: 2.4, talkbox: 2.4, bells: 2.4, guitar: 2.4, whistle: 2.4, accordion: 2.4,
};

/**
 * The rhythm guitar's channel: panned a little left, a short room, more reverb when clean, less when driven (a wall
 * of distortion smears in a long reverb).
 */
// Driven guitars fill everything: 4 dB further back, so the tune and the twin lead sit on top (metal's tune was 5 dB
// under the band, ridden, 19 Nov).
export const GUITAR_FADER: Record<Amp, number> = { acoustic: -9, clean: -9, jangle: -9, crunch: -9, drive: -13, metal: -13, bass: -9, banjo: -9, upright: -9, twang: -9, jazz: -9, nylon: -9, ukulele: -9 };
function guitarChannel(sound: SoundOptions): ChannelSettings {
  const amp = sound.amp ?? 'clean';
  const driven = amp === 'crunch' || amp === 'drive' || amp === 'metal';
  return { fader: GUITAR_FADER[amp], bus: 'music', highpass: 90, pan: -0.25, duck: 0.2, reverb: driven ? 0.1 : 0.2, room: 0.2, delay: driven ? 0 : 0.05 };
}

/** The lead guitar's amp: a step hotter than the rhythm's (a clean rhythm, a crunchy lead; driven stays driven). */
export const leadAmp = (amp: Amp | undefined): Amp => (amp === 'acoustic' || amp === 'banjo' ? amp : amp === 'drive' || amp === 'metal' || amp === 'crunch' ? 'drive' : 'crunch');
/** The lead guitarist: the style's, or one to suit the rhythm guitar's amp. */
export const guitarLeadFor = (sound: Pick<SoundOptions, 'amp' | 'guitarLead'>): GuitarLead =>
  sound.guitarLead ?? (sound.amp === 'acoustic' || sound.amp === 'banjo' ? 'acoustic' : sound.amp === 'nylon' ? 'nylon' : sound.amp === 'drive' || sound.amp === 'metal' ? 'metal' : 'blues');

function houseMix(sound: SoundOptions): Record<BandPart, ChannelSettings> {
  const warm = sound.warm;
  return {
    kick: { fader: -1, bus: 'drums', eq: [{ type: 'peaking', frequency: 3500, gain: 2, q: 1 }] },
    clap: { fader: -2, bus: 'drums', highpass: 300, reverb: 0.22, room: warm ? 0.35 : 0 },
    snare: { fader: -5, bus: 'drums', highpass: 150, reverb: 0.18, room: 0.15 },
    crash: { fader: -15, bus: 'drums', highpass: 350, reverb: 0.12 },
    hat: { fader: -15, bus: 'drums', pan: 0.25, highpass: 6000, lowpass: sound.hatTop, room: warm ? 0.15 : 0 },
    shaker: { fader: -21, bus: 'drums', pan: -0.45, highpass: 3000, room: warm ? 0.25 : 0 },
    conga: { fader: -9, bus: 'drums', pan: -0.35, reverb: 0.12, highpass: 120, room: warm ? 0.3 : 0 },
    // The Afro percussion section: congas, bongos, claves and agogo from the recorded set, in a small room.
    perc: { fader: -10, bus: 'drums', pan: 0.25, reverb: 0.1, room: 0.25, highpass: 90 },
    bass: { fader: -8, bus: 'music', highpass: 32, lowpass: 2500, drive: warm ? 1.2 : 0.8, duck: 0.55 },
    keys:
      sound.keys === 'guitar'
        ? guitarChannel(sound)
        : sound.keys === 'epiano'
        ? {
            fader: -5, bus: 'music', highpass: 140, duck: 0.35, chorus: 0.7, reverb: 0.2, delay: 0.08,
            lowpass: warm ? 4500 : undefined, drive: warm ? 1 : undefined, room: warm ? 0.2 : 0,
            eq: [{ type: 'peaking', frequency: 350, gain: -2.5, q: 1 }, { type: 'peaking', frequency: 2500, gain: 2, q: 1 }],
          }
        : {
            fader: PIANO_LEVELS.keys, bus: 'music', highpass: 90, duck: 0.3, reverb: 0.25, delay: 0.06,
            room: warm ? 0.2 : 0, lowpass: warm ? 7000 : undefined,
            eq: [{ type: 'peaking', frequency: 300, gain: -2, q: 1 }],
          },
    pad: { fader: -12, bus: 'music', highpass: 220, duck: 0.6, chorus: 0.8, reverb: 0.35, lowpass: warm ? 5000 : undefined },
    hook:
      sound.hook === 'pluck'
        ? {
            fader: HOUSE_HOOK_FADER.pluck, bus: 'music', highpass: 250, pan: 0.08, duck: 0.2, chorus: 0.3, reverb: 0.18, delay: 0.22,
            eq: [{ type: 'peaking', frequency: 3000, gain: 2, q: 1 }], lowpass: warm ? 6000 : undefined,
          }
        : isSynthHook(sound.hook)
          ? {
              fader: HOUSE_HOOK_FADER[sound.hook], bus: 'music', highpass: 180, pan: 0.08, duck: 0.2,
              chorus: sound.hook === 'lead' || sound.hook === 'square' ? 0.25 : 0, reverb: sound.hook === 'voice' ? 0.35 : 0.25,
              delay: sound.hook === 'bells' ? 0.25 : 0.18, lowpass: warm ? 6500 : undefined,
            }
          : { fader: HOUSE_HOOK_FADER[sound.hook], bus: 'music', highpass: 200, pan: 0.08, duck: 0.15, reverb: sound.hook === 'piano' ? 0.25 : 0.3, delay: 0.18 },
  };
}

/** The synth voices in the boom-bap mix, next to where the house mix puts them (dB). */
const BOOMBAP_SYNTH_HOOK_TRIM = 0;

/** Boom-bap: no pumping, a dusty top, the snare in a room, the keys soft and low-passed like a sample. */
function boombapMix(sound: SoundOptions): Record<BandPart, ChannelSettings> {
  return {
    // High-passed at 40 Hz: below that is felt more than heard, and it made headphones distort (author, 17 Nov).
    kick: {
      fader: -4, bus: 'drums', highpass: 42,
      // A second high-pass makes it steep (24 dB per octave), so almost nothing below 35 Hz gets through.
      eq: [{ type: 'highpass', frequency: 42, q: 0.7 }, { type: 'peaking', frequency: 60, gain: 2, q: 1 }],
    },
    clap: { fader: -3, bus: 'drums', highpass: 120, room: 0.35, reverb: 0.1 },
    snare: { fader: -4, bus: 'drums', highpass: 120, room: 0.35, reverb: 0.1 },
    crash: { fader: -17, bus: 'drums', highpass: 350, room: 0.2 },
    hat: { fader: -12, bus: 'drums', pan: 0.2, highpass: 4000, lowpass: 11000 },
    shaker: { fader: -40, bus: 'drums' },
    conga: { fader: -40, bus: 'drums' },
    perc: { fader: -10, bus: 'drums', pan: 0.25, room: 0.25, highpass: 90 },
    // The bass was the loudest part by 11 dB, and loudness matching kept putting it back: it sits well under now.
    bass: { fader: -13, bus: 'music', highpass: 42, lowpass: 900, drive: 0.8, eq: [{ type: 'highpass', frequency: 42, q: 0.7 }] },
    // The keys fill the lower middle, so loudness matching doesn't have to lift the bass to get there.
    // Set for the upright; the grand piano (bossa, café jazz) measured 2 to 4 LU louder in this mix.
    keys: sound.keys === 'guitar' ? guitarChannel(sound) : { fader: PIANO_LEVELS.keys + (sound.keys === 'piano' ? 3 : 6), bus: 'music', highpass: 70, lowpass: 7000, drive: 0.9, reverb: 0.15, room: 0.15 },
    // Silent until 19 Nov: the hip-hop styles had no pads. Now the lake lays one under the mellow styles: soft, dark, distant.
    pad: { fader: -16, bus: 'music', highpass: 200, lowpass: 3500, reverb: 0.35, room: 0.2 },
    hook:
      isSynthHook(sound.hook)
        ? {
            // Placed against the flute, as the house mix has them.
            fader: -1 + HOUSE_HOOK_FADER[sound.hook] - HOUSE_HOOK_FADER.flute + BOOMBAP_SYNTH_HOOK_TRIM,
            bus: 'music', highpass: 150, pan: -0.1, reverb: sound.hook === 'voice' ? 0.35 : 0.25, delay: 0.12, room: 0.2, lowpass: 9000,
          }
        : sound.hook === 'flute' || sound.hook === 'sax' || sound.hook === 'horns' || (MORE_HOOKS as string[]).includes(sound.hook) || isLearnedOnly(sound.hook)
        ? {
            // The new tune instruments sit where the house mix puts them, relative to the flute.
            // (The fiddle 4 dB up here: it sat 7 dB under the band in the jig, 20 Nov.)
            fader: sound.hook === 'flute' ? -1 : sound.hook === 'sax' || sound.hook === 'horns' ? -12 : -1 + HOUSE_HOOK_FADER[sound.hook] - HOUSE_HOOK_FADER.flute + (sound.hook === 'violin' ? 4 : 0),
            bus: 'music', highpass: 150, pan: -0.1, reverb: 0.3, delay: 0.1, room: 0.2,
          }
        : sound.hook === 'vibes' || sound.hook === 'kalimba' || sound.hook === 'marimba'
        ? {
            // The marimba and kalimba measured 8 to 14 dB under the other tune instruments against the band (19 Nov,
            // the hook rider's meter, which hears struck notes as the ear does).
            fader: sound.hook === 'vibes' ? -18 : sound.hook === 'marimba' ? -4 : -4,
            bus: 'music', highpass: 250, pan: -0.1, reverb: 0.3, delay: 0.15,
          }
        : { fader: -6, bus: 'music', highpass: 250, pan: -0.1, reverb: 0.25, delay: 0.15, lowpass: 5000 },
  };
}

export function mixSettings(sound: SoundOptions, style: Style = 'house'): Record<Part, ChannelSettings> {
  const band = style === 'boombap' ? boombapMix(sound) : houseMix(sound);
  const mix = { ...band, backing: band.hook, accents: band.hook } as Record<Part, ChannelSettings>;
  // The 808 is the low end and much of the body; the log drum a growl in the low middle. Neither ducks hard.
  if (sound.bass === '808') mix.bass = { ...mix.bass, fader: mix.bass.fader - 4, highpass: 30, lowpass: 1800, drive: undefined, duck: 0.2 };
  // The acid line is the bass and a voice in the middle: its filter sweeps need the top the plain bass doesn't.
  if (sound.bass === 'acid') mix.bass = { ...mix.bass, lowpass: 7000, drive: undefined, duck: 0.35 };
  // The bass guitar: its own growl in the low middle, no tape drive on top.
  if (sound.bass === 'electric') mix.bass = { ...mix.bass, highpass: 35, lowpass: 3500, drive: undefined, duck: 0.15 };
  if (sound.bass === 'upright') mix.bass = { ...mix.bass, highpass: 35, lowpass: 2500, drive: undefined, duck: 0.1 };
  if (sound.bassTrim) mix.bass = { ...mix.bass, fader: mix.bass.fader + sound.bassTrim };
  for (const [part, db] of Object.entries(sound.levels ?? {}) as [Part, number][]) mix[part] = { ...mix[part], fader: mix[part].fader + db };
  if (sound.bass === 'log') mix.bass = { ...mix.bass, fader: mix.bass.fader - 4, highpass: 40, lowpass: 4000, drive: undefined, duck: 0.25 };
  // The arrangement: backing singers under the lead (about 7.5 dB: two voices, set back; 9 until 25 Nov, too far back to answer), the accents a little
  // under the tune instruments they are (horns, brass, a lead guitar), stabs from the strings at the pad's level.
  const voiceFader = style === 'boombap' ? -1 + HOUSE_HOOK_FADER.voice - HOUSE_HOOK_FADER.flute : HOUSE_HOOK_FADER.voice;
  mix.backing = { fader: voiceFader - 7.5, bus: 'music', highpass: 180, duck: 0.2, reverb: 0.4, delay: 0.1, room: 0.15 };
  const ACCENT_FADER: Record<NonNullable<SoundOptions['accent']>, number> = {
    horns: -15, strings: -10, brass: -2.6, guitar: -2.6, vibes: -19.6, piano: -12, harp: HOUSE_HOOK_FADER.harp - 4, accordion: -1.6, whistle: -2.6, none: -40,
  };
  const accent = sound.accent ?? 'none';
  mix.accents = {
    fader: ACCENT_FADER[accent] + (style === 'boombap' && accent !== 'horns' ? -2 : 0),
    bus: 'music', highpass: 150, pan: 0.3, duck: 0.15, reverb: 0.25, delay: accent === 'guitar' ? 0.12 : 0.05,
    // The accordion's reeds buzz up past 5 kHz: its short answers had beeped (French chanson, 23 Nov).
    ...(accent === 'accordion' ? { lowpass: 4500 } : {}),
  };
  const trims = RECORDED_TRIM[style];
  for (const part of Object.keys(trims) as Part[]) {
    const recorded = part === 'kick' || part === 'hat' || part === 'snare' || (style === 'boombap' && part === 'clap') ? sound.drums : sound.perc;
    if (recorded === 'recorded') mix[part] = { ...mix[part], fader: mix[part].fader + (trims[part] ?? 0) };
  }
  // A produced voice: on a plate close behind it, with less of the long reverb and the steady echo (the throws are placed).
  const p = producedVoice(sound);
  if (p > 0) mix.hook = { ...mix.hook, reverb: (mix.hook.reverb ?? 0) * (1 - 0.5 * p), delay: (mix.hook.delay ?? 0) * (1 - 0.6 * p), plate: 0.35 * p };
  // The voice kept out of the short room (voiceTone.open, 18 Dec: "singing into a bottle"): the singers' echo left to the long reverb.
  if (voiceTone.open) {
    if (sound.hook === 'voice') mix.hook = { ...mix.hook, room: 0 };
    mix.backing = { ...mix.backing, room: 0 };
  }
  return mix;
}

/** How far the lead is produced as a pop vocal: only a sung lead is (see SoundOptions.produced). */
export const producedVoice = (sound: Partial<SoundOptions>): number => (sound.hook === 'voice' ? Math.max(0, Math.min(1, sound.produced ?? 0)) : 0);

/**
 * A small horn section: the trumpet on the tune and the trombone an octave below (or two, high up), a little
 * softer and a touch late, as two players are.
 */
class Horns implements Instrument {
  readonly output: GainNode;
  constructor(
    private readonly trumpet: Sampler,
    private readonly trombone: Sampler,
    ctx: BaseAudioContext,
  ) {
    this.output = ctx.createGain();
    trumpet.output.connect(this.output);
    trombone.output.connect(this.output);
  }
  play(note: Note): void {
    this.trumpet.play(note);
    const low = note.pitch - (note.pitch - 12 > 67 ? 24 : 12);
    this.trombone.play({ ...note, pitch: low, velocity: note.velocity * 0.8, time: note.time + 0.006 });
  }
}

/** A tune instrument that can only play so high or low: notes outside its range move by octaves into it. */
class Ranged implements Instrument {
  readonly output: AudioNode;
  constructor(
    private readonly inner: Instrument,
    private readonly range: [number, number],
  ) {
    this.output = inner.output;
  }
  play(note: Note): void {
    let p = note.pitch;
    while (p < this.range[0]) p += 12;
    while (p > this.range[1]) p -= 12;
    this.inner.play({ ...note, pitch: p });
  }
  dispose(): void {
    this.inner.dispose?.();
  }
}

/** Plays a kit voice for each part, mapping the loop's pitches to the set's drum numbers. */
class KitPart implements Instrument {
  readonly output: GainNode;
  constructor(
    private readonly sampler: Sampler,
    private readonly map: (pitch: number) => number,
    /** Retune the sample, in cents (a producer tuning a sampled kick). */
    private readonly tune = 0,
  ) {
    this.output = sampler.output;
  }
  play(note: Note): void {
    this.sampler.play({ ...note, pitch: this.map(note.pitch), detune: (note.detune ?? 0) + this.tune });
  }
}

/** The band's parts, before the arrangement's (backing singers and accents), which are mixed relative to them. */
type BandPart = Exclude<Part, 'backing' | 'accents'>;
export const PARTS: Part[] = ['kick', 'clap', 'snare', 'hat', 'shaker', 'conga', 'perc', 'crash', 'bass', 'keys', 'pad', 'hook', 'backing', 'accents'];

export interface Session {
  mixer: Mixer;
  /** The session's tempo (sets delay times and ducking). */
  bpm: number;
  /** Play a note on a part. Kicks also duck the music in house mixes. Variation is added from the order map. */
  playNote(part: Part, note: Note, where?: { tick: number; bar: number; phrase?: number; kind?: string; root?: number }): void;
  /** The variation a part's note at a time would get (for checking it). */
  variationAt(part: Part, time: number): Note['vary'];
  /** The hook rider, if the session has one (for checks: ask it to 'report'). */
  rider: AudioWorkletNode | null;
  /** The listener's balance: a trim per group, dB (0 is the style's own mix), gliding there from `at`. */
  setTrims(t: Trims, at?: number): void;
  /** How loud each group is playing now, 0–1 (an RMS meter). */
  meters(): Record<Group, number>;
  /**
   * Move the synths' timbres to a place in the colour space (from the next notes they play), and the mix to its place
   * between air and earth (space and grit) from `at` (seconds; now if omitted).
   */
  setColour(c: Partial<Colour>, at?: number): void;
  /** Over for good (its track has ended): nothing of it left connected or running. */
  dispose(): void;
}

/** Where a lead guitar's ornaments fall: by the bar of its chorus, the beat, and how long the note is held. */
export const flourishAt = (phrase: number, beat: number, seconds: number): 'rake' | 'squeal' | undefined =>
  phrase % 8 === 4 && beat < 1 ? 'rake' : phrase % 8 === 7 && seconds > 0.45 ? 'squeal' : undefined;

/** Sessions built and not yet disposed (for checks, and the performance meter). */
let alive = 0;
export const sessionsAlive = (): number => alive;

export function buildSession(
  ctx: BaseAudioContext,
  destination: AudioNode,
  options: {
    realtime: boolean;
    style?: Style;
    solo?: Part | null;
    sound?: Partial<SoundOptions>;
    sets?: Partial<Record<SetName, SampleSet>>;
    /** Learned models for the tune, by instrument (see SoundOptions.learned and prepareModelled). */
    models?: Partial<Record<ModelledName, unknown>> & { voice?: { f: unknown; m: unknown } };
    /** Tempo: sets delay times, ducking length and the speed of the variation field. Default 120. */
    bpm?: number;
    /** Lite: the lighter sound for slower devices (phones, tablets, old laptops; see Mixer and Backing). */
    lite?: boolean;
    /** How much each hit and note varies in tone, length and level, 0–1. Default 0 (proof loops stay as tested). */
    variation?: number;
    /** Seed for the variation, so a piece always varies the same way. */
    seed?: number;
    /** Where each group goes by itself as well, for export (a clean desk each: see Mixer). */
    stems?: Record<Group, AudioNode>;
  },
): Session {
  const style = options.style ?? 'house';
  const sound = resolveSound(style, options.sound);
  const bpm = options.bpm ?? 120;
  const set = (name: SetName) => {
    const s = options.sets?.[name];
    if (!s) throw new Error(`The ${name} samples must be loaded before building this session`);
    return s;
  };
  const small = options.lite ? { lite: true } : {};
  const sampler = (name: SetName) => new Sampler(ctx, set(name), small);
  // Tune instruments: the colour of each note follows the touch (see SamplerOptions.colour).
  const tune = (name: SetName) => new Sampler(ctx, set(name), { ...small, colour: { cents: 6 }, sings: SINGING_SETS[name], tongue: TONGUED_SETS[name], shade: colour, ...(PLAYINGS[name] ? { playing: PLAYINGS[name] } : {}), ...(JOIN_OF[name] ? { join: JOIN_OF[name] } : {}), ...(name === 'harmonica' ? { harmonica: true } : {}) });
  // Where the music is in the colour space: the synths' timbres follow it (see Session.setColour).
  const colour: Colour = neutralColour();
  // The tune by its learned model, where asked for and there is one (a single voice: only for the tune, not horns).
  const tuneOrLearned = (name: SetName): Instrument => {
    const model = sound.learned && LEARNED_HOOKS.includes(name as ModelledName) ? options.models?.[name as ModelledName] : undefined;
    return model ? new Modelled(ctx, name as ModelledName, model, colour) : tune(name);
  };
  const learnedOnly = (name: LearnedOnly): Instrument => {
    const model = options.models?.[name];
    if (!model) throw new Error(`The ${name} model must be loaded before building this session`);
    return new Modelled(ctx, name, model, colour);
  };
  const synthHook = (h: SynthHook): Instrument => {
    switch (h) {
      case 'lead':
        return new Lead(ctx, colour);
      case 'square':
        return new SoftSquare(ctx, colour);
      case 'brass':
        return new SynthBrass(ctx, colour);
      case 'voice':
        {
          // (The singer's octave by where the tune sits, voiceTone.home: not for the pair, an octave apart.)
          const body = (w: Singer) => (sound.singer === 'both' ? atHome(singerFor(w, sound.leadRange ?? 0.4), sound.sings ?? []) : atHomeOctave(singerFor(w, sound.leadRange ?? 0.4), sound.sings ?? [], w === 'low'));
          // The learned voice (LEADS 18), where Lead sound is Learned and its networks are loaded: a woman's for the high singer, a man's
          // for the low (the pair keeps the synthesised voice; its rasp on the notes pushed, as the synthesised voice's).
          const nets = sound.learned && sound.singer !== 'both' ? options.models?.voice : undefined;
          if (nets) return new LearnedVoice(ctx, sound.singer === 'low' ? nets.m : nets.f, colour, body(sound.singer === 'low' ? 'low' : 'high'), sound.voiceGrit);
          return sound.singer === 'both' ? new Duet(ctx, colour, [body('high'), body('low')], sound.voiceGrit) : new Voice(ctx, colour, true, body(sound.singer ?? 'high'), sound.voiceGrit, true);
        }
      case 'talkbox':
        return new TalkBox(ctx, colour);
      case 'bells':
        return new Bells(ctx, colour);
      case 'guitar':
        // The lead guitar bends and shakes wider than a voice; its player's habits and tone are the style's.
        return new Guitar(ctx, sound.guitarLead ? LEAD_TONE[sound.guitarLead] : leadAmp(sound.amp), colour, 1.3, 1, guitarLeadFor(sound), !!options.lite);
      case 'whistle':
        return new Whistle(ctx, colour);
      case 'accordion':
        return new Accordion(ctx, colour);
    }
  };
  const kit = (name: SetName, map: (p: number) => number = (p) => p, tune = 0, opts: SamplerOptions = {}) =>
    new KitPart(new Sampler(ctx, set(name), { ...small, ...opts }), map, tune);
  const desk = {
    bpm,
    realtime: options.realtime,
    // Without pumping, nothing ducks the music under the kick: 2 dB more headroom so peaks don't clip before mastering.
    master: style === 'house' && !sound.pump ? -8 : -6,
    air: sound.air,
    warmth: sound.warm ? 1 : 0,
    ...(options.lite ? { lite: true } : {}),
  };
  const mixer = new Mixer(ctx, desk);
  mixer.output.connect(destination);
  const stemDesks = new Map<Group, Mixer>();
  if (options.stems) {
    for (const g of GROUPS) {
      const m = new Mixer(ctx, { ...desk, realtime: false, clean: true });
      m.output.connect(options.stems[g]);
      stemDesks.set(g, m);
    }
  }
  const desks = [mixer, ...stemDesks.values()];
  const recordedDrums = sound.drums === 'recorded';
  const recordedPerc = sound.perc === 'recorded';
  const accent = (): Instrument => {
    switch (sound.accent) {
      case 'horns':
        return new Horns(tune('trumpet'), tune('trombone'), ctx);
      case 'strings':
        return new Strings(ctx, colour);
      case 'brass':
        return new SynthBrass(ctx, colour);
      case 'guitar':
        return new Guitar(ctx, sound.guitarLead ? LEAD_TONE[sound.guitarLead] : leadAmp(sound.amp), colour, 1.3, 1, guitarLeadFor(sound), !!options.lite);
      case 'vibes':
        return sampler('vibes');
      case 'piano':
        return sampler('piano');
      case 'harp':
        return sampler('harp');
      case 'accordion':
        return new Accordion(ctx, colour);
      case 'whistle':
        return new Whistle(ctx, colour);
      default:
        return { output: ctx.createGain(), play: () => {} };
    }
  };
  const instruments: Record<Part, Instrument> = {
    backing: new Backing(ctx, colour, !!options.lite, sound.hook === 'voice' && sound.singer !== undefined && sound.singer !== 'high' ? 'low' : 'high'),
    accents: accent(),
    // The recorded kick's boom sits at 43 Hz, under the bass and down where headphones distort: tuned up three
    // semitones (to about 52 Hz), as producers tune sampled kicks.
    // Its tail is damped from 80 ms: it rang for 300–600 ms into the bass, a "boom ring" (author, 17 Nov).
    kick: sound.orchestral ? new Timpani(ctx) : recordedDrums ? kit('drumkit', () => 36, 300, { damp: { after: 0.08, tau: 0.04 } }) : new Kick(ctx, style === 'boombap' ? 50 : 55),
    clap: sound.orchestral ? new SideDrum(ctx) :
      style === 'boombap'
        ? recordedDrums
          ? kit('drumkit', () => 38)
          : new Snare(ctx)
        : recordedPerc
          ? kit('percussion', () => 39)
          : new Clap(ctx),
    // The kit's toms come through the snare's channel (fills in the styles without hand drums).
    snare: sound.orchestral ? new SideDrum(ctx) : recordedDrums ? kit('drumkit', (p) => (p === 50 ? 50 : p === 45 || p === 43 ? 45 : 38)) : new Snare(ctx),
    crash: options.sets?.drumkit ? kit('drumkit', () => 49) : new HiHat(ctx),
    hat: recordedDrums ? kit('drumkit') : new HiHat(ctx),
    shaker: recordedPerc ? kit('percussion', () => 70) : new Shaker(ctx),
    conga: recordedPerc ? kit('percussion', (p) => (p >= 62 ? 63 : 64)) : new Conga(ctx),
    // A bodhrán and a vibraslap ride along with whatever plays the hand percussion.
    perc: new PercussionRouter(ctx, recordedPerc ? kit('percussion') : new Conga(ctx)),
    bass: sound.bass === '808' ? new Bass808(ctx) : sound.bass === 'log' ? new LogDrum(ctx) : sound.bass === 'acid' ? new Acid(ctx, colour) : sound.bass === 'electric' ? new Guitar(ctx, 'bass', colour, 0, sound.bassBody ?? 1, undefined, !!options.lite) : sound.bass === 'upright' ? new Guitar(ctx, 'upright', colour, 0, 1, undefined, !!options.lite) : new Bass(ctx),
    keys: sound.keys === 'guitar' ? new Guitar(ctx, sound.amp === 'metal' && !metalTone.rhythm ? 'drive' : sound.amp ?? 'clean', colour, 0, 1, undefined, !!options.lite) : sound.keys === 'epiano' ? new ElectricPiano(ctx) : sampler(sound.keys),
    pad: sound.pad === 'strings' ? new Strings(ctx, colour) : sound.pad === 'choir' ? new Choir(ctx, colour) : sound.pad === 'organ' ? new Organ(ctx, colour) : sound.pad === 'accordion' ? new Accordion(ctx, colour) : new Pad(ctx, !!options.lite),
    hook:
      sound.hook === 'pluck'
        ? new Pluck(ctx)
        : isSynthHook(sound.hook)
          ? synthHook(sound.hook)
        : sound.hook === 'horns'
          ? new Horns(tune('trumpet'), tune('trombone'), ctx)
        : isLearnedOnly(sound.hook)
          ? new Ranged(learnedOnly(sound.hook), HOOK_RANGE[sound.hook]!)
          : HOOK_RANGE[sound.hook]
            ? new Ranged(tuneOrLearned(sound.hook as SetName), HOOK_RANGE[sound.hook]!)
            : tuneOrLearned(sound.hook as SetName),
  };
  const settings = mixSettings(sound, style);
  // The sung lead produced (16 Dec): its channel strip, and in the choruses a second take of it a little behind, a few
  // cents apart and to one side, under it (the full treatment only; not on Lite, nor for a pair who already sing as two).
  const produced = producedVoice(sound);
  const lead = produced > 0 ? vocalChain(ctx, produced, !!options.lite) : null;
  if (lead) instruments.hook.output.connect(lead.input);
  const double = lead && produced >= 0.75 && !options.lite && sound.singer !== 'both'
    ? new Voice(ctx, colour, true, atHomeOctave(singerFor(sound.singer ?? 'high', sound.leadRange ?? 0.4), sound.sings ?? [], sound.singer === 'low'), sound.voiceGrit)
    : null;
  // (Its own strip, joining after the rider: through the rider it was heard as the lead growing louder, and the rider
  // pulled the lead down by up to 3 LU, measured 16 Dec.)
  let doubled: GainNode | null = null;
  if (double) {
    const strip = vocalChain(ctx, produced, !!options.lite);
    const side = ctx.createStereoPanner();
    side.pan.value = 0.3;
    doubled = ctx.createGain();
    doubled.gain.value = 10 ** (-6 / 20);
    double.output.connect(strip.input);
    strip.output.connect(side).connect(doubled);
  }
  // The hook rider sits between the tune instrument and its channel, listening to the rest of the band.
  let rider: AudioWorkletNode | null = null;
  if (ridable.has(ctx) && !options.solo) {
    rider = new AudioWorkletNode(ctx, 'kumobeat-rider', {
      numberOfInputs: 2,
      numberOfOutputs: 1,
      outputChannelCount: [2],
      processorOptions: { target: HOOK_ABOVE_BAND + (sound.hookTrim ?? 0), fader: settings.hook.fader },
    });
  }
  // The listener's balance: a trim per group before each part's channel (after the rider for the tune, so the rider
  // doesn't undo it), and a meter on each group.
  // (The meters run into a silent gain on to the output, so the audio graph pulls them.)
  const silent = ctx.createGain();
  silent.gain.value = 0;
  silent.connect(ctx.destination);
  const meters = Object.fromEntries(
    GROUPS.map((g) => {
      const a = ctx.createAnalyser();
      a.fftSize = 512;
      a.smoothingTimeConstant = 0;
      a.connect(silent);
      return [g, a];
    }),
  ) as Record<Group, AnalyserNode>;
  const partTrims = new Map<Part, GainNode>(PARTS.filter((p) => GROUP_OF[p]).map((p) => [p, ctx.createGain()]));
  const trimOf = (part: Part) => partTrims.get(part) ?? null;
  // The answers' own fader, riding up where they answer.
  const fronts = new Map<Part, GainNode>(ANSWERS.map((p) => [p, ctx.createGain()]));
  const upUntil = new Map<Part, number>();
  const bringUp = (part: Part, time: number, seconds: number, db: number): void => {
    const g = fronts.get(part)?.gain;
    if (!g) return;
    const from = Math.max(ctx.currentTime, time - 0.02);
    // (Still up from the one before: kept up.)
    if (from < (upUntil.get(part) ?? -1)) g.cancelScheduledValues(from);
    g.setTargetAtTime(10 ** (db / 20), from, 0.012);
    const to = Math.max(upUntil.get(part) ?? 0, time + seconds + 0.12);
    g.setTargetAtTime(1, to, 0.08);
    upUntil.set(part, to);
  };
  for (const part of PARTS) {
    const channel = mixer.channel(part, settings[part]);
    const trim = trimOf(part);
    const into = (n: AudioNode) => {
      if (!trim) return n.connect(channel.input);
      const front = fronts.get(part);
      (front ? n.connect(front) : n).connect(trim).connect(channel.input);
      const stem = stemDesks.get(GROUP_OF[part]!);
      if (stem) trim.connect(stem.channel(part, settings[part]).input);
      trim.connect(meters[GROUP_OF[part]!]);
      return channel.input;
    };
    // (A produced voice goes through its channel strip before the rider, so the rider holds it where it was.)
    const out = part === 'hook' ? (lead ? lead.output : instruments.hook.output) : instruments[part].output;
    if (part === 'hook' && rider) into(out.connect(rider));
    else into(out);
    // The double joins the lead after the rider, at the lead's own trim.
    if (part === 'hook' && doubled) doubled.connect(trimOf('hook') ?? channel.input);
    if (rider && part !== 'hook') channel.output.connect(rider, 0, 1);
    if (options.solo && options.solo !== part) channel.output.gain.value = 0;
  }
  // The random sheet applied to sound: a smooth field over time and player, so each player's touch drifts.
  const amount = options.variation ?? 0;
  const seed = options.seed ?? 1;
  const PLAYER: Record<Part, number> = { kick: 0, clap: 1, hat: 2, shaker: 3, conga: 4, bass: 5, keys: 6, pad: 7, hook: 8, perc: 9, snare: 10, crash: 11, backing: 12, accents: 13 };
  // Where in the piece the note is (its tick and bar), so the noise map's areas and painting line up with the bars.
  const vary = (part: Part, time: number, where?: { tick: number; bar: number }) => {
    if (amount <= 0) return undefined;
    const tick = where?.tick ?? (time * bpm * PPQ) / 60;
    const field = touchField(seed);
    // The beat-scale drift, as wide as this player's area of the map is loose (step 42).
    const loose = looseness(seed, tick, PLAYER[part], where?.bar ?? Math.floor(tick / (4 * PPQ)));
    const d = (channel: string) => Math.max(-1, Math.min(1, 2.5 * loose * field.drift(tick, PLAYER[part], channel))) * amount;
    return { tone: d('tone'), decay: d('decay'), level: d('level'), timing: d('timing') };
  };
  // How far each part may drift in time at full variation, ms. The kick anchors the beat; keys and percussion
  // breathe most. Timing on its own was too subtle to hear (listening tests), but with sound variation it adds to
  // the looseness the author liked.
  const DRIFT_MS: Record<Part, number> = {
    kick: 0, clap: 3, snare: 3, hat: 8, shaker: 10, conga: 10, perc: 12, crash: 0, bass: 4, keys: 12, pad: 0, hook: 10, backing: 8, accents: 6,
  };
  // The dub producer's hand (Lee Perry, King Tubby): placed, not chanced (24 Nov, the author: "a produced version isn't
  // done at random but with consideration"; the first throws, a roll at phrase ends, were "random twiddle"). Only in
  // the dub section itself, the music stripped to drums, bass and the skank: the rimshot on three of every other bar
  // and the skank's last chop at the end of every four bars thrown into the echo, the same places every time.
  const dub = sound.dub ?? 0;
  const dubThrow = (part: Part, time: number, where: { tick: number; bar: number; phrase?: number; kind?: string }) => {
    if (where.kind !== 'break') return;
    const inBar = where.tick % (4 * PPQ);
    const phrase = where.phrase ?? where.bar;
    if ((part === 'snare' || part === 'clap') && phrase % 2 === 1 && inBar === 2 * PPQ) desks.forEach((m) => m.throwEcho(part, time, 0.15, 2.5 * dub));
    else if (part === 'keys' && phrase % 4 === 3 && inBar >= 3 * PPQ + PPQ / 2) desks.forEach((m) => m.throwEcho(part, time, 0.15, 0.8 * dub));
  };
  let disposed = false;
  alive++;
  const levels: Trims = {};
  const meterBuf = new Float32Array(512);
  return {
    mixer,
    bpm,
    setTrims(t, at) {
      const when = at ?? ctx.currentTime;
      Object.assign(levels, t);
      for (const [part, node] of partTrims) {
        const db = (levels[GROUP_OF[part]!] ?? 0) + (ANSWERS.includes(part) ? (levels.answers ?? 0) : 0) + (part === 'accents' ? (levels.accents ?? 0) : 0);
        node.gain.cancelScheduledValues(when);
        // (At the very start, before anything sounds, at once: a render's trims had faded in over its first few tenths of a second.)
        if (when <= 0) node.gain.setValueAtTime(10 ** (db / 20), 0);
        else node.gain.setTargetAtTime(10 ** (db / 20), when, 0.05);
      }
    },
    meters() {
      const out = {} as Record<Group, number>;
      for (const g of GROUPS) {
        meters[g].getFloatTimeDomainData(meterBuf);
        let sum = 0;
        for (let i = 0; i < meterBuf.length; i++) sum += meterBuf[i]! * meterBuf[i]!;
        out[g] = Math.sqrt(sum / meterBuf.length);
      }
      return out;
    },
    variationAt: (part, time) => vary(part, time),
    rider,
    setColour(c, at) {
      Object.assign(colour, c);
      if (c.space !== undefined || c.grit !== undefined) for (const m of desks) m.setElements(colour.space ?? 0.5, colour.grit ?? 0, at ?? ctx.currentTime);
      // The crescendo (24 Nov): the engineer rides the fader up with the energy (0 dB at full).
      if (sound.crescendo && c.energy !== undefined) for (const m of desks) m.ride(-sound.crescendo * (1 - Math.max(0, Math.min(1, c.energy))), at ?? ctx.currentTime);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      alive--;
      // (The meters' silent path to the output kept every finished track's whole sound running: 24 Nov.)
      silent.disconnect();
      rider?.port.postMessage('end');
      rider?.disconnect();
      for (const i of Object.values(instruments)) {
        i.dispose?.();
        i.output.disconnect();
      }
      double?.output.disconnect();
      doubled?.disconnect();
      lead?.output.disconnect();
      for (const m of desks) m.dispose();
    },
    playNote(part, note, where) {
      // (Not while the drums are paused: the music would pump to nothing.)
      if (part === 'kick' && style === 'house' && sound.pump && (levels.drums ?? 0) > -60) for (const m of desks) m.duck(note.time);
      const v = note.vary ?? vary(part, note.time, where);
      // A looser band drifts further (pub folk, 20 Nov: "less clean"); the kick still anchors.
      const time = note.time + ((v?.timing ?? 0) * DRIFT_MS[part] * (part === 'kick' ? 1 : sound.looseness ?? 1)) / 1000;
      // The timpani are tuned to the chord's root, the kettle that has it (D2 to C sharp 3). (Not to the bass's last
      // note: the drums are handed over before the bass, so on a change of chord it was the chord before's, 24 Nov.)
      const pitch = part === 'kick' && sound.orchestral && where?.root !== undefined ? 38 + ((((where.root - 38) % 12) + 12) % 12) : note.pitch;
      // The lead guitar's ornaments, placed like a producer's throws (24 Nov, the author: "a little bit of ornamentation is
      // good at times (like a throw)"): a rake into every second phrase of a chorus, a squeal at the top of its last.
      const beat = where ? (where.tick % (4 * PPQ)) / PPQ : 0;
      const flourish = part === 'hook' && where?.kind === 'drop' ? flourishAt(where.phrase ?? -1, beat, note.duration) : undefined;
      if (note.front) bringUp(part, time, note.duration, note.front);
      instruments[part].play({ ...note, pitch, time, vary: v, ...(flourish ? { flourish } : {}) });
      if (dub && where) dubThrow(part, time, where);
      if (part === 'hook' && lead && where) {
        if (double && where.kind === 'drop') double.play({ ...note, pitch, time: time + 0.019, velocity: note.velocity * 0.92, detune: (note.detune ?? 0) + 7, vary: v });
        const spb = 60 / bpm;
        if (produced >= 0.75 && throwsHere(where.kind, where.phrase ?? -1, beat, note.duration / spb)) desks.forEach((m) => m.throwVocal('hook', time + note.duration * 0.4, note.duration * 0.6, 0.8));
      }
      // The Wall of Sound (24 Nov): in the chorus a second pianist and a second bassist play the same part, a hair
      // late and a few cents apart, so the two blur into one big instrument. A producer's arrangement: the verses
      // have one of each, so the chorus opens out.
      if (sound.wall && !options.lite && where?.kind === 'drop' && (part === 'keys' || part === 'bass')) {
        instruments[part].play({ ...note, time: time + 0.014, velocity: note.velocity * 0.85, detune: (note.detune ?? 0) + (part === 'bass' ? 4 : 9), vary: v });
      }
    },
  };
}
