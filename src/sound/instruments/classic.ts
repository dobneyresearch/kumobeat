// Classic synth voices (step 24): the analog lead, a soft square, synth brass, a string ensemble, an acid line, a
// soft FM bell, and a talk box. What made analog synths warm was that nothing held still: oscillators drifted, filters
// and envelopes moved. Here the order map supplies that drift (each note's variation), and the colour space moves the
// timbre continuously: brighter music opens the filters, more intense music adds bite and resonance, warmer music
// softens the top. The leads bend as a singer would (see voice.ts).

import { mouth, played, PLAYINGS, plunger, sing, swellNode, tongue } from './voice.ts';
import { midiToHz, neutralColour, noiseSource, saturationCurve, variation, velocityGain, type Colour, type Instrument, type Note } from './types.ts';

/** A low-pass made steeper by stacking two (24 dB per octave, like a ladder filter). */
function ladder(ctx: BaseAudioContext, q: number): { input: BiquadFilterNode; output: BiquadFilterNode; frequency: AudioParam[] } {
  const a = ctx.createBiquadFilter();
  const b = ctx.createBiquadFilter();
  a.type = b.type = 'lowpass';
  a.Q.value = 0.7;
  b.Q.value = q;
  a.connect(b);
  return { input: a, output: b, frequency: [a.frequency, b.frequency] };
}

/** A filter sweep on several frequency parameters at once. */
function sweep(params: AudioParam[], fn: (p: AudioParam) => void): void {
  for (const p of params) fn(p);
}

const clampHz = (hz: number) => Math.max(60, Math.min(16000, hz));

/**
 * The analog lead: two saws a few cents apart and a square with them, through a ladder filter that opens on each
 * note and follows the note up (key tracking). Monophonic in feel: slurred notes glide.
 */
export class Lead implements Instrument {
  readonly output: GainNode;
  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly colour: Colour = neutralColour(),
  ) {
    this.output = ctx.createGain();
  }

  play(note: Note): void {
    const ctx = this.ctx;
    const c = this.colour;
    const { time: t, pitch, velocity, detune = 0 } = note;
    const vr = variation(note);
    const f = midiToHz(pitch);
    const v = velocityGain(velocity);
    const off = t + note.duration * (1 + 0.1 * vr.decay);
    const end = off + 0.6;
    const slur = !!note.sing?.slideFrom;

    const filter = ladder(ctx, 1.2 + 3 * c.energy);
    const open = clampHz(f * (2.2 + 4 * c.bright - 1.5 * (c.warmth - 0.5)) * (1 + 0.15 * vr.tone));
    sweep(filter.frequency, (p) => {
      p.setValueAtTime(slur ? open : clampHz(open * (1.6 + 1.2 * v)), t);
      p.setTargetAtTime(open, t + 0.005, 0.12 * (1 + 0.3 * vr.decay));
    });
    const amp = ctx.createGain();
    const level = 0.16 * v;
    amp.gain.setValueAtTime(slur ? level * 0.8 : 0, t);
    amp.gain.linearRampToValueAtTime(level, t + (slur ? 0.02 : 0.008));
    amp.gain.setTargetAtTime(level * 0.8, t + 0.02, 0.3);
    amp.gain.setTargetAtTime(0, off, 0.06);
    const sw = swellNode(ctx, note, off);
    if (sw) filter.output.connect(sw).connect(amp);
    else filter.output.connect(amp);
    // The tune's consonants as a click of the filter: a "t" accents, a "d" softens, a closing "t" stops it short.
    const tg = tongue(ctx, note, off, this.output, 'synth');
    if (tg) amp.connect(tg).connect(this.output);
    else amp.connect(this.output);
    if (note.sing?.consonant && !slur && (note.sing.consonant === 't' || note.sing.consonant === 'k' || note.sing.consonant === 'p')) {
      sweep(filter.frequency, (p) => {
        p.setValueAtTime(clampHz(open * (2.4 + 1.2 * v)), t);
        p.setTargetAtTime(open, t + 0.004, 0.05);
      });
    }

    const oscs: OscillatorNode[] = [];
    // Analog drift: each oscillator a little off, by an amount that wanders with the order map.
    const drift = 4 + 3 * c.warmth;
    for (const [type, ratio, cents, gain] of [
      ['sawtooth', 1, -drift + 2 * vr.tone, 0.45],
      ['sawtooth', 1, drift + 2 * vr.decay, 0.45],
      // At the note, not an octave down: a sub-octave made the tune sound an octave low.
      ['square', 1, 0, 0.3],
    ] as const) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f * ratio;
      o.detune.value = cents + detune;
      const g = ctx.createGain();
      g.gain.value = gain;
      o.connect(g).connect(filter.input);
      oscs.push(o);
    }
    sing(ctx, oscs.map((o) => o.detune), note, off, c, 0.7, { param: amp.gain, value: level });
    for (const o of oscs) {
      o.start(t);
      o.stop(end);
    }
  }
}

