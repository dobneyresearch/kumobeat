// The sung voice made anew (LEADS 22, 17 Dec): the main thread's half of sung.worklet.ts. Loading the worklet, the vowels' resonances
// for a note, moving them through a syllable, and the level that keeps every note as loud as the old voice's.
//
// The vowels are speech's (Peterson and Barney's and Hillenbrand's women, scaled by the singer's size: a man's about 0.84), not a
// classical singer's: the untrained singers the voice was measured against (Vocadito) sing as they speak, with little of the trained
// ring. Six resonances, each narrow (80-400 Hz wide, as a real tract's), so the harmonics between them fall away into real dips.

import sungUrl from '../worklets/sung.worklet.ts?worker&url';
import { openQuotient, tiltCorner } from './sung-shape.ts';

const loads = new WeakMap<BaseAudioContext, Promise<void>>();
const ready = new WeakSet<BaseAudioContext>();

/** Make a context ready for the sung voice (the worklet, once). Where it isn't, the old voice sings. */
export async function prepareSung(ctx: BaseAudioContext): Promise<void> {
  if (!loads.has(ctx)) {
    loads.set(
      ctx,
      ctx.audioWorklet.addModule(sungUrl).then(
        () => void ready.add(ctx),
        () => undefined,
      ),
    );
  }
  await loads.get(ctx);
}

/** Whether the sung voice can sing in this context. */
export const canSing = (ctx: BaseAudioContext): boolean => ready.has(ctx);

/** A shape of the mouth: its first three resonances (a woman's, Hz), and whether the nose is open. */
interface Shape {
  f: [number, number, number];
  nasal?: number;
}
/** The vowels and the consonants' places (the same names as the old voice's), a woman's size. */
export const SUNG_SHAPES: Record<string, Shape> = {
  oo: { f: [400, 1000, 2700] },
  oh: { f: [540, 1050, 2860] },
  ah: { f: [850, 1220, 2810] },
  eh: { f: [610, 2330, 2990] },
  ee: { f: [310, 2790, 3310] },
  mm: { f: [250, 1200, 2500], nasal: 1 },
  l: { f: [420, 1350, 2800] },
  d: { f: [300, 1700, 2600] },
  b: { f: [250, 800, 2200] },
  g: { f: [280, 1900, 2300] },
  w: { f: [300, 650, 2300] },
  n: { f: [250, 1600, 2600], nasal: 1 },
  // English's (19 Dec; Hillenbrand's women): the vowels the six don't cover, and its glides. "er" and "rr" with the third resonance drawn
  // down (the r's colour), as far as the resonances' spacing allows.
  ih: { f: [430, 2480, 3070] },
  ae: { f: [860, 2050, 2850] },
  uh: { f: [760, 1400, 2780] },
  er: { f: [500, 1450, 1950] },
  aw: { f: [750, 1140, 2830] },
  uu: { f: [470, 1160, 2680] },
  y: { f: [310, 2790, 3310] },
  rr: { f: [380, 1050, 1650] },
};
/** The upper resonances, a woman's (Hz); a man's lower by his size. */
const UPPER = [3900, 4900, 5900];
/** Each resonance's width (Hz), before the note's pitch widens it a little. */
export const WIDTHS = [100, 140, 190, 250, 320, 400];
/** A touch of the nose in every sung note, and more as a long note is let go (the hum of a sound released, the author's). */
export const NASAL_BASE = 0.08;
export const NASAL_RELEASE = 0.3;

/** A shape's six resonances for a note, [Hz, width]: the first rising to meet a high note, each kept clear above the one below. */
export function resonances(name: string, f0: number, size: number, brightness: number): [number, number][] {
  const s = SUNG_SHAPES[name] ?? SUNG_SHAPES.ah!;
  const lift = 0.94 + 0.12 * brightness;
  const gaps = [1.08, 1.35, 1.3, 1.12, 1.12, 1.12];
  const want = [s.f[0] * size, s.f[1] * size * lift, s.f[2] * size * lift, ...UPPER.map((u) => u * size)];
  const out: [number, number][] = [];
  const wide = (1 + f0 / 2000) * (s.nasal ? 1.6 : 1);
  want.forEach((f, i) => {
    const floor = i ? out[i - 1]![0] * gaps[i]! : f0 * gaps[0]!;
    out.push([Math.max(f, floor), WIDTHS[i]! * wide]);
  });
  return out;
}

