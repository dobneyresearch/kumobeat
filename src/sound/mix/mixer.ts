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
  /** Send to a short room reverb, linear, post-fader. */
  room?: number;
  /** Send to a short, bright plate (a produced vocal's), linear, post-fader. Lite sends it to the main reverb instead. */
  plate?: number;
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
  /** Master high shelf at 7 kHz, dB. Synthesised noise is harsher than recorded cymbals. */
  air?: number;
  /**
   * Tape-like warmth, 0 to 1: more saturation, a softer top, slow pitch wow, a faint hiss bed and bus drive.
   * 0 is the clean mix.
   */
  warmth?: number;
  /**
   * Lite, for slower devices: the saturators without oversampling (they only round peaks; the aliasing is far down),
   * a shorter reverb and hall.
   */
  lite?: boolean;
  /**
   * A stem's desk (25 Nov, export): the same channels, sends, filters and delays, but the buses neither squeeze nor
   * saturate, so one group alone isn't squeezed as if it were the whole mix. (Each keeps its place and its latency.)
   */
  clean?: boolean;
}

const dbToGain = (db: number) => 10 ** (db / 20);

/** A straight line through a saturator, for a clean desk: the same resampling and delay, no bending. */
const STRAIGHT = new Float32Array([-1, 0, 1]);
/** What the fuzz comes to for a whole mix's bus, as a straight gain (found by the least left over: metal and the jig). */
const CLEAN_FUZZ = 11;
/** How far over full scale it stays straight. */
const HEADROOM = 16;

const hissBuffers = new WeakMap<BaseAudioContext, AudioBuffer>();
/** Three seconds of fixed noise for the hiss bed. */
function reverbNoise(ctx: BaseAudioContext): AudioBuffer {
  let b = hissBuffers.get(ctx);
  if (!b) {
    b = ctx.createBuffer(2, ctx.sampleRate * 3, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      let s = 0x9e3779b9 ^ (ch * 7919);
      for (let i = 0; i < d.length; i++) {
        s ^= s << 13;
        s ^= s >>> 17;
        s ^= s << 5;
        d[i] = ((s >>> 0) / 0xffffffff) * 2 - 1;
      }
    }
    hissBuffers.set(ctx, b);
  }
  return b;
}

export class Mixer {
  readonly output: GainNode;
  readonly channels = new Map<string, Channel>();
  private readonly drumBus: GainNode;
  private readonly musicBus: GainNode;
  private readonly reverb;
  private readonly delay;
  /** The engineer's hand on the master fader, after the compression (the crescendo's build): see ride(). */
  private readonly rideGain: GainNode;
  /** The dub echo (made on the first throw) and each channel's send into it. */
  private dubEcho: { input: GainNode } | null = null;
  private readonly throwSends = new Map<string, GainNode>();
  /** The plate (made on first use) and a produced vocal's echo throws (made on the first throw), with each channel's send. */
  private plate: { input: AudioNode } | null = null;
  private vocalEcho: { input: GainNode } | null = null;
  private readonly vocalSends = new Map<string, GainNode>();
  private readonly reverbReturn: GainNode;
  private readonly room;
  /** The elements: the air's long reverb and width, the earth's drive (see setElements). */
  private readonly elements: {
    reverbReturn: GainNode;
    airReturn: GainNode;
    delayReturn: GainNode;
    near: GainNode[];
    across: GainNode[];
    clean: GainNode;
    musicGrit: GainNode;
    drumGrit: GainNode;
    sheen: BiquadFilterNode;
  };
  private readonly paths: Record<'grit' | 'hall', { from: AudioNode[]; to: AudioNode[] }>;
  private readonly on = { grit: false, hall: false };
  private elementsSet = false;
  private readonly offTimers: Partial<Record<'grit' | 'hall', ReturnType<typeof setTimeout>>> = {};
  private readonly duckCurves = new Map<number, Float32Array<ArrayBuffer>>();
  private lastDuck = -Infinity;