const squares = new WeakMap<BaseAudioContext, PeriodicWave>();

/** A square whose upper harmonics fall away faster than a true square's: hollow and soft rather than buzzy. */
function softSquare(ctx: BaseAudioContext): PeriodicWave {
  let w = squares.get(ctx);
  if (!w) {
    const n = 32;
    const real = new Float32Array(n);
    const imag = new Float32Array(n);
    for (let k = 1; k < n; k += 2) imag[k] = 1 / k ** 1.5;
    // A trace of the even harmonics: a pulse just off square, warmer.
    for (let k = 2; k < n; k += 2) imag[k] = 0.12 / k ** 2;
    w = ctx.createPeriodicWave(real, imag);
    squares.set(ctx, w);
  }
  return w;
}

/** A soft square lead: hollow, round and gentle, for the mellow styles. Bends and slides as a voice does. */
export class SoftSquare implements Instrument {
  readonly output: GainNode;
  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly colour: Colour = neutralColour(),
  ) {
    this.output = ctx.createGain();
  }

  play(note: Note): void {
    const ctx = this.ctx;
    const c = this.colour;
    const { time: t, pitch, velocity, detune = 0 } = note;
    const vr = variation(note);
    const f = midiToHz(pitch);
    const v = velocityGain(velocity);
    const off = t + note.duration * (1 + 0.1 * vr.decay);
    const slur = !!note.sing?.slideFrom;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 0.6;
    lp.frequency.value = clampHz(f * (3 + 4 * c.bright - 2 * (c.warmth - 0.5)) * (1 + 0.2 * vr.tone));
    const amp = ctx.createGain();
    const level = 0.088 * v;
    amp.gain.setValueAtTime(slur ? level * 0.8 : 0, t);
    amp.gain.linearRampToValueAtTime(level, t + (slur ? 0.02 : 0.025));
    amp.gain.setTargetAtTime(level * 0.85, t + 0.03, 0.5);
    amp.gain.setTargetAtTime(0, off, 0.08);
    const sw = swellNode(ctx, note, off);
    if (sw) lp.connect(sw).connect(amp);
    else lp.connect(amp);
    const tg = tongue(ctx, note, off, this.output, 'synth');
    if (tg) amp.connect(tg).connect(this.output);
    else amp.connect(this.output);
    const o = ctx.createOscillator();
    o.setPeriodicWave(softSquare(ctx));
    o.frequency.value = f;
    o.detune.value = detune + 4 * vr.tone;
    o.connect(lp);
    sing(ctx, [o.detune], note, off, c, 0.6, { param: amp.gain, value: level });
    o.start(t);
    o.stop(off + 0.6);
  }
}

/**
 * Synth brass: three saws through a filter that blooms open on the attack and settles, with a small scoop up into
 * each note, as the big polysynths' brass did. A section, not a solo: brighter and more biting with the energy.
 */
