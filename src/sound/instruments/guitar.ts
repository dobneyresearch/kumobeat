// The guitar (step 2 of the 19 Nov palette plan): a plucked string by the Karplus–Strong method (a burst of noise
// circulating in a delay one period long, losing its top a little each time round, as a string's energy does), into
// a pickup and an amp. Computed once per note and kept (a delay loop in the audio graph can't be shorter than 128
// samples, too long for the top strings), then played as a buffer, so the singer's bends work on it as on any sample.
//
// The playing is rhythm as much as pitch, like the voice's consonants: down and up strokes; dead strokes ("chk", the
// strings muted by the fretting hand: the guitar's t and k); palm mutes (the strings damped at the bridge: a closing
// "t"). The lead bends, slides and shakes as a singer does (voice.ts).

import type { Stroke } from '../../core/inflection.ts';
import { sing } from './voice.ts';
import { midiToHz, neutralColour, noiseSource, saturationCurve, variation, velocityGain, type Colour, type Instrument, type Note } from './types.ts';

/** The amp and the guitar into it: an acoustic, a clean electric, a bright jangle, crunch, or full drive. */
export type Amp = 'acoustic' | 'clean' | 'jangle' | 'crunch' | 'drive' | 'bass' | 'banjo' | 'upright' | 'twang' | 'jazz' | 'nylon' | 'ukulele';

/**
 * How a lead guitarist plays (the guitar plan, 22 Nov: "several types of rhythm guitar and lead guitar"): the blues-
 * rock player bends up into long notes and shakes them wide; metal's bends are quick and its vibrato fast; country
 * bends by a half or a whole step, often against a held note above (a double stop) and keeps its vibrato light; slide
 * glides into every note from the last, with a wide, slow vibrato; jazz neither bends nor picks every note (legato, a
 * slow, small vibrato); nylon (the Spanish guitar) and acoustic play the tune cleanly. All of them hammer on and pull
 * off: a small slur is fretted, not picked again.
 */
export type GuitarLead = 'blues' | 'metal' | 'country' | 'slide' | 'jazz' | 'nylon' | 'acoustic';

/** The tone each lead plays through. */
export const LEAD_TONE: Record<GuitarLead, Amp> = { blues: 'crunch', metal: 'drive', country: 'twang', slide: 'twang', jazz: 'jazz', nylon: 'nylon', acoustic: 'acoustic' };

/** Each lead's habits: how often it bends up into a long note, by how much (semitones) and how fast; its vibrato
 * (cents, rate); how often a held note is a double stop. */
const HABITS: Record<GuitarLead, { bend: number; by: number[]; bendTime: number; vib: number; rate: number; doubles: number }> = {
  blues: { bend: 0.45, by: [2, 1], bendTime: 0.12, vib: 38, rate: 5.6, doubles: 0.2 },
  metal: { bend: 0.3, by: [2], bendTime: 0.06, vib: 30, rate: 7, doubles: 0 },
  country: { bend: 0.35, by: [2, 1], bendTime: 0.09, vib: 10, rate: 5.5, doubles: 0.45 },
  slide: { bend: 0, by: [], bendTime: 0, vib: 32, rate: 4.6, doubles: 0 },
  jazz: { bend: 0, by: [], bendTime: 0, vib: 8, rate: 5, doubles: 0 },
  nylon: { bend: 0, by: [], bendTime: 0, vib: 12, rate: 5.5, doubles: 0.1 },
  acoustic: { bend: 0.1, by: [1], bendTime: 0.1, vib: 8, rate: 5.5, doubles: 0.15 },
};