  /** What sounds by itself (the tape's wow and hiss), to stop when the session is over. */
  private readonly running: AudioScheduledSourceNode[] = [];

  /** Over for good: nothing of it left running or connected. */
  dispose(): void {
    for (const n of this.running) n.stop();
    this.output.disconnect();
  }

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly options: MixerOptions,
  ) {
    const still = (c: DynamicsCompressorNode) => {
      if (!options.clean) return;
      c.threshold.value = 0;
      c.knee.value = 0;
      c.ratio.value = 1;
    };
    /** A saturator on a bus: what goes in, what comes out (the same, straight and at its own slope, on a clean desk). */
    const saturator = (drive: number, oversample: OverSampleType) => {
      const shaper = ctx.createWaveShaper();
      shaper.oversample = oversample;
      if (!options.clean) {
        shaper.curve = saturationCurve(drive);
        return { in: shaper as AudioNode, out: shaper as AudioNode };
      }
      shaper.curve = STRAIGHT;
      const down = ctx.createGain();
      down.gain.value = 1 / HEADROOM;
      const up = ctx.createGain();
      up.gain.value = (HEADROOM * drive) / Math.tanh(drive);
      down.connect(shaper).connect(up);
      return { in: down as AudioNode, out: up as AudioNode };
    };
    const master = ctx.createGain();
    const glue = ctx.createDynamicsCompressor();
    glue.threshold.value = -16;
    glue.ratio.value = 2;
    glue.knee.value = 10;
    glue.attack.value = 0.03;
    glue.release.value = 0.25;
    still(glue);
    const lowShelf = ctx.createBiquadFilter();
    lowShelf.type = 'lowshelf';
    lowShelf.frequency.value = 70;
    lowShelf.gain.value = 1;
    const highShelf = ctx.createBiquadFilter();
    highShelf.type = 'peaking';
    highShelf.frequency.value = 3000;
    highShelf.Q.value = 0.8;
    highShelf.gain.value = 1.5;
    this.rideGain = ctx.createGain();
    const fader = ctx.createGain();
    fader.gain.value = dbToGain(options.master ?? -6);
    // The fader comes before the saturator, so the saturator is fed at a sensible level and only rounds peaks.
    const warmth = options.warmth ?? 0;
    // Warmth adds only a little master saturation: more flattened the kick and bass audibly (author, 17 Nov).
    const sat = saturator(0.9 + 0.4 * warmth, options.lite ? 'none' : '4x');
    // Synthesised noise is harsher than recorded cymbals, so the master softens the very top.
    const air = ctx.createBiquadFilter();
    air.type = 'highshelf';
    air.frequency.value = 7000;
    air.gain.value = options.air ?? -6;
    // Tape: a softer top end and slow wow from a gently modulated delay.
    const tapeTop = ctx.createBiquadFilter();
    tapeTop.type = 'lowpass';
    tapeTop.frequency.value = 20000 - 5000 * warmth;
    tapeTop.Q.value = 0.5;
    const wow = ctx.createDelay(0.02);
    wow.delayTime.value = 0.004;
    if (warmth > 0) {
      for (const [rate, depth] of [
        [0.45, 0.00018],
        [5.8, 0.00002],
      ] as const) {
        const lfo = ctx.createOscillator();
        lfo.frequency.value = rate;
        const d = ctx.createGain();
        d.gain.value = depth * warmth;
        lfo.connect(d).connect(wow.delayTime);
        lfo.start();
        this.running.push(lfo);
      }
      // A faint hiss bed, about 60 dB down.
      const hiss = ctx.createBufferSource();
      hiss.buffer = reverbNoise(ctx);
      hiss.loop = true;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 400;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 6000;
      const level = ctx.createGain();
      level.gain.value = dbToGain(-58) * warmth;
      // (The tape's, not any group's: not on a stem's desk.)
      if (!options.clean) {
        hiss.connect(hp).connect(lp).connect(level).connect(master);
        hiss.start();
        this.running.push(hiss);
      }
    }
    master.connect(glue).connect(lowShelf).connect(highShelf).connect(air).connect(tapeTop).connect(wow).connect(fader).connect(this.rideGain).connect(sat.in);

    if (options.realtime) {
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -1.5;
      limiter.ratio.value = 20;
      limiter.knee.value = 0;
      limiter.attack.value = 0.001;
      limiter.release.value = 0.1;
      sat.out.connect(limiter);
      this.output = ctx.createGain();
      limiter.connect(this.output);
    } else {
      this.output = ctx.createGain();
      sat.out.connect(this.output);
    }

    // Drum bus: glue that lets transients through. Music bus: gentle levelling.
    this.drumBus = ctx.createGain();
    const drumComp = ctx.createDynamicsCompressor();
    drumComp.threshold.value = -12;
    drumComp.ratio.value = 3;
    drumComp.knee.value = 6;
    drumComp.attack.value = 0.012;
    drumComp.release.value = 0.12;
    still(drumComp);
    const drumMakeup = ctx.createGain();
    drumMakeup.gain.value = dbToGain(2);
    this.drumBus.connect(drumComp).connect(drumMakeup).connect(master);
    // Grit on the drums: crunched in parallel, as a drummer's room mics are driven in grunge and garage rock.
    const drumGrit = ctx.createGain();
    drumGrit.gain.value = 0;
    const crunch = ctx.createWaveShaper();
    crunch.curve = saturationCurve(3.5);
    crunch.oversample = options.lite ? 'none' : '2x';
    const crunchTone = ctx.createBiquadFilter();
    crunchTone.type = 'lowpass';
    crunchTone.frequency.value = 5000;
    // The kick's boom stays clean; the crunch is in the shells and the room.
    const crunchLow = ctx.createBiquadFilter();
    crunchLow.type = 'highpass';
    crunchLow.frequency.value = 180;
    // (Fed only while there is grit: see `switchIn`.)
    crunchLow.connect(crunch).connect(crunchTone).connect(drumGrit).connect(master);

    this.musicBus = ctx.createGain();
    const musicDrive = saturator(0.5 + 0.5 * warmth, options.lite ? 'none' : '4x');
    const musicComp = ctx.createDynamicsCompressor();
    musicComp.threshold.value = -18;
    musicComp.ratio.value = 1.8;
    musicComp.knee.value = 12;
    musicComp.attack.value = 0.02;
    musicComp.release.value = 0.3;
    still(musicComp);
    // Width (the air): the music bus mid/side, its sides widened or narrowed: left = L·(1+w)/2 + R·(1−w)/2.
    const split = ctx.createChannelSplitter(2);
    const merge = ctx.createChannelMerger(2);
    const near = [ctx.createGain(), ctx.createGain()];
    const across = [ctx.createGain(), ctx.createGain()];
    for (const g of near) g.gain.value = 1;
    for (const g of across) g.gain.value = 0;
    split.connect(near[0]!, 0).connect(merge, 0, 0);
    split.connect(across[0]!, 1).connect(merge, 0, 0);
    split.connect(near[1]!, 1).connect(merge, 0, 1);
    split.connect(across[1]!, 0).connect(merge, 0, 1);
    // Grit (the earth): the music driven hard in parallel, through an amp-like tone (the fizz off the top, the
    // low-mids pushed), blended in as the grit rises while the clean signal steps back a little.
    const clean = ctx.createGain();
    const musicGrit = ctx.createGain();
    musicGrit.gain.value = 0;
    const fuzz = ctx.createWaveShaper();
    // Milder (the quarry "overdriving unpleasantly", 20 Nov).
    // (On a stem's desk straight, at about the gain the whole mix gets from it: each group fuzzed by itself came out as
    // loud as the whole.)
    fuzz.curve = options.clean ? STRAIGHT : saturationCurve(7);
    fuzz.oversample = options.lite ? 'none' : '2x';
    const cab = ctx.createBiquadFilter();
    cab.type = 'lowpass';
    cab.frequency.value = 3800;
    cab.Q.value = 0.7;
    // A second pole off the top: the fizz of a fuzz is what sounds scratchy (the author, 19 Nov).
    const cab2 = ctx.createBiquadFilter();
    cab2.type = 'lowpass';
    cab2.frequency.value = 5500;
    cab2.Q.value = 0.6;
    const body = ctx.createBiquadFilter();
    body.type = 'peaking';
    body.frequency.value = 850;
    body.Q.value = 0.8;
    body.gain.value = 4;
    // Only the middle is driven: the bass and the kick's low end stay clean (driven, they were "too scratchy at the
    // bottom end", the author, 19 Nov). Two poles, so the lows really stay out.
    const lowCut = ctx.createBiquadFilter();
    lowCut.type = 'highpass';
    lowCut.frequency.value = 220;
    const lowCut2 = ctx.createBiquadFilter();
    lowCut2.type = 'highpass';
    lowCut2.frequency.value = 220;
    this.musicBus.connect(musicDrive.in);
    musicDrive.out.connect(musicComp);
    musicComp.connect(clean).connect(split);
    // The bus runs well below full scale: pushed up into the fuzz so it really breaks up, as an amp does.
    const push = ctx.createGain();
    push.gain.value = options.clean ? CLEAN_FUZZ : 6;
    lowCut.connect(lowCut2).connect(push).connect(fuzz).connect(cab).connect(cab2).connect(body).connect(musicGrit).connect(split);
    // The air's top: a little more sheen as the space opens (the author: air "could be more open").
    const sheen = ctx.createBiquadFilter();
    sheen.type = 'highshelf';
    sheen.frequency.value = 7500;
    sheen.gain.value = 0;
    merge.connect(sheen).connect(master);

    this.reverb = createReverb(ctx, (options.reverbSeconds ?? 1.8) * (options.lite ? 0.75 : 1));
    this.reverbReturn = ctx.createGain();
    this.reverbReturn.gain.value = dbToGain(0);
    this.reverb.output.connect(this.reverbReturn).connect(this.musicBus);
    // The air: a long, bright hall fed from the same sends, silent until the space opens up.
    const hall = createReverb(ctx, options.lite ? 4 : 7, 0.06, 31);
    const airReturn = ctx.createGain();
    airReturn.gain.value = 0;
    hall.output.connect(airReturn).connect(this.musicBus);

    this.room = createReverb(ctx, 0.45, 0.004, 99);
    const roomReturn = ctx.createGain();
    roomReturn.gain.value = dbToGain(-2);
    this.room.output.connect(roomReturn).connect(this.drumBus);

    const beat = 60 / options.bpm;
    this.delay = createPingPong(ctx, beat * 0.75);
    const delayReturn = ctx.createGain();
    delayReturn.gain.value = dbToGain(-6);
    this.delay.output.connect(delayReturn).connect(this.musicBus);
    this.elements = { reverbReturn: this.reverbReturn, airReturn, delayReturn, near, across, clean, musicGrit, drumGrit, sheen };
    // The grit's drive and the air's hall cost the audio thread whether heard or not (23 Nov, the performance work:
    // an oversampled shaper and a seven-second convolver run on whatever they're fed): fed only while turned up.
    this.paths = {
      grit: { from: [musicComp, drumMakeup], to: [lowCut, crunchLow] },
      hall: { from: [this.reverb.input], to: [hall.input] },
    };
  }

  /**
   * Where the music is between air and earth, from `time`, easing over about a second. Space 0.5 is the mix as it
   * is: below it the reverb dries up and the image narrows (close, in the room); above it a long hall opens, the
   * echoes grow and the image widens. Grit 0 is clean; up to 1 the music and drums are driven harder, blended in
   * parallel, at about the same loudness.
   */
  setElements(space: number, grit: number, time: number): void {
    const e = this.elements;
    const s = Math.max(0, Math.min(1, space));
    const g = Math.max(0, Math.min(1, grit));
    // The first setting is where the mix starts, at once; later ones ease over about a second. (Eased from the start,
    // Firefox began each easing from full level: a new piece opened with a second of fuzz, hall and width fading
    // away, found 23 Nov.)
    const first = !this.elementsSet;
    this.elementsSet = true;
    const at = Math.max(time, this.ctx.currentTime);
    const ease = (p: AudioParam, v: number) => (first ? p.setValueAtTime(v, at) : p.setTargetAtTime(v, at, 0.4));
    ease(e.reverbReturn.gain, Math.min(1, 2 * s) * (s > 0.5 ? 1 - 0.3 * (s - 0.5) : 1));
    ease(e.airReturn.gain, s > 0.5 ? (s - 0.5) * 2 : 0);
    ease(e.sheen.gain, s > 0.5 ? 6 * (s - 0.5) : 0);
    ease(e.delayReturn.gain, dbToGain(-6) * (0.4 + 1.2 * s));
    const w = 0.55 + 0.9 * s + 0.6 * Math.max(0, s - 0.5);
    for (const n of e.near) ease(n.gain, (1 + w) / 2);
    for (const a of e.across) ease(a.gain, (1 - w) / 2);
    ease(e.clean.gain, 1 - 0.3 * g);
    ease(e.musicGrit.gain, 0.17 * g);
    ease(e.drumGrit.gain, 0.2 * g);
    this.switchIn('grit', g > 0, time);
    // (Lite does without the hall: a four-second convolver.)
    this.switchIn('hall', s > 0.5 && !this.options.lite, time);
  }

  /**
   * Feed an effect path, or stop feeding it once it has faded out (a few seconds after its level reached 0, so its
   * tail and the easing finish first). Offline renders keep a path once fed.
   */
  private switchIn(path: 'grit' | 'hall', wanted: boolean, time: number): void {
    const p = this.paths[path];
    if (wanted) {
      clearTimeout(this.offTimers[path]);
      delete this.offTimers[path];
      if (!this.on[path]) p.from.forEach((f, i) => f.connect(p.to[i]!));
      this.on[path] = true;
      return;
    }
    if (!this.on[path] || !this.options.realtime || this.offTimers[path]) return;
    const after = Math.max(0, time - this.ctx.currentTime) + (path === 'hall' ? 9 : 3);
    this.offTimers[path] = setTimeout(() => {
      delete this.offTimers[path];
      if (!this.on[path]) return;
      p.from.forEach((f, i) => f.disconnect(p.to[i]!));
      this.on[path] = false;
    }, 1000 * after);
  }

  /** Ride the whole mix to `db` from `time`, easing over about a bar: after the compression, so a build is heard. */
  ride(db: number, time: number): void {
    const at = Math.max(time, this.ctx.currentTime);
    this.rideGain.gain.setTargetAtTime(dbToGain(db), at, 60 / this.options.bpm);
  }

  /**
   * A dub throw (Lee Perry, King Tubby): the channel's sound from `time` for `length` seconds flung into a long, dark
   * echo, a dotted eighth that repeats and fades over a couple of bars, through a spring's boing. Made on first use,
   * so styles without it cost nothing.
   */
  throwEcho(name: string, time: number, length: number, amount = 1): void {
    const ch = this.channels.get(name);
    if (!ch) return;
    const ctx = this.ctx;
    if (!this.dubEcho) {
      const beat = 60 / this.options.bpm;
      const echo = createPingPong(ctx, beat * 0.75, 0.62);
      // The spring: a short, metallic, bright reverb on the echoes.
      const spring = createReverb(ctx, 1.2, 0.002, 7);
      const tone = ctx.createBiquadFilter();
      tone.type = 'bandpass';
      tone.frequency.value = 1400;
      tone.Q.value = 0.5;
      const input = ctx.createGain();
      const ret = ctx.createGain();
      ret.gain.value = dbToGain(8);
      const springRet = ctx.createGain();
      springRet.gain.value = dbToGain(-2);
      input.connect(tone).connect(echo.input);
      echo.output.connect(ret).connect(this.musicBus);
      echo.output.connect(spring.input);
      spring.output.connect(springRet).connect(this.musicBus);
      this.dubEcho = { input };
    }
    let send = this.throwSends.get(name);
    if (!send) {
      send = ctx.createGain();
      send.gain.value = 0;
      ch.output.connect(send).connect(this.dubEcho.input);
      this.throwSends.set(name, send);
    }
    const at = Math.max(time - 0.005, ctx.currentTime);
    send.gain.setTargetAtTime(amount, at, 0.003);
    send.gain.setTargetAtTime(0, at + length, 0.02);
  }

  /** The plate: a short, bright, dense reverb close behind the voice (about a second; no low end). Lite: the main reverb. */
  private plateInput(): AudioNode {
    if (this.options.lite) return this.reverb.input;
    if (!this.plate) {
      const plate = createReverb(this.ctx, 1.1, 0.012, 41);
      const lift = this.ctx.createBiquadFilter();
      lift.type = 'highshelf';
      lift.frequency.value = 4000;
      lift.gain.value = 3;
      const ret = this.ctx.createGain();
      ret.gain.value = dbToGain(-1);
      plate.output.connect(lift).connect(ret).connect(this.musicBus);
      this.plate = { input: plate.input };
    }
    return this.plate.input;
  }

  /**
   * A produced vocal's echo throw: the channel from `time` for `length` seconds sent into a clean echo a dotted eighth
   * behind, repeating three or four times as it fades (the low end and the fizz taken off, so it sits behind the voice).
   * Unlike the dub's throw, nothing dark or springy: a pop record's. Made on first use.
   */
  throwVocal(name: string, time: number, length: number, amount = 1): void {
    const ch = this.channels.get(name);
    if (!ch) return;
    const ctx = this.ctx;
    if (!this.vocalEcho) {
      const beat = 60 / this.options.bpm;
      const echo = createPingPong(ctx, beat * 0.75, 0.42);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 400;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 5000;
      const input = ctx.createGain();
      const ret = ctx.createGain();
      ret.gain.value = dbToGain(-3);
      input.connect(hp).connect(lp).connect(echo.input);
      echo.output.connect(ret).connect(this.musicBus);
      this.vocalEcho = { input };
    }
    let send = this.vocalSends.get(name);
    if (!send) {
      send = ctx.createGain();
      send.gain.value = 0;
      ch.output.connect(send).connect(this.vocalEcho.input);
      this.vocalSends.set(name, send);
    }
    const at = Math.max(time - 0.005, ctx.currentTime);
    send.gain.setTargetAtTime(amount, at, 0.005);
    send.gain.setTargetAtTime(0, at + length, 0.03);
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
    if (settings.room) {
      const send = ctx.createGain();
      send.gain.value = settings.room;
      output.connect(send).connect(this.room.input);
    }
    if (settings.delay) {
      const send = ctx.createGain();
      send.gain.value = settings.delay;
      output.connect(send).connect(this.delay.input);
    }
    if (settings.plate) {
      const send = ctx.createGain();
      send.gain.value = settings.plate;
      output.connect(send).connect(this.plateInput());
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
      // (Firefox refuses a curve where one is still running, as can happen when a bar is played again, for a new take or an undo; once
      // it threw, the notes scheduled with it were lost (`check:lid`, 30 Nov, now and then). That duck is skipped: one isn't heard.)
      try {
        ch.duckGain.gain.setValueCurveAtTime(this.duckCurve(depth, length), time, length);
      } catch {
        // Skipped.
      }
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