export class SynthBrass implements Instrument {
  readonly output: GainNode;
  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly colour: Colour = neutralColour(),
  ) {
    this.output = ctx.createGain();
  }

  play(note: Note): void {
    const ctx = this.ctx;
    const c = this.colour;
    const { time: t, pitch, velocity, detune = 0 } = note;
    const vr = variation(note);
    const f = midiToHz(pitch);
    const v = velocityGain(velocity);
    const off = t + note.duration * (1 + 0.1 * vr.decay);
    const end = off + 0.6;
    const filter = ladder(ctx, 0.9 + 1.5 * c.energy);
    const body = clampHz(f * (2 + 2.5 * c.bright - (c.warmth - 0.5)));
    // The bloom: the filter opens over a moment (slower than a pluck's), overshoots, and settles.
    const peak = clampHz(body * (1.5 + 1.2 * v + 0.6 * c.energy) * (1 + 0.15 * vr.tone));
    sweep(filter.frequency, (p) => {
      p.setValueAtTime(clampHz(f * 1.1), t);
      p.linearRampToValueAtTime(peak, t + 0.06 + 0.03 * (1 - v));
      p.setTargetAtTime(body, t + 0.09, 0.25);
    });
    const amp = ctx.createGain();
    const level = 0.115 * v;
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(level, t + 0.035);
    amp.gain.setTargetAtTime(level * 0.85, t + 0.06, 0.4);
    amp.gain.setTargetAtTime(0, off, 0.07);
    const sw = swellNode(ctx, note, off);
    if (sw) filter.output.connect(sw).connect(amp);
    else filter.output.connect(amp);
    // Tongued like a horn section: a blat on a "t", soft on a "d".
    const tg = tongue(ctx, note, off, this.output, 'brass');
    // And on a "w", the plunger: "wah".
    const wah = plunger(ctx, note, off);
    const tail: AudioNode = wah ? amp.connect(wah) : amp;
    if (tg) tail.connect(tg).connect(this.output);
    else tail.connect(this.output);
    const oscs: OscillatorNode[] = [];
    for (const [cents, pan] of [[-8, -0.4], [0, 0], [8, 0.4]] as const) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.detune.value = cents * (1 + 0.3 * c.warmth) + detune + 2 * vr.tone;
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      o.connect(p).connect(filter.input);
      oscs.push(o);
    }
    // Brass always reaches up into a note a little, unless it is slurred from the last.
    const own = note.sing ?? {};
    const inflection = own.slideFrom || own.scoop ? own : { ...own, scoop: 22 + 10 * (1 - v) };
    sing(ctx, oscs.map((o) => o.detune), { ...note, sing: inflection }, off, c, 0.6, { param: amp.gain, value: level });
    for (const o of oscs) {
      o.start(t);
      o.stop(end);
    }
  }
}

/**
 * A string ensemble, as the string machines made it: saws chorused by slow and fast wobbles (the "ensemble"),
 * thin at the bottom, slow in and out. A pad for disco, pop and the open road.
 */
export class Strings implements Instrument {
  readonly output: GainNode;
  /** The ensemble's wobbles, shared by every note (as in the machines): started when first needed. */
  private wobble: { slow: OscillatorNode; fast: OscillatorNode }[] | null = null;
  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly colour: Colour = neutralColour(),
  ) {
    this.output = ctx.createGain();
  }

  dispose(): void {
    for (const w of this.wobble ?? []) {
      w.slow.stop();
      w.fast.stop();
    }
    this.wobble = null;
  }

  private wobbles(t: number): { slow: OscillatorNode; fast: OscillatorNode }[] {
    if (!this.wobble) {
      this.wobble = [0.61, 0.83, 0.97].map((rate, i) => {
        const slow = this.ctx.createOscillator();
        slow.frequency.value = rate;
        const fast = this.ctx.createOscillator();
        fast.frequency.value = 5.6 + 0.7 * i;
        slow.start(Math.max(0, t - 1));
        fast.start(Math.max(0, t - 1));
        return { slow, fast };
      });
    }
    return this.wobble;
  }

  play(note: Note): void {
    const ctx = this.ctx;
    const c = this.colour;
    const { time: t, pitch, velocity, detune = 0 } = note;
    const vr = variation(note);
    const f = midiToHz(pitch);
    const v = velocityGain(velocity);
    const off = t + note.duration * (1 + 0.1 * vr.decay);
    const end = off + 2;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 220;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 0.5;
    lp.frequency.value = clampHz(2200 + 4500 * c.bright - 1500 * (c.warmth - 0.5));
    const amp = ctx.createGain();
    const level = 0.09 * v;
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(level, t + 0.35 + 0.1 * vr.decay);
    amp.gain.setValueAtTime(level, off);
    amp.gain.setTargetAtTime(0, off, 0.45);
    hp.connect(lp).connect(amp).connect(this.output);
    const wob = this.wobbles(t);
    for (const [i, pan] of [-0.6, 0, 0.6].entries()) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.detune.value = detune + (i - 1) * 3 + 2 * vr.tone;
      const slowDepth = ctx.createGain();
      slowDepth.gain.value = 9;
      const fastDepth = ctx.createGain();
      fastDepth.gain.value = 2.5;
      wob[i]!.slow.connect(slowDepth).connect(o.detune);
      wob[i]!.fast.connect(fastDepth).connect(o.detune);
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      o.connect(p).connect(hp);
      o.start(t);
      o.stop(end);
      o.onended = () => {
        slowDepth.disconnect();
        fastDepth.disconnect();
      };
    }
  }
}

