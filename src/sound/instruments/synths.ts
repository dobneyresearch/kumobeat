// Pitched synthesisers: deep house bass, FM electric piano, pad and pluck.

import { midiToHz, variation, velocityGain, type Instrument, type Note } from './types.ts';

/** Deep house bass: a sine sub under a filtered saw, with a short filter envelope. Monophonic by use. */
export class Bass implements Instrument {
  readonly output: GainNode;

  constructor(private readonly ctx: BaseAudioContext) {
    this.output = ctx.createGain();
  }

  play(note: Note): void {
    const { time: t, pitch, velocity, detune = 0 } = note;
    const vr = variation(note);
    // Where the note ends varies a little, as a player's release does.
    const duration = note.duration * (1 + 0.12 * vr.decay);
    const ctx = this.ctx;
    const f = midiToHz(pitch);
    const v = velocityGain(velocity);
    const off = t + duration;

    const sub = ctx.createOscillator();
    sub.frequency.value = f;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.6;
    const saw = ctx.createOscillator();
    saw.type = 'sawtooth';
    saw.frequency.value = f;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 3;
    lp.frequency.setValueAtTime((220 + 1100 * v) * (1 + 0.2 * vr.tone), t);
    lp.frequency.setTargetAtTime(f * 3.5 * (1 + 0.1 * vr.tone), t + 0.005, 0.07);
    const sawGain = ctx.createGain();
    sawGain.gain.value = 0.42;

    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(v, t + 0.004);
    // A plucked bass eases off as it holds rather than sitting flat.
    amp.gain.setTargetAtTime(v * 0.55, t + 0.03, 0.25);
    amp.gain.setTargetAtTime(0, off, 0.015);

    sub.connect(subGain).connect(amp);
    saw.connect(lp).connect(sawGain).connect(amp);
    amp.connect(this.output);
    for (const o of [sub, saw]) {
      o.detune.value = detune;
      o.start(t);
      o.stop(off + 0.15);
    }
  }
}

/**
 * FM electric piano: a 1:1 pair for the warm body, whose brightness falls as the note decays, and a 1:14 pair
 * for the bell-like tine at the attack.
 */
export class ElectricPiano implements Instrument {
  readonly output: GainNode;

  constructor(private readonly ctx: BaseAudioContext) {
    this.output = ctx.createGain();
  }

  play(note: Note): void {
    const { time: t, pitch, velocity, detune = 0 } = note;
    const vr = variation(note);
    // Where the note ends varies a little, as a player's release does.
    const duration = note.duration * (1 + 0.12 * vr.decay);
    const ctx = this.ctx;
    const f = midiToHz(pitch);
    const v = velocityGain(velocity);
    const off = t + duration;
    const end = off + 0.6;

    const carrier = ctx.createOscillator();
    carrier.frequency.value = f;
    const mod = ctx.createOscillator();
    mod.frequency.value = f;
    const index = ctx.createGain();
    index.gain.setValueAtTime(f * (0.6 + 2.2 * v) * (1 + 0.15 * vr.tone), t);
    index.gain.setTargetAtTime(f * 0.35, t + 0.005, 0.35);
    mod.connect(index).connect(carrier.frequency);

    const tine = ctx.createOscillator();
    tine.frequency.value = f;
    const tineMod = ctx.createOscillator();
    tineMod.frequency.value = f * 14;
    const tineIndex = ctx.createGain();
    tineIndex.gain.setValueAtTime(f * 1.4 * v, t);
    tineIndex.gain.setTargetAtTime(0, t + 0.002, 0.03);
    tineMod.connect(tineIndex).connect(tine.frequency);
    const tineGain = ctx.createGain();
    tineGain.gain.setValueAtTime(0.22, t);
    tineGain.gain.setTargetAtTime(0, t + 0.002, 0.08);

    // Lower notes are a little louder, as on a real instrument.
    const level = 0.26 * v * Math.min(1.3, Math.max(0.7, 1.2 - (pitch - 60) / 60));
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(level, t + 0.003);
    amp.gain.setTargetAtTime(level * 0.35, t + 0.01, 0.9);
    amp.gain.setTargetAtTime(0, off, 0.09);

    carrier.connect(amp);
    tine.connect(tineGain).connect(amp);
    amp.connect(this.output);
    for (const o of [carrier, mod, tine, tineMod]) {
      o.detune.value = detune;
      o.start(t);
      o.stop(end);
    }
  }
}

