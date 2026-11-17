// The mixer: channels → drum and music buses → master, with reverb and delay returns and kick-driven ducking.
//
//  instrument → channel (high-pass, EQ, saturation, pan, duck, fader) ─┬→ drum bus ─┐
//                                     sends → reverb, delay returns ───┼→ music bus ┼→ master
//                                                                      └────────────┘
//  master: glue compressor → tone shelves → fader → light saturation → [real time only: safety limiter]

import { createChorus, createPingPong, createReverb } from '../fx/space.ts';
import { saturationCurve } from '../instruments/types.ts';

export interface EqBand {
  type: BiquadFilterType;
  frequency: number;
  gain?: number;
  q?: number;
}

export interface ChannelSettings {
  /** Fader level, dB. */
  fader: number;
  pan?: number;
  highpass?: number;
  lowpass?: number;
  eq?: EqBand[];
  /** tanh drive; omitted for none. */
  drive?: number;
  /** Stereo chorus wet level, 0 to 1. */
  chorus?: number;
  /** How far the kick ducks this channel, 0 to 1. */
  duck?: number;
  /** Send levels, linear, post-fader. */
  reverb?: number;
  delay?: number;
  bus: 'drums' | 'music';
}

export interface Channel {
  readonly name: string;
  readonly input: GainNode;
  readonly output: GainNode;
  readonly settings: ChannelSettings;
  readonly duckGain: GainNode;
}

export interface MixerOptions {
  bpm: number;
  /** Real-time playback adds a safety limiter; offline renders leave final level to the mastering pass. */
  realtime: boolean;
  /** Master fader, dB. */
  master?: number;
  /** Reverb length, seconds. */
  reverbSeconds?: number;
}

const dbToGain = (db: number) => 10 ** (db / 20);