const AMPS: Record<Amp, { drive: number; pickup: number; q: number; cab: number; level: number; pluck: number; lead: number }> = {
  // pluck: how bright the pick is (0 dark, thumb; 1 bright, a hard pick near the bridge).
  // level: matched to the piano playing the same chords (guitar lab, 19 Nov); lead: the lead guitar's further trim,
  // matched to the soft pluck.
  acoustic: { drive: 0, pickup: 9000, q: 0.7, cab: 12000, level: 2.14, pluck: 0.7, lead: 0.43 },
  clean: { drive: 1.2, pickup: 4200, q: 1.4, cab: 7000, level: 4.37, pluck: 0.55, lead: 0.3 },
  // The jangle: a twelve-string, clean and bright (the author found the first, driven version wrong for British beat).
  jangle: { drive: 0.8, pickup: 6500, q: 1.5, cab: 9500, level: 5.65, pluck: 0.85, lead: 0.3 },
  crunch: { drive: 4, pickup: 4000, q: 1.5, cab: 5200, level: 1.33, pluck: 0.6, lead: 0.37 },
  // The banjo (pub folk, 20 Nov): bright, picked hard, short-lived, a drum head for a body (no amp).
  banjo: { drive: 0, pickup: 9000, q: 0.7, cab: 11000, level: 3.1, pluck: 1, lead: 0.3 },
  // The upright bass (the crooner, 20 Nov: the bass guitar was "much too heavy"): plucked with the side of the finger,
  // dark, a short woody note, no amp.
  upright: { drive: 0, pickup: 900, q: 0.8, cab: 2500, level: 1.17, pluck: 0.12, lead: 1 },
  // The bass guitar: round, picked with the fingers, a little hair from the amp.
  bass: { drive: 1.5, pickup: 1100, q: 0.8, cab: 2600, level: 1.24, pluck: 0.18, lead: 1 },
  drive: { drive: 16, pickup: 3800, q: 1.4, cab: 4600, level: 0.42, pluck: 0.55, lead: 0.31 },
  // The guitar plan (22 Nov). A Telecaster's twang: bright bridge pickup, clean, picked hard (country, slide).
  twang: { drive: 1.5, pickup: 7500, q: 2.2, cab: 9000, level: 4.5, pluck: 0.8, lead: 0.385 },
  // A jazz box on the neck pickup: warm, round, the top rolled off, picked softly.
  jazz: { drive: 0.9, pickup: 1800, q: 0.9, cab: 4500, level: 4.55, pluck: 0.3, lead: 0.33 },
  // A nylon-string (classical, Spanish): soft-edged, warm, a wooden body, shorter-lived than steel.
  nylon: { drive: 0, pickup: 6000, q: 0.7, cab: 8000, level: 2.1, pluck: 0.35, lead: 0.39 },
  // A ukulele: nylon, bright and short, a small body.
  ukulele: { drive: 0, pickup: 9000, q: 0.7, cab: 11000, level: 2.9, pluck: 0.6, lead: 0.3 },
};

/** How long after the stroke a string sounds, seconds: a down stroke sweeps low to high, an up stroke quicker, a dead one quickest. */
export const strumDelay = (s: Stroke): number => s.order * (s.mute === 'dead' ? 0.004 : s.dir === 'down' ? 0.011 : 0.008);

const strings = new WeakMap<BaseAudioContext, Map<string, AudioBuffer>>();

/**
 * A plucked string's sound, one note, mono: about `seconds` long. `pluck` 0–1 is how bright the attack is; low notes
 * ring longer than high ones, as on a guitar.
 */