/**
 * An acid line: one saw through a resonant filter with a sharp envelope; accented notes (loud ones) open it further
 * and ring more; notes that run into each other slide (a monophonic synth's glide). Kept on the round side of
 * squelchy: the resonance and sweep grow with the energy.
 */
export class Acid implements Instrument {
  readonly output: GainNode;
  private readonly shaper: WaveShaperNode;
  private last: { pitch: number; off: number } | null = null;
  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly colour: Colour = neutralColour(),
  ) {
    this.output = ctx.createGain();
    // Matched to the synth bass's loudness (voices lab, 19 Nov).
    this.output.gain.value = 1.4;
    this.shaper = ctx.createWaveShaper();
    this.shaper.curve = saturationCurve(1.6);
    this.shaper.oversample = '2x';
    this.shaper.connect(this.output);
  }

  play(note: Note): void {
    const ctx = this.ctx;
    const c = this.colour;
    const { time: t, pitch, velocity, detune = 0 } = note;
    const vr = variation(note);
    const f = midiToHz(pitch);
    const accent = velocity > 0.82;
    const off = t + note.duration * (1 + 0.08 * vr.decay);
    // A note joined to the last (within a few milliseconds) sometimes slides from it, as the 303's slide switch did.
    const joined = this.last && this.last.off > t - 0.03 && this.last.pitch !== pitch && Math.abs(this.last.pitch - pitch) <= 7;
    const slide = joined && (Math.abs(Math.sin(t * 12.9898) * 43758.5453) % 1) < 0.35 ? this.last!.pitch - pitch : 0;
    this.last = { pitch, off };
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 4 + 6 * c.energy + (accent ? 3 : 0);
    const base = clampHz(f * (1.5 + 1.5 * c.bright) * (1 + 0.15 * vr.tone));
    const peak = clampHz(base * (2.5 + 3 * c.energy + (accent ? 2.5 : 0)));
    lp.frequency.setValueAtTime(slide ? base * 1.5 : peak, t);
    lp.frequency.setTargetAtTime(base, t + 0.003, (accent ? 0.11 : 0.07) * (1 + 0.25 * vr.decay));
    const amp = ctx.createGain();
    const level = 0.24 * (accent ? 1 : 0.75);
    amp.gain.setValueAtTime(slide ? level : 0, t);
    amp.gain.linearRampToValueAtTime(level, t + 0.004);
    amp.gain.setTargetAtTime(0, off, 0.02);
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = f;
    o.detune.setValueAtTime(detune + slide * 100, t);
    if (slide) o.detune.setTargetAtTime(detune, t, 0.025);
    // A sine under it, so it still holds the bottom when the filter closes.
    const sub = ctx.createOscillator();
    sub.frequency.value = f;
    sub.detune.value = detune;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.35;
    o.connect(lp).connect(amp);
    sub.connect(subGain).connect(amp);
    amp.connect(this.shaper);
    for (const x of [o, sub]) {
      x.start(t);
      x.stop(off + 0.2);
    }
  }
}