export class Mixer {
  readonly output: GainNode;
  readonly channels = new Map<string, Channel>();
  private readonly drumBus: GainNode;
  private readonly musicBus: GainNode;
  private readonly reverb;
  private readonly delay;
  private readonly reverbReturn: GainNode;
  private readonly duckCurves = new Map<number, Float32Array<ArrayBuffer>>();
  private lastDuck = -Infinity;

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly options: MixerOptions,
  ) {
    const master = ctx.createGain();
    const glue = ctx.createDynamicsCompressor();
    glue.threshold.value = -16;
    glue.ratio.value = 2;
    glue.knee.value = 10;
    glue.attack.value = 0.03;
    glue.release.value = 0.25;
    const lowShelf = ctx.createBiquadFilter();
    lowShelf.type = 'lowshelf';
    lowShelf.frequency.value = 70;
    lowShelf.gain.value = 1;
    const highShelf = ctx.createBiquadFilter();
    highShelf.type = 'peaking';
    highShelf.frequency.value = 3000;
    highShelf.Q.value = 0.8;
    highShelf.gain.value = 1.5;
    const sat = ctx.createWaveShaper();
    sat.curve = saturationCurve(0.9);
    sat.oversample = '4x';
    const fader = ctx.createGain();
    fader.gain.value = dbToGain(options.master ?? -6);
    // The fader comes before the saturator, so the saturator is fed at a sensible level and only rounds peaks.
    // Synthesised noise is harsher than recorded cymbals, so the master softens the very top.
    const air = ctx.createBiquadFilter();
    air.type = 'highshelf';
    air.frequency.value = 8000;
    air.gain.value = -4;
    master.connect(glue).connect(lowShelf).connect(highShelf).connect(air).connect(fader).connect(sat);

    if (options.realtime) {
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -1.5;
      limiter.ratio.value = 20;
      limiter.knee.value = 0;
      limiter.attack.value = 0.001;
      limiter.release.value = 0.1;
      sat.connect(limiter);
      this.output = ctx.createGain();
      limiter.connect(this.output);
    } else {
      this.output = ctx.createGain();
      sat.connect(this.output);
    }

    // Drum bus: glue that lets transients through. Music bus: gentle levelling.
    this.drumBus = ctx.createGain();
    const drumComp = ctx.createDynamicsCompressor();
    drumComp.threshold.value = -12;
    drumComp.ratio.value = 3;
    drumComp.knee.value = 6;
    drumComp.attack.value = 0.012;
    drumComp.release.value = 0.12;
    const drumMakeup = ctx.createGain();
    drumMakeup.gain.value = dbToGain(2);
    this.drumBus.connect(drumComp).connect(drumMakeup).connect(master);

    this.musicBus = ctx.createGain();
    const musicComp = ctx.createDynamicsCompressor();
    musicComp.threshold.value = -18;
    musicComp.ratio.value = 1.8;
    musicComp.knee.value = 12;
    musicComp.attack.value = 0.02;
    musicComp.release.value = 0.3;
    this.musicBus.connect(musicComp).connect(master);

    this.reverb = createReverb(ctx, options.reverbSeconds ?? 1.8);
    this.reverbReturn = ctx.createGain();
    this.reverbReturn.gain.value = dbToGain(0);
    this.reverb.output.connect(this.reverbReturn).connect(this.musicBus);

    const beat = 60 / options.bpm;
    this.delay = createPingPong(ctx, beat * 0.75);
    const delayReturn = ctx.createGain();
    delayReturn.gain.value = dbToGain(-6);
    this.delay.output.connect(delayReturn).connect(this.musicBus);
  }

  channel(name: string, settings: ChannelSettings): Channel {
    const ctx = this.ctx;
    const input = ctx.createGain();
    let node: AudioNode = input;
    const chain = (next: AudioNode) => {
      node.connect(next);
      node = next;
    };
    if (settings.highpass) {
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = settings.highpass;
      hp.Q.value = 0.7;
      chain(hp);
    }
    if (settings.lowpass) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = settings.lowpass;
      lp.Q.value = 0.7;
      chain(lp);
    }
    for (const band of settings.eq ?? []) {
      const f = ctx.createBiquadFilter();
      f.type = band.type;
      f.frequency.value = band.frequency;
      if (band.gain !== undefined) f.gain.value = band.gain;
      if (band.q !== undefined) f.Q.value = band.q;
      chain(f);
    }
    if (settings.drive) {
      const shaper = ctx.createWaveShaper();
      shaper.curve = saturationCurve(settings.drive);
      shaper.oversample = '4x';
      chain(shaper);
    }
    const pan = ctx.createStereoPanner();
    pan.pan.value = settings.pan ?? 0;
    chain(pan);
    if (settings.chorus) {
      const chorus = createChorus(ctx, settings.chorus);
      node.connect(chorus.input);
      node = chorus.output;
    }
    const duckGain = ctx.createGain();
    chain(duckGain);
    const output = ctx.createGain();
    output.gain.value = dbToGain(settings.fader);
    chain(output);
    output.connect(settings.bus === 'drums' ? this.drumBus : this.musicBus);
    if (settings.reverb) {
      const send = ctx.createGain();
      send.gain.value = settings.reverb;
      output.connect(send).connect(this.reverb.input);
    }
    if (settings.delay) {
      const send = ctx.createGain();
      send.gain.value = settings.delay;
      output.connect(send).connect(this.delay.input);
    }
    const channel: Channel = { name, input, output, settings, duckGain };
    this.channels.set(name, channel);
    return channel;
  }

  /**
   * Sidechain-style ducking, written as gain curves at each kick: down within 5 ms, back over most of a beat.
   * Precomputed curves are exact and deterministic, unlike a compressor keyed from the kick.
   */
  duck(time: number): void {
    // Each curve lasts 90% of a beat; curves may not overlap, so a kick inside a running curve is skipped.
    const length = (60 / this.options.bpm) * 0.9;
    if (time < this.lastDuck + length + 0.001) return;
    this.lastDuck = time;
    for (const ch of this.channels.values()) {
      const depth = ch.settings.duck ?? 0;
      if (depth <= 0) continue;
      ch.duckGain.gain.setValueCurveAtTime(this.duckCurve(depth, length), time, length);
    }
  }

  private duckCurve(depth: number, length: number): Float32Array<ArrayBuffer> {
    const key = Math.round(depth * 1000) * 10000 + Math.round(length * 1000);
    let curve = this.duckCurves.get(key);
    if (!curve) {
      const points = 256;
      curve = new Float32Array(points);
      for (let i = 0; i < points; i++) {
        const t = (i / (points - 1)) * length;
        const down = Math.min(1, t / 0.005);
        // Recover along an S-curve, fully back by the end.
        const r = Math.min(1, Math.max(0, (t - 0.005) / (length - 0.005)));
        const recover = r * r * (3 - 2 * r);
        curve[i] = 1 - depth * down * (1 - recover);
      }
      curve[points - 1] = 1;
      this.duckCurves.set(key, curve);
    }
    return curve;
  }
}