export function stringBuffer(ctx: BaseAudioContext, pitch: number, pluck: number, seconds = 2.4, ring = 1, take = 0): AudioBuffer {
  let cache = strings.get(ctx);
  if (!cache) strings.set(ctx, (cache = new Map()));
  const bucket = Math.round(pluck * 4) / 4;
  const key = `${pitch}/${bucket}/${ring}/${take}`;
  const hit = cache.get(key);
  if (hit) return hit;
  if (cache.size > 240) cache.clear();
  const fs = ctx.sampleRate;
  const f = midiToHz(pitch);
  const length = Math.round(seconds * fs);
  const buffer = ctx.createBuffer(1, length, fs);
  const out = buffer.getChannelData(0);
  // The loop's low-pass: a weighted average of two samples, darker (s 0.5) or brighter (s small). Its delay is s.
  const s = 0.5 - 0.25 * bucket;
  const period = fs / f;
  const n = Math.max(2, Math.floor(period - s - 0.5));
  const frac = period - s - n;
  // A first-order all-pass tunes the fractional part of the period, so every note is in tune.
  const c = (1 - frac) / (1 + frac);
  // Losses: a low E rings about five seconds, the top strings well under two.
  const t60 = Math.max(1.2, 5.5 * (82 / f) ** 0.5) * ring;
  const rho = 10 ** ((-3 * period) / (t60 * fs));
  const line = new Float32Array(n);
  // The pick: a burst of noise, softened for a dark pluck, with the pick position's comb (picked a seventh of the way
  // along the string).
  // (Each take a little of its own: the same pick and hand, never quite the same stroke, 22 Nov; every pluck of a note
  // had been identical. The first take is the string's own burst; the others mix a quarter of fresh noise into it.)
  let seed = (pitch * 2654435761) >>> 0 || 1;
  let seed2 = ((pitch + 131 * take) * 2246822519) >>> 0 || 1;
  const fresh = take > 0 ? 0.5 : 0;
  const keep = Math.sqrt(1 - fresh * fresh);
  let lp = 0;
  const raw = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    seed2 ^= seed2 << 13;
    seed2 ^= seed2 >>> 17;
    seed2 ^= seed2 << 5;
    const white = keep * (((seed >>> 0) / 0xffffffff) * 2 - 1) + fresh * (((seed2 >>> 0) / 0xffffffff) * 2 - 1);
    lp += (0.25 + 0.7 * bucket) * (white - lp);
    raw[i] = lp;
  }
  const at = Math.max(1, Math.round(n / 7));
  let mean = 0;
  for (let i = 0; i < n; i++) mean += raw[i]! - (i >= at ? raw[i - at]! : 0);
  mean /= n;
  for (let i = 0; i < n; i++) line[i] = raw[i]! - (i >= at ? raw[i - at]! : 0) - mean;
  let idx = 0;
  let prev = 0;
  let apIn = 0;
  let apOut = 0;
  let peak = 0;
  for (let i = 0; i < length; i++) {
    const y = line[idx]!;
    out[i] = y;
    peak = Math.max(peak, Math.abs(y));
    const avg = ((1 - s) * y + s * prev) * rho;
    prev = y;
    const ap = c * avg + apIn - c * apOut;
    apIn = avg;
    apOut = ap;
    line[idx] = ap;
    idx = (idx + 1) % n;
  }
  let norm = peak > 0 ? 0.9 / peak : 1;
  // The other picks as loud as the first over its first 0.2 s (a peak varies a lot from one burst to the next: up to 4
  // dB between takes), so a note keeps its level whichever pick sounds.
  if (take > 0) {
    const ref = stringBuffer(ctx, pitch, bucket, seconds, ring, 0).getChannelData(0);
    const n2 = Math.min(length, Math.round(0.2 * fs));
    let a = 0;
    let b = 0;
    for (let i = 0; i < n2; i++) {
      a += ref[i]! * ref[i]!;
      b += out[i]! * out[i]!;
    }
    // (Never past the first's peak headroom: matched by level, a pick could otherwise clip a chord.)
    if (b > 0) norm = Math.min(Math.sqrt(a / b), 0.9 / peak);
  }
  for (let i = 0; i < length; i++) out[i]! *= norm;
  cache.set(key, buffer);
  return buffer;
}

/**
 * A guitar: each note a plucked string, through a pickup into an amp (shared by every note, so a chord distorts as one,
 * the way power chords growl). Strokes: a dead one is a short "chk"; a palm-muted one a dark, damped thud. The grit of
 * the colour space drives the amp harder. `sings` (the lead) bends and shakes notes as a singer would.
 */
export class Guitar implements Instrument {
  readonly output: GainNode;
  private readonly input: GainNode;
  private readonly shaper: WaveShaperNode | null;
  private readonly makeup: GainNode;
  private lastGrit = -1;