/**
 * A gospel organ (Motown, 20 Nov: the gospel chords weren't heard): drawbars (the note, its octave, the twelfth, the
 * double octave and a little above, as sines), a click as the key goes down, and the slow shimmer of a rotating
 * speaker (the pitch and level wavering, slightly different left and right). Holds chords under everything.
 */
export class Organ implements Instrument {
  readonly output: GainNode;
  private readonly rotor: { pitch: GainNode; level: GainNode };
  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly colour: Colour = neutralColour(),
  ) {
    this.output = ctx.createGain();
    // The rotating speaker: one slow wobble shared by every note, as the horn spins.
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.8;
    const pitch = ctx.createGain();
    pitch.gain.value = 6;
    const level = ctx.createGain();
    // About a tenth of a note's level either way.
    level.gain.value = 0.0065;
    lfo.connect(pitch);
    lfo.connect(level);
    lfo.start();
    this.rotor = { pitch, level };
    this.spin = lfo;
  }

  private readonly spin: OscillatorNode;
  dispose(): void {
    this.spin.stop();
  }

  play(note: Note): void {
    const ctx = this.ctx;
    const { time: t, pitch, velocity, detune = 0 } = note;
    const vr = variation(note);
    const v = velocityGain(velocity);
    const off = t + note.duration;
    const f = midiToHz(pitch);
    const amp = ctx.createGain();
    // Matched to the saw pad's loudness (voices lab, 20 Nov).
    const level = 0.0675 * v;
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(level, t + 0.012);
    amp.gain.setTargetAtTime(0, off, 0.05);
    this.rotor.level.connect(amp.gain);
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 3500 + 3000 * this.colour.bright;
    tone.connect(amp).connect(this.output);
    const oscs: OscillatorNode[] = [];
    // The drawbars: 8', 4', 2 2/3', 2', 1 3/5' (the classic gospel registration, softened above).
    for (const [ratio, gain] of [[1, 1], [2, 0.7], [3, 0.45], [4, 0.3], [5, 0.15]] as const) {
      const o = ctx.createOscillator();
      o.frequency.value = f * ratio;
      o.detune.value = detune + 2 * vr.tone;
      this.rotor.pitch.connect(o.detune);
      const g = ctx.createGain();
      g.gain.value = gain;
      o.connect(g).connect(tone);
      oscs.push(o);
    }
    // The key click.
    const click = noiseSource(ctx, t, 0.02);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.08 * v, t);
    cg.gain.setTargetAtTime(0, t + 0.002, 0.004);
    click.connect(cg).connect(this.output);
    for (const o of oscs) {
      o.start(t);
      o.stop(off + 0.3);
    }
  }
}

const whistles = new WeakMap<BaseAudioContext, PeriodicWave>();

/**
 * A tin whistle (pub folk, 20 Nov): nearly a pure tone (a little second and third harmonic), breath in it, a chiff
 * where the tongue starts the note; it bends and ornaments as the singer's phrasing asks (cuts, slides).
 */