const pulses = new Map<number, Float64Array>();
/** The pulse's harmonics (their amplitudes) for an open quotient, by a DFT of one cycle. */
function pulseHarmonics(oq: number): Float64Array {
  const key = Math.round(oq * 100);
  let h = pulses.get(key);
  if (h) return h;
  const N = 2048;
  const K = 160;
  const q = key / 100;
  const x = new Float64Array(N);
  for (let n = 0; n < N; n++) {
    const p = n / N;
    if (p < q) {
      const u = p / q;
      x[n] = 2 * u - 3 * u * u;
    }
  }
  h = new Float64Array(K + 1);
  for (let k = 1; k <= K; k++) {
    let re = 0;
    let im = 0;
    for (let n = 0; n < N; n++) {
      const a = (2 * Math.PI * k * n) / N;
      re += x[n]! * Math.cos(a);
      im -= x[n]! * Math.sin(a);
    }
    h[k] = (2 * Math.hypot(re, im)) / N;
  }
  pulses.set(key, h);
  return h;
}

/** A resonator's gain at a frequency (Klatt's, unity at 0 Hz), as the worklet's. */
function resonatorGain(f: number, fr: number, bw: number, fs: number): number {
  const r = Math.exp((-Math.PI * Math.max(20, bw)) / fs);
  const c = -r * r;
  const b = 2 * r * Math.cos((2 * Math.PI * Math.min(fr, 0.45 * fs)) / fs);
  const a = 1 - b - c;
  const w = (2 * Math.PI * f) / fs;
  const re = 1 - b * Math.cos(w) - c * Math.cos(2 * w);
  const im = b * Math.sin(w) + c * Math.sin(2 * w);
  return Math.abs(a) / Math.hypot(re, im);
}

/** The sung voice's loudness against the old voice's (set by the voices lab's levels). */
export const SUNG_LEVEL = 2.75;

/** The effort every note is levelled at. */
const LEVEL_EFFORT = 0.8;
/**
 * The gain that brings a note through its resonances to a set loudness (the sum of its harmonics' power, as the pulse makes them at a
 * middle effort), so a harmonic landing on a resonance doesn't jump out; the effort's own is left in (harder: louder and brighter).
 */
export function sungLevel(formants: [number, number][], f0: number, fs: number): number {
  const h = pulseHarmonics(openQuotient(LEVEL_EFFORT));
  const corner = tiltCorner(LEVEL_EFFORT);
  let power = 0;
  for (let k = 1; k < h.length && k * f0 < Math.min(10000, fs / 2); k++) {
    const f = k * f0;
    let g = h[k]! * (corner === Infinity ? 1 : 1 / Math.hypot(1, f / corner));
    for (const [fr, bw] of formants) g *= resonatorGain(f, fr, bw, fs);
    power += g * g;
  }
  // (The pulse at a middle effort through no resonances at all, as the reference: about the old voice's bare buzz. Levelled at that effort
  // too: a note sung harder comes out louder as well as brighter, as a singer's does.)
  const ref = pulseHarmonics(openQuotient(0.5));
  let bare = 0;
  for (let k = 1; k < ref.length && k * f0 < 6000; k++) bare += ref[k]! ** 2;
  return SUNG_LEVEL * Math.sqrt(bare / Math.max(1e-12, power));
}

/**
 * The resonances' gain for noise (white noise's power through them, from 50 Hz to 12 kHz, as a gain): air through narrow resonances is
 * levelled by it on its way in (the worklet's `noise`), as the pulse is by sungLevel, so the breath and a consonant's air sit at the same
 * level under every vowel and pitch.
 */
export function noiseGain(formants: [number, number][], fs: number): number {
  let sum = 0;
  const n = 240;
  for (let i = 0; i < n; i++) {
    const f = 50 * (12000 / 50) ** (i / (n - 1));
    let g = 1;
    for (const [fr, bw] of formants) g *= resonatorGain(f, fr, bw, fs);
    // (Weighted by the octave: as heard, not by the bin.)
    sum += g * g;
  }
  return Math.sqrt(sum / n);
}

/** The worklet's node for one note, and its parameters by name. */
export interface Sung {
  node: AudioWorkletNode;
  p: (name: string) => AudioParam;
}

/** How many of the worklet's nodes have been made (the lab's measure of the cost): a singer's slots, and nodes for one note only. */
export const sungMade = { slots: 0, own: 0 };