/** Pad: three detuned saws spread across the stereo field, softly filtered, slow in and out. */
export class Pad implements Instrument {
  readonly output: GainNode;

  constructor(
    private readonly ctx: BaseAudioContext,
    /** Lite (slower devices): two saws a note, not three. */
    private readonly lite = false,
  ) {
    this.output = ctx.createGain();
  }

  play(note: Note): void {
    const { time: t, pitch, velocity, detune = 0 } = note;
    const vr = variation(note);
    // Where the note ends varies a little, as a player's release does.
    const duration = note.duration * (1 + 0.12 * vr.decay);
    const ctx = this.ctx;
    const f = midiToHz(pitch);
    const v = velocityGain(velocity);
    const off = t + duration;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 0.5;
    lp.frequency.setValueAtTime(600, t);
    lp.frequency.linearRampToValueAtTime(1600, t + 0.8);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(0.11 * v * (this.lite ? 1.22 : 1), t + 0.45);
    amp.gain.setValueAtTime(0.11 * v * (this.lite ? 1.22 : 1), off);
    amp.gain.setTargetAtTime(0, off, 0.35);
    lp.connect(amp).connect(this.output);
    const saws: [number, number][] = this.lite
      ? [[-7, -0.55], [7, 0.55]]
      : [[-9, -0.7], [0, 0], [9, 0.7]];
    for (const [cents, pan] of saws) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = f;
      osc.detune.value = cents + detune;
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      osc.connect(p).connect(lp);
      osc.start(t);
      osc.stop(off + 2);
    }
  }
}

/**
 * Pluck: saw and square through a gently resonant low-pass that closes over a moment, with some body held after the
 * attack. Softened after the author found the first one "plinky".
 */
export class Pluck implements Instrument {
  readonly output: GainNode;

  constructor(private readonly ctx: BaseAudioContext) {
    this.output = ctx.createGain();
  }

  play(note: Note): void {
    const { time: t, pitch, velocity, detune = 0 } = note;
    const vr = variation(note);
    // Where the note ends varies a little, as a player's release does.
    const duration = note.duration * (1 + 0.12 * vr.decay);
    const ctx = this.ctx;
    const f = midiToHz(pitch);
    const v = velocityGain(velocity);
    const off = t + duration;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 1.1;
    lp.frequency.setValueAtTime((700 + 2200 * v) * (1 + 0.2 * vr.tone), t);
    lp.frequency.setTargetAtTime(f * 2.4, t + 0.004, 0.16 * (1 + 0.2 * vr.decay));
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(0.2 * v, t + 0.006);
    amp.gain.setTargetAtTime(0.1 * v, t + 0.008, 0.3);
    amp.gain.setTargetAtTime(0, off, 0.05);
    lp.connect(amp).connect(this.output);
    for (const [type, cents, level] of [
      ['sawtooth', 0, 0.6],
      ['square', 6, 0.4],
    ] as const) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = f;
      osc.detune.value = cents + detune;
      const g = ctx.createGain();
      g.gain.value = level;
      osc.connect(g).connect(lp);
      osc.start(t);
      osc.stop(off + 0.4);
    }
  }
}

/** A gentle tanh curve: harmonics that let a sub bass be heard on small speakers. */
function softClip(drive: number): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(new ArrayBuffer(1024 * 4));
  for (let i = 0; i < 1024; i++) {
    const x = (i / 1023) * 2 - 1;
    curve[i] = Math.tanh(drive * x) / Math.tanh(drive);
  }
  return curve;
}

/**
 * The 808: a sine with a short downward pitch punch and a long, slowly fading body, soft-clipped so its harmonics
 * carry. Monophonic: a new note cuts the last one, as an 808 does.
 */
export class Bass808 implements Instrument {
  readonly output: GainNode;
  private last: { amp: GainNode; at: number } | null = null;
  private readonly shaper: WaveShaperNode;

