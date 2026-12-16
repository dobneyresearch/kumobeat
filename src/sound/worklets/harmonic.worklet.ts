// A harmonic-plus-noise voice (LEADS.md, section 4: "DDSP-lite"). One continuous voice: its pitch and loudness are
// smooth curves (AudioParams), so a slur or a bend is the pitch moving, never a crossfade between recordings. Its
// timbre comes from a model learned from real notes (tools/learn-timbre.py): each harmonic's level by pitch and
// loudness, the noise between the harmonics by band, and how a note starts (its first 150 ms, harmonic by harmonic).
//
// Parameters: `frequency` (Hz) and `detune` (cents), which the singer's phrasing (sing()) moves; `amp` (linear, the
// note's loudness, which the instrument shapes); `dynamic` (0–1, how hard it is played: picks and blends the model's
// loudness layers, brighter when harder); `onset` (a pulse: where it rises from 0, a learned onset starts, its height
// the strength: 1 a fresh note, less a re-tongued one in a legato line). The model comes with the node
// (processorOptions.model), so it is there from the first sample (a message could arrive after rendering began).
// Both are sample-accurate: nothing waits on a message.

interface Layer {
  pitch: number;
  velocity: number;
  f0: number;
  harmonics: number[];
  noise: number[];
  onset: { level: number; harmonics: number[]; noise: number[] }[];
}
/** The second attempt (tools/train-timbre-net.py): a small network from how the note is played to its timbre. */
interface Net {
  kind: 'net';
  harmonics: number;
  noiseBands: number[];
  noiseEdges: number[];
  pitchRange: [number, number];
  weights: number[][][];
  biases: number[][];
  outMean: number[];
  outScale: number[];
  latents: { size: number[]; tau: number[]; between: number[] };
  /**
   * More inputs, after the four everyone's has (the learned voice, LEADS 18: the vowel's weights, ah eh ee oh oo, and how loud the singer
   * is), played from the parameters c0, c1… (k-rate, so a vowel glides into the next as the instrument moves them).
   */
  controls?: string[];
  /** The attack's loudness (dB against the settled level) every `step` s, for each of a grid of pitches. */
  attack: { step: number; pitches: number[]; levels: number[][] };
}
interface Model {
  kind?: 'table';
  harmonics: number;
  noiseBands: number[];
  noiseEdges: number[];
  onsetStep: number;
  layers: Layer[];
}

const db = (x: number) => 10 ** (x / 20);
/** How deeply the breath noise pulses with each cycle (its power kept the same). */
const PULSE = 0.7;

class Biquad {
  private x1 = 0;
  private x2 = 0;
  private y1 = 0;
  private y2 = 0;
  private b0 = 0;
  private b2 = 0;
  private a1 = 0;
  private a2 = 0;
  /** A band-pass (constant 0 dB peak) at hz with the given Q; its equivalent noise bandwidth, Hz. */
  readonly enbw: number;

  constructor(hz: number, q: number) {
    const w = (2 * Math.PI * hz) / sampleRate;
    const alpha = Math.sin(w) / (2 * q);
    const a0 = 1 + alpha;
    this.b0 = alpha / a0;
    this.b2 = -alpha / a0;
    this.a1 = (-2 * Math.cos(w)) / a0;
    this.a2 = (1 - alpha) / a0;
    this.enbw = (Math.PI / 2) * (hz / q);
  }

  step(x: number): number {
    const y = this.b0 * x + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1;
    this.x1 = x;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}

/**
 * A noise band: two band-passes in series, so its skirts fall twice as steeply (one alone fell 6 dB an octave, and the
 * breath's strong middle bands leaked far below a high note and into the top, 15-30 dB over the real, 22 Nov). Its
 * equivalent noise bandwidth is measured from its response, so the bands' levels stay as learned.
 */
class Band {
  private readonly a: Biquad;
  private readonly b: Biquad;
  readonly enbw: number;

