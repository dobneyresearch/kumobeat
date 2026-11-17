// Synthesised drums in the 808/909 tradition. One instrument per piece, so each gets its own mixer channel.

import { midiToHz, noiseSource, saturationCurve, variation, velocityGain, type Instrument, type Note } from './types.ts';

/** House kick: a sine falling fast in pitch, a noise click, and gentle saturation. Tuned by `tail` Hz. */
export class Kick implements Instrument {
  readonly output: GainNode;
  private readonly shaper: WaveShaperNode;

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly tail = 50,
  ) {
    this.output = ctx.createGain();
    this.shaper = ctx.createWaveShaper();
    this.shaper.curve = saturationCurve(0.8);
    this.shaper.oversample = '4x';
    this.shaper.connect(this.output);
  }

  play(note: Note): void {
    const { time: t, velocity } = note;
    const ctx = this.ctx;
    const vr = variation(note);
    const v = velocityGain(velocity) * (1 + 0.15 * vr.level);
    const tail = this.tail * (1 + 0.015 * vr.tone);
    const body = ctx.createOscillator();
    body.frequency.setValueAtTime(240 * (1 + 0.04 * vr.tone), t);
    body.frequency.exponentialRampToValueAtTime(tail * 1.25, t + 0.035);
    body.frequency.exponentialRampToValueAtTime(tail, t + 0.14);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(0.95 * v, t + 0.002);
    amp.gain.setValueAtTime(0.95 * v, t + 0.03);
    amp.gain.setTargetAtTime(0, t + 0.03, 0.075 * (1 + 0.12 * vr.decay));
    body.connect(amp).connect(this.shaper);
    body.start(t);
    body.stop(t + 0.9);

    const click = noiseSource(ctx, t, 0.02);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1800;
    const clickAmp = ctx.createGain();
    clickAmp.gain.setValueAtTime(0.35 * v * (1 + 0.25 * vr.tone), t);
    clickAmp.gain.exponentialRampToValueAtTime(0.001, t + 0.007);
    click.connect(hp).connect(clickAmp).connect(this.shaper);
  }
}

/** 909-style clap: three quick noise bursts and a short tail through a band-pass. */
export class Clap implements Instrument {
  readonly output: GainNode;
  private readonly filter: BiquadFilterNode;

  constructor(private readonly ctx: BaseAudioContext) {
    this.output = ctx.createGain();
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'bandpass';
    this.filter.frequency.value = 1150;
    this.filter.Q.value = 1.1;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 500;
    this.filter.connect(hp).connect(this.output);
  }

  play(note: Note): void {
    const { time: t, velocity } = note;
    const ctx = this.ctx;
    const vr = variation(note);
    const v = 1.6 * velocityGain(velocity) * (1 + 0.1 * vr.level);
    const src = noiseSource(ctx, t, 0.5);
    // Each clap's own filter, so its colour can vary from hit to hit.
    const colour = ctx.createBiquadFilter();
    colour.type = 'peaking';
    colour.frequency.value = 1150 * (1 + 0.15 * vr.tone);
    colour.gain.value = 3 * vr.tone;
    const amp = ctx.createGain();
    const g = amp.gain;
    g.setValueAtTime(0, t);
    // The bursts are hands, never perfectly evenly spaced.
    const spread = 1 + 0.15 * vr.decay;
    for (const offset of [0, 0.011 * spread, 0.023 * spread]) {
      g.setValueAtTime(v, t + offset);
      g.exponentialRampToValueAtTime(0.08 * v, t + offset + 0.009);
    }
    g.setValueAtTime(0.75 * v, t + 0.034 * spread);
    g.setTargetAtTime(0, t + 0.035 * spread, 0.055 * (1 + 0.2 * vr.decay));
    src.connect(colour).connect(amp).connect(this.filter);
  }
}

// 808 cymbal oscillator frequencies: six detuned squares give the metallic ring.
const METAL = [205.3, 304.4, 369.6, 522.7, 540, 800];

/** Hi-hats: closed (GM 42) and open (GM 46); a closed hat chokes a ringing open one. */
export class HiHat implements Instrument {
  readonly output: GainNode;
  private readonly input: GainNode;
  private open: GainNode | null = null;

  constructor(private readonly ctx: BaseAudioContext) {
    this.output = ctx.createGain();
    this.input = ctx.createGain();
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 10000;
    bp.Q.value = 0.7;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7000;
    this.input.connect(bp).connect(hp).connect(this.output);
  }

