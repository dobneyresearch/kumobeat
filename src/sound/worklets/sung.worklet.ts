// The sung voice, made anew (LEADS 22, 17 Dec; the author: "I'd like to build a new voice sound… based on what we've learnt"). A voice
// made as a voice is: the vocal folds' pulses, one cycle at a time, through the resonances of the throat and mouth, in a row (a formant
// synthesiser's cascade, as Klatt's), with a nasal branch.
//
// What it was built from (measured against real singers, tools/compare-voices.py: Vocadito's untrained singers and VocalSet's trained
// ones): real voices get brighter as they get louder (+16 to +23 Hz of centroid a dB; the old voice none, its pulse fixed); their
// resonances are narrow, with deep dips between (the old voice's three low-passes 2-3 times too broad, its peaks and dips shallow);
// untrained singers carry a strong fundamental and little of the classical singer's ring.
//
// The pulse: the folds' flow as a smooth rise and a sharper fall (Klatt's KLGLOTT88), its derivative (what a mouth radiates) with the
// step at closure band-limited (polyBLEP). How hard the note is sung (`effort`, 0-1) sets how long the folds stay open in each cycle
// (open longer when soft: more fundamental, fewer upper harmonics) and how sharply they close (a tilt, a one-pole low-pass; none when
// pressed). Each cycle a little unlike the last (jitter and shimmer, seeded, so a render is the same every time). Breath: noise, pulsed
// as the folds open, through the same resonances (`breath`); and `voicing`, the pulses' own level, so the breath of a "p" or an "h"
// sounds before the voice does. The input is added before the resonances (a consonant's air through the mouth's shape).
//
// Parameters (a-rate): frequency (Hz) and detune (cents), which the singer's moves (sing()) shape; voicing, effort, breath, nasal (0-1:
// the nose's branch open, for m and n and a hum); wander (how far the first three resonances drift, about, as a fraction); noise (what the air is multiplied by on its way in: the resonances' gain for noise
// levelled, so a narrow resonance doesn't make the breath roar); rough (how unlike one cycle is the next, 1 a person's usual); f1-f6, b1-b6 (each resonance's frequency and width, Hz);
// on (a note sounding: silent while 0; each time it turns 1 the voice starts afresh, as a new note's, seeded by seedHi and seedLo, two
// 16-bit halves). One node serves a singer's notes one after another (sung.ts, Voice): the cost of a worklet in Firefox is in how many
// there are and how long they exist, not in their arithmetic (18 Dec). processorOptions: stop (context seconds: the processor ends after
// it); otherwise it ends after IDLE_LIFE seconds with no note. processorOptions.mouth (voiceTone.mouth, LEADS 23): the input (a
// consonant's air) goes out on a second output of its own, through the same resonances with their own state, whatever the note's level
// (the first output's rise and fall, after the node, had shut a burst off with the note: 27-91 dB under); without it, as before.

import { openQuotient, tiltCorner } from '../instruments/sung-shape.ts';

declare const currentTime: number;

