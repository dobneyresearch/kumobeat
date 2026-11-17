// Builds the proof's instruments and mix on a context (real-time or offline) and plays loop events.

import { Clap, Conga, HiHat, Kick, Shaker } from '../src/sound/instruments/drums.ts';
import { Bass, ElectricPiano, Pad, Pluck } from '../src/sound/instruments/synths.ts';
import { Sampler, type SampleSet } from '../src/sound/instruments/sampler.ts';
import type { Instrument } from '../src/sound/instruments/types.ts';
import { Mixer, type ChannelSettings } from '../src/sound/mix/mixer.ts';
import { BPM, eventTime, type LoopEvent, type Part } from './proof-loop.ts';

export interface SoundOptions {
  /** Tape-like warmth, a room on the percussion, and softer keys. */
  warm: boolean;
  /** Master high shelf at 7 kHz, dB. */
  air: number;
  /** Hi-hat low-pass, Hz. */
  hatTop: number;
  /** What plays the chords: the FM electric piano, or the sampled grand piano. */
  keys: 'epiano' | 'piano';
  /** What plays the hook: the synth pluck, or the sampled grand piano. */
  hook: 'pluck' | 'piano';
}

/** After the first listening test ("very bright"): a darker top than the measured version. */
export const DEFAULT_SOUND: SoundOptions = { warm: false, air: -6, hatTop: 9000, keys: 'epiano', hook: 'pluck' };

/** Channel levels that put the sampled piano at the same loudness in the mix as the synth it replaces. */
export const PIANO_LEVELS = { keys: -11, hook: -13.9 };

/** House mix settings per part. */
export function mixSettings(sound: SoundOptions): Record<Part, ChannelSettings> {
  const warm = sound.warm;
  return {
    kick: { fader: -1, bus: 'drums', eq: [{ type: 'peaking', frequency: 3500, gain: 2, q: 1 }] },
    clap: { fader: -2, bus: 'drums', highpass: 300, reverb: 0.22, room: warm ? 0.35 : 0 },
    hat: { fader: -15, bus: 'drums', pan: 0.25, highpass: 6000, lowpass: sound.hatTop, room: warm ? 0.15 : 0 },
    shaker: { fader: -21, bus: 'drums', pan: -0.45, highpass: 3000, room: warm ? 0.25 : 0 },
    conga: { fader: -9, bus: 'drums', pan: -0.35, reverb: 0.12, highpass: 120, room: warm ? 0.3 : 0 },
    bass: { fader: -8, bus: 'music', highpass: 32, lowpass: 2500, drive: warm ? 1.2 : 0.8, duck: 0.55 },
    keys:
      sound.keys === 'piano'
        ? {
            fader: PIANO_LEVELS.keys, bus: 'music', highpass: 90, duck: 0.3, reverb: 0.25, delay: 0.06,
            room: warm ? 0.2 : 0, lowpass: warm ? 7000 : undefined,
            eq: [{ type: 'peaking', frequency: 300, gain: -2, q: 1 }],
          }
        : {
            fader: -5, bus: 'music', highpass: 140, duck: 0.35, chorus: 0.7, reverb: 0.2, delay: 0.08,
            lowpass: warm ? 4500 : undefined, drive: warm ? 1 : undefined, room: warm ? 0.2 : 0,
            eq: [{ type: 'peaking', frequency: 350, gain: -2.5, q: 1 }, { type: 'peaking', frequency: 2500, gain: 2, q: 1 }],
          },
    pad: { fader: -12, bus: 'music', highpass: 220, duck: 0.6, chorus: 0.8, reverb: 0.35, lowpass: warm ? 5000 : undefined },
    hook:
      sound.hook === 'piano'
        ? { fader: PIANO_LEVELS.hook, bus: 'music', highpass: 200, pan: 0.08, duck: 0.15, reverb: 0.25, delay: 0.18 }
        : {
            fader: -1, bus: 'music', highpass: 250, pan: 0.08, duck: 0.2, chorus: 0.3, reverb: 0.18, delay: 0.22,
            eq: [{ type: 'peaking', frequency: 3000, gain: 2, q: 1 }], lowpass: warm ? 6000 : undefined,
          },
  };
}

export const PARTS: Part[] = ['kick', 'clap', 'hat', 'shaker', 'conga', 'bass', 'keys', 'pad', 'hook'];

export interface Session {
  mixer: Mixer;
  play(event: LoopEvent, loopStart: number): void;
}

export function buildSession(
  ctx: BaseAudioContext,
  destination: AudioNode,
  options: { realtime: boolean; solo?: Part | null; sound?: Partial<SoundOptions>; piano?: SampleSet },
): Session {
  const sound = { ...DEFAULT_SOUND, ...options.sound };
  const piano = () => {
    if (!options.piano) throw new Error('The piano samples must be loaded before building this session');
    return new Sampler(ctx, options.piano);
  };
  const mixer = new Mixer(ctx, {
    bpm: BPM,
    realtime: options.realtime,
    master: -6,
    air: sound.air,
    warmth: sound.warm ? 1 : 0,
  });
  mixer.output.connect(destination);
  const instruments: Record<Part, Instrument> = {
    kick: new Kick(ctx, 55),
    clap: new Clap(ctx),
    hat: new HiHat(ctx),
    shaker: new Shaker(ctx),
    conga: new Conga(ctx),
    bass: new Bass(ctx),
    keys: sound.keys === 'piano' ? piano() : new ElectricPiano(ctx),
    pad: new Pad(ctx),
    hook: sound.hook === 'piano' ? piano() : new Pluck(ctx),
  };
  const settings = mixSettings(sound);
  for (const part of PARTS) {
    const channel = mixer.channel(part, settings[part]);
    instruments[part].output.connect(channel.input);
    if (options.solo && options.solo !== part) channel.output.gain.value = 0;
  }
  const sixteenth = 60 / BPM / 4;
  return {
    mixer,
    play(event, loopStart) {
      const time = loopStart + eventTime(event);
      if (event.part === 'kick') mixer.duck(time);
      instruments[event.part].play({
        time,
        pitch: event.pitch,
        velocity: event.velocity,
        duration: event.length * sixteenth * 0.95,
        detune: event.detune,
      });
    },
  };
}