  constructor(hz: number, q: number) {
    this.a = new Biquad(hz, q);
    this.b = new Biquad(hz, q);
    const w0 = (2 * Math.PI * hz) / sampleRate;
    const alpha = Math.sin(w0) / (2 * q);
    const a0 = 1 + alpha;
    const [b0, b2, a1, a2] = [alpha / a0, -alpha / a0, (-2 * Math.cos(w0)) / a0, (1 - alpha) / a0];
    // ∫|H|⁴ df over 0..fs/2 (the two in series), against a peak of 1.
    const N = 4096;
    let sum = 0;
    for (let i = 1; i < N; i++) {
      const w = (Math.PI * i) / N;
      const [c1, s1, c2, s2] = [Math.cos(w), Math.sin(w), Math.cos(2 * w), Math.sin(2 * w)];
      const nr = b0 + b2 * c2;
      const ni = -b2 * s2;
      const dr = 1 + a1 * c1 + a2 * c2;
      const di = -a1 * s1 - a2 * s2;
      const h2 = (nr * nr + ni * ni) / (dr * dr + di * di);
      sum += h2 * h2;
    }
    this.enbw = (sum / N) * (sampleRate / 2);
  }

  step(x: number): number {
    return this.b.step(this.a.step(x));
  }
}

class HarmonicProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'frequency', defaultValue: 440, minValue: 20, maxValue: 8000, automationRate: 'a-rate' },
      { name: 'detune', defaultValue: 0, minValue: -4800, maxValue: 4800, automationRate: 'a-rate' },
      { name: 'amp', defaultValue: 0, minValue: 0, maxValue: 4, automationRate: 'a-rate' },
      { name: 'dynamic', defaultValue: 0.7, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'onset', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'a-rate' },
      // A learned network's own controls (Net.controls): six at most.
      ...[0, 1, 2, 3, 4, 5].map((i) => ({ name: `c${i}`, defaultValue: 0, minValue: -4, maxValue: 4, automationRate: 'k-rate' as const })),
    ];
  }

  private model: Model | null = null;
  private net: Net | null = null;
  /** The network's latents now (each a slow random walk), its pitch over the last 80 ms (cents, per block), and when
   * the note began (the last onset; a slur carries on). */
  private z: number[] = [];
  /** This note's own offset of the latents (its colour, drawn at its onset: a learned round-robin). */
  private zNote: number[] = [];
  private cents: number[] = [];
  private began = -1;
  /** Velocity layers, each its notes by pitch. */
  private groups: { velocity: number; layers: Layer[] }[] = [];
  private phases = new Float64Array(64);
  private gains = new Float64Array(64);
  private bands: Band[] = [];
  private bandGain: number[] = [];
  /** Each noise band's centre, Hz. */
  private bandHz: number[] = [];
  private onset: { start: number; strength: number; layer: Layer | null } | null = null;
  /** How many onsets so far: each takes the next of the nearest notes' onsets in turn (no two starts alike). */
  private onsetCount = 0;
  private lastPulse = 0;
  private seed = 22222;
  /** The fundamental's phase, which the breath noise pulses with. */
  private cycle = 0;
  /** The noise's burst per cycle, its sharpness and the scale that keeps its power. */
  private sharp = 1;
  private sharpNorm = 1;

  constructor(options?: { processorOptions?: { model?: Model | Net; pulse?: number } }) {
    super();
    // How sharply the breath or bow noise bursts with each cycle (the network's): 1 a reed's or a lip's soft pulse, 4
    // a bow's catch-and-slip (22 Nov: the violin's noise, gently pulsed, was "a subtle hiss in the background").
    this.sharp = Math.max(1, options?.processorOptions?.pulse ?? 1);
    let p2 = 0;
    for (let i = 0; i < 256; i++) p2 += ((1 + Math.cos((2 * Math.PI * i) / 256)) / 2) ** (2 * this.sharp);
    this.sharpNorm = 1 / Math.sqrt(p2 / 256);
    if (options?.processorOptions?.model) this.load(options.processorOptions.model);
    this.port.onmessage = (e: MessageEvent<{ type: string; model?: Model | Net }>) => {
      if (e.data.type === 'end') this.ended = true;
      if (e.data.type === 'model' && e.data.model) this.load(e.data.model);
    };
  }

  /** The track is over: stop for good. */
  private ended = false;

  private load(model: Model | Net): void {
    if (model.kind === 'net') {
      this.net = model;
      this.model = null;
      this.bands = model.noiseBands.map((hz, i) => {
        const lo = model.noiseEdges[i]!;
        const hi = Math.min(model.noiseEdges[i + 1]!, sampleRate * 0.45);
        return new Band(Math.min(hz, sampleRate * 0.4), Math.max(0.5, hz / Math.max(1, hi - lo)));
      });
      this.bandGain = model.noiseBands.map(() => 0);
      this.bandHz = model.noiseBands.slice();
      this.z = model.latents.size.map(() => 0);
      this.zNote = model.latents.size.map(() => 0);
      return;
    }
    this.model = model;
    const byVelocity = new Map<number, Layer[]>();
    for (const l of model.layers) byVelocity.set(l.velocity, [...(byVelocity.get(l.velocity) ?? []), l]);
    this.groups = [...byVelocity.entries()].sort((a, b) => a[0] - b[0]).map(([velocity, layers]) => ({ velocity, layers: layers.sort((a, b) => a.pitch - b.pitch) }));
    this.bands = model.noiseBands.map((hz, i) => {
      const lo = model.noiseEdges[i]!;
      const hi = Math.min(model.noiseEdges[i + 1]!, sampleRate * 0.45);
      return new Band(Math.min(hz, sampleRate * 0.4), Math.max(0.5, hz / Math.max(1, hi - lo)));
    });
    this.bandGain = model.noiseBands.map(() => 0);
    this.bandHz = model.noiseBands.slice();
  }

  /** Two layers of a group around a pitch, and how far between them. */
  private around(layers: Layer[], pitch: number): [Layer, Layer, number] {
    if (pitch <= layers[0]!.pitch) return [layers[0]!, layers[0]!, 0];
    const last = layers[layers.length - 1]!;
    if (pitch >= last.pitch) return [last, last, 0];
    let i = 0;
    while (layers[i + 1]!.pitch < pitch) i++;
    const a = layers[i]!;
    const b = layers[i + 1]!;
    return [a, b, (pitch - a.pitch) / (b.pitch - a.pitch)];
  }

  /**
   * The harmonics' levels (dB, by harmonic number) and the noise bands' (dB against the strongest harmonic) at a pitch
   * and dynamic: between the two nearest notes of each loudness layer (by harmonic number, which keeps a clarinet's
   * odd harmonics odd), and between the two nearest layers by dynamic. With one layer, harder is brighter (the upper
   * harmonics up 4 dB an octave per unit).
   */
  private timbre(pitch: number, dyn: number): { h: number[]; n: number[]; near: Layer } {
    const gs = this.groups;
    const at = (g: { velocity: number; layers: Layer[] }) => {
      const [a, b, w] = this.around(g.layers, pitch);
      const h = a.harmonics.map((v, k) => v + w * (b.harmonics[k]! - v));
      const n = a.noise.map((v, k) => v + w * (b.noise[k]! - v));
      return { h, n, near: w < 0.5 ? a : b };
    };
    if (gs.length === 1) {
      const t = at(gs[0]!);
      const tilt = 4 * (dyn - gs[0]!.velocity);
      return { ...t, h: t.h.map((v, k) => v + tilt * Math.log2(k + 1)) };
    }
    let i = 0;
    while (i + 1 < gs.length - 1 && gs[i + 1]!.velocity < dyn) i++;
    const lo = gs[i]!;
    const hi = gs[i + 1]!;
    const w = Math.max(0, Math.min(1, (dyn - lo.velocity) / (hi.velocity - lo.velocity)));
    const A = at(lo);
    const B = at(hi);
    return { h: A.h.map((v, k) => v + w * (B.h[k]! - v)), n: A.n.map((v, k) => v + w * (B.n[k]! - v)), near: w < 0.5 ? A.near : B.near };
  }

  private noise(): number {
    // xorshift, two uniforms summed (a softer, nearly Gaussian noise), variance 1/6.
    let x = this.seed;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    const a = (x >>> 0) / 4294967296;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.seed = x;
    return a + (x >>> 0) / 4294967296 - 1;
  }

  /** A gaussian draw (for the latents' walks). */
  private gauss(): number {
    return (this.noise() + this.noise() + this.noise()) * Math.SQRT2;
  }

  /**
   * The network's timbre for this block: harmonics' and noise bands' levels, dB against the note's settled level.
   * Inputs as it learned them: pitch, log time since the note began, the pitch's movement over ~20 and ~80 ms, the
   * latents.
   */
  /** The network's own controls this block (Net.controls, from c0, c1…). */
  private controlValues: number[] = [];

  private netTimbre(net: Net, pitch: number, since: number, d2: number, d8: number, walk = true): number[] {
    const [lo, hi] = net.pitchRange;
    const p = Math.max(lo - 2, Math.min(hi + 2, pitch));
    let x = [(p - 66) / 18, (Math.log10(since + 0.002) + 1.3) / 1.5, Math.tanh(d2 / 3), Math.tanh(d8 / 3), ...this.controlValues, ...this.zNote.map((z, k) => z + (walk ? this.z[k]! : 0))];
    for (let l = 0; l < net.weights.length; l++) {
      const W = net.weights[l]!;
      const b = net.biases[l]!;
      const y = b.slice();
      for (let i = 0; i < x.length; i++) {
        const xi = x[i]!;
        if (xi === 0) continue;
        const row = W[i]!;
        for (let j = 0; j < y.length; j++) y[j]! += xi * row[j]!;
      }
      x = l < net.weights.length - 1 ? y.map(Math.tanh) : y;
    }
    return x.map((v, k) => v * net.outScale[k]! + net.outMean[k]!);
  }

  private processNet(out: Float32Array, params: Record<string, Float32Array>): boolean {
    const net = this.net!;
    const n = out.length;
    const time = currentFrame / sampleRate;
    const freq = params.frequency!;
    const det = params.detune!;
    const amp = params.amp!;
    const dyn = params.dynamic![0]!;
    const pulse = params.onset!;
    if (net.controls) this.controlValues = net.controls.map((_, i) => params[`c${i}`]?.[0] ?? 0);
    for (let i = 0; i < (pulse.length > 1 ? n : 1); i++) {
      const v = pulse[i]!;
      if (v > 0 && this.lastPulse === 0) {
        // A lighter onset (a note tongued in a line) starts its attack partway in, past its sharpest moments.
        this.began = time + i / sampleRate - (1 - v) * 0.05;
        this.zNote = net.latents.between.map((b) => b * this.gauss());
      }
      this.lastPulse = v;
    }
    const f0 = freq[0]! * 2 ** (det[0]! / 1200);
    const pitch = 69 + 12 * Math.log2(f0 / 440);
    // The pitch's movement, as learned: cents per 10 ms over ~20 and ~80 ms.
    const dt = n / sampleRate;
    this.cents.push(100 * pitch);
    const keep = Math.ceil(0.08 / dt) + 1;
    if (this.cents.length > keep) this.cents.shift();
    const back = (s: number) => this.cents[Math.max(0, this.cents.length - 1 - Math.round(s / dt))]!;
    const now = 100 * pitch;
    const d2 = (now - back(0.02)) / 2;
    const d8 = (now - back(0.08)) / 8;
    // The latents wander, each at its learned size and speed (an Ornstein-Uhlenbeck walk).
    net.latents.size.forEach((size, k) => {
      const tau = Math.max(0.02, net.latents.tau[k]!);
      this.z[k] = this.z[k]! * (1 - dt / tau) + size * Math.sqrt((2 * dt) / tau) * this.gauss();
    });
    const since = this.began < 0 ? 2 : Math.max(0, time - this.began);
    // The harmonics with the walk (a held note's life); the noise without it (the walk swung the quiet low bands up
    // to 15 dB, a rumble under a clarinet's note: 22 Nov).
    const t = this.netTimbre(net, pitch, since, d2, d8);
    const still = this.netTimbre(net, pitch, since, d2, d8, false);
    // The loudness: the attack's learned curve (then where it ends), at this pitch.
    const A = net.attack;
    const len = A.levels[0]!.length;
    const pos = Math.min(len - 1, since / A.step);
    const i0 = Math.floor(pos);
    const i1 = Math.min(len - 1, i0 + 1);
    const fr = pos - i0;
    const ps = A.pitches;
    const pc = Math.max(ps[0]!, Math.min(ps[ps.length - 1]!, pitch));
    let j = 0;
    while (j < ps.length - 2 && ps[j + 1]! < pc) j++;
    const pw = ps.length > 1 ? Math.max(0, Math.min(1, (pc - ps[j]!) / (ps[j + 1]! - ps[j]!))) : 0;
    const at = (row: number[]) => (1 - fr) * row[i0]! + fr * row[i1]!;
    // The network's colour carries no loudness of its own (as it learned it, but only nearly: its early frames came
    // out up to 6 dB short), so it is renormalised, harmonics and noise together, before the table's loudness.
    let power = 0;
    for (let k = 0; k < net.harmonics; k++) power += 10 ** (t[k]! / 10) / 2;
    for (let b = 0; b < net.noiseBands.length; b++) power += 10 ** (still[net.harmonics + b]! / 10);
    const level = (1 - pw) * at(A.levels[j]!) + pw * at(A.levels[Math.min(ps.length - 1, j + 1)]!) - 10 * Math.log10(power || 1);
    const K = Math.min(net.harmonics, 64);
    const target = new Float64Array(K);
    // Harder is brighter (the recordings are all fortissimo: 0.9), 4 dB an octave per unit, as before.
    const tilt = 4 * (dyn - 0.9);
    let top = 0;
    for (let k = 0; k < K; k++) {
      const fk = (k + 1) * f0;
      if (fk > sampleRate * 0.45) break;
      const edge = fk > sampleRate * 0.38 ? Math.max(0, (sampleRate * 0.45 - fk) / (sampleRate * 0.07)) : 1;
      // (A harmonic's level is its amplitude against the settled RMS, as learned.)
      target[k] = db(level + t[k]! + tilt * Math.log2(k + 1)) * edge;
      top = Math.max(top, target[k]!);
    }
    const bandTarget = this.bands.map((band, b) => db(level + still[net.harmonics + b]!) / Math.sqrt(((1 / 6) * band.enbw) / (sampleRate / 2)));
    for (let i = 0; i < n; i++) {
      const fi = (freq.length > 1 ? freq[i]! : freq[0]!) * 2 ** ((det.length > 1 ? det[i]! : det[0]!) / 1200);
      const a = amp.length > 1 ? amp[i]! : amp[0]!;
      const w = i / n;
      let y = 0;
      const step = (2 * Math.PI * fi) / sampleRate;
      for (let k = 0; k < K; k++) {
        const g = this.gains[k]! + w * (target[k]! - this.gains[k]!);
        this.phases[k] = (this.phases[k]! + step * (k + 1)) % (2 * Math.PI);
        if (g !== 0) y += g * Math.sin(this.phases[k]!);
      }
      let z = 0;
      let zFree = 0;
      for (let b = 0; b < this.bands.length; b++) {
        const g = this.bandGain[b]! + w * (bandTarget[b]! - this.bandGain[b]!);
        if (g <= 1e-7) continue;
        const v = g * this.bands[b]!.step(this.noise());
        if (this.bandHz[b]! > 2.5 * fi) z += v;
        else zFree += v;
      }
      this.cycle = (this.cycle + step) % (2 * Math.PI);
      const burst = this.sharp > 1 ? ((1 + Math.cos(this.cycle)) / 2) ** this.sharp * this.sharpNorm : (1 + PULSE * Math.cos(this.cycle)) / Math.sqrt(1 + (PULSE * PULSE) / 2);
      out[i] = a * (y + zFree + z * burst);
    }
    for (let k = 0; k < K; k++) this.gains[k] = target[k]!;
    this.bandGain = bandTarget;
    void top;
    return true;
  }

  process(_inputs: Float32Array[][], outputs: Float32Array[][], params: Record<string, Float32Array>): boolean {
    if (this.ended) return false;
    const out = outputs[0]![0]!;
    if (this.net) return this.processNet(out, params);
    const model = this.model;
    const n = out.length;
    if (!model) {
      out.fill(0);
      return true;
    }
    const time = currentFrame / sampleRate;
    const freq = params.frequency!;
    const det = params.detune!;
    const amp = params.amp!;
    const dyn = params.dynamic![0]!;
    // A new onset where the pulse rises in this block (to the sample).
    const pulse = params.onset!;
    for (let i = 0; i < (pulse.length > 1 ? n : 1); i++) {
      const v = pulse[i]!;
      if (v > 0 && this.lastPulse === 0) this.onset = { start: time + i / sampleRate, strength: v, layer: null };
      this.lastPulse = v;
    }
    const f0 = freq[0]! * 2 ** (det[0]! / 1200);
    const pitch = 69 + 12 * Math.log2(f0 / 440);
    const { h, n: nz, near } = this.timbre(pitch, dyn);
    // The learned onset: where in it we are, its level and its harmonics' and noise's departures from the steady.
    let onLevel = 0;
    let onH: number[] | null = null;
    let onN: number[] | null = null;
    if (this.onset) {
      const t = time - this.onset.start;
      // Round-robin: this onset is one of the three nearest recorded notes' (of this loudness), in turn.
      if (!this.onset.layer) {
        const pool = (this.groups.find((g) => g.layers.includes(near))?.layers ?? [near]).slice().sort((a, b) => Math.abs(a.pitch - pitch) - Math.abs(b.pitch - pitch)).slice(0, 3);
        this.onset.layer = pool[this.onsetCount++ % pool.length] ?? near;
      }
      const frames = this.onset.layer.onset;
      const pos = t / model.onsetStep;
      if (pos >= frames.length - 1) this.onset = null;
      else if (pos >= 0) {
        const i = Math.floor(pos);
        const w = pos - i;
        const a = frames[i]!;
        const b = frames[i + 1]!;
        // Its departures from the steady note fade to nothing over its last 40% (a recording is still settling at
        // 150 ms; a step there would be heard).
        const s = this.onset.strength * Math.min(1, (frames.length - 1 - pos) / (0.4 * (frames.length - 1)));
        onLevel = s * (a.level + w * (b.level - a.level));
        onH = a.harmonics.map((v, k) => s * (v + w * (b.harmonics[k]! - v)));
        onN = a.noise.map((v, k) => v + w * (b.noise[k]! - v));
      }
    }
    // The harmonics' target gains, normalised so the note's RMS is 1 (before `amp`). The onset changes the colour
    // only: its loudness is its learned level curve (normalised after its harmonics are applied; a short window had
    // measured a breathy note's faint upper harmonics high, and the flute's onset came out 9 dB loud, 22 Nov). A
    // harmonic nearly silent in the steady note rises no more than 6 dB in the onset.
    const K = Math.min(model.harmonics, 64);
    let power = 0;
    let steadyPower = 0;
    const target = new Float64Array(K);
    for (let k = 0; k < K; k++) {
      const fk = (k + 1) * f0;
      if (fk > sampleRate * 0.45) break;
      const steady = db(h[k]!);
      const lift = onH && k < onH.length ? db(h[k]! < -40 ? Math.min(6, onH[k]!) : onH[k]!) : 1;
      // Near the top, faded out (no aliasing as a bend goes up).
      const edge = fk > sampleRate * 0.38 ? Math.max(0, (sampleRate * 0.45 - fk) / (sampleRate * 0.07)) : 1;
      target[k] = steady * lift * edge;
      power += (target[k]! * target[k]!) / 2;
      steadyPower += (steady * steady) / 2;
    }
    const norm = power > 0 ? 1 / Math.sqrt(power) : 0;
    // The strongest harmonic of the steady note, after normalising: the noise is measured against it.
    const top = steadyPower > 0 ? 1 / Math.sqrt(steadyPower) : 0;
    for (let k = 0; k < K; k++) target[k] = target[k]! * norm;
    // Noise bands: steady, or the onset's where louder (the chiff, the blat, the scrape). How much of the noise is the
    // onset's (which runs free) rather than the steady breath (which pulses with each cycle: below).
    let onsetShare = 0;
    const bandTarget = nz.map((v, i) => {
      // (The onset's noise was learned against the steady note, not the onset's own rising level, which scales all
      // of the sound below: taken back out, or the bow's bite and the trumpet's blat were turned down twice, 10-15 dB
      // in a note's first milliseconds. 22 Nov: the violin "lacks a little 'kick' from the striking of the string".)
      // (At most 6 dB over the steady note's noise: as a string or a reed settles its harmonics move within the short
      // window the onset is learned with, and that smear had read as noise; a real violin's bite measures barely
      // noisy, 22 Nov, against Iowa's real violin, where ours had been a hiss leading in.)
      const on = onN ? Math.min(0, v + 6, onN[i]! - onLevel) : -120;
      const lv = Math.max(v, on);
      if (onN) onsetShare = Math.max(onsetShare, Math.min(1, db(on - v)));
      const band = this.bands[i]!;
      // Unit-variance noise (ours is 1/6) through the band-pass carries enbw/(fs/2) of its power.
      return (top * db(lv)) / Math.sqrt(((1 / 6) * band.enbw) / (sampleRate / 2));
    });
    const lift = db(onLevel);
    for (let i = 0; i < n; i++) {
      const fi = (freq.length > 1 ? freq[i]! : freq[0]!) * 2 ** ((det.length > 1 ? det[i]! : det[0]!) / 1200);
      const a = (amp.length > 1 ? amp[i]! : amp[0]!) * lift;
      const w = i / n;
      let y = 0;
      const step = (2 * Math.PI * fi) / sampleRate;
      for (let k = 0; k < K; k++) {
        const g = this.gains[k]! + w * (target[k]! - this.gains[k]!);
        if (g === 0) continue;
        this.phases[k] = (this.phases[k]! + step * (k + 1)) % (2 * Math.PI);
        y += g * Math.sin(this.phases[k]!);
      }
      // The breath pulses with the reed's (the lips', the bow's) cycle, as a real instrument's does: heard as part of
      // the note, not a hiss behind it (22 Nov: the learned sax had "some hiss behind it"). Same power either way. Only
      // the bands well above the note pulse: pulsing copies a band up and down by the note's frequency, and a high
      // note's middle bands had spilled below it, 25-30 dB over the real.
      let z = 0;
      let zFree = 0;
      for (let b = 0; b < this.bands.length; b++) {
        const g = this.bandGain[b]! + w * (bandTarget[b]! - this.bandGain[b]!);
        if (g <= 1e-6) continue;
        const v = g * this.bands[b]!.step(this.noise());
        if (this.bandHz[b]! > 2.5 * fi) z += v;
        else zFree += v;
      }
      this.cycle = (this.cycle + step) % (2 * Math.PI);
      // The onset's noise pulses too, harder (a bow's bite and a tongue's blat are the string or the lips catching, at
      // the note's own rate; free-running it was a hiss leading in: 22 Nov, the violin).
      const pulse = 1 + (PULSE + (1 - PULSE) * onsetShare) * Math.cos(this.cycle);
      out[i] = a * (y + zFree + (z * pulse) / Math.sqrt(1 + ((PULSE + (1 - PULSE) * onsetShare) ** 2) / 2));
    }
    for (let k = 0; k < K; k++) this.gains[k] = target[k]!;
    this.bandGain = bandTarget;
    return true;
  }
}

registerProcessor('harmonic-voice', HarmonicProcessor);
