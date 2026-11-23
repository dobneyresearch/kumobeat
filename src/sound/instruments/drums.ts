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

/**
 * A bodhrán (the Irish jig, 20 Nov): a frame drum played with a double-ended stick. Pitches, as the percussion part
 * receives them: 110 the open stroke (deep, booming, the skin free), 111 pressed (the hand behind the skin: higher,
 * tighter, shorter), 112 the tip (a light stroke near the rim: mostly the stick's click). Each stroke drops a little in
 * pitch as the skin settles, with the stick's click on top.
 */
export class Bodhran implements Instrument {
  readonly output: GainNode;
  constructor(private readonly ctx: BaseAudioContext) {
    this.output = ctx.createGain();
    // Matched to the kick drum's loudness (voices lab, 20 Nov).
    this.output.gain.value = 1.85;
  }

  play(note: Note): void {
    const ctx = this.ctx;
    const { time: t, velocity, pitch } = note;
    const vr = variation(note);
    const v = velocityGain(velocity);
    const kind = pitch === 111 ? 'pressed' : pitch === 112 ? 'tip' : 'open';
    const f = (kind === 'open' ? 72 : kind === 'pressed' ? 118 : 160) * (1 + 0.04 * vr.tone);
    const decay = (kind === 'open' ? 0.28 : kind === 'pressed' ? 0.11 : 0.05) * (1 + 0.2 * vr.decay);
    // The skin: a low tone dropping as it settles.
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(f * 1.45, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.03);
    const g = ctx.createGain();
    const level = (kind === 'tip' ? 0.25 : 0.8) * v;
    g.gain.setValueAtTime(level, t);
    g.gain.setTargetAtTime(0, t + 0.004, decay / 3);
    o.connect(g).connect(this.output);
    o.start(t);
    o.stop(t + decay * 4);
    // The stick on the skin: a short knock.
    const click = noiseSource(ctx, t, 0.04);
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = kind === 'tip' ? 2400 : 1300;
    band.Q.value = 1.2;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime((kind === 'tip' ? 0.55 : 0.35) * v, t);
    cg.gain.setTargetAtTime(0, t + 0.002, 0.008);
    click.connect(band).connect(cg).connect(this.output);
  }
}

/**
 * A vibraslap (20 Nov): struck, its rattle buzzes, fast at first and slowing as it dies away, about a second long. An
 * accent at the end of a phrase.
 */
export class Vibraslap implements Instrument {
  readonly output: GainNode;
  constructor(private readonly ctx: BaseAudioContext) {
    this.output = ctx.createGain();
  }

  play(note: Note): void {
    const ctx = this.ctx;
    const t = note.time;
    const v = velocityGain(note.velocity);
    const length = 1.1;
    const src = noiseSource(ctx, t, length);
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 3200;
    band.Q.value = 2.5;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    // The rattle: clicks about 30 a second, slowing, each fainter than the last.
    let at = t;
    let gap = 1 / 32;
    let level = 0.5 * v;
    while (at < t + length) {
      g.gain.setValueAtTime(level, at);
      g.gain.setTargetAtTime(0, at + 0.002, 0.006);
      at += gap;
      gap *= 1.04;
      level *= 0.93;
    }
    src.connect(band).connect(g).connect(this.output);
  }
}

/**
 * The moments (20 Nov, the song as a story): 113 a reversed cymbal swelling up to the next beat, 114 a burst like an
 * orchestra hit's attack (under a stab of the chords), 115 a rising sweep over its length, 116 a deep impact.
 */
export class Moments implements Instrument {
  readonly output: GainNode;
  constructor(private readonly ctx: BaseAudioContext) {
    this.output = ctx.createGain();
  }

  play(note: Note): void {
    const ctx = this.ctx;
    const t = note.time;
    const v = velocityGain(note.velocity);
    const dur = Math.max(0.2, note.duration);
    // (117: the same sweep as 115, as a build's layer.)
    if (note.pitch === 117) note = { ...note, pitch: 115 };
    if (note.pitch === 113 || note.pitch === 115) {
      // Noise through a band that rises: swelling up to the end (113), or sweeping up over the whole length (115).
      const src = noiseSource(ctx, t, dur + 0.05);
      const band = ctx.createBiquadFilter();
      band.type = note.pitch === 113 ? 'highpass' : 'bandpass';
      band.Q.value = note.pitch === 113 ? 0.7 : 3;
      band.frequency.setValueAtTime(note.pitch === 113 ? 3000 : 400, t);
      band.frequency.exponentialRampToValueAtTime(note.pitch === 113 ? 9000 : 6000, t + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime((note.pitch === 113 ? 0.5 : 0.3) * v, t + dur);
      g.gain.setValueAtTime(0, t + dur + 0.01);
      src.connect(band).connect(g).connect(this.output);
      return;
    }
    if (note.pitch === 114) {
      // A bright burst, gone in a moment.
      const src = noiseSource(ctx, t, 0.3);
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1800;
      band.Q.value = 0.8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.6 * v, t);
      g.gain.setTargetAtTime(0, t + 0.01, 0.06);
      src.connect(band).connect(g).connect(this.output);
      return;
    }
    if (note.pitch === 116) {
      // A deep impact: a low sine falling in pitch, with a thump.
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(90, t);
      o.frequency.exponentialRampToValueAtTime(32, t + 0.6);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.9 * v, t);
      g.gain.setTargetAtTime(0, t + 0.05, 0.35);
      o.connect(g).connect(this.output);
      o.start(t);
      o.stop(t + 2);
    }
  }
}