export class Whistle implements Instrument {
  readonly output: GainNode;
  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly colour: Colour = neutralColour(),
  ) {
    this.output = ctx.createGain();
  }

  play(sung: Note): void {
    // A whistle tongues cleanly and slurs without gliding (see Playing).
    const note = played(sung, PLAYINGS.whistle!);
    const ctx = this.ctx;
    const { time: t, pitch, velocity, detune = 0 } = note;
    const vr = variation(note);
    const v = velocityGain(velocity);
    const off = t + note.duration * (1 + 0.08 * vr.decay);
    let wave = whistles.get(ctx);
    if (!wave) {
      const real = new Float32Array(5);
      const imag = new Float32Array([0, 1, 0.22, 0.08, 0.03]);
      whistles.set(ctx, (wave = ctx.createPeriodicWave(real, imag)));
    }
    const o = ctx.createOscillator();
    o.setPeriodicWave(wave);
    o.frequency.value = midiToHz(pitch);
    o.detune.value = detune + 4 * vr.tone;
    const amp = ctx.createGain();
    // Matched to the soft pluck's loudness (voices lab, 20 Nov).
    const level = 0.099 * v;
    const slur = !!note.sing?.slideFrom;
    amp.gain.setValueAtTime(slur ? level * 0.8 : 0, t);
    amp.gain.linearRampToValueAtTime(level, t + (slur ? 0.015 : 0.02));
    amp.gain.setTargetAtTime(0, off, 0.03);
    // Breath through the bore.
    const breath = noiseSource(ctx, t, off - t + 0.2);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = midiToHz(pitch) * 2;
    bp.Q.value = 2;
    const bg = ctx.createGain();
    // More breath with grit: an organic, rough whistle.
    bg.gain.value = 0.25 * (0.6 + 0.4 * this.colour.bright) * (1 + 2.5 * (this.colour.grit ?? 0));
    breath.connect(bp).connect(bg).connect(amp);
    const tg = tongue(ctx, note, off, this.output, 'wind');
    o.connect(amp);
    if (tg) amp.connect(tg).connect(this.output);
    else amp.connect(this.output);
    sing(ctx, [o.detune], note, off, this.colour, 0.5, { param: amp.gain, value: level }, PLAYINGS.whistle!.effort);
    o.start(t);
    o.stop(off + 0.3);
  }
}

const reeds = new WeakMap<BaseAudioContext, PeriodicWave>();

/**
 * An accordion (pub folk, chanson): three reeds to a note, one in tune and two a little either side (the "musette"
 * shimmer that makes it sound like an accordion), a reedy, hollow tone, and the bellows: a quick swell in and a
 * breath of tremolo as they push. Plays chords and answers as well as tunes.
 */
export class Accordion implements Instrument {
  readonly output: GainNode;
  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly colour: Colour = neutralColour(),
  ) {
    this.output = ctx.createGain();
  }

  play(sung: Note): void {
    // An accordion doesn't bend: no glides, scoops or falls (see Playing).
    const note = played(sung, PLAYINGS.accordion!);
    const ctx = this.ctx;
    const c = this.colour;
    const { time: t, pitch, velocity, detune = 0 } = note;
    const vr = variation(note);
    const v = velocityGain(velocity);
    const off = t + note.duration * (1 + 0.06 * vr.decay);
    let wave = reeds.get(ctx);
    if (!wave) {
      // A reed: odd and even harmonics falling slowly, the third and fifth a little strong (hollow).
      const n = 24;
      const real = new Float32Array(n);
      const imag = new Float32Array(n);
      for (let k = 1; k < n; k++) imag[k] = (k % 2 ? 1 : 0.55) / k ** 0.9;
      reeds.set(ctx, (wave = ctx.createPeriodicWave(real, imag)));
    }
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = Math.min(12000, midiToHz(pitch) * (5 + 4 * c.bright));
    lp.Q.value = 0.6;
    const amp = ctx.createGain();
    const level = 0.075 * v;
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(level, t + 0.03);
    amp.gain.setTargetAtTime(0, off, 0.04);
    // The bellows' breath: a slow wobble in the level.
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 5.2 + 0.6 * vr.tone;
    const depth = ctx.createGain();
    depth.gain.value = level * 0.12;
    lfo.connect(depth).connect(amp.gain);
    lp.connect(amp);
    const tg = tongue(ctx, note, off, this.output, 'reed');
    if (tg) amp.connect(tg).connect(this.output);
    else amp.connect(this.output);
    const oscs: OscillatorNode[] = [];
    for (const cents of [-14, 0, 13]) {
      const o = ctx.createOscillator();
      o.setPeriodicWave(wave);
      o.frequency.value = midiToHz(pitch);
      o.detune.value = cents * (0.8 + 0.4 * c.warmth) + detune + 2 * vr.tone;
      o.connect(lp);
      oscs.push(o);
    }
    sing(ctx, oscs.map((o) => o.detune), note, off, c, 0.3, { param: amp.gain, value: level }, PLAYINGS.accordion!.effort);
    for (const o of [...oscs, lfo]) {
      o.start(t);
      o.stop(off + 0.3);
    }
  }
}