  play(note: Note): void {
    const { time: t, pitch, velocity } = note;
    const ctx = this.ctx;
    const vr = variation(note);
    const isOpen = pitch === 46;
    const v = velocityGain(velocity) * (isOpen ? 0.7 : 0.9) * (1 + 0.12 * vr.level);
    // Where a hat is struck and how tightly it's closed change its length and brightness from hit to hit.
    const decay = (isOpen ? 0.14 : 0.016) * (1 + 0.35 * vr.decay);
    const length = isOpen ? 1 : 0.15;

    if (this.open && !isOpen) this.open.gain.setTargetAtTime(0, t, 0.004);

    const amp = ctx.createGain();
    amp.gain.setValueAtTime(v, t);
    amp.gain.setTargetAtTime(0, t + 0.002, decay);
    const metal = ctx.createGain();
    metal.gain.value = 0.5 / METAL.length;
    for (const f of METAL) {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = f * (1 + 0.012 * vr.tone);
      osc.connect(metal);
      osc.start(t);
      osc.stop(t + length);
    }
    const noise = noiseSource(ctx, t, length);
    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.6 * (1 + 0.25 * vr.tone);
    noise.connect(noiseGain).connect(amp);
    metal.connect(amp).connect(this.input);
    if (isOpen) this.open = amp;
  }
}

/** Shaker: band-passed noise with a soft attack. */
export class Shaker implements Instrument {
  readonly output: GainNode;
  private readonly filter: BiquadFilterNode;

  constructor(private readonly ctx: BaseAudioContext) {
    this.output = ctx.createGain();
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'bandpass';
    this.filter.frequency.value = 6000;
    this.filter.Q.value = 0.8;
    this.filter.connect(this.output);
  }

  play(note: Note): void {
    const { time: t, velocity } = note;
    const ctx = this.ctx;
    const vr = variation(note);
    const v = velocityGain(velocity) * (1 + 0.15 * vr.level);
    const src = noiseSource(ctx, t, 0.2);
    const colour = ctx.createBiquadFilter();
    colour.type = 'peaking';
    colour.frequency.value = 6000 * (1 + 0.2 * vr.tone);
    colour.gain.value = 4 * vr.tone;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(v, t + 0.012 * (1 + 0.3 * vr.decay));
    amp.gain.setTargetAtTime(0, t + 0.014, 0.022 * (1 + 0.35 * vr.decay));
    src.connect(colour).connect(amp).connect(this.filter);
  }
}

/** Conga: a tuned sine with a quick pitch drop and a slap of noise. Pitch sets the drum. */
export class Conga implements Instrument {
  readonly output: GainNode;

  constructor(private readonly ctx: BaseAudioContext) {
    this.output = ctx.createGain();
  }

  play(note: Note): void {
    const { time: t, pitch, velocity } = note;
    const ctx = this.ctx;
    const vr = variation(note);
    const f = midiToHz(pitch) * (1 + 0.012 * vr.tone);
    const v = velocityGain(velocity) * (1 + 0.1 * vr.level);
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(f * 1.35, t);
    osc.frequency.exponentialRampToValueAtTime(f, t + 0.025);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(0.8 * v, t + 0.002);
    amp.gain.setTargetAtTime(0, t + 0.01, 0.07 * (1 + 0.2 * vr.decay));
    osc.connect(amp).connect(this.output);
    osc.start(t);
    osc.stop(t + 0.6);

    const slap = noiseSource(ctx, t, 0.05);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2500;
    const slapAmp = ctx.createGain();
    slapAmp.gain.setValueAtTime(0.25 * v, t);
    slapAmp.gain.exponentialRampToValueAtTime(0.001, t + 0.02);
    slap.connect(bp).connect(slapAmp).connect(this.output);
  }
}

/** 808-style snare: two tuned tones under a burst of band-passed noise. */
export class Snare implements Instrument {
  readonly output: GainNode;

  constructor(private readonly ctx: BaseAudioContext) {
    this.output = ctx.createGain();
  }

  play(note: Note): void {
    const { time: t, velocity } = note;
    const ctx = this.ctx;
    const vr = variation(note);
    const v = velocityGain(velocity) * (1 + 0.08 * vr.level);
    for (const [f0, level] of [
      [185, 0.5],
      [330, 0.3],
    ] as const) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      const f = f0 * (1 + 0.02 * vr.tone);
      osc.frequency.setValueAtTime(f * 1.15, t);
      osc.frequency.exponentialRampToValueAtTime(f, t + 0.02);
      const amp = ctx.createGain();
      amp.gain.setValueAtTime(level * v, t);
      amp.gain.setTargetAtTime(0, t + 0.005, 0.04);
      osc.connect(amp).connect(this.output);
      osc.start(t);
      osc.stop(t + 0.4);
    }
    const noise = noiseSource(ctx, t, 0.4);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1200;
    const bp = ctx.createBiquadFilter();
    bp.type = 'peaking';
    bp.frequency.value = 5000;
    bp.gain.value = 4;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.7 * v, t);
    amp.gain.setTargetAtTime(0, t + 0.004, 0.06 * (1 + 0.2 * vr.decay));
    noise.connect(hp).connect(bp).connect(amp).connect(this.output);
  }
}