/** The percussion part with a bodhrán (110–112) and a vibraslap (58) beside whatever plays the rest. */
export class PercussionRouter implements Instrument {
  readonly output: GainNode;
  private readonly bodhran: Bodhran;
  private readonly slap: Vibraslap;
  private readonly moments: Moments;
  constructor(ctx: BaseAudioContext, private readonly rest: Instrument) {
    this.output = ctx.createGain();
    this.bodhran = new Bodhran(ctx);
    this.slap = new Vibraslap(ctx);
    this.moments = new Moments(ctx);
    for (const i of [rest, this.bodhran, this.slap, this.moments]) i.output.connect(this.output);
  }

  play(note: Note): void {
    if (note.pitch >= 113 && note.pitch <= 117) this.moments.play(note);
    else if (note.pitch >= 110 && note.pitch <= 112) this.bodhran.play(note);
    else if (note.pitch === 58) this.slap.play(note);
    else this.rest.play(note);
  }
}

/**
 * An orchestra's side drum (24 Nov, the author: Crescendo's drums "a bit dance-y… more of a classical 'beat' sound"):
 * a shallower, higher shell than a kit snare, struck lightly with sticks, the snares under it a fine, bright rattle
 * that carries on a moment; at a whisper mostly the rattle and the stick's tip.
 */
export class SideDrum implements Instrument {
  readonly output: GainNode;

  constructor(private readonly ctx: BaseAudioContext) {
    this.output = ctx.createGain();
  }

  play(note: Note): void {
    const { time: t, velocity } = note;
    const ctx = this.ctx;
    const vr = variation(note);
    const v = velocityGain(velocity) * (1 + 0.06 * vr.level);
    // The shell: two modes of a tight head, high and short, more of it the harder it is struck.
    for (const [f0, level] of [[290, 0.28], [470, 0.16]] as const) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      const f = f0 * (1 + 0.015 * vr.tone);
      osc.frequency.setValueAtTime(f * 1.06, t);
      osc.frequency.exponentialRampToValueAtTime(f, t + 0.012);
      const amp = ctx.createGain();
      amp.gain.setValueAtTime(1.5 * level * v * (0.4 + 0.6 * velocity), t);
      amp.gain.setTargetAtTime(0, t + 0.003, 0.025);
      osc.connect(amp).connect(this.output);
      osc.start(t);
      osc.stop(t + 0.25);
    }
    // The stick's tip on the head.
    const tick = noiseSource(ctx, t, 0.01);
    const tb = ctx.createBiquadFilter();
    tb.type = 'bandpass';
    tb.frequency.value = 3200;
    tb.Q.value = 1.2;
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.75 * v, t);
    tg.gain.setTargetAtTime(0, t + 0.001, 0.003);
    tick.connect(tb).connect(tg).connect(this.output);
    // The snares: fine and bright, a moment longer than a kit's crack, no body under it.
    const noise = noiseSource(ctx, t, 0.35);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2600;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 9500;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(0.85 * v, t + 0.003);
    amp.gain.setTargetAtTime(0, t + 0.006, 0.075 * (1 + 0.15 * vr.decay));
    noise.connect(hp).connect(lp).connect(amp).connect(this.output);
  }
}

/**
 * Timpani: a kettle drum tuned to a note, struck with a felt mallet. The head's modes sit near the harmonic series
 * (1, 1.5, 2, 2.5 of the note), which is why a timpani has a pitch; it rings long, the higher modes dying first, with
 * a soft thump of the felt at the start and the pitch settling a touch after the strike.
 */
export class Timpani implements Instrument {
  readonly output: GainNode;

  constructor(private readonly ctx: BaseAudioContext) {
    this.output = ctx.createGain();
  }

  play(note: Note): void {
    const { time: t, velocity, pitch } = note;
    const ctx = this.ctx;
    const vr = variation(note);
    const v = velocityGain(velocity) * (1 + 0.08 * vr.level);
    const f0 = midiToHz(pitch);
    for (const [ratio, level, decay] of [[1, 0.42, 0.9], [1.5, 0.18, 0.55], [1.99, 0.11, 0.4], [2.44, 0.06, 0.25]] as const) {
      const osc = ctx.createOscillator();
      const f = f0 * ratio * (1 + 0.004 * vr.tone);
      osc.frequency.setValueAtTime(f * 1.02, t);
      osc.frequency.setTargetAtTime(f, t + 0.01, 0.06);
      const amp = ctx.createGain();
      amp.gain.setValueAtTime(0, t);
      amp.gain.linearRampToValueAtTime(level * v, t + 0.006);
      amp.gain.setTargetAtTime(0, t + 0.01, decay * (1 + 0.1 * vr.decay));
      osc.connect(amp).connect(this.output);
      osc.start(t);
      osc.stop(t + 4);
    }
    const felt = noiseSource(ctx, t, 0.06);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 500;
    const fg = ctx.createGain();
    fg.gain.setValueAtTime(0.35 * v, t);
    fg.gain.setTargetAtTime(0, t + 0.004, 0.015);
    felt.connect(lp).connect(fg).connect(this.output);
  }
}