/**
 * A soft FM bell: a sine with a gently struck harmonic partner and a faint inharmonic shimmer that fades quickly,
 * then a long, round tail. Kept mellow (the author finds bright struck sounds grating), and rarely chosen.
 */
export class Bells implements Instrument {
  readonly output: GainNode;
  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly colour: Colour = neutralColour(),
  ) {
    this.output = ctx.createGain();
  }

  play(note: Note): void {
    const ctx = this.ctx;
    const c = this.colour;
    const { time: t, pitch, velocity, detune = 0 } = note;
    const vr = variation(note);
    const f = midiToHz(pitch);
    const v = velocityGain(velocity);
    const off = t + Math.max(note.duration, 0.4);
    const end = off + 2.5;
    const carrier = ctx.createOscillator();
    carrier.frequency.value = f;
    const mod = ctx.createOscillator();
    mod.frequency.value = f * 2;
    const index = ctx.createGain();
    index.gain.setValueAtTime(f * (0.8 + 0.8 * v + 0.6 * c.bright) * (1 + 0.15 * vr.tone), t);
    index.gain.setTargetAtTime(f * 0.15, t + 0.003, 0.35);
    mod.connect(index).connect(carrier.frequency);
    const shimmer = ctx.createOscillator();
    shimmer.frequency.value = f * 3.5;
    const shimmerIndex = ctx.createGain();
    shimmerIndex.gain.setValueAtTime(f * 0.5 * v, t);
    shimmerIndex.gain.setTargetAtTime(0, t + 0.002, 0.05);
    shimmer.connect(shimmerIndex).connect(carrier.frequency);
    const amp = ctx.createGain();
    const level = 0.14 * v;
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(level, t + 0.006);
    amp.gain.setTargetAtTime(level * 0.3, t + 0.01, 0.6 * (1 + 0.2 * vr.decay));
    amp.gain.setTargetAtTime(0, off, 0.5);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = clampHz(f * 6);
    carrier.connect(lp).connect(amp).connect(this.output);
    for (const o of [carrier, mod, shimmer]) {
      o.detune.value = detune + 3 * vr.tone;
      o.start(t);
      o.stop(end);
    }
  }
}

/**
 * A talk box: the analog lead played through a mouth. Each note opens from a closed "oo" to its vowel (the classic
 * "wow"), so the synth seems to sing syllables; slurred notes keep the mouth open.
 */
export class TalkBox implements Instrument {
  readonly output: GainNode;
  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly colour: Colour = neutralColour(),
  ) {
    this.output = ctx.createGain();
  }

  play(note: Note): void {
    const ctx = this.ctx;
    const slur = !!note.sing?.slideFrom;
    const v = note.sing?.vowel;
    const vowel = v === 'oo' ? 'oh' : v === 'eh' || v === 'ee' ? 'eh' : v === 'mm' ? 'oo' : 'ah';
    const sink = ctx.createGain();
    // Through the mouth, made up for what the narrow resonances take away.
    sink.gain.value = 2.05;
    sink.connect(this.output);
    // The mouth opens from its consonant ("da", "ba", "wa"), or from a closed "oo" (the classic "wow").
    const c = note.sing?.consonant;
    const onset = slur ? null : c === 'b' || c === 'p' ? 'b' : c === 'g' || c === 'k' ? 'g' : c === 'd' || c === 't' || c === 'n' ? 'd' : c === 'l' ? 'l' : 'oo';
    const stop = note.sing?.stop;
    const off = note.time + note.duration;
    const into = mouth(ctx, note.time, midiToHz(note.pitch), vowel, onset, sink, this.colour.bright, {
      glide: onset === 'oo' ? 0.03 : 0.022,
      ...(stop ? { close: { at: off - 0.04, to: stop === 'm' ? 'mm' : stop === 'n' ? 'n' : stop === 'p' ? 'b' : stop === 'k' ? 'g' : 'd' } } : {}),
    });
    // A lead per note, so each note's mouth shapes only that note.
    const voice = new Lead(ctx, this.colour);
    voice.output.connect(into);
    voice.play(note);
  }
}