/**
 * A node of the sung voice, silent until a note is begun on it (sungNote); `stop` ends it (otherwise it ends after a long while unused).
 * `mouth` (voiceTone.mouth): what comes into it (a consonant's air) out on a second output of its own, through the mouth's resonances.
 */
export function sungVoiceNode(ctx: BaseAudioContext, stop = Infinity, mouth = false): Sung {
  const node = new AudioWorkletNode(ctx, 'sung-voice', {
    numberOfInputs: 1,
    numberOfOutputs: mouth ? 2 : 1,
    outputChannelCount: mouth ? [1, 1] : [1],
    processorOptions: { stop, mouth },
  });
  const params = new Map<string, AudioParam>();
  sungMade[stop === Infinity ? 'slots' : 'own']++;
  return { node, p: (name) => params.get(name) ?? params.set(name, node.parameters.get(name)!).get(name)! };
}

/** A note on a node, from `start` to `stop` (context seconds): the voice starts afresh then, seeded. */
export function sungNote(s: Sung, seed: number, start: number, stop: number): void {
  const u = seed >>> 0 || 1;
  s.p('seedHi').setValueAtTime(Math.floor(u / 65536), start);
  s.p('seedLo').setValueAtTime(u % 65536, start);
  s.p('on').setValueAtTime(1, start);
  s.p('on').setValueAtTime(0, stop);
}

/** A node for one note only (ended after it). */
export function sungNode(ctx: BaseAudioContext, seed: number, start: number, stop: number, mouth = false): Sung {
  const s = sungVoiceNode(ctx, stop, mouth);
  sungNote(s, seed, start, stop);
  return s;
}

/**
 * How long a singer's node may wait unused and still be taken for a note (seconds): well within the worklet's own IDLE_LIFE (30 s), after
 * which it ends itself, so a singer no longer singing (a piece over) leaves nothing running.
 */
export const REUSE_WITHIN = 20;

/**
 * Set the mouth's resonances over a note: from a consonant's place (held `hold`, then opened in a straight move: the first resonance at
 * once, the second and third over `place`), to the vowel, and closing on a final consonant at `close.at`.
 */
export function moveMouth(
  s: Sung,
  t: number,
  f0: number,
  vowel: string,
  onset: string | null,
  size: number,
  brightness: number,
  move: { hold?: number; glide?: number; place?: number; close?: { at: number; to: string }; toward?: { at: number; to: string } },
): [number, number][] {
  const target = resonances(vowel, f0, size, brightness);
  const from = onset ? resonances(onset, f0, size, brightness) : target;
  const closed = move.close ? resonances(move.close.to, f0, size, brightness) : null;
  // (A vowel that moves, "ay", "eye", or a closing "l": the mouth on its way there over the note's second half.)
  const toward = move.toward ? resonances(move.toward.to, f0, size, brightness) : null;
  const hold = move.hold ?? 0;
  target.forEach(([f, bw], i) => {
    const fp = s.p(`f${i + 1}`);
    const bp = s.p(`b${i + 1}`);
    fp.setValueAtTime(from[i]![0], t);
    bp.setValueAtTime(from[i]![1], t);
    if (onset) {
      const over = i === 0 ? (move.glide ?? 0.006) : Math.max(move.glide ?? 0.006, move.place ?? 0);
      fp.setValueAtTime(from[i]![0], t + hold);
      fp.linearRampToValueAtTime(f, t + hold + Math.max(0.002, over));
      bp.setValueAtTime(from[i]![1], t + hold);
      bp.linearRampToValueAtTime(bw, t + hold + Math.max(0.002, over));
    }
    if (toward && move.toward) {
      fp.setTargetAtTime(toward[i]![0], move.toward.at, 0.04);
      bp.setTargetAtTime(toward[i]![1], move.toward.at, 0.04);
    }
    if (closed && move.close) {
      fp.setTargetAtTime(closed[i]![0], move.close.at, 0.012);
      bp.setTargetAtTime(closed[i]![1], move.close.at, 0.012);
    }
  });
  const nasal = s.p('nasal');
  const n = (name: string) => SUNG_SHAPES[name]?.nasal ?? NASAL_BASE;
  nasal.setValueAtTime(onset ? n(onset) : n(vowel), t);
  if (onset) nasal.setTargetAtTime(n(vowel), t + hold, 0.015);
  if (move.close) nasal.setTargetAtTime(n(move.close.to), move.close.at, 0.012);
  return target;
}