  constructor(
    private readonly ctx: BaseAudioContext,
    readonly amp: Amp = 'clean',
    private readonly colour: Colour = neutralColour(),
    private readonly sings = 0,
    /** For the basses: how much of the fundamental's body (1, round and thick; less, picked and punchy, as disco's). */
    private readonly body = 1,
    /** For the lead: how its player plays (bends, vibrato, double stops, slides). */
    private readonly lead?: GuitarLead,
  ) {
    const a = AMPS[amp];
    this.output = ctx.createGain();
    this.input = ctx.createGain();
    // A compressor first, as clean and jangly guitars nearly always have: the pick's spikes held in.
    const squeeze = ctx.createDynamicsCompressor();
    squeeze.threshold.value = -20;
    squeeze.ratio.value = 4;
    squeeze.knee.value = 6;
    squeeze.attack.value = 0.004;
    squeeze.release.value = 0.15;
    // A ukulele's strum is all attack for its loudness: held in harder, as one is recorded. The banjo too (its rolls
    // peaked past full scale at the level its strums sit at, 23 Nov).
    if (amp === 'ukulele' || amp === 'banjo') {
      squeeze.threshold.value = -30;
      squeeze.ratio.value = 8;
      squeeze.attack.value = 0.001;
    }
    const cab = ctx.createBiquadFilter();
    cab.type = 'lowpass';
    cab.frequency.value = a.cab;
    cab.Q.value = 0.8;
    const tight = ctx.createBiquadFilter();
    tight.type = 'highpass';
    // The basses keep their fundamentals (a low E is 41 Hz: a 70 Hz high-pass made the bass thin, 20 Nov).
    tight.frequency.value = amp === 'bass' || amp === 'upright' ? 28 : a.drive > 3 ? 110 : 70;
    const level = ctx.createGain();
    // A bass with less body is quieter: made up, so swapping its body keeps its level (guitar lab, 20 Nov).
    const bodyMakeup = amp === 'bass' ? 1 + 1.03 * (1 - body) : 1;
    level.gain.value = a.level * (sings ? a.lead : 1) * bodyMakeup;
    this.makeup = ctx.createGain();
    if (amp === 'upright') {
      // The body: a woody resonance low in the middle.
      const wood = ctx.createBiquadFilter();
      wood.type = 'peaking';
      wood.frequency.value = 110;
      wood.Q.value = 1;
      wood.gain.value = 4;
      this.shaper = null;
      this.input.connect(squeeze).connect(tight).connect(wood).connect(cab).connect(level).connect(this.output);
    } else if (amp === 'banjo') {
      // A drum head: a bright, nasal ring and none of a guitar body's low end.
      const head = ctx.createBiquadFilter();
      head.type = 'peaking';
      head.frequency.value = 2400;
      head.Q.value = 1.4;
      head.gain.value = 7;
      tight.frequency.value = 220;
      this.shaper = null;
      this.input.connect(squeeze).connect(tight).connect(head).connect(cab).connect(level).connect(this.output);
    } else if (amp === 'acoustic' || amp === 'nylon' || amp === 'ukulele') {
      // A body: the wood's low resonance and a little air (a ukulele's small body sings higher, a nylon guitar's a
      // little lower and rounder).
      const body = ctx.createBiquadFilter();
      body.type = 'peaking';
      body.frequency.value = amp === 'ukulele' ? 320 : amp === 'nylon' ? 100 : 110;
      body.Q.value = amp === 'nylon' ? 1 : 1.2;
      body.gain.value = amp === 'ukulele' ? 5 : 4;
      if (amp === 'ukulele') tight.frequency.value = 160;
      this.shaper = null;
      this.input.connect(squeeze).connect(tight).connect(body).connect(cab).connect(level).connect(this.output);
    } else {
      this.shaper = ctx.createWaveShaper();
      this.shaper.oversample = '2x';
      this.setDrive();
      // Mids pushed before the drive, as an overdrive pedal does; the cab's top cut after it.
      const mids = ctx.createBiquadFilter();
      mids.type = 'peaking';
      mids.frequency.value = 800;
      mids.Q.value = 0.7;
      mids.gain.value = a.drive > 3 ? 5 : 1;
      // Into the amp at a guitar's level, well below full scale, so a clean amp stays clean and only drive (or grit)
      // breaks it up.
      const pre = ctx.createGain();
      pre.gain.value = 0.3;
      // A bass's weight is its fundamental and second harmonic: lifted, so it is round and thick, not all string.
      const weight = ctx.createBiquadFilter();
      weight.type = 'lowshelf';
      weight.frequency.value = 140;
      weight.gain.value = amp === 'bass' ? 9 : 0;
      this.input.connect(squeeze).connect(tight).connect(weight).connect(mids).connect(pre).connect(this.shaper).connect(this.makeup).connect(cab).connect(level).connect(this.output);
    }
  }

  /** The amp's drive, harder with the colour's grit (the earth). */
  private setDrive(): void {
    if (!this.shaper) return;
    const grit = this.colour.grit ?? 0;
    if (Math.abs(grit - this.lastGrit) < 0.05) return;
    this.lastGrit = grit;
    const base = AMPS[this.amp].drive;
    const d = base * (1 + 3 * grit) + 6 * grit;
    this.shaper.curve = saturationCurve(d);
    // Driven harder, at about the same loudness: what a string at a typical level comes out at, kept level.
    const out = (k: number) => Math.tanh(0.07 * k) / Math.tanh(k);
    this.makeup.gain.value = out(base) / out(d);
  }