const PARAMS = ['frequency', 'detune', 'voicing', 'effort', 'breath', 'noise', 'nasal', 'wander', 'rough', 'f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'on', 'seedHi', 'seedLo'] as const;
const DEFAULTS: Record<(typeof PARAMS)[number], number> = {
  frequency: 220, detune: 0, voicing: 1, effort: 0.5, breath: 0.05, noise: 1, nasal: 0, wander: 0.02, rough: 1,
  f1: 700, f2: 1200, f3: 2700, f4: 3600, f5: 4500, f6: 5500, b1: 80, b2: 90, b3: 140, b4: 250, b5: 320, b6: 400, on: 0, seedHi: 0, seedLo: 1,
};
/** How long a node lives with no note (seconds of the context's time): sung.ts reuses one only well within it. */
const IDLE_LIFE = 30;
/** The mouth's air (processorOptions.mouth): how much passes straight through, and each resonance's share (its peak brought to about one). */
const AIR_BYPASS = 0.3;
const AIR_PEAKS = [1, 12, 12, 14, 16, 18];
/** Coefficients are refreshed every this many samples. */
const STEP = 16;
/** The nose's resonance (Hz, and its width) and where its anti-resonance goes when the nose is open (Klatt's). */
const NASAL_POLE = 270;
const NASAL_WIDTH = 100;
const NASAL_ZERO_OPEN = 480;

class Resonator {
  a = 1;
  b = 0;
  c = 0;
  private y1 = 0;
  private y2 = 0;
  set(f: number, bw: number, fs: number): void {
    const r = Math.exp((-Math.PI * Math.max(20, bw)) / fs);
    this.c = -r * r;
    this.b = 2 * r * Math.cos((2 * Math.PI * Math.min(f, 0.45 * fs)) / fs);
    this.a = 1 - this.b - this.c;
  }
  reset(): void {
    this.y1 = this.y2 = 0;
  }
  run(x: number): number {
    const y = this.a * x + this.b * this.y1 + this.c * this.y2;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}

class AntiResonator {
  private a = 1;
  private b = 0;
  private c = 0;
  private x1 = 0;
  private x2 = 0;
  set(f: number, bw: number, fs: number): void {
    const r = Math.exp((-Math.PI * Math.max(20, bw)) / fs);
    const c = -r * r;
    const b = 2 * r * Math.cos((2 * Math.PI * f) / fs);
    const a = 1 - b - c;
    this.a = 1 / a;
    this.b = -b / a;
    this.c = -c / a;
  }
  reset(): void {
    this.x1 = this.x2 = 0;
  }
  run(x: number): number {
    const y = this.a * x + this.b * this.x1 + this.c * this.x2;
    this.x2 = this.x1;
    this.x1 = x;
    return y;
  }
}

class SungProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return PARAMS.map((name) => ({ name, defaultValue: DEFAULTS[name], automationRate: 'a-rate' as const }));
  }

  private phase = 0;
  private seed = 1;
  private readonly stop: number;
  /** A note sounding; and when the last one ended (-1: none yet). */
  private active = false;
  private offAt = -1;
  private readonly formants = [new Resonator(), new Resonator(), new Resonator(), new Resonator(), new Resonator(), new Resonator()];
  private readonly nasalPole = new Resonator();
  private readonly nasalZero = new AntiResonator();
  /** This cycle's: how long the folds are open, its period's wobble, its strength's. */
  private oq = 0.6;
  private wobble = 1;
  private strength = 1;
  private tilted = 0;
  private tiltA = 1;
  private hpX = 0;
  private hpY = 0;
  /** The tongue and jaw never quite still: each of the first three resonances drifting a little, slowly (a few Hz), its own way. */
  private readonly drift = [0, 0, 0];
  /** The mouth's air on its own output (processorOptions.mouth): the same six resonances, their own state, never reset by a note. */
  private readonly mouth: boolean;
  private readonly airFormants = [new Resonator(), new Resonator(), new Resonator(), new Resonator(), new Resonator(), new Resonator()];

  constructor(options?: { processorOptions?: { stop?: number; mouth?: boolean } }) {
    super();
    this.stop = options?.processorOptions?.stop ?? Infinity;
    this.mouth = !!options?.processorOptions?.mouth;
    this.nasalPole.set(NASAL_POLE, NASAL_WIDTH, sampleRate);
    this.nasalZero.set(NASAL_POLE, NASAL_WIDTH, sampleRate);
  }

  private random(): number {
    let x = this.seed;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.seed = x >>> 0;
    return this.seed / 4294967296;
  }

  /** A new note: everything as a fresh voice's. */
  private begin(seed: number): void {
    this.seed = seed >>> 0 || 1;
    this.phase = 0;
    this.oq = 0.6;
    this.wobble = 1;
    this.strength = 1;
    this.tilted = 0;
    this.tiltA = 1;
    this.hpX = this.hpY = 0;
    this.drift.fill(0);
    for (const r of this.formants) r.reset();
    this.nasalPole.reset();
    this.nasalZero.reset();
  }

  /** About normal, unit variance (three uniforms). */
  private normal(): number {
    return (this.random() + this.random() + this.random() - 1.5) * 2;
  }

  /** The mouth's air for a block: the input through the resonances as they are set (by the parameters, a note sounding or not). */
  private airBlock(air: Float32Array, input: Float32Array | undefined, parameters: Record<string, Float32Array>): void {
    const fs = sampleRate;
    const F = [1, 2, 3, 4, 5, 6].map((k) => parameters[`f${k}`]!);
    const B = [1, 2, 3, 4, 5, 6].map((k) => parameters[`b${k}`]!);
    const N = parameters.noise!;
    const at = (p: Float32Array, i: number) => (p.length > 1 ? p[i]! : p[0]!);
    let gain = 1;
    for (let i = 0; i < air.length; i++) {
      if (i % STEP === 0) {
        for (let k = 0; k < 6; k++) this.airFormants[k]!.set(at(F[k]!, i), at(B[k]!, i), fs);
        gain = at(N, i);
      }
      // (Side by side, as a formant synthesiser's frication (Klatt's parallel branch): the second resonance up, each its own way, and a
      // little straight through; in a row, a burst's narrow band fell in the dips between them, 27-41 dB under.)
      const x = input ? input[i]! * gain : 0;
      let y = AIR_BYPASS * x;
      this.airFormants[0]!.run(0);
      for (let k = 1; k < 6; k++) y += this.airFormants[k]!.run(x) / AIR_PEAKS[k]!;
      air[i] = y;
    }
  }

  process(_inputs: Float32Array[][], outputs: Float32Array[][], parameters: Record<string, Float32Array>): boolean {
    const out = outputs[0]?.[0];
    if (!out) return currentTime < this.stop;
    if (currentTime > this.stop) {
      out.fill(0);
      outputs[1]?.[0]?.fill(0);
      return false;
    }
    const air = this.mouth ? outputs[1]?.[0] : undefined;
    if (air) this.airBlock(air, _inputs[0]?.[0], parameters);
    // Silent between notes (a note is made ahead of its time); gone after a long while with none.
    const on = parameters.on!;
    if (!this.active && on[0]! < 0.5 && on[on.length - 1]! < 0.5) {
      out.fill(0);
      return !(this.offAt >= 0 && currentTime - this.offAt > IDLE_LIFE);
    }
    const input = _inputs[0]?.[0];
    // (Each parameter's values for this block, looked up once: a-rate gives 128, a constant 1.)
    const P = PARAMS.map((name) => parameters[name]!);
    const val = (k: number, i: number) => {
      const p = P[k]!;
      return p.length > 1 ? p[i]! : p[0]!;
    };
    const FREQ = 0, DETUNE = 1, VOICING = 2, EFFORT = 3, BREATH = 4, NOISE = 5, NASAL = 6, WANDER = 7, ROUGH = 8, F1 = 9, B1 = 15, SEED_HI = 22, SEED_LO = 23;
    const fs = sampleRate;
    let voicing = 1;
    let breath = 0;
    let noise = 1;
    for (let i = 0; i < out.length; i++) {
      let fresh = false;
      if ((on.length > 1 ? on[i]! : on[0]!) < 0.5) {
        if (this.active) {
          this.active = false;
          this.offAt = currentTime + i / sampleRate;
        }
        out[i] = 0;
        continue;
      }
      if (!this.active) {
        this.active = true;
        this.begin(val(SEED_HI, i) * 65536 + val(SEED_LO, i));
        fresh = true;
      }
      if (i % STEP === 0 || fresh) {
        const wander = val(WANDER, i);
        for (let k = 0; k < 3; k++) this.drift[k]! += 0.0063 * ((48000 / fs) * 1) * (this.normal() - this.drift[k]!);
        for (let k = 0; k < 6; k++) this.formants[k]!.set(val(F1 + k, i) * (k < 3 ? 1 + 18 * wander * this.drift[k]! : 1), val(B1 + k, i), fs);
        const nasal = Math.min(1, Math.max(0, val(NASAL, i)));
        this.nasalZero.set(NASAL_POLE + (NASAL_ZERO_OPEN - NASAL_POLE) * nasal, NASAL_WIDTH * (1 + nasal), fs);
        const corner = tiltCorner(val(EFFORT, i));
        this.tiltA = corner === Infinity ? 1 : 1 - Math.exp((-2 * Math.PI * corner) / fs);
        voicing = val(VOICING, i);
        breath = val(BREATH, i);
        noise = val(NOISE, i);
      }
      const f = val(FREQ, i) * 2 ** (val(DETUNE, i) / 1200) * this.wobble;
      const dt = Math.min(0.5, Math.max(1e-6, f / fs));
      this.phase += dt;
      if (this.phase >= 1) {
        this.phase -= 1;
        // A new cycle: how open, and how unlike the last (about half a percent in period, a few percent in strength: a person's; more
        // with `rough`, as at the ends of a singer's range: voiceTone.air).
        const effort = val(EFFORT, i);
        const rough = val(ROUGH, i);
        this.oq = openQuotient(effort);
        this.wobble = 1 + 0.005 * rough * this.normal();
        this.strength = 1 + 0.04 * rough * this.normal();
      }
      const p = this.phase;
      const oq = this.oq;
      // The flow's derivative: open for oq of the cycle (a rise, then a faster fall), closed after; the step at closure band-limited.
      let d = 0;
      if (p < oq) {
        const x = p / oq;
        d = 2 * x - 3 * x * x;
      }
      const t = p - oq;
      const w = dt / oq;
      // (polyBLEP: the step up from -1 to 0 where the folds close, spread over the sample on either side.)
      if (t >= 0 && t < w) {
        const u = t / w;
        d += 0.5 * (u + u - u * u - 1);
      } else if (t < 0 && t > -w) {
        const u = t / w;
        d += 0.5 * (u * u + u + u + 1);
      }
      const pulse = d * this.strength * voicing;
      this.tilted += this.tiltA * (pulse - this.tilted);
      // Breath: noise, louder while the folds are open, a little high-passed (no rumble).
      const open = p < oq ? 0.35 + 0.65 * Math.sin((Math.PI * p) / oq) : 0.35;
      const n = this.normal();
      const hp = n - this.hpX + 0.95 * this.hpY;
      this.hpX = n;
      this.hpY = hp;
      // (The input here only where it has no way out of its own: processorOptions.mouth.)
      let x = this.tilted + noise * (breath * hp * open + (input && !air ? input[i]! : 0));
      x = this.nasalZero.run(this.nasalPole.run(x));
      for (let k = 0; k < 6; k++) x = this.formants[k]!.run(x);
      out[i] = x;
    }
    return true;
  }
}

registerProcessor('sung-voice', SungProcessor);