  constructor(private readonly ctx: BaseAudioContext) {
    this.output = ctx.createGain();
    this.shaper = ctx.createWaveShaper();
    this.shaper.curve = softClip(2.2);
    this.shaper.oversample = '2x';
    this.shaper.connect(this.output);
  }

  play(note: Note): void {
    const { time: t, pitch, velocity, detune = 0 } = note;
    const vr = variation(note);
    const ctx = this.ctx;
    const f = midiToHz(pitch);
    const v = velocityGain(velocity) * 0.8;
    const off = t + note.duration * (1 + 0.08 * vr.decay);
    if (this.last && this.last.at < t) this.last.amp.gain.setTargetAtTime(0, t, 0.006);

    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(f * 1.9, t);
    osc.frequency.exponentialRampToValueAtTime(f, t + 0.045);
    osc.detune.value = detune;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(v, t + 0.003);
    // The body fades slowly over a second or two, as an 808 does.
    amp.gain.setTargetAtTime(v * 0.25, t + 0.05, 0.9 * (1 + 0.15 * vr.tone));
    amp.gain.setTargetAtTime(0, off, 0.03);
    osc.connect(amp).connect(this.shaper);
    osc.start(t);
    osc.stop(off + 0.3);
    this.last = { amp, at: t };
  }
}

/**
 * The amapiano log drum: a pitched, woody thud. A sine that drops into its note, an octave partial that fades
 * fast, a knock of filtered noise on the attack, and saturation for the growl.
 */
export class LogDrum implements Instrument {
  readonly output: GainNode;
  private readonly shaper: WaveShaperNode;
  private noise: AudioBuffer | null = null;

  constructor(private readonly ctx: BaseAudioContext) {
    this.output = ctx.createGain();
    this.shaper = ctx.createWaveShaper();
    this.shaper.curve = softClip(3);
    this.shaper.oversample = '2x';
    this.shaper.connect(this.output);
  }

  private knock(): AudioBuffer {
    if (!this.noise) {
      const n = Math.round(this.ctx.sampleRate * 0.03);
      this.noise = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      let seed = 7;
      for (let i = 0; i < n; i++) {
        seed = (seed * 16807) % 2147483647;
        d[i] = ((seed / 2147483647) * 2 - 1) * (1 - i / n);
      }
    }
    return this.noise;
  }

  play(note: Note): void {
    const { time: t, pitch, velocity, detune = 0 } = note;
    const vr = variation(note);
    const ctx = this.ctx;
    const f = midiToHz(pitch);
    const v = velocityGain(velocity) * 0.7;
    const decay = 0.16 * (1 + 0.25 * vr.decay);
    const off = t + Math.min(note.duration, 0.6);

    const body = ctx.createOscillator();
    body.frequency.setValueAtTime(f * 2.4, t);
    body.frequency.exponentialRampToValueAtTime(f, t + 0.035);
    const upper = ctx.createOscillator();
    upper.type = 'triangle';
    upper.frequency.setValueAtTime(f * 4, t);
    upper.frequency.exponentialRampToValueAtTime(f * 2, t + 0.03);
    for (const o of [body, upper]) o.detune.value = detune;

    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(v, t + 0.002);
    amp.gain.setTargetAtTime(v * 0.35, t + 0.02, decay);
    amp.gain.setTargetAtTime(0, off, 0.04);
    const upperGain = ctx.createGain();
    upperGain.gain.setValueAtTime(0.35 * (1 + 0.3 * vr.tone), t);
    upperGain.gain.setTargetAtTime(0, t + 0.01, 0.05);
    body.connect(amp);
    upper.connect(upperGain).connect(amp);

    const knock = ctx.createBufferSource();
    knock.buffer = this.knock();
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1400 * (1 + 0.2 * vr.tone);
    band.Q.value = 1.5;
    const knockGain = ctx.createGain();
    knockGain.gain.value = v * 0.5;
    knock.connect(band).connect(knockGain).connect(this.shaper);

    amp.connect(this.shaper);
    for (const o of [body, upper]) {
      o.start(t);
      o.stop(off + 0.3);
    }
    knock.start(t);
  }
}
