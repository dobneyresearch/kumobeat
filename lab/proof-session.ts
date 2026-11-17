// Builds the proof's instruments and mix on a context (real-time or offline) and plays loop events.

import { Clap, Conga, HiHat, Kick, Shaker } from '../src/sound/instruments/drums.ts';
import { Bass, ElectricPiano, Pad, Pluck } from '../src/sound/instruments/synths.ts';
import type { Instrument } from '../src/sound/instruments/types.ts';
import { Mixer, type ChannelSettings } from '../src/sound/mix/mixer.ts';
import { BPM, eventTime, type LoopEvent, type Part } from './proof-loop.ts';

/** House mix settings per part. */
export const MIX: Record<Part, ChannelSettings> = {
  kick: { fader: -1, bus: 'drums', eq: [{ type: 'peaking', frequency: 3500, gain: 2, q: 1 }] },
  clap: { fader: -2, bus: 'drums', highpass: 300, reverb: 0.22 },
  hat: { fader: -14, bus: 'drums', pan: 0.25, highpass: 6000, lowpass: 11000 },
  shaker: { fader: -19, bus: 'drums', pan: -0.45, highpass: 3000 },
  conga: { fader: -9, bus: 'drums', pan: -0.35, reverb: 0.12, highpass: 120 },
  bass: { fader: -8, bus: 'music', highpass: 32, lowpass: 2500, drive: 0.8, duck: 0.55 },
  keys: {
    fader: -5, bus: 'music', highpass: 140, duck: 0.35, chorus: 0.7, reverb: 0.2, delay: 0.08,
    eq: [{ type: 'peaking', frequency: 350, gain: -2.5, q: 1 }, { type: 'peaking', frequency: 2500, gain: 2, q: 1 }],
  },
  pad: { fader: -12, bus: 'music', highpass: 220, duck: 0.6, chorus: 0.8, reverb: 0.35 },
  hook: { fader: -1, bus: 'music', highpass: 250, pan: 0.08, duck: 0.2, chorus: 0.3,
    eq: [{ type: 'peaking', frequency: 3000, gain: 2, q: 1 }], reverb: 0.18, delay: 0.22 },
};

export const PARTS = Object.keys(MIX) as Part[];

export interface Session {
  mixer: Mixer;
  play(event: LoopEvent, loopStart: number): void;
}

export function buildSession(
  ctx: BaseAudioContext,
  destination: AudioNode,
  options: { realtime: boolean; solo?: Part | null },
): Session {
  const mixer = new Mixer(ctx, { bpm: BPM, realtime: options.realtime, master: -6 });
  mixer.output.connect(destination);
  const instruments: Record<Part, Instrument> = {
    kick: new Kick(ctx, 55),
    clap: new Clap(ctx),
    hat: new HiHat(ctx),
    shaker: new Shaker(ctx),
    conga: new Conga(ctx),
    bass: new Bass(ctx),
    keys: new ElectricPiano(ctx),
    pad: new Pad(ctx),
    hook: new Pluck(ctx),
  };
  for (const part of PARTS) {
    const channel = mixer.channel(part, MIX[part]);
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
      });
    },
  };
}