  /** How many times each pitch has been plucked (its next take). */
  private readonly takes = new Map<number, number>();

  /** The twelve-string's paired strings, played by the jangle (so they aren't paired again). */
  private readonly pairs = new WeakSet<Note>();

  play(note: Note): void {
    const ctx = this.ctx;
    this.setDrive();
    if (this.amp === 'jangle' && !this.sings && !note.stroke?.mute && !this.pairs.has(note)) {
      // A twelve-string: each of the four low strings has a thin partner an octave up, the two top ones a partner in
      // unison, a hair out of tune and a moment later. The shimmer of the 60s beat groups.
      const pair: Note = { ...note, pitch: note.pitch + (note.pitch < 55 ? 12 : 0), velocity: note.velocity * 0.7, detune: (note.detune ?? 0) + 6, time: note.time + 0.004 };
      this.pairs.add(pair);
      this.play(pair);
    }
    const a = AMPS[this.amp];
    const { time: t, pitch, velocity, detune = 0 } = note;
    const vr = variation(note);
    const stroke: Stroke | undefined = note.stroke;
    const v = velocityGain(velocity);
    // Harder picking is brighter; the colour's brightness opens it too.
    // A bass with less body is picked harder and brighter, so it punches through instead.
    const picked = this.amp === 'bass' ? 0.25 * (1 - this.body) : 0;
    const pluck = Math.max(0, Math.min(1, a.pluck + picked + 0.25 * (velocity - 0.7) + 0.2 * (this.colour.bright - 0.5) + 0.1 * vr.tone));
    const src = ctx.createBufferSource();
    // Round-robin: each note takes the next of three picks of its string.
    const take = (this.takes.get(pitch) ?? 0) % 3;
    this.takes.set(pitch, take + 1);
    src.buffer = stringBuffer(ctx, pitch, stroke?.mute === 'palm' ? Math.min(pluck, 0.25) : pluck, 2.4, this.amp === 'banjo' ? 0.3 : this.amp === 'upright' ? 0.35 : this.amp === 'ukulele' ? 0.4 : this.amp === 'nylon' ? 0.75 : 1, take);
    src.detune.value = detune + 3 * vr.tone;
    const off = t + note.duration * (1 + 0.08 * vr.decay);
    const g = ctx.createGain();
    // An up stroke catches the strings more lightly.
    let level = 0.5 * v * (stroke?.dir === 'up' ? 0.75 : 1);
    // The lead guitarist's habits (HABITS): a small slur hammered on or pulled off (no new pick: the note before
    // stops, this one comes in softer, past its pick); the slide player glides from the note before; long notes bent
    // up into; held ones shaken; some held notes double stops against the chord tone below.
    let skip = 0;
    const habits = this.lead && this.sings && note.sing && !stroke ? HABITS[this.lead] : null;
    const before = this.lastLead;
    if (habits) {
      const s = note.sing!;
      const held = note.duration;
      const hash = (k: number) => ((Math.round(pitch * 13 + t * 16 + k * 7) % 100) + 100) % 100 / 100;
      const near = before && t <= before.off + 0.03 && t > before.start;
      const legato = near && s.slideFrom !== undefined && Math.abs(s.slideFrom) <= 2;
      const slides = this.lead === 'slide' && near && before!.pitch !== pitch && Math.abs(before!.pitch - pitch) <= 7;
      if (legato || slides) {
        before!.g.gain.cancelScheduledValues(t);
        before!.g.gain.setTargetAtTime(0, t, 0.006);
        skip = 0.012;
        level *= legato ? 0.75 : 0.9;
        if (slides) {
          src.playbackRate.setValueAtTime(2 ** ((before!.pitch - pitch) / 12), t);
          src.playbackRate.exponentialRampToValueAtTime(1, t + 0.06 + 0.015 * Math.abs(before!.pitch - pitch));
        }
      } else if (habits.bend && held >= 0.35 && hash(1) < habits.bend && s.slideFrom === undefined) {
        // Bent up into from a half or whole step below, held a moment, then pushed up to pitch.
        const by = habits.by[Math.floor(hash(2) * habits.by.length)] ?? 2;
        src.playbackRate.setValueAtTime(2 ** (-by / 12), t);
        src.playbackRate.setValueAtTime(2 ** (-by / 12), t + 0.03);
        src.playbackRate.exponentialRampToValueAtTime(1, t + 0.03 + habits.bendTime * by);
      }
      if (held >= 0.4 && !s.vibrato && habits.vib > 0) {
        // The fretting hand's vibrato, growing once the note has rung a moment.
        const lfo = ctx.createOscillator();
        lfo.frequency.value = habits.rate * (1 + 0.05 * vr.tone);
        const depth = ctx.createGain();
        depth.gain.setValueAtTime(0, t);
        depth.gain.setValueAtTime(0, t + 0.22);
        depth.gain.linearRampToValueAtTime(habits.vib, t + Math.min(held, 0.6));
        lfo.connect(depth).connect(src.detune);
        lfo.start(t);
        lfo.stop(t + held + 0.4);
      }
      if (habits.doubles && s.below && held >= 0.2 && hash(3) < habits.doubles) {
        // (Both strings ring about equally on a real double stop: the lower at 0.7 of the velocity had come out an
        // eighth of the top's strength.)
        this.play({ ...note, pitch: pitch - s.below, velocity: velocity * 0.95, sing: undefined });
      }
    }
    g.gain.setValueAtTime(level, t);
    let end = Math.min(off + 0.4, t + (src.buffer.duration ?? 2));
    if (stroke?.mute === 'dead') {
      // A dead stroke: the strings touched, not fretted: a click and a short, choked buzz.
      g.gain.setTargetAtTime(0, t + 0.012, 0.012);
      end = t + 0.12;
      const lp = ctx.createBiquadFilter();
      lp.type = 'bandpass';
      lp.frequency.value = 1800;
      lp.Q.value = 0.8;
      src.connect(lp).connect(g);
      const click = noiseSource(ctx, t, 0.03);
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.18 * v, t);
      cg.gain.setTargetAtTime(0, t + 0.002, 0.006);
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.value = 2500;
      click.connect(hp).connect(cg).connect(this.input);
    } else if (stroke?.mute === 'palm') {
      // Palm muted: the heel of the hand on the strings at the bridge: dark, thumping, damped.
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 700 + 600 * pluck;
      lp.Q.value = 0.9;
      g.gain.setTargetAtTime(0, t + 0.02, 0.07);
      end = Math.min(end, t + 0.5);
      src.connect(lp).connect(g);
    } else {
      // Let ring until the fretting hand lifts, then damped quickly.
      g.gain.setTargetAtTime(0, off, 0.035 * (1 + 0.3 * vr.decay));
      // The pickup's resonance.
      const pu = ctx.createBiquadFilter();
      pu.type = 'lowpass';
      pu.frequency.value = a.pickup;
      pu.Q.value = a.q;
      src.connect(pu).connect(g);
      if (this.sings && note.sing) sing(ctx, [src.detune], note, off, this.colour, this.sings, { param: g.gain, value: level });
      // A bass's body: its fundamental, as an amp and a DI give it (the string alone put a twelfth of its energy low
      // down; the synth bass two thirds). Plucked and decaying with the string, let go with it.
      if (this.amp === 'bass' || this.amp === 'upright') {
        const body = ctx.createOscillator();
        body.frequency.value = midiToHz(pitch);
        body.detune.value = detune;
        const bg = ctx.createGain();
        const amount = (this.amp === 'bass' ? 1.1 : 0.7) * level * this.body;
        bg.gain.setValueAtTime(0, t);
        bg.gain.linearRampToValueAtTime(amount, t + 0.006);
        bg.gain.setTargetAtTime(amount * 0.5, t + 0.01, this.amp === 'upright' ? 0.25 : 0.6);
        bg.gain.setTargetAtTime(0, off, 0.04);
        body.connect(bg).connect(this.input);
        body.start(t);
        body.stop(end);
      }
    }
    g.connect(this.input);
    src.start(t, skip);
    src.stop(end);
    if (habits) this.lastLead = { g, pitch, start: t, off };
  }

  /** The lead's note before (its level, pitch, when it started and stops): to hammer on, pull off or slide from it. */
  private lastLead: { g: GainNode; pitch: number; start: number; off: number } | null = null;
}
