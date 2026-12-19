// The wordless voice (step 24) and the singer's phrasing that other instruments borrow.
//
// A voice is a buzz from the throat shaped by the mouth: a source rich in harmonics through three resonances (the
// formants) whose positions make the vowel. "Ooh" has both low; "aah" opens the first and second wide. A singer also
// moves the pitch: reaching up into a note (a scoop), sliding between notes, a vibrato that only starts once a note
// is held and then grows, falling away at the end of a phrase. Those moves are the order map in music (DIRECTIONS
// 6b), so they live here as `sing()`, which any instrument with a pitch it can bend calls.

import { hardness, stopsDead, type Consonant, type Inflection, type Stop } from '../../core/inflection.ts';
import { LEARNED_TILTS, LEARNED_VOWELS } from './voice-learned.ts';
import { canSing, moveMouth, NASAL_RELEASE, noiseGain, REUSE_WITHIN, sungLevel, sungNode, sungNote, sungVoiceNode, type Sung } from './sung.ts';
import { midiToHz, neutralColour, noiseSource, saturationCurve, variation, velocityGain, type Colour, type Instrument, type Note } from './types.ts';

// ---- The singer's phrasing, for any instrument ------------------------------------------------------------------

/**
 * Carry out a note's inflection on the pitch of everything sounding it: `targets` are detune parameters (cents),
 * which the bend is added to. Scoops and slides at the start, a vibrato that grows as the note is held, a fall at the
 * end. The vibrato's speed and width drift with the order map, as a singer's do. `width` scales the vibrato (bowed
 * strings and winds use less than a voice).
 */
export function sing(
  ctx: BaseAudioContext,
  targets: AudioParam[],
  note: Note,
  off: number,
  colour: Colour = neutralColour(),
  width = 1,
  /** The note's loudness, for the breath's unevenness over a held note (see effort). */
  level?: { param: AudioParam; value: number },
  /** How much of a held note's effort (the wander, the tremble, the uneven breath), 0–1. */
  strain = 1,
): void {
  const s = note.sing;
  if (!s || targets.length === 0) return;
  const t = note.time;
  const vr = variation(note);
  const end = off + 0.8;
  if (strain > 0) effort(ctx, note, off, targets, level, width * strain);
  if (s.slideFrom || s.scoop || s.fall) {
    const bendBy = ctx.createConstantSource();
    const o = bendBy.offset;
    if (s.slideFrom) {
      // Legato: from where the last note was, quickly at first and settling, as a voice glides (about 90 ms).
      o.setValueAtTime(s.slideFrom * 100, t);
      o.setTargetAtTime(0, t, 0.03);
    } else if (s.scoop) {
      o.setValueAtTime(-s.scoop, t);
      o.setTargetAtTime(0, t + 0.012, 0.035 * (1 + 0.3 * vr.decay));
    } else {
      o.setValueAtTime(0, t);
    }
    if (s.fall) {
      o.setTargetAtTime(0, off - 0.12, 0.02);
      o.setTargetAtTime(-s.fall, off - 0.06, 0.09);
    }
    for (const p of targets) bendBy.connect(p);
    bendBy.start(t);
    bendBy.stop(end);
  }
  // Vibrato only shows on a held note: it waits a moment, then grows (a straight tone first, as singers do).
  const held = off - t;
  if (s.vibrato && held > 0.32) {
    const lfo = ctx.createOscillator();
    const rate = (5.0 + 0.9 * colour.energy + 0.35 * vr.tone) * (1 + 0.04 * vr.decay);
    lfo.frequency.setValueAtTime(rate, t);
    // A singer's vibrato quickens a little as the note goes on.
    lfo.frequency.linearRampToValueAtTime(rate * 1.07, off);
    const depth = ctx.createGain();
    const cents = 22 * s.vibrato * width * (1 + 0.15 * vr.level);
    const begin = t + Math.min(0.28, held * 0.35);
    depth.gain.setValueAtTime(0, t);
    depth.gain.setValueAtTime(0, begin);
    depth.gain.linearRampToValueAtTime(cents, Math.min(off, begin + 0.5));
    lfo.connect(depth);
    for (const p of targets) depth.connect(p);
    // A held vibrato isn't a clock: its speed and width drift as the effort of holding the note goes on.
    if (held > 0.6) {
      const drift = slowNoise(ctx, 'wander', t, end);
      const rateDrift = ctx.createGain();
      rateDrift.gain.value = 0.45;
      drift.connect(rateDrift).connect(lfo.frequency);
      const widthDrift = ctx.createGain();
      widthDrift.gain.setValueAtTime(0, t);
      widthDrift.gain.linearRampToValueAtTime(cents * 0.3, off);
      drift.connect(widthDrift).connect(depth.gain);
    }
    lfo.start(t);
    lfo.stop(end);
  }
}

const slowNoises = new WeakMap<BaseAudioContext, Record<'wander' | 'tremble', AudioBuffer>>();

/**
 * Smooth random curves to steer a held note with, eight seconds long, between −1 and 1: 'wander' changes about five
 * times a second, 'tremble' about nine (seeded, so the same every time). Played from a place chosen by the note's
 * time, so no two held notes waver alike.
 */
function slowNoise(ctx: BaseAudioContext, kind: 'wander' | 'tremble', t: number, end: number): AudioBufferSourceNode {
  let curves = slowNoises.get(ctx);
  if (!curves) {
    const make = (rate: number, seed: number) => {
      const fs = ctx.sampleRate;
      const length = 8 * fs;
      const b = ctx.createBuffer(1, length, fs);
      const d = b.getChannelData(0);
      let x = seed;
      const rand = () => {
        x ^= x << 13;
        x ^= x >>> 17;
        x ^= x << 5;
        return ((x >>> 0) / 0xffffffff) * 2 - 1;
      };
      const points = Array.from({ length: Math.ceil(8 * rate) + 2 }, rand);
      for (let i = 0; i < length; i++) {
        const p = (i / fs) * rate;
        const k = Math.floor(p);
        const f = (1 - Math.cos((p - k) * Math.PI)) / 2;
        d[i] = points[k]! * (1 - f) + points[k + 1]! * f;
      }
      return b;
    };
    curves = { wander: make(5, 0x2545f491), tremble: make(9, 0x9e3779b9) };
    slowNoises.set(ctx, curves);
  }
  const src = ctx.createBufferSource();
  src.buffer = curves[kind];
  src.loop = true;
  const from = (Math.abs(Math.sin(t * 91.7) * 4375.85) % 1) * 7;
  src.start(t, from);
  src.stop(end);
  return src;
}

/**
 * The effort of holding a note (the author, 20 Nov: held notes sound "a bit plasticky… real instruments and the voice
 * trill and become a little more chaotic the longer it is held, due to the effort of holding the note"): the pitch
 * wanders a few cents, more the longer the note goes on and the higher and louder it is; after about a second, a high
 * note starts to tremble; and the breath behind it is uneven, the level flickering a little. Short notes are left
 * clean. All of it smooth noise, never a regular wobble, and different on every note.
 */
export function effort(ctx: BaseAudioContext, note: Note, off: number, detunes: AudioParam[], level?: { param: AudioParam; value: number }, width = 1): void {
  const t = note.time;
  const held = off - t;
  if (held < 0.25 || detunes.length === 0) return;
  const end = off + 0.4;
  const height = Math.max(0, Math.min(1, (note.pitch - 60) / 24));
  const strain = (0.6 + 0.8 * height) * (0.7 + 0.6 * note.velocity) * Math.max(0.3, width);
  const by = Math.min(held, 3);
  // The pitch wandering, growing.
  const wander = slowNoise(ctx, 'wander', t, end);
  const cents = ctx.createGain();
  cents.gain.setValueAtTime(1.5 * strain, t);
  cents.gain.linearRampToValueAtTime((5 + 9 * height) * strain, t + by);
  wander.connect(cents);
  for (const p of detunes) cents.connect(p);
  // The tremble, on a note held past half a second: faster and irregular, growing to the end.
  if (held > 0.6) {
    const tremble = slowNoise(ctx, 'tremble', t, end);
    const shake = ctx.createGain();
    shake.gain.setValueAtTime(0, t);
    shake.gain.setValueAtTime(0, t + 0.45);
    shake.gain.linearRampToValueAtTime((3 + 7 * height) * strain, off);
    tremble.connect(shake);
    for (const p of detunes) shake.connect(p);
  }
  // The breath: the level flickering, a little more as the note goes on.
  if (level) {
    const breath = slowNoise(ctx, 'tremble', t + 0.37, end);
    const flicker = ctx.createGain();
    flicker.gain.setValueAtTime(0.025 * level.value * strain, t);
    flicker.gain.linearRampToValueAtTime(0.08 * level.value * strain, t + by);
    flicker.gain.setTargetAtTime(0, off, 0.05);
    breath.connect(flicker).connect(level.param);
  }
}

/** A gain that swells through the note, as a held note sung or blown grows (null when the note doesn't swell). */
export function swellNode(ctx: BaseAudioContext, note: Note, off: number): GainNode | null {
  const swell = note.sing?.swell;
  if (!swell) return null;
  const t = note.time;
  const g = ctx.createGain();
  g.gain.setValueAtTime(1 - 0.5 * swell, t);
  g.gain.linearRampToValueAtTime(1, t + Math.max(0.05, (off - t) * 0.85));
  return g;
}

// ---- Vowels ------------------------------------------------------------------------------------------------------

/** Formants as [Hz, dB] for each vowel: a light, mid voice (the tune sits around middle C to two octaves above). */
const VOWELS = {
  oo: [[330, 0], [760, -12], [2600, -30]],
  oh: [[460, 0], [850, -8], [2800, -22]],
  ah: [[780, 0], [1180, -4], [2850, -18]],
  eh: [[560, 0], [1750, -9], [2550, -17]],
  ee: [[290, 0], [2150, -12], [2950, -16]],
  // Humming: the mouth closed, sound through the nose: low and soft-edged.
  mm: [[260, 0], [1050, -26], [2350, -36]],
  // Where the tongue and lips are for a consonant, which the vowel moves away from (its "locus"): the tongue's tip
  // for d, t, l and n; the lips for b, p and w; the back of the tongue for g and k (the second and third formants
  // pinched together).
  // An "l" is the tongue's tip up, the sound round its sides: brighter than a closed mouth (it was a "w", 22 Nov).
  l: [[420, 0], [1350, -8], [2800, -16]],
  d: [[300, 0], [1700, -14], [2600, -26]],
  b: [[250, 0], [800, -14], [2200, -28]],
  g: [[280, 0], [1900, -12], [2300, -20]],
  w: [[300, 0], [650, -14], [2300, -30]],
  n: [[250, 0], [1100, -24], [2300, -34]],
  // English's glides (19 Dec): a "y" where an "ee" is, an "r" with the third resonance drawn down.
  y: [[290, 0], [2150, -12], [2950, -16]],
  rr: [[350, 0], [1100, -10], [1700, -14]],
} satisfies Record<string, [number, number][]>;
const WIDTHS = [80, 100, 140];

type Shape = keyof typeof VOWELS;

/**
 * How each consonant is said (the author, 22 Nov: "La-la-la is tongued when I say it to have a 'front' sound, not a
 * flat sound… work through all the letter sounds and use their sounds — eg b as explosive, n as clicky, s with
 * hiss"). By its class, as phonetics has them:
 * - stops (p, t, k; voiced b, d, g): the mouth shut, then opened at once with a burst; the voiced ones hum low while
 *   shut (the voice bar), the voiceless are silent and then puff;
 * - nasals (m, n): a hum through the nose, then a sudden release, a click as the mouth opens;
 * - the lateral (l): the tongue's tip up behind the teeth, the sound bright round its sides, then flicked down;
 * - the tap (r): one quick flick;
 * - hisses (s, sh, f, h): noise ahead of the beat (see BURSTS), the voice starting on it; "v" buzzes through its hiss;
 * - the glide (w): the one slow move, the lips opening ("wah").
 * `shape`: where the mouth is; `ahead`: how long before the beat the consonant starts sounding, so the vowel lands
 * on it; `murmur`: how loud the voice is while the mouth is shut (0 silent); `release`: how quickly the mouth opens
 * (a straight move, seconds: a sudden one is the "front", a slow one a wah); `tick`: the release's transient,
 * [Hz, Q, level] (the tongue leaving the ridge, the lips parting).
 */
interface Articulation {
  shape: Shape | null;
  ahead: number;
  murmur: number;
  release: number;
  tick?: [number, number, number];
  /**
   * For p, t, k: the breath after the burst before the voice comes in (seconds; the voice onset time). It is what
   * tells "pa" from "ba" (22 Nov, the author: "I can't get a difference between the stops"): the burst, then air
   * through the mouth in the consonant's shape, then the voice on the beat. Singers keep it shorter than speech.
   */
  breath?: number;
}
const ARTICULATION: Record<Consonant, Articulation> = {
  p: { shape: 'b', ahead: 0.02, murmur: 0, release: 0.01, breath: 0.015 },
  t: { shape: 'd', ahead: 0.04, murmur: 0, release: 0.006, breath: 0.04 },
  k: { shape: 'g', ahead: 0.045, murmur: 0, release: 0.01, breath: 0.045 },
  b: { shape: 'b', ahead: 0.03, murmur: 0.04, release: 0.01 },
  d: { shape: 'd', ahead: 0.025, murmur: 0.04, release: 0.006 },
  g: { shape: 'g', ahead: 0.025, murmur: 0.04, release: 0.01 },
  m: { shape: 'mm', ahead: 0.06, murmur: 0.45, release: 0.004, tick: [900, 1, 0.25] },
  n: { shape: 'n', ahead: 0.05, murmur: 0.4, release: 0.003, tick: [2400, 1.4, 0.35] },
  l: { shape: 'l', ahead: 0.03, murmur: 0.5, release: 0.004, tick: [3200, 1.2, 0.4] },
  r: { shape: 'd', ahead: 0.018, murmur: 0.3, release: 0.003, tick: [2600, 1.5, 0.2] },
  s: { shape: 'd', ahead: 0, murmur: 0, release: 0.008 },
  sh: { shape: 'd', ahead: 0, murmur: 0, release: 0.008 },
  f: { shape: 'b', ahead: 0, murmur: 0, release: 0.008 },
  h: { shape: null, ahead: 0, murmur: 0, release: 0.008 },
  v: { shape: 'b', ahead: 0.035, murmur: 0.2, release: 0.008 },
  // The "w" alone stays slow: it is the wah, kept for the horns' plunger and whoever asks for it.
  w: { shape: 'w', ahead: 0.03, murmur: 0.4, release: 0.06 },
  // English's (19 Dec): a "y" from an "ee", an "r" with the tongue drawn back (its third resonance low): both glides, voiced through.
  y: { shape: 'y', ahead: 0.03, murmur: 0.4, release: 0.04 },
  rr: { shape: 'rr', ahead: 0.03, murmur: 0.35, release: 0.05 },
};

/** Where the mouth is for each consonant, and how long it holds there before opening (the talk box's, glided). */
const LOCUS: Record<Consonant, { shape: Shape | null; hold: number; glide: number }> = Object.fromEntries(
  Object.entries(ARTICULATION).map(([c, a]) => [c, { shape: a.shape, hold: 0, glide: Math.max(0.01, a.release) }]),
) as Record<Consonant, { shape: Shape | null; hold: number; glide: number }>;

/** Where the mouth closes for a final consonant. */
const CLOSE: Record<Stop, Shape> = { t: 'd', p: 'b', k: 'g', m: 'mm', n: 'n', s: 'd' };

/** The vowel a note settles on, and the shape it starts from (a consonant), if any. */
function syllable(sung: Inflection | undefined, colour: Colour): { vowel: Shape; art: Articulation | null } {
  // Unsung: the colour chooses. Dark or warm sings "ooh"; bright opens to "aah".
  const vowel: Shape = sung?.vowel ?? (colour.bright < 0.38 ? 'oo' : colour.bright > 0.62 ? 'ah' : 'oh');
  // A word's consonant is said even where the pitch glides ("lo-rem" slurred still has its r).
  const art = sung?.consonant && (!sung.slideFrom || sung.text) ? ARTICULATION[sung.consonant] : null;
  return { vowel, art };
}

/**
 * The noise of a consonant, before or after the vowel: [start (seconds from the note, negative before it), length,
 * filter, Hz, Q, level]. A "t" is a sharp high click and a puff of air; a "k" a burst where the tongue meets the
 * palate; a "p" a soft low pop; "d", "b" and "g" are the same, voiced and quieter; "sh" a hiss leading in; "h" a breath.
 * They sit just ahead of the beat, as singers put consonants, so the vowel lands on it.
 */
type Burst = [number, number, BiquadFilterType, number, number, number];
const BURSTS: Record<Consonant | `-${Stop}`, Burst[]> = {
  t: [[-0.014, 0.012, 'bandpass', 4500, 1.2, 1], [-0.002, 0.03, 'highpass', 1800, 0.7, 0.3]],
  k: [[-0.02, 0.016, 'bandpass', 3000, 3, 1], [-0.004, 0.035, 'highpass', 1500, 0.7, 0.3]],
  p: [[-0.012, 0.008, 'lowpass', 1200, 0.7, 0.9], [-0.004, 0.012, 'highpass', 1200, 0.7, 0.18]],
  d: [[-0.007, 0.006, 'bandpass', 3500, 1.5, 0.45]],
  b: [[-0.007, 0.006, 'lowpass', 900, 0.7, 0.55]],
  g: [[-0.009, 0.01, 'bandpass', 3000, 3, 0.5]],
  // "Sh": the author's has as much at 1-4 kHz as at 4-5 (an "s" has almost none there).
  sh: [[-0.13, 0.13, 'bandpass', 2200, 1.2, 0.28], [-0.13, 0.13, 'bandpass', 4600, 1.4, 0.28]],
  h: [[-0.045, 0.05, 'highpass', 900, 0.7, 0.3]],
  // A sung "s" leads in well ahead of the beat (the vowel lands on it). Measured from the author's own (22 Nov): it
  // peaks at 4-5 kHz, most of it 3-8 kHz, and lasts ~190 ms; the first one, narrow at 7.2 kHz for 90 ms, was a
  // shimmer behind the voice. "Sh" peaks there too but carries much more at 1-4 kHz. "F" is faint and broad (the lips, not the teeth), "v" fainter again.
  s: [[-0.12, 0.12, 'bandpass', 4800, 1.3, 0.5]],
  f: [[-0.06, 0.06, 'bandpass', 4000, 0.5, 0.22]],
  v: [[-0.035, 0.035, 'bandpass', 4000, 0.5, 0.1]],
  r: [[-0.004, 0.004, 'bandpass', 2600, 1.5, 0.12]],
  l: [],
  n: [],
  m: [],
  w: [],
  y: [],
  rr: [],
  '-t': [[0.025, 0.01, 'bandpass', 4500, 1.2, 0.45]],
  '-p': [[0.02, 0.006, 'lowpass', 1200, 0.7, 0.4]],
  '-k': [[0.025, 0.012, 'bandpass', 3000, 3, 0.45]],
  '-m': [],
  '-n': [],
  '-s': [[0.0, 0.1, 'bandpass', 4800, 1.3, 0.3]],
};

const HISSES = new Set<Consonant>(['s', 'sh', 'f', 'v', 'h']);

/**
 * Sound a consonant's noise into `out`, around `time` (the note's start for a consonant, its end for a stop). `pitch`
 * moves the filters (a bow's scratch sits lower than a flute's chiff); `level` is the burst's loudness.
 */
export function consonantNoise(ctx: BaseAudioContext, out: AudioNode, kind: Consonant | `-${Stop}`, time: number, level: number, pitch = 1): void {
  for (const [at, dur, type, hz, q, gain] of BURSTS[kind]) {
    const start = Math.max(0, time + at);
    const src = noiseSource(ctx, start, dur * 2.5);
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = Math.min(12000, hz * pitch);
    f.Q.value = q;
    const g = ctx.createGain();
    const peak = level * gain;
    const hiss = kind === 'sh' || kind === 'h' || kind === 's' || kind === 'f' || kind === 'v' || kind === '-s';
    g.gain.setValueAtTime(hiss ? 0 : peak, start);
    if (hiss && kind === '-s') {
      // A closing hiss: in at once after the vowel, held, then let go.
      g.gain.linearRampToValueAtTime(peak, start + 0.012);
      g.gain.setValueAtTime(peak, start + dur * 0.5);
      g.gain.linearRampToValueAtTime(0, start + dur);
    } else if (hiss) {
      // A hiss comes in quickly, holds, and stops dead as the vowel starts (a slow swell was a background wash).
      g.gain.linearRampToValueAtTime(peak, start + Math.min(0.02, dur * 0.3));
      g.gain.setValueAtTime(peak, start + dur - 0.006);
      g.gain.linearRampToValueAtTime(0, start + dur);
    } else {
      g.gain.setTargetAtTime(0, start + dur * 0.3, dur * 0.4);
    }
    src.connect(f).connect(g).connect(out);
  }
}

// ---- Borrowed consonants: tonguing, bite and click -----------------------------------------------------------------

/** How each kind of instrument sounds a consonant: how loud its attack noise is, and where it sits. */
export type Tongue = 'wind' | 'reed' | 'brass' | 'bow' | 'synth';
const TONGUES: Record<Tongue, { noise: number; pitch: number }> = {
  // A flute's or ocarina's chiff is breathy and high; a reed's is a little lower and quieter (the reed takes it).
  wind: { noise: 0.05, pitch: 1 },
  reed: { noise: 0.03, pitch: 0.75 },
  // A brass player's tongue makes a blat, lower; louder after the author's listen (ska's horns "need more punch").
  brass: { noise: 0.07, pitch: 0.55 },
  // A bow biting the string: a short scratch, low-mid.
  bow: { noise: 0.04, pitch: 0.4 },
  // A synth: only the faintest click with the filter's accent.
  synth: { noise: 0.012, pitch: 1.2 },
};

/**
 * A note's consonants, borrowed by an instrument (DIRECTIONS 6b): a "t" or "k" is a tongued or bitten attack, an
 * accent with a little noise; a "d", "l" or "n" a soft start; a closing "t" stops the note crisply. Returns the gain
 * to put the note through (null when the note has no consonants); the attack noise goes to `out`.
 */
export function tongue(ctx: BaseAudioContext, note: Note, off: number, out: AudioNode, kind: Tongue, grit = 0): GainNode | null {
  const s = note.sing;
  const c = s?.slideFrom ? undefined : s?.consonant;
  const how = hardness(c);
  if (!how && !s?.stop) return null;
  const t = note.time;
  const g = ctx.createGain();
  const v = velocityGain(note.velocity);
  if (how === 'hard' || how === 'medium') {
    // An accent: a little over the note's level, settling within 60 ms.
    const accent = kind === 'brass' ? (how === 'hard' ? 1.6 : 1.3) : how === 'hard' ? 1.3 : 1.12;
    g.gain.setValueAtTime(accent, t);
    g.gain.setTargetAtTime(1, t + 0.01, 0.035);
  } else if (how === 'soft') {
    // A soft tongue: the note starts gently.
    g.gain.setValueAtTime(0.45, t);
    g.gain.linearRampToValueAtTime(1, t + 0.035);
  }
  // Grit (the earth) roughens the attack: more scratch, more breath.
  // (Not for a bow: a bow's bite is the string catching, pitched, and a recording carries its own; noise there was a
  // hiss leading into each note, 22 Nov, the author on headphones: the violin "still has hiss".)
  if (c && kind !== 'bow') consonantNoise(ctx, out, c === 'sh' || c === 'h' || c === 's' || c === 'f' || c === 'v' ? 'h' : c, t, TONGUES[kind].noise * v * (how === 'hard' ? 1 : how === 'medium' ? 0.6 : 0.3) * (1 + 3 * grit), TONGUES[kind].pitch);
  if (stopsDead(s?.stop)) {
    // Stopped by the tongue: the note ends crisply instead of fading.
    g.gain.setTargetAtTime(0, off - 0.004, 0.008);
  }
  return g;
}

/**
 * What an instrument takes from the singer's phrasing (the author, 20 Nov: the purer instruments turned "wah-wah"
 * with the voice's phrasing on them). A voice does everything; a clarinet or flute tongues its notes cleanly and slurs
 * without gliding, with a late, shallow vibrato; a sax and a harmonica bend (scoops, falls); a violin slides and
 * shakes. `glide`: a slur glides in pitch from the note before (otherwise it is joined without a glide); `scoop`,
 * `fall`, `swell`: whether those are done; `soft`: whether a soft consonant (l, n, d, w) eases the note in (otherwise
 * it starts plainly); `vibrato` and `effort`: how wide the vibrato and how much of the held note's effort.
 */
export interface Playing {
  glide: boolean;
  scoop: boolean;
  fall: boolean;
  swell: boolean;
  soft: boolean;
  vibrato: number;
  effort: number;
}

/** The singer's phrasing, all of it (the voice). */
export const SUNG: Playing = { glide: true, scoop: true, fall: true, swell: true, soft: true, vibrato: 1, effort: 1 };

/** How each instrument plays the singer's phrasing. */
export const PLAYINGS: Record<string, Playing> = {
  clarinet: { glide: false, scoop: false, fall: false, swell: false, soft: false, vibrato: 0.2, effort: 0.45 },
  flute: { glide: false, scoop: false, fall: false, swell: false, soft: false, vibrato: 0.4, effort: 0.55 },
  ocarina: { glide: false, scoop: false, fall: false, swell: false, soft: false, vibrato: 0.3, effort: 0.5 },
  whistle: { glide: false, scoop: false, fall: false, swell: false, soft: false, vibrato: 0.35, effort: 0.55 },
  harmonica: { glide: true, scoop: true, fall: true, swell: false, soft: false, vibrato: 0.45, effort: 0.7 },
  sax: { glide: true, scoop: true, fall: true, swell: true, soft: false, vibrato: 0.75, effort: 0.8 },
  violin: { glide: true, scoop: false, fall: false, swell: true, soft: false, vibrato: 0.75, effort: 0.8 },
  trumpet: { glide: false, scoop: true, fall: true, swell: false, soft: false, vibrato: 0.45, effort: 0.6 },
  trombone: { glide: true, scoop: true, fall: true, swell: false, soft: false, vibrato: 0.4, effort: 0.6 },
  // Learned only (23 Nov): a cellist slides and swells as the fiddler does, wider and slower; an oboist plays clean
  // with a fine vibrato; a horn player scoops a little, never falls, and swells.
  cello: { glide: true, scoop: false, fall: false, swell: true, soft: false, vibrato: 0.7, effort: 0.75 },
  oboe: { glide: false, scoop: false, fall: false, swell: false, soft: false, vibrato: 0.35, effort: 0.55 },
  horn: { glide: false, scoop: true, fall: false, swell: true, soft: false, vibrato: 0.25, effort: 0.55 },
  accordion: { glide: false, scoop: false, fall: false, swell: true, soft: false, vibrato: 0.15, effort: 0.4 },
};

/**
 * How a player joins two notes that touch, when the phrasing does not glide between them. A clarinettist or a
 * flautist slurs a line unless it is tongued; a sax or a brass player tongues each note, stopping the air for an
 * instant; a fiddler changes bow, a bite of the string; a harmonica player breathes each note. The author, 22 Nov, of
 * the first learned instruments: the violin "smooths together instead of separating", the harmonica slurs "everything
 * together", the trumpet's "consonant punch is slightly missing". For each: the gap before the note (seconds, at most;
 * never more than a third of the note before), how far the sound falls in it (of the level), and the learned onset's
 * strength after it.
 */
export type Join = 'slur' | 'tongue' | 'bow' | 'breath';
export const JOINS: Record<Join, { gap: number; dip: number; onset: number } | null> = {
  slur: null,
  tongue: { gap: 0.022, dip: 0.12, onset: 0.8 },
  bow: { gap: 0.016, dip: 0.3, onset: 0.95 },
  breath: { gap: 0.03, dip: 0.08, onset: 0.85 },
};

/** Each tune instrument's way of joining notes (recorded or learned). */
export const JOIN_OF: Partial<Record<string, Join>> = {
  clarinet: 'slur', flute: 'slur', ocarina: 'slur', sax: 'tongue', trumpet: 'tongue', trombone: 'tongue', violin: 'bow', harmonica: 'breath',
  cello: 'bow', oboe: 'tongue', horn: 'tongue',
};

/** A note with only the parts of the singer's phrasing an instrument has (see Playing). */
export function played(note: Note, playing: Playing): Note {
  const s = note.sing;
  if (!s) return note;
  const out = { ...s };
  if (!playing.glide && out.slideFrom !== undefined) {
    // Slurred without the glide: joined to the note before (no new tongue), but straight to the pitch.
    delete out.slideFrom;
    delete out.consonant;
  }
  if (!playing.scoop) delete out.scoop;
  if (!playing.fall) delete out.fall;
  if (!playing.swell) delete out.swell;
  if (!playing.soft && hardness(out.consonant) === 'soft') delete out.consonant;
  if (out.vibrato !== undefined) out.vibrato *= playing.vibrato;
  return { ...note, sing: out };
}

/**
 * The singer's phrasing as a horn section plays it (the author, 19 Nov: ska's horns "slide a bit like a violin… need
 * a bit more bip"): every note tongued (a slur becomes a soft "d", a fresh note a "t"), short notes stopped dead by the
 * tongue ("bip", "toot"); the scoops and falls stay, which brass does well.
 */
export function brassy(note: Note): Note {
  const s = note.sing ?? {};
  const consonant = s.consonant ?? (s.slideFrom ? 'd' : 't');
  const short = note.duration < 0.3;
  const { slideFrom: _slur, ...rest } = s;
  return { ...note, sing: { ...rest, consonant, ...(short && !s.stop ? { stop: 't' as const } : {}) } };
}

/**
 * The bite of a horn as it speaks: the top bright for an instant, settling (the brassy edge). A high shelf to put
 * the note through, louder the harder the note is tongued.
 */
export function bite(ctx: BaseAudioContext, note: Note): BiquadFilterNode {
  const f = ctx.createBiquadFilter();
  f.type = 'highshelf';
  f.frequency.value = 2200;
  const how = hardness(note.sing?.consonant);
  const peak = how === 'hard' ? 7 : how === 'medium' ? 5 : 3;
  f.gain.setValueAtTime(peak * (0.6 + 0.6 * note.velocity), note.time);
  f.gain.setTargetAtTime(0, note.time + 0.015, 0.04);
  return f;
}

/**
 * The rasp of a bowed string or a blown pipe (an organic sound, 20 Nov): with grit, a scratch or breath of noise under
 * the whole note, a little more at its start, at the instrument's own place in the spectrum. Into `out`; nothing
 * without grit.
 */
export function rasp(ctx: BaseAudioContext, note: Note, off: number, out: AudioNode, kind: Tongue, grit: number): void {
  if (grit < 0.1 || (kind !== 'bow' && kind !== 'wind' && kind !== 'reed')) return;
  const t = note.time;
  const src = noiseSource(ctx, t, off - t + 0.1);
  src.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = kind === 'bow' ? 2600 : kind === 'wind' ? midiToHz(note.pitch) * 2.5 : 1800;
  band.Q.value = kind === 'bow' ? 0.9 : 1.6;
  const g = ctx.createGain();
  const level = (kind === 'bow' ? 0.2 : kind === 'wind' ? 0.12 : 0.1) * grit * velocityGain(note.velocity);
  g.gain.setValueAtTime(level * 2.2, t);
  g.gain.setTargetAtTime(level, t + 0.02, 0.06);
  g.gain.setTargetAtTime(0, off, 0.04);
  src.connect(band).connect(g).connect(out);
}

/**
 * A plunger mute: a brass player's hand or a plunger over the bell, opened as the note sounds, so the horn says
 * "wah" (on a "w") and closes again on a final "m" ("wah-um"). The most vocal thing brass does. Null when the note
 * doesn't ask for it.
 */
export function plunger(ctx: BaseAudioContext, note: Note, off: number): BiquadFilterNode | null {
  const s = note.sing;
  if (!s || s.slideFrom || (s.consonant !== 'w' && s.stop !== 'm')) return null;
  const t = note.time;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.Q.value = 4;
  const open = 3200;
  if (s.consonant === 'w') {
    f.frequency.setValueAtTime(450, t);
    f.frequency.setTargetAtTime(open, t + 0.02, 0.06);
  } else f.frequency.setValueAtTime(open, t);
  if (s.stop === 'm') f.frequency.setTargetAtTime(500, Math.max(t + 0.05, off - 0.12), 0.05);
  return f;
}

/**
 * A mouth: three resonances in a row (a cascade, as speech synthesisers since Klatt's have it), set to a vowel and
 * moving there from a consonant if given. In a row, each resonance lifts the harmonics near it and the ones between
 * fall away, so the vowel's shape comes out of the frequencies alone. The first formant rises with the note when it
 * is sung above it (singers open their mouths on high notes, so the note still rings). A consonant's shape is held
 * for `hold` seconds (an "n" hums before it opens) and left over `glide`; `close` moves the mouth to a final
 * consonant's shape at a time ("doom" closes on the m).
 */
export function mouth(
  ctx: BaseAudioContext,
  t: number,
  f0: number,
  vowel: Shape,
  onset: Shape | null,
  out: AudioNode,
  brightness = 0.5,
  move: { hold?: number; glide?: number; close?: { at: number; to: Shape }; straight?: boolean; place?: number } = {},
  /** The singer's size: the resonances scaled (a man's about 0.84 of a woman's; each singer a little their own). */
  size = 1,
  /** A fourth resonance, the voice's presence (the voice as a person's: see voiceSource). */
  fourth = false,
  /** The singer's formant beside the old voice's resonances (see voiceTone). */
  presence = false,
): AudioNode {
  // The sung vowels as VocalSet's singers have them, where the voice is a person's (learned: LEARNED_VOWELS); the consonants' shapes,
  // and the hum, as set by hand.
  const sex = fourth ? learnedFor(size) : null;
  const learned = (name: Shape) => (sex && name in LEARNED_VOWELS[sex] ? LEARNED_VOWELS[sex][name as keyof (typeof LEARNED_VOWELS)['f']] : null);
  const shaped = (name: Shape) => {
    const l = learned(name);
    return l ? learnedFormants(l.formants, f0, brightness, size, sex!) : formantsFor(VOWELS[name], f0, brightness, size, fourth);
  };
  const target = shaped(vowel);
  const from = onset ? shaped(onset) : target;
  const closed = move.close ? shaped(move.close.to) : null;
  const input = ctx.createGain();
  // (The resonances' own way in, apart from the ring's: see mouthWays.)
  const cascadeIn = ctx.createGain();
  input.connect(cascadeIn);
  let node: AudioNode = cascadeIn;
  target.forEach(([f, q], i) => {
    const r = ctx.createBiquadFilter();
    r.type = 'lowpass';
    r.frequency.setValueAtTime(from[i]![0], t);
    if (onset && move.straight) {
      // Held at the consonant, then opened in a straight move: the first resonance at once (the mouth opening; a slow
      // one is the wah), the second and third over `place` (their move is what tells "ba" from "da" from "ga").
      const over = i === 0 ? (move.glide ?? 0.006) : Math.max(move.glide ?? 0.006, move.place ?? 0);
      r.frequency.setValueAtTime(from[i]![0], t + (move.hold ?? 0));
      r.frequency.linearRampToValueAtTime(f, t + (move.hold ?? 0) + Math.max(0.002, over));
    } else if (onset) r.frequency.setTargetAtTime(f, t + 0.004 + (move.hold ?? 0), move.glide ?? 0.012);
    if (closed && move.close) r.frequency.setTargetAtTime(closed[i]![0], move.close.at, 0.012);
    r.Q.value = vowel === 'mm' && i > 0 ? q * 0.5 : q;
    node.connect(r);
    node = r;
  });
  // What the cascade loses above the third formant, restored a little: the air in a voice.
  const air = ctx.createBiquadFilter();
  air.type = 'highshelf';
  air.frequency.value = 3200;
  // (Less of it with a fourth resonance standing where the lift was.)
  const lift = learned(vowel);
  air.gain.value = vowel === 'mm' ? 0 : lift ? lift.air + 6 * (brightness - 0.5) : fourth ? AIR_WITH_FOURTH + 6 * brightness : 11 + 6 * brightness;
  const level = ctx.createGain();
  // Every note as loud as any other: a harmonic landing on a resonance would otherwise jump out.
  level.gain.value = 0.5 * (lift ? levelling(ctx, target, f0, false, air.gain.value) * LEARNED_LEVEL[sex!] : levelling(ctx, target, f0, vowel === 'mm'));
  node.connect(air).connect(level).connect(out);
  if (presence) {
    // Beside the cascade, as a formant synthesiser adds its upper formants in parallel (a cascade of low-passes can't let them through).
    const p = PRESENCE[learnedFor(size)];
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = p.hz * (size / p.size) * (0.94 + 0.12 * brightness);
    band.Q.value = p.q;
    const g = ctx.createGain();
    // (With the low end matched the ring stood 4-12 dB over the singers from 1.2 kHz up: brought down with it, as fitted.)
    g.gain.value = p.gain * (voiceTone.chest && learnedFor(size) === 'm' ? CHEST.ring : 1);
    const ringIn = ctx.createGain();
    input.connect(ringIn).connect(band).connect(g).connect(level);
    mouthWays.set(input, { cascade: cascadeIn, ring: ringIn });
  }
  return input;
}

/** A mouth with the ring: its two ways in, so the breath can be sent to the ring at its own level (see voiceTone.breath). */
const mouthWays = new WeakMap<AudioNode, { cascade: AudioNode; ring: AudioNode }>();

/**
 * The singer's formant (17 Dec): a band of resonance at 2.5-3 kHz that every trained voice has and the old voice's three resonances
 * cut away (measured against VocalSet's singers: 26-50 dB short above 2.4 kHz; the author: high notes "like a flute", low ones "trumpets
 * or voices echoing down a drain pipe"). Fitted to the singers by tools' model of the voice (centre, width and level, the width no
 * narrower than the voice's own resonances): the error against them over their range 10.7 to 4.7 dB (women), 14.7 to 5.1 (men).
 * Off by default (`voiceTone.presence`), tried at /lab/voice-layers.html.
 */
const PRESENCE = { f: { hz: 3047, q: 2.77, gain: 1.01, size: 1 }, m: { hz: 2606, q: 5, gain: 2.37, size: 0.84 } };
export const voiceTone = {
  presence: false,
  /**
   * The low singer's fundamental at real men's share (17 Dec, round two: the low voice still "a very even pipe-y sound… like singing over
   * a lawnmower chugging away very evenly", "a cello/trumpet cross"): measured, his fundamental carried 47% of the sound, VocalSet's men's
   * about 11%. A low shelf under his buzz.
   */
  chest: false,
  /**
   * The breath through the ring at the singers' level: with the ring the voice's breath came through at 2.5-3 kHz, 7-12 dB noisier than
   * VocalSet's singers between the harmonics ("a bit of scratchy tape"); the old voice's own was 2 dB (high) and 19 dB (low) cleaner.
   */
  breath: false,
  /**
   * The buzz's top spread through each cycle (17 Dec, round three: "clicks in the sound which don't feel connected to the voice"): the low
   * voice's sound above 2 kHz came as one tick a pulse (a held ah at 110 Hz, nearly every pulse a click, and its loudest 2 ms 12 dB or more
   * over the rest), VocalSet's men's nearly steady through the cycle (3 dB; no clicks).
   */
  smooth: false,
  /**
   * The band's grit kept off the voice (17 Dec, round four: the low voice "still not working at all on Britpop… lots of vibraphone sense
   * and trumpet hum", much better on Country). Britpop's recipe has grit 0.25 (Grunge's 0.5), and above 0.1 the whole voice went through a
   * saturator on every note: the low singer's error against VocalSet's men 4.5 dB clean, 8.4 with it, 8-23 dB too much above 1.2 kHz.
   * The singer's own rasp on pushed notes (Palette.voiceGrit) stays. On by default since 18 Dec, with the sung voice (round six was heard
   * with it); `?voice=old` turns both off.
   */
  clean: true,
  /**
   * The voice kept out of the short room (18 Dec, after round six: the new voice "better", but on Britpop "the 'singing into a bottle'
   * sound… almost like too much reverb instead of letting the voice flow away into the air"). The lead (and the backing singers) were sent
   * to a 0.45-second room, its first reflections 4 ms behind, returned through the drums' bus: squeezed by the drums' compressor and, in
   * the styles with grit (Britpop 0.25, Grunge 0.5), crunched with the drums (session.ts reads it). Round seven, 18 Dec: chosen 3 of 4
   * (Britpop, Grunge, Motown: the room "a bit more of the singing into glass feel", "really trumpet-y/horn-like"; Country with the room,
   * "Both are good"). On by default since; `?room=on` or `?voice=old` for the room again.
   */
  open: true,
  /**
   * More breath at the ends of a singer's range, to real singers' (18 Dec, rounds six and seven: the low singer's "trumpet… a little bit
   * of buzzsaw" in Britpop and Grunge, the high singer "quite flute-y" in Soul ballad, both good in the middle of their range). Measured
   * (tools/compare-voices.py, dry): the voice's harmonics over the noise between them 28 dB on Britpop's low tune, 38 on Soul ballad's
   * high one; untrained men singing that low 14-21 (17.5 at B2, rising 0.6 dB a semitone), untrained women 26.5 at any height. The
   * breath through the voice, and how unlike one cycle of the folds is the next, raised by the note's height to bring it there (AIR_EDGE,
   * fitted by the lab's ?measure=1&only=air): real voices at their ends are breathier and rougher. Off by default until heard.
   */
  air: false,
  /**
   * The singer's octave set by where the tune sits (18 Dec; see atHomeOctave): down only. Round eight: chosen in Soul ballad, the high tune
   * brought down ("A is flutely - also has squeaks. B works better"), not in Britpop, the low one raised ("I'd go for B, for the lower
   * voice"). On since.
   */
  home: true,
  /**
   * A phrase begun as a singer begins one (19 Dec; round eight, the author: "a big 'boop' sound right at the start of the phrase and that
   * immediately hears as trumpet or trombone… the first hit is like a trumpet burp"). Measured (tools/onsets.py, 109 phrase starts of
   * Vocadito's untrained singers against ours, dry): a singer starts a phrase about a semitone under (-111 cents) and glides up into it
   * over some 200 ms (-54 at 60 ms, -27 at 120); is at full level within 20 ms; a shade brighter at once (+40 Hz). Ours was on the note
   * within 40 ms, took 40-55 ms to come up, and the low singer started darker and opened (a brass player's "bwah"). With it, the sung
   * voice's first note of a phrase (after a rest of PHRASE_GAP, not already slid or scooped into) starts ONSET_UNDER cents further under,
   * rising as a singer's does, comes up in ONSET_ATTACK, and at its full effort. Round nine (19 Dec): chosen 3 of 4 (Country: "A is very
   * good"); the default since.
   */
  onset: true,
  /**
   * More air at the ends of the range, gentler (19 Dec; round eight on `air`: chosen 3 of 4 but "B has too much rasp (sounds like a sore
   * throat) and hiss and rasp in it - just too much, but clean that up and it might work", Britpop "fuzz/rattle", Soul ballad "a squeak"):
   * the breath alone, BREATHY of air's, the folds' cycles no rougher than usual (the rattle and rasp most likely theirs). Round nine:
   * chosen 1 of 4 ("bit instrumental", "in a bottle with a clipped top"): left off.
   */
  breathy: false,
  /**
   * The singer's own rasp on the notes pushed hardest (Palette.voiceGrit: Britpop, Grunge and others). Off since round nine (19 Dec, the
   * author: "what comes out strongly is that the voice should not have the rasp. The instruments can have it, but I think the voice
   * itself needs to be cleaner and more natural over the top (the constrast will be better)"; in the pairs: "too much rasp… not so even
   * d-d-d-d-d-d", "turn off the rasp of voices or make it really minimal"; Country, which has none, heard best). ?rasp=on for it.
   */
  rasp: false,
  /**
   * Consonants made in the mouth (19 Dec, LEADS 23; the author: "I also want to get to consonants… Keep going to the end"): a stop's
   * burst, a hiss into it and a closing stop go into the sung voice's mouth, coloured by its resonances where the tongue and lips are,
   * and out on an output of their own, open at the burst (the first try sent them through the note's own rise and fall, which is shut
   * then: 27-91 dB under). Levelled against the bursts beside the voice (mouthBurst). Round ten (19 Dec): 2 of 4, heard as "echo-y…
   * a bit of top hiss" where it lost (most likely the breath after a burst, no longer shut off with the note): left off.
   */
  mouth: false,
};

/**
 * How far a note is towards the edge of the singer's voice (voiceTone.air), 0-1 by its height: [MIDI note, edge], a line between. At the
 * edge the breath is EDGE_BREATH times more and each cycle EDGE_ROUGH times more unlike the last (fitted by the lab's ?measure=1&only=air
 * and tools/compare-voices.py: see voiceTone.air).
 */
// (Fitted 18 Dec. In the songs, dry, the voice's harmonics over noise: Britpop's low tune 28.1 dB at B2, Grunge's 28.3 at C3, Country's
// 30.2 at B3, Motown's 26.0 at D4, Soul ballad's 37.9 at C5; real singers', vocadito's, 17.5 for men at B2 rising 0.63 dB a semitone
// (fitted to E3; above it, carried on), 26.5 for women. Held notes across the range, the edge all the way: 7.5 dB less (low singer),
// 11 (high): so the low singer at the edge to E3 (still 3 dB cleaner than the men at B2), easing to none by A#4; the high singer from E4,
// all the way by C5.)
const AIR_EDGE: Record<'low' | 'high', [number, number][]> = {
  low: [[40, 1], [53, 1], [55, 0.88], [58, 0.66], [62, 0.42], [66, 0.2], [70, 0]],
  high: [[64, 0], [66, 0.2], [68, 0.41], [70, 0.68], [72, 1]],
};
const EDGE_BREATH = 5;
const EDGE_ROUGH = 1.5;
/** The gentler air's share of the breath air adds (voiceTone.breathy). */
const BREATHY = 0.6;
/** For the lab's fitting: an edge used in place of AIR_EDGE where 0 or more. */
export const airTrial = { edge: -1 };
function airEdge(midi: number, low: boolean): number {
  if (airTrial.edge >= 0) return airTrial.edge;
  const t = AIR_EDGE[low ? 'low' : 'high'];
  if (midi <= t[0]![0]) return t[0]![1];
  for (let i = 1; i < t.length; i++) {
    const [m1, v1] = t[i]!;
    const [m0, v0] = t[i - 1]!;
    if (midi <= m1) return v0 + ((v1 - v0) * (midi - m0)) / (m1 - m0);
  }
  return t[t.length - 1]![1];
}
/** The chest's shelf: dB, at this many times the note's frequency (fitted by the lab's tone measure to the men's share). */
const CHEST = { db: -15, at: 1.4, ring: 0.55, makeup: 1.85 };
/** The breath sent to the ring, against all of it (fitted by the lab's tone measure to the singers' harmonics-to-noise). */
const RING_BREATH = { f: 0.26, m: 0.44 };

/**
 * A vowel's resonances for a note, as [Hz, Q in dB]. The first formant rises with the note when it is sung above it
 * (singers open their mouths on high notes, so the note still rings), the second keeps clear of it, and resonances
 * are kept from towering (no more than 14 dB), which a real mouth's damping does.
 */
function formantsFor(shape: [number, number][], f0: number, brightness: number, size = 1, fourth = false): [number, number][] {
  const f1 = Math.max(shape[0]![0] * size, f0 * 1.08);
  const f2 = Math.max(shape[1]![0] * size * (0.94 + 0.12 * brightness), f1 * 1.35);
  const f3 = Math.max(shape[2]![0] * size * (0.94 + 0.12 * brightness), f2 * 1.3);
  const out = [f1, f2, f3].map((f, i) => [f, Math.min(14, 20 * Math.log10(f / (WIDTHS[i]! * (1 + f0 / 1000)))) ] as [number, number]);
  // The fourth, broad: about 3.5 kHz in a woman's mouth, a little lower in a man's, above the third.
  if (fourth) {
    const f4 = Math.max(3500 * size * (0.96 + 0.08 * brightness), f3 * 1.12);
    out.push([f4, Math.min(12, 20 * Math.log10(f4 / (220 * (1 + f0 / 1000))))]);
    // And a fifth, broader, near 4.5 kHz: a real tract's resonances go on every kilohertz or so, and without them the cascade cuts
    // everything above the third away (the voice measured 53 dB down at 3-4.5 kHz).
    const f5 = Math.max(4500 * size * (0.96 + 0.08 * brightness), f4 * 1.15);
    out.push([f5, Math.min(10, 20 * Math.log10(f5 / (320 * (1 + f0 / 1000))))]);
  }
  return out;
}

/** The learned voice brought to the hand-set one's loudness (its flatter buzz carries its energy higher; set by check:voices). */
const LEARNED_LEVEL = { f: 2.12, m: 1.95 };

/** Which of VocalSet's singers a body's mouth is learned from: a man's (the low singer's size, 0.84) or a woman's. */
const learnedFor = (size: number): 'f' | 'm' => (size < 0.92 ? 'm' : 'f');

/**
 * A learned vowel's five resonances for a note (fitted to VocalSet's singers: tools/fit-voice.py), with the same rules as the hand-set
 * ones: scaled by the body against its singers' (a woman's 1, a man's 0.84), the upper ones with the colour, the first rising with a high
 * note and each kept clear above the one below.
 */
function learnedFormants(table: readonly (readonly [number, number])[] | number[][], f0: number, brightness: number, size: number, sex: 'f' | 'm'): [number, number][] {
  const scale = size / (sex === 'm' ? 0.84 : 1);
  const lift = 0.94 + 0.12 * brightness;
  const gaps = [1.08, 1.35, 1.3, 1.12, 1.15];
  const out: [number, number][] = [];
  table.forEach(([f, q], i) => {
    const want = f! * scale * (i ? lift : 1);
    const floor = i ? out[i - 1]![0] * gaps[i]! : f0 * gaps[0]!;
    out.push([Math.max(want, floor), q!]);
  });
  return out;
}

/** The lift above the resonances where a fourth stands (dB, before brightness): see voiceSource; set by check:voices to keep the level. */
const AIR_WITH_FOURTH = 9;

const shelves = new WeakMap<BaseAudioContext, BiquadFilterNode>();
const probes = new WeakMap<BaseAudioContext, BiquadFilterNode>();

/** The gain that brings a note through these resonances to the level of the bare buzz (by its first harmonics). */
function levelling(ctx: BaseAudioContext, formants: [number, number][], f0: number, hum: boolean, air?: number): number {
  let probe = probes.get(ctx);
  if (!probe) {
    probe = ctx.createBiquadFilter();
    probe.type = 'lowpass';
    probes.set(ctx, probe);
  }
  const n = Math.max(1, Math.min(24, Math.floor(6000 / f0)));
  const freqs = new Float32Array(n);
  for (let k = 0; k < n; k++) freqs[k] = f0 * (k + 1);
  const total = new Float32Array(n).fill(1);
  const mag = new Float32Array(n);
  const phase = new Float32Array(n);
  formants.forEach(([f, q], i) => {
    probe.frequency.value = f;
    probe.Q.value = hum && i > 0 ? q * 0.5 : q;
    probe.getFrequencyResponse(freqs, mag, phase);
    for (let k = 0; k < n; k++) total[k]! *= mag[k]!;
  });
  // (The learned voice's lift above its resonances counted too: on the highest notes, above its singers', the few harmonics there are sit
  // under it, and the top of the range stood 4 dB out, 16 Dec.)
  if (air !== undefined) {
    let shelf = shelves.get(ctx);
    if (!shelf) {
      shelf = ctx.createBiquadFilter();
      shelf.type = 'highshelf';
      shelf.frequency.value = 3200;
      shelves.set(ctx, shelf);
    }
    shelf.gain.value = air;
    shelf.getFrequencyResponse(freqs, mag, phase);
    for (let k = 0; k < n; k++) total[k]! *= mag[k]!;
  }
  let bare = 0;
  let shaped = 0;
  for (let k = 0; k < n; k++) {
    const a = 1 / (k + 1);
    bare += a * a;
    shaped += (a * total[k]!) ** 2;
  }
  return Math.sqrt(bare / Math.max(1e-9, shaped));
}

/**
 * The voice as a person's (16 Dec, the author: the lead voice "still the weakest part of the sound"; "Let's do the voice itself"). Four
 * things a real voice does that the buzz through three resonances didn't: the breath carried by each pulse of the vocal folds (in the
 * voice, not a hiss beside it); the brightness moving with the note (softer as it starts, blooming as it opens, relaxing as it lets go);
 * the small quick unevenness of pitch and level every voice has (jitter and shimmer), on every note, not only the held ones; and a
 * fourth resonance near 3.5 kHz, the presence of a voice, where a fixed lift stood in for it; and (LEADS 18) its vowels and buzz fitted
 * to VocalSet's singers. Off by default since 16 Dec (the author, on hearing it in sets: the low voice "very synthesized and not nice", the
 * high "too much breaths in it instead of holding a note… much too much clipping/clicking", "more like a saxophone than a voice… We had it
 * better before"): `human: true` (`?voice=new`) for it.
 */
export const voiceSource = {
  human: false,
  /**
   * The sung voice, made anew (LEADS 22, 17 Dec; the author: "I'd like to build a new voice sound… based on what we've learnt"): the
   * folds' pulses one cycle at a time through six narrow resonances and the nose (sung.worklet.ts), brighter as it is sung harder. Off
   * by default until heard; the default since 18 Dec (round six, the author: "The new voice is better… implement that as the default so i
   * can get used to listening to it"), `?voice=old` for the voice before it. Where the worklet can't load, the old voice sings.
   */
  next: true,
  /**
   * The backing singers and the choir on the sung voice too (on with it, 18 Dec; off: only the lead sings it, the rest the voice before).
   */
  backing: true,
};

/**
 * Layers over the old voice, each on its own (16 Dec, the author: "a mid-point closer to the old vocal style which was OK, but with an
 * overlay of natural voice type sounds to bring out a more organic feel"; tried at /lab/voice-layers.html). Placed by the breath, never on
 * every note alike: a singer holds notes clean, and "adds breaths and tremors as the breath gives out". All off: the voice as it is. The
 * lead singer only (not the backing singers, the choir or the produced double).
 *   inhale:  a breath taken in the gap before a phrase (most phrases; bigger with more time and before a loud note).
 *   tire:    as a phrase runs on past two seconds without a breath, its long notes carry more air and waver a little.
 *   stops:   breath-stops, not clicks: the t, k, p (and b, d, g) bursts and the tongue's ticks softer, the note let go less abruptly.
 *   release: a long note lets go on a breath.
 */
export const voiceLayers = { inhale: false, tire: false, stops: false, release: false };
/** The sung voice's effort: how much softer a note starts, how much harder a held note swells, how much it eases as it is let go. */
const SUNG_ONSET = 0.15;
const SUNG_SWELL = 0.15;
const SUNG_LETGO = 0.6;
/** Harder (louder and brighter) as the tune goes up: this much effort an octave above the middle of the singer's easy range. */
const SUNG_RISE = 0.15;
/** How much breathier the sung voice is as a note dies. */
const SUNG_LETGO_AIR = 2.5;
/**
 * The sung voice's vowels at their own loudness (dB against an "ah"), as a voice's are: the open vowels loudest, the closed ones and the
 * hum quieter (speech's intrinsic intensities, about). The old voice levels them all alike.
 */
const SUNG_VOWEL_DB: Partial<Record<string, number>> = { ah: 0, eh: -1, oh: -1.5, ee: -3, oo: -4, mm: -6, ae: -0.5, aw: -0.5, uh: -1, ih: -2, er: -2, uu: -3 };
/** How much the effort eases as a note's level settles after its attack (the level falls by an eighth). */
const SUNG_SETTLE = 0.06;
/** How long the mouth takes to glide from one vowel to the next with no consonant between (s). */
const SUNG_GLIDE = 0.07;
/** A slot of a singer's sung voice (see Voice.slots): its worklet, the note's level, the rasp where it has one, and the note's rise and fall. */
interface Slot {
  s: Sung;
  /** The mouth's air on its own way out (voiceTone.mouth), at the note's level. */
  air: GainNode | null;
  shape: GainNode;
  amp: GainNode;
  rasp: { pre: GainNode; post: GainNode } | null;
  /** Until when it's taken; when its note stops sounding. */
  busy: number;
  end: number;
}
/** For the lab's check: every note on its own node of the sung voice, as before 18 Dec (the slots should sound the same). */
export const slotTrial = { own: false };
/** The rasp's strongest drive (grit at its most, 0.35): a slot's curve, the note's own drive set by the gains before and after it. */
const RASP_MOST = 2 + 6 * 0.35;
/** How long after a note's end what it does to the pitch goes on (sing()'s bends and vibrato: off + 0.8): its slot is free after. */
const SING_TAIL = 0.8;
/** The sung voice's breath against the old voice's (the worklet's noise beside its pulse: set by the measure against real singers). */
const SUNG_BREATH = 1;
/** Air through the sung voice's mouth (its breath, a consonant's): its level out of the resonances, against the old voice's. */
const SUNG_AIR = 0.5;
/**
 * A consonant's burst into the mouth (voiceTone.mouth) against beside it: `into` set by the voices lab's measure, so the bursts come out
 * level on the whole; `beside` 1 (both 0 in the lab only, to hear a note without its burst).
 */
// (Measured 19 Dec, the low singer: at 1 every burst 20.2-23.0 dB under beside it, on the whole 21.5.)
export const mouthBurst = { into: 11.9, beside: 1 };
/** How long before a note its mouth's air is set (s): a hiss or a burst comes before the note (an "s" 0.12). */
const AIR_AHEAD = 0.15;
/** A rest at least this long (s) is a breath: a new phrase. */
const PHRASE_GAP = 0.3;
/** A phrase's first note (voiceTone.onset): how far further under it starts (cents), how fast it rises (s, a time constant), its attack (s). */
const ONSET_UNDER = 70;
const ONSET_RISE = 0.085;
const ONSET_ATTACK = 0.012;
/** The inhale's level (the lab's measure, 17 Dec: its loudest 50 ms about 15-25 dB under the voice's typical; at 0.5 it had been level with it). */
const INHALE = 0.07;
/** The release's breath against the note's. */
const RELEASE = 0.2;
/** Tiring: from this long into a phrase (s), fully over this much more. */
const TIRE_FROM = 2;
const TIRE_OVER = 3;
/** Tiring's air (times the voice's steady breath), its waver in pitch (gain on 8 Hz noise: about 4 cents rms at most) and level (about 0.4 dB rms). */
const TIRE_AIR = 2.5;
const TIRE_PITCH = 350;
const TIRE_SHAKE = 5;
/** The consonants that burst (the soft stops ease them). */
const STOPPED = new Set(['p', 't', 'k', 'b', 'd', 'g']);
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
/** A number 0-1 fixed by a time and a pitch (the same every render). */
const fixedRoll = (t: number, k: number) => (Math.abs(Math.sin(t * 78.233 + k * 12.9898)) * 43758.5453) % 1;
/** Jitter: the filtered noise's gain onto the pitch, in cents (about 4 cents rms; measured by check:voices). */
const JITTER = 150;
/** Shimmer: onto the level, as a share of it (about 0.3 dB rms). */
const SHIMMER = 1.3;

const throats = new WeakMap<BaseAudioContext, { soft: PeriodicWave; full: PeriodicWave }>();
const learnedThroats = new WeakMap<BaseAudioContext, Map<string, { soft: PeriodicWave; full: PeriodicWave }>>();
const spreadThroats = new WeakMap<BaseAudioContext, Map<number, { soft: PeriodicWave; full: PeriodicWave }>>();

/**
 * The old buzz with its upper harmonics' timing spread through the cycle (voiceTone.smooth): each harmonic as strong as before, those from
 * the `from`th up started at their own fixed phase, as a throat and mouth smear them, so the top no longer arrives as one tick a pulse.
 * Brought to the old wave's peak scale, so its level is the same.
 */
function spreadThroat(ctx: BaseAudioContext, from: number): { soft: PeriodicWave; full: PeriodicWave } {
  let m = spreadThroats.get(ctx);
  if (!m) spreadThroats.set(ctx, (m = new Map()));
  let w = m.get(from);
  if (!w) {
    const wave = (tilt: number) => {
      const n = 48;
      const amp = Array.from({ length: n }, (_, k) => (k ? 1 / k ** tilt : 0));
      // The old wave's peak, as a periodic wave is normalised: this one is scaled by the same.
      let peak = 0;
      for (let i = 0; i < 1024; i++) {
        let v = 0;
        for (let k = 1; k < n; k++) v += amp[k]! * Math.sin((2 * Math.PI * k * i) / 1024);
        peak = Math.max(peak, Math.abs(v));
      }
      const real = new Float32Array(n);
      const imag = new Float32Array(n);
      for (let k = 1; k < n; k++) {
        // (Fixed phases, the same every time; brought in over three harmonics.)
        const spread = Math.max(0, Math.min(1, (k - from + 1) / 3));
        const phase = spread * 2 * Math.PI * ((Math.sin(k * 12.9898) * 43758.5453) % 1);
        real[k] = (amp[k]! / peak) * Math.sin(phase);
        imag[k] = (amp[k]! / peak) * Math.cos(phase);
      }
      return ctx.createPeriodicWave(real, imag, { disableNormalization: true });
    };
    w = { soft: wave(1.7), full: wave(1.05) };
    m.set(from, w);
  }
  return w;
}

/**
 * The throat's buzz: harmonics falling away, steeper when sung softly (a soft voice is nearly a pure tone; a full one
 * is rich). Built once per context.
 */
/**
 * A wave falling as 1/k^tilt, normalised to its peak as a periodic wave is: its rms. (The learned buzz's full wave is much flatter than
 * its soft one, so at the same peak it carries 7.7 dB less: a singer pushing harder got quieter, Euro pop's lead 7 dB under the band, 16 Dec.)
 */
function waveRms(tilt: number): number {
  const n = 1024;
  let peak = 0;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const t = (2 * Math.PI * i) / n;
    let v = 0;
    for (let k = 1; k < 48; k++) v += Math.sin(k * t) / k ** tilt;
    peak = Math.max(peak, Math.abs(v));
    sum += v * v;
  }
  return Math.sqrt(sum / n) / peak;
}

/** How much the learned full wave is raised so soft and full stand as the hand-set pair do (their rms 2.4 dB apart). */
const balances = new Map<string, number>();
export function fullBalance(tilts: { soft: number; full: number }): number {
  const key = `${tilts.soft}/${tilts.full}`;
  let b = balances.get(key);
  if (b === undefined) {
    b = (waveRms(tilts.soft) / waveRms(tilts.full)) * (waveRms(1.05) / waveRms(1.7));
    balances.set(key, b);
  }
  return b;
}

function throat(ctx: BaseAudioContext, tilts?: { soft: number; full: number }): { soft: PeriodicWave; full: PeriodicWave } {
  if (tilts) {
    // The buzz's fall learned from VocalSet's singers (a person's voice), kept for each context and pair.
    const key = `${tilts.soft}/${tilts.full}`;
    let m = learnedThroats.get(ctx);
    if (!m) learnedThroats.set(ctx, (m = new Map()));
    let w = m.get(key);
    if (!w) {
      const wave = (tilt: number) => {
        const n = 48;
        const real = new Float32Array(n);
        const imag = new Float32Array(n);
        for (let k = 1; k < n; k++) imag[k] = 1 / k ** tilt;
        return ctx.createPeriodicWave(real, imag);
      };
      w = { soft: wave(tilts.soft), full: wave(tilts.full) };
      m.set(key, w);
    }
    return w;
  }
  let t = throats.get(ctx);
  if (!t) {
    const wave = (tilt: number) => {
      const n = 48;
      const real = new Float32Array(n);
      const imag = new Float32Array(n);
      for (let k = 1; k < n; k++) imag[k] = 1 / k ** tilt;
      return ctx.createPeriodicWave(real, imag);
    };
    t = { soft: wave(1.7), full: wave(1.05) };
    throats.set(ctx, t);
  }
  return t;
}

// ---- The singers -------------------------------------------------------------------------------------------------

/**
 * Who is singing (24 Nov, the author: the voice "is always in a higher register… with Reggae it is too high", and a
 * male voice "to balance the female one"). A body is the size of the mouth and throat (the formants scaled: a man's
 * sit about 16% under a woman's), how much breath comes through, how wide the vibrato runs, and where the tune is
 * put (the high singer where it is written, middle C up; the low singer an octave down, a tenor's range).
 */
export interface Body {
  size: number;
  breath: number;
  vibrato: number;
  /** Semitones the tune is moved for this singer. */
  shift: number;
  /** Where the voice is easy (sounding MIDI notes): above it the singer strains, under it the voice thins. */
  easy: [number, number];
  /** How trained the singer is, 0 (a pop or rock singer finding each note) to 1 (a chorister, dead on). */
  trained: number;
  /** The singer's formant, dB (an operatic voice's ring). */
  ring?: number;
}
export type Singer = 'high' | 'low';
export const BODIES: Record<Singer, Body> = {
  // A pop alto's easy range, G3 to C5; a tenor's, G2 to C4 (belting above, to E5 and E4, is a strain).
  high: { size: 1, breath: 1, vibrato: 1, shift: 0, easy: [55, 72], trained: 0.3 },
  // A man's voice: bigger, with more chest and less air in it, the vibrato a little narrower.
  low: { size: 0.84, breath: 0.6, vibrato: 0.85, shift: -12, easy: [43, 60], trained: 0.3 },
};
/** A body varied a little for one of several singers (no two people are the same size). */
/** The same singer, trained (a chorister's or a soloist's pitch). */
export const trainedAs = (b: Body, trained: number): Body => ({ ...b, trained });

/** The operatic singers' easy ranges: a soprano's C4 to A5, a tenor's an octave and a little under. */
const OPERA_EASY: Record<Singer, [number, number]> = { high: [60, 81], low: [47, 69] };

/**
 * A singer along the lead's range (24 Nov, the author: a slider "from 'pop' to 'opera/instrumental'"): towards pop, a
 * smaller easy range, breathier, a light vibrato and a pitch that is found; towards opera, a wide easy range, trained,
 * a full vibrato and the singer's formant (the ring near 2.9 kHz that carries over an orchestra).
 */
export function singerFor(singer: Singer, range: number): Body {
  const b = BODIES[singer];
  const r = Math.max(0, Math.min(1, range));
  const mix = (i: 0 | 1) => b.easy[i] + (OPERA_EASY[singer][i] - b.easy[i]) * r;
  return { ...b, easy: [mix(0), mix(1)], trained: 0.1 + 0.8 * r, vibrato: b.vibrato * (0.7 + 0.7 * r), breath: b.breath * (1.25 - 0.5 * r), ring: 9 * Math.max(0, 2 * r - 1) };
}

/**
 * A singer at home in a tune as it is written: their easy range widened to it, so a voice chosen in the middle of a
 * piece written for something else sings it in their own register without straining. (They had been moved an octave
 * where that was easier, 24 Nov: the high singer, put down one, sounded like the low.)
 */
export function atHome(b: Body, pitches: number[]): Body {
  if (!pitches.length) return b;
  return { ...b, easy: [Math.min(b.easy[0], Math.min(...pitches) + b.shift), Math.max(b.easy[1], Math.max(...pitches) + b.shift - 2)] };
}
/**
 * The singer's octave set by where the tune sits (voiceTone.home, 18 Dec): the tune's middle note (its median) brought within six
 * semitones of the singer's own middle, by whole octaves (the low singer's G3, the high singer's E4: where Country's and Motown's tunes
 * sat, heard as good; Britpop's verse sat at B2, Soul ballad's tune at C5, heard as a trumpet and a flute). Down only, never up (round
 * eight: Soul ballad brought down chosen, Britpop raised not). Then at home in it as before.
 * Not for the pair (an octave apart: moving one would break it).
 */
export function atHomeOctave(b: Body, pitches: number[], low: boolean): Body {
  if (!voiceTone.home || !pitches.length) return atHome(b, pitches);
  const sorted = [...pitches].sort((x, y) => x - y);
  const middle = sorted[Math.floor(sorted.length / 2)]! + b.shift;
  const target = low ? HOME.low : HOME.high;
  // (Down only: a tune sitting low is left where it is, round eight's answer for Britpop.)
  const by = Math.min(0, 12 * Math.round((target - middle) / 12));
  return atHome({ ...b, shift: b.shift + by }, pitches);
}
/** The singers' own middles (MIDI): G3 and E4. */
const HOME = { low: 55, high: 64 };
export function varied(b: Body, by: number): Body {
  return { ...b, size: b.size * (1 + by), breath: b.breath * (1 - 2 * by), vibrato: b.vibrato * (1 + 3 * by) };
}

// ---- The voice ---------------------------------------------------------------------------------------------------

/**
 * A wordless voice singing the tune: ooh, aah, mm, la, doo. A buzz through a mouth, with breath in it, a scoop or a
 * slide into notes and a vibrato that grows on held ones (the composer's inflections; the colour picks the vowel when
 * the composer hasn't).
 */
export class Voice implements Instrument {
  readonly output: GainNode;

  /** Every note's sound, before the voice's own ring. */
  private readonly sound: GainNode;

  /** The note before (its level, when it started and ends): a stop or a hiss after it shuts it early. */
  private last: { amp: GainNode; start: number; off: number } | null = null;

  /** The vowel the note before settled on (the sung voice glides on from it). */
  private lastVowel: string | null = null;

  /** When the singer last took a breath: the phrase's start (see voiceLayers). */
  private breathAt = 0;

  /**
   * The singer's sung voices (voiceSource.next), each taken for a note and free again once everything that note does has ended (its tail,
   * its bends): a few a singer, not one a note (18 Dec: a Britpop's lead alone was 220 worklets; Firefox's cost is in how many there are and
   * how long they exist). Each note starts its node afresh, so the sound is as one node a note's. Its level and its rise and fall follow it.
   */
  private readonly slots: Slot[] = [];

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly colour: Colour = neutralColour(),
    /** Its breath through the mouth (Lite leaves it out for the backing singers: a noise and two filters a note). */
    private readonly breathes = true,
    /** Who sings: the high (female) singer, unless asked. The body's shift is carried out here. */
    private readonly body: Body = BODIES.high,
    /** A rasp of the singer's own, on the notes they push (the style's: see Palette.voiceGrit). */
    private readonly rough = 0,
    /** The lead singer: the one voiceLayers are for. */
    private readonly lead = false,
  ) {
    this.output = ctx.createGain();
    // Matched to the soft pluck's loudness (voices lab, 19 Nov).
    this.sound = ctx.createGain();
    this.output.gain.value = 0.46;
    if (body.ring) {
      const ring = ctx.createBiquadFilter();
      ring.type = 'peaking';
      ring.frequency.value = 2900 * Math.sqrt(body.size);
      ring.Q.value = 2;
      ring.gain.value = body.ring;
      this.sound.connect(ring).connect(this.output);
    } else this.sound.connect(this.output);
  }

  play(note: Note): void {
    const ctx = this.ctx;
    const { time: t, velocity, detune = 0 } = note;
    const pitch = note.pitch + this.body.shift;
    const vr = variation(note);
    const f0 = midiToHz(pitch);
    const off = t + note.duration * (1 + 0.1 * vr.decay);
    const end = off + 0.5;
    const v = velocityGain(velocity);
    const sung = note.sing;
    const { vowel, art } = syllable(sung, this.colour);
    const slide = !!sung?.slideFrom;
    // A word's consonant is said even on a slur: the pitch glides while the mouth says it.
    const said = !slide || !!sung?.text;
    const consonant = said ? sung?.consonant : undefined;
    const how = hardness(consonant);
    const stop = sung?.stop;
    // A stopped note ends where the tongue or lips close; the voice is cut there. A hum ("m", "n") closes the mouth
    // and sings on a moment; an "s" lets the vowel go into a hiss.
    const shut = stopsDead(stop) ? off - 0.01 : null;
    const hum = stop === 'm' || stop === 'n';
    // A sounding consonant (the hum of "n", "m", an "l", a "v", a voiced stop's low hum) is sung ahead of the beat,
    // so the vowel lands on it.
    const sayIt = said && art ? art : null;
    const onset = sayIt?.shape ?? null;
    const ahead = sayIt?.ahead ?? 0;
    const t0 = Math.max(0, t - ahead);
    // A new phrase after a rest long enough to breathe (see voiceLayers).
    const layered = this.lead && !sung?.ghost;
    const rest = this.last ? t0 - this.last.off : Infinity;
    if (rest >= PHRASE_GAP) this.breathAt = t0;
    // (A phrase's first note, begun as a singer begins one: voiceTone.onset, the sung voice only.)
    const begins = voiceTone.onset && rest >= PHRASE_GAP && !sung?.slideFrom && !sung?.scoop && !sung?.ghost;
    const soft = layered && voiceLayers.stops;
    if (layered && voiceLayers.inhale && rest >= 0.35 && fixedRoll(t, pitch) < 0.75) this.inhale(Math.min(rest, 2), t0, velocity);

    // With grit (the earth: a shouted pub chorus, 20 Nov), the voice is pushed into a rasp before its mouth, at much
    // the same level.
    // (Held under 0.35, 24 Nov: in metal, grit 0.7, the author heard "a bit too much overdrive" on the voice; a
    // singer pushes, but the guitars are the ones through the amp.)
    // (And a singer's own, whatever the band's amps do: on the notes pushed hardest, the chorus's and the line's high
    // points, never the quiet ones: 25 Nov, the author on grunge's low voice, "pretty cool".)
    const pushed = voiceTone.rasp ? this.rough * Math.max(0, Math.min(1, (velocity - 0.7) / 0.2)) * (sung?.ghost ? 0 : 1) : 0;
    // (Clean: the band's grit leaves the voice alone; only the singer's own rasp, on the notes pushed: see voiceTone.clean.)
    const banded = voiceTone.clean ? 0 : (this.colour.grit ?? 0);
    const grit = Math.min(0.35, Math.max(banded, pushed));
    // The sung voice (voiceSource.next, LEADS 22): the folds' pulses and the resonances in one worklet node: one of the singer's few
    // (slots), or the note's own where the rasp comes between it and the note's rise and fall.
    const sings = voiceSource.next && !voiceSource.human && this.breathes && (this.lead || voiceSource.backing) && canSing(ctx);
    const seed = Math.round(t * 1000) * 7919 + pitch * 131 + 1;
    const rasped = grit > 0.1;
    const slot = sings && !slotTrial.own && (!rasped || pushed > banded) ? this.slotFor(t0, end, off + SING_TAIL, rasped) : null;
    if (slot) sungNote(slot.s, seed, t0, end);
    const sungVoice = slot ? slot.s : sings ? sungNode(ctx, seed, t0, end, voiceTone.mouth) : null;
    // (The mouth's air on its own way out, voiceTone.mouth: the slot's, or this note's own node's.)
    const airOut = slot ? slot.air : sungVoice && voiceTone.mouth ? ctx.createGain() : null;
    if (airOut && !slot && sungVoice) sungVoice.node.connect(airOut, 1).connect(this.output);
    const amp = slot ? slot.amp : ctx.createGain();
    const mouthOut = ctx.createGain();
    // How hard the note is sung (the old voice's soft and full voices crossfaded by it; the sung voice's pulse shaped by it).
    const full = sung?.ghost ? 0 : Math.max(0, Math.min(1, 0.25 + 0.6 * velocity + 0.3 * (this.colour.bright - 0.5)));
    if (sungVoice) {
      // (No consonant between: the mouth glides on from the vowel before, as a singer's does through a slur or a run.)
      const glided = !onset && this.lastVowel && this.last && t0 - this.last.off < 0.15 && this.lastVowel !== (sung?.shade ?? vowel) ? this.lastVowel : null;
      const formants = moveMouth(sungVoice, t0, f0, sung?.shade ?? vowel, onset ?? glided, this.body.size, this.colour.bright, {
        ...(sung?.glide ? { toward: { at: t + Math.max(0.06, 0.55 * (off - t)), to: sung.glide } } : {}),
        hold: t - t0,
        glide: glided ? SUNG_GLIDE : (sayIt?.release ?? 0.01),
        ...(glided ? { place: SUNG_GLIDE } : {}),
        place: consonant === 'w' ? 0.06 : consonant === 'r' ? 0.015 : 0.04,
        ...(stop ? { close: { at: hum ? off - 0.06 : off - 0.025, to: CLOSE[stop] } } : {}),
      });
      const fill = 0.5 * sungLevel(formants, f0, ctx.sampleRate) * 10 ** ((SUNG_VOWEL_DB[sung?.shade ?? vowel] ?? SUNG_VOWEL_DB[vowel] ?? 0) / 20);
      // (The air through the same resonances at its own level: see noiseGain.)
      // (With the consonants in the mouth, voiceTone.mouth, from a little before the note: a t's burst and an s come before it.)
      const airFrom = airOut ? Math.max(0, t0 - AIR_AHEAD) : t0;
      sungVoice.p('noise').setValueAtTime(SUNG_AIR / (noiseGain(formants, ctx.sampleRate) * fill), airFrom);
      airOut?.gain.setValueAtTime(fill, airFrom);
      if (slot) {
        // (The note's level, and its swell (swellNode's): on the slot's way out, or after the rasp where it has one. The rasp's own drive
        // set by its gains, as `grit` below would: tanh(x d) / tanh(d) is the slot's curve, tanh at RASP_MOST, fed x d / RASP_MOST.)
        slot.shape.gain.setValueAtTime(fill, t0);
        const d = 2 + 6 * grit;
        const g = slot.rasp ? slot.rasp.post.gain : slot.shape.gain;
        const level = slot.rasp ? (0.42 / (1 + 0.8 * grit)) * 0.83 * (Math.tanh(RASP_MOST) / Math.tanh(d)) : fill;
        if (slot.rasp) {
          slot.rasp.pre.gain.setValueAtTime((3 + 6 * grit) * (d / RASP_MOST), t0);
          g.setValueAtTime(level, t0);
        }
        const swell = sung?.swell;
        if (swell) {
          g.setValueAtTime(level * (1 - 0.5 * swell), t);
          g.linearRampToValueAtTime(level, t + Math.max(0.05, (off - t) * 0.85));
        }
      } else {
        const g = ctx.createGain();
        g.gain.value = fill;
        sungVoice.node.connect(g).connect(mouthOut);
      }
    }
    const mouthIn = sungVoice ? sungVoice.node : mouth(ctx, t0, f0, vowel, onset, mouthOut, this.colour.bright, {
      hold: t - t0,
      glide: sayIt?.release ?? 0.01,
      straight: true,
      place: consonant === 'w' ? 0.06 : consonant === 'r' ? 0.015 : 0.04,
      ...(stop ? { close: { at: hum ? off - 0.06 : off - 0.025, to: CLOSE[stop] } } : {}),
    }, this.body.size, voiceSource.human, voiceTone.presence && !voiceSource.human);
    // (The rasp: see `grit`, above.)
    const into: AudioNode = mouthIn;
    // (After the mouth, as a voice shouted hard into a microphone: the rasp's harmonics aren't filtered away.)
    let voiced: AudioNode = mouthOut;
    if (grit > 0.1 && !slot) {
      const pre = ctx.createGain();
      pre.gain.value = 3 + 6 * grit;
      const rasp = ctx.createWaveShaper();
      rasp.curve = saturationCurve(2 + 6 * grit);
      rasp.oversample = '2x';
      const post = ctx.createGain();
      // (The singer's own, a dB and a half louder than the clean voice it comes and goes in, is set level with it.)
      post.gain.value = (0.42 / (1 + 0.8 * grit)) * (pushed > banded ? 0.83 : 1);
      mouthOut.connect(pre).connect(rasp).connect(post);
      voiced = post;
      if (pushed > banded) {
        // (The singer's own is in the throat, not the amp: its fizz taken off the top, 25 Nov. The rasp lifts what is
        // quiet most, so the breath and the consonants came out as "pschtt" and "shhh".)
        for (const q of [0.54, 1.3]) {
          const top = ctx.createBiquadFilter();
          top.type = 'lowpass';
          top.frequency.value = 3600;
          top.Q.value = 20 * Math.log10(q);
          voiced.connect(top);
          voiced = top;
        }
      }
    }
    // Soft and full voices: crossfaded by how hard the note is sung and how bright the music is (`full`, above). Ghost notes are
    // half said: soft.
    const human = voiceSource.human;
    const tilts = human ? LEARNED_TILTS[learnedFor(this.body.size)] : undefined;
    // (Smooth: the harmonics above about 1.5 kHz spread through the cycle; in steps, so a few waves serve every note.)
    const waves = !tilts && voiceTone.smooth ? spreadThroat(ctx, Math.max(2, Math.min(24, Math.round(1500 / f0)))) : throat(ctx, tilts);
    const balance = tilts ? fullBalance(tilts) : 1;
    const oscs: OscillatorNode[] = [];
    // The note's brightness moving (the voice as a person's): a shelf over the buzz, a few dB down as the note starts, open by about
    // a tenth of a second, brighter as a held note swells, relaxing as it lets go.
    const source = ctx.createGain();
    if (human && !sung?.ghost) {
      const tilt = ctx.createBiquadFilter();
      tilt.type = 'highshelf';
      tilt.frequency.value = 1500;
      tilt.gain.setValueAtTime(-8, t0);
      tilt.gain.setTargetAtTime(0, t, 0.07);
      const held = off - t;
      if (held > 0.5) tilt.gain.setTargetAtTime(sung?.swell ? 2.5 : 1, t + 0.15, held / 2);
      tilt.gain.setTargetAtTime(-4, Math.max(t + 0.1, off - 0.04), 0.04);
      source.connect(tilt).connect(into);
    } else if (voiceTone.chest && learnedFor(this.body.size) === 'm') {
      const shelf = ctx.createBiquadFilter();
      shelf.type = 'lowshelf';
      shelf.frequency.value = f0 * CHEST.at;
      shelf.gain.value = CHEST.db;
      // (As loud as before: without the boom a held note measured 5.3 LU quieter.)
      const makeup = ctx.createGain();
      makeup.gain.value = CHEST.makeup;
      source.connect(shelf).connect(makeup).connect(into);
    } else source.connect(into);
    if (sungVoice) this.shapeSung(sungVoice, note, t0, t, off, f0, detune + 7 * vr.tone, sung?.ghost ? 0.3 : Math.max(0, Math.min(1, 0.1 + 0.9 * velocity + 0.3 * (this.colour.bright - 0.5) + SUNG_RISE * ((pitch - (this.body.easy[0] + this.body.easy[1]) / 2) / 12))), !!sayIt?.breath, sung, said, consonant, hum, begins);
    for (const [wave, level] of [[waves.soft, 1 - full], [waves.full, full * balance]] as const) {
      if (level < 0.02 || sungVoice) continue;
      const osc = ctx.createOscillator();
      osc.setPeriodicWave(wave);
      osc.frequency.value = f0;
      // No voice holds a pitch exactly: a few cents off, drifting with the order map.
      osc.detune.value = detune + 7 * vr.tone;
      const g = ctx.createGain();
      if (sayIt?.breath) {
        // After a p, t or k the buzz waits for the beat; the breath sounds first.
        g.gain.setValueAtTime(0, t0);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(level, t + 0.004);
      } else g.gain.value = level;
      osc.connect(g).connect(source);
      oscs.push(osc);
    }
    // Everything that follows the note's pitch (the buzz, and the breath's pulse below).
    const pitched: AudioParam[] = sungVoice ? [sungVoice.p('detune')] : oscs.map((o) => o.detune);
    const extra: OscillatorNode[] = [];
    // Breath: air through the same mouth, more of it in soft notes, and a little puff where a phrase begins (a big
    // one on an "h").
    if (this.breathes && !sungVoice) {
      const breath = noiseSource(ctx, t0, end - t0);
      breath.loop = true;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 900;
      const air = ctx.createGain();
      // More breath in the air (a wide, ethereal space), as singers sing airier there.
      const airLevel = this.body.breath * (0.05 + 0.08 * (1 - velocity) + 0.04 * this.colour.warmth + 0.06 * Math.max(0, (this.colour.space ?? 0.5) - 0.5));
      air.gain.setValueAtTime(!said ? airLevel : airLevel * (consonant === 'h' ? 6 : 3), t);
      air.gain.setTargetAtTime(airLevel, t + 0.02, 0.05);
      if (human) {
        // Carried by the folds' pulses: the air comes through as they open, so it beats with the note and sits in the voice. (At the
        // steady hiss's power: a third always, the rest pulsed.)
        const pulse = ctx.createGain();
        pulse.gain.value = 0.3 * 1.7;
        const folds = ctx.createOscillator();
        folds.frequency.value = f0;
        folds.detune.value = detune + 7 * vr.tone;
        const depth = ctx.createGain();
        depth.gain.value = 0.7 * 1.7;
        folds.connect(depth).connect(pulse.gain);
        breath.connect(hp).connect(air).connect(pulse).connect(into);
        pitched.push(folds.detune);
        extra.push(folds);
      } else {
        breath.connect(hp).connect(air);
        const ways = voiceTone.breath ? mouthWays.get(into) : undefined;
        if (ways) {
          air.connect(ways.cascade);
          const some = ctx.createGain();
          // (The chest's make-up lifts the buzz, not the breath: the breath lifted with it.)
          const sex = learnedFor(this.body.size);
          some.gain.value = RING_BREATH[sex] * (voiceTone.chest && sex === 'm' ? CHEST.makeup : 1);
          air.connect(some).connect(ways.ring);
        } else air.connect(into);
      }
    }
    // The consonants' noise: clicks, pops and hisses around the vowel, brighter with the colour.
    const v0 = 0.5 * v;
    // Crisper after the author's listen (19 Nov: "a bit more crispness").
    const crisp = 0.32 * v0 * (0.8 + 0.4 * this.colour.bright);
    // As loud as a singer's (22 Nov: they were buried 20 dB under the vowel; an "s" sits 6–10 dB under it, a "t"
    // cracks): the voice's consonants well above the instruments' tonguing, which shares the bursts.
    // The stops' bursts are small (they were a typewriter's click, 22 Nov); a "t" is mostly its breath, below.
    // (The hisses 5 dB down, 24 Nov: with Latin sung the author heard "a bit of hiss" through the music, the many s's
    // and their echoes.)
    // (The hisses 4 dB up in the learned voice, 16 Dec: its vowels carry far more above 3 kHz, where an "s" sits, and had swallowed it.)
    const said_ = (consonant ? crisp * (HISSES.has(consonant) ? 1.66 * (human ? 1.6 : 1) : sayIt?.breath ? 1.2 : 1.6) : 0) * (soft && consonant && STOPPED.has(consonant) ? 0.5 : 1);
    const burstAt = sayIt?.breath ? t - sayIt.breath : t;
    // (Into the mouth, voiceTone.mouth, at MOUTH_BURST: its resonances colour it as the tongue and lips are placed.)
    const burstsTo: AudioNode = airOut && sungVoice ? sungVoice.node : this.output;
    const burstGain = airOut ? mouthBurst.into : mouthBurst.beside;
    if (consonant) consonantNoise(ctx, burstsTo, consonant, burstAt, said_ * burstGain);
    if (sayIt?.breath) {
      // The breath after the burst, through the mouth in the consonant's shape (in the sound, not beside it): loud at
      // the burst, falling away as the voice comes in.
      const air = noiseSource(ctx, burstAt, sayIt.breath + 0.02);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 700;
      const g = ctx.createGain();
      // (Eased by a decibel or two, 25 Nov: "a bit harsh".)
      // (Out of the mouth's own way, voiceTone.mouth, at the note's level, as the note's rise and fall had set it when open.)
      const peak = 1.8 * v0 * (0.8 + 0.4 * this.colour.bright) * (airOut ? v0 : 1);
      g.gain.setValueAtTime(peak, burstAt);
      g.gain.linearRampToValueAtTime(peak * 0.35, t);
      g.gain.linearRampToValueAtTime(0, t + 0.015);
      air.connect(hp).connect(g).connect(into);
    }
    // The release's transient: the tongue leaving the ridge ("l", "n"), the lips parting ("m").
    if (sayIt?.tick) {
      const [hz, q, lv] = sayIt.tick;
      const src = noiseSource(ctx, t, 0.02);
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = hz * (0.9 + 0.2 * this.colour.bright);
      band.Q.value = q;
      const g = ctx.createGain();
      g.gain.setValueAtTime(crisp * lv * (soft ? 0.5 : 1), t);
      g.gain.setTargetAtTime(0, t + 0.002, soft ? 0.007 : 0.004);
      src.connect(band).connect(g).connect(this.output);
    }
    // "St", "sp", "sc": the hiss runs into the stop, which bursts on the beat.
    if (sung?.lead === 's' && consonant) consonantNoise(ctx, burstsTo, 's', t - 0.035, crisp * 2.4 * burstGain);
    if (stop) {
      // (Soft stops: a t, k or p closed on the breath, a small burst and a puff of air after it, not a click.)
      const breathStop = soft && stopsDead(stop);
      consonantNoise(ctx, burstsTo, `-${stop}`, off, crisp * (stop === 's' ? 2.3 : 2) * (breathStop ? 0.4 : 1) * burstGain);
      if (breathStop) this.puff(off + 0.005, 0.06, crisp * 1.2, 1200);
    }

    // Mm stays soft-edged; a hard consonant snaps the vowel on; soft ones ("l", "n", "w") ease into it.
    const attack = begins && sungVoice ? ONSET_ATTACK : !said ? 0.03 : consonant === 'r' ? 0.012 : how === 'hard' ? 0.004 : how === 'medium' ? 0.008 : how === 'soft' ? (consonant === 'd' ? 0.012 : 0.03) : vowel === 'mm' ? 0.09 : 0.055;
    const level = v0 * (vowel === 'mm' ? 1.3 : 1);
    if (t > t0 && sayIt?.breath) {
      // The mouth open for the breath; the voice itself comes in on the beat (above).
      amp.gain.setValueAtTime(level, t0);
      amp.gain.setTargetAtTime(level * 0.88, t + 0.01, 0.4);
    } else if (t > t0 && sayIt) {
      // The consonant murmured (or the voice bar hummed) before the beat, then the vowel opened at once on it.
      const rel = Math.max(0.003, sayIt.release);
      amp.gain.setValueAtTime(0, t0);
      amp.gain.linearRampToValueAtTime(level * sayIt.murmur, t0 + Math.min(0.012, t - t0));
      amp.gain.setValueAtTime(level * sayIt.murmur, t);
      amp.gain.linearRampToValueAtTime(level, t + rel);
      amp.gain.setTargetAtTime(level * 0.88, t + rel, 0.4);
    } else {
      amp.gain.setValueAtTime(0, t);
      amp.gain.linearRampToValueAtTime(level, t + attack);
      amp.gain.setTargetAtTime(level * 0.88, t + attack, 0.4);
    }
    // A shorter tail than before (22 Nov): a long one ran into the next note's vowel, a glide between them.
    // (Released: a long note let go a little more slowly, on a breath, below.)
    const released = layered && voiceLayers.release && !shut && !hum && stop !== 's' && off - t >= 0.5;
    if (shut) amp.gain.setTargetAtTime(0, shut, soft ? 0.018 : 0.008);
    else amp.gain.setTargetAtTime(0, stop === 's' ? off - 0.02 : off, (hum ? 0.08 : stop === 's' ? 0.03 : 0.05) * (1 + 0.3 * vr.decay) * (released ? 1.6 : 1));
    if (released) this.puff(off - 0.01, 0.09 + 0.05 * clamp01((off - t - 0.5) / 1.5), RELEASE * v0, 900);
    if (!slot) {
      const sw = swellNode(ctx, note, off);
      if (sw) voiced.connect(sw).connect(amp);
      else voiced.connect(amp);
      amp.connect(this.sound);
    }
    // Jitter and shimmer (the voice as a person's): the pitch and the level never quite steady, a few cents and a fraction of a dB, quickly
    // and unevenly, on every note. (Where the voice breathes: Lite's backing singers go without.)
    if (human && this.breathes) {
      const n = noiseSource(ctx, t0, end - t0);
      n.loop = true;
      const quick = ctx.createBiquadFilter();
      quick.type = 'lowpass';
      quick.frequency.value = 45;
      const jitter = ctx.createGain();
      jitter.gain.value = JITTER;
      n.connect(quick).connect(jitter);
      for (const d of pitched) jitter.connect(d);
      const slow = ctx.createBiquadFilter();
      slow.type = 'lowpass';
      slow.frequency.value = 25;
      const shimmer = ctx.createGain();
      shimmer.gain.value = SHIMMER * level;
      n.connect(slow).connect(shimmer).connect(amp.gain);
    }
    // Tiring (see voiceLayers): long into a phrase, its long notes carry more air and waver, growing through the note.
    if (layered && voiceLayers.tire && this.breathes) {
      const long = clamp01((off - t - 0.3) / 0.5);
      const tired = (x: number) => long * clamp01((x - this.breathAt - TIRE_FROM) / TIRE_OVER);
      const [a, b] = [tired(t), tired(off)];
      if (b > 0.02) {
        const n = noiseSource(ctx, t, off - t + 0.3);
        n.loop = true;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 900;
        const air = ctx.createGain();
        const base = TIRE_AIR * this.body.breath * 0.1;
        air.gain.setValueAtTime(base * a, t);
        air.gain.linearRampToValueAtTime(base * b, off);
        n.connect(hp).connect(air).connect(into);
        const slow = ctx.createBiquadFilter();
        slow.type = 'lowpass';
        slow.frequency.value = 8;
        n.connect(slow);
        const shake = ctx.createGain();
        shake.gain.setValueAtTime(TIRE_SHAKE * level * a, t);
        shake.gain.linearRampToValueAtTime(TIRE_SHAKE * level * b, off);
        slow.connect(shake).connect(amp.gain);
        const waver = ctx.createGain();
        waver.gain.setValueAtTime(TIRE_PITCH * a, t);
        waver.gain.linearRampToValueAtTime(TIRE_PITCH * b, off);
        slow.connect(waver);
        for (const d of pitched) waver.connect(d);
      }
    }
    sing(ctx, pitched, note, off, this.colour, this.body.vibrato, { param: amp.gain, value: level });
    this.findTheNote(pitched, note, pitch, t, end, !!sung?.slideFrom);
    // The silence before a stop or a hiss, here as well as in the composer (which phrases a bar at a time, so a note
    // held over the bar line ran on into the next bar's "t"): the note before is cut where the mouth shuts. Measured
    // from the author's own syllables (22 Nov): 110-130 ms before p, t, k and a hiss, 80-100 before b and g, 35 before
    // a flicked d. Never more than half the note before; nasals, l and r hum or glide straight through.
    const closing = consonant === 'p' || consonant === 't' || consonant === 'k' || HISSES.has(consonant!) || sung?.lead ? 0.115 : consonant === 'b' || consonant === 'g' ? 0.09 : consonant === 'd' ? 0.035 : 0;
    const before = this.last;
    if (closing && before && before.off > t - closing && before.start < t) {
      const cut = Math.max(before.start + (t - before.start) / 2, t - closing);
      before.amp.gain.cancelScheduledValues(cut);
      before.amp.gain.setTargetAtTime(0, cut, soft ? 0.02 : 0.01);
    }
    this.last = { amp, start: t, off };
    this.lastVowel = stop ? CLOSE[stop] : (sung?.glide ?? sung?.shade ?? vowel);
    for (const o of [...oscs, ...extra]) {
      o.start(t0);
      o.stop(end);
    }
  }

  /**
   * The sung voice's pulse over a note (voiceSource.next): its pitch; how hard it is sung (softer as the note starts, opening within a
   * tenth of a second, harder as a held note swells, easing as it lets go: brighter as it is louder); its breath (a big one on an "h");
   * after a p, t or k the pulse waits for the beat while the breath sounds; and the hum of the nose as a long note is let go.
   */
  private shapeSung(s: Sung, note: Note, t0: number, t: number, off: number, f0: number, cents: number, full: number, waits: boolean, sung: Inflection | undefined, said: boolean, consonant: Consonant | undefined, nasalEnd: boolean, begins = false): void {
    s.p('frequency').setValueAtTime(f0, t0);
    s.p('detune').setValueAtTime(cents, t0);
    const voicing = s.p('voicing');
    if (waits) {
      voicing.setValueAtTime(0, t0);
      voicing.setValueAtTime(0, t);
      voicing.linearRampToValueAtTime(1, t + 0.004);
    } else voicing.setValueAtTime(1, t0);
    const effort = s.p('effort');
    const held = off - t;
    effort.setValueAtTime(Math.max(0, full - (begins ? 0 : SUNG_ONSET)), t0);
    if (begins) {
      // (Under the note and rising into it, as a singer starts a phrase: on the pitch's own parameter, ending with the note.)
      const under = this.ctx.createConstantSource();
      under.offset.setValueAtTime(-ONSET_UNDER, t0);
      under.offset.setTargetAtTime(0, t, ONSET_RISE);
      under.connect(s.p('detune'));
      under.start(t0);
      under.stop(off + 0.5);
    }
    // (Up to the note's strength as its level comes up, then easing with it, as the level settles back from its attack.)
    effort.linearRampToValueAtTime(full, t + 0.03);
    effort.setTargetAtTime(Math.max(0, full - SUNG_SETTLE), t + 0.03, 0.4);
    if (held > 0.5) effort.setTargetAtTime(Math.min(1, full + (note.sing?.swell ? SUNG_SWELL : SUNG_SWELL / 2)), t + 0.15, held / 2);
    // (Let go: the folds slacken as the sound dies, the top first, and the breath comes through.)
    effort.setTargetAtTime(Math.max(0, full - SUNG_LETGO), Math.max(t + 0.1, off - 0.04), 0.06);
    const breath = s.p('breath');
    const edge = voiceTone.air || voiceTone.breathy || airTrial.edge >= 0 ? airEdge(69 + 12 * Math.log2(f0 / 440), this.body.size < 0.92) : 0;
    // (Breathy: the breath alone, the cycles no rougher, and less of it: see voiceTone.breathy.)
    const gentle = voiceTone.breathy && !voiceTone.air && airTrial.edge < 0;
    s.p('rough').setValueAtTime(1 + (gentle ? 0 : EDGE_ROUGH) * edge, t0);
    const air = (1 + (gentle ? BREATHY : 1) * EDGE_BREATH * edge) * SUNG_BREATH * this.body.breath * (0.05 + 0.08 * (1 - note.velocity) + 0.04 * this.colour.warmth + 0.06 * Math.max(0, (this.colour.space ?? 0.5) - 0.5));
    breath.setValueAtTime(!said ? air : air * (consonant === 'h' ? 6 : 3), t0);
    breath.setTargetAtTime(air, t + 0.02, 0.05);
    breath.setTargetAtTime(air * SUNG_LETGO_AIR, Math.max(t + 0.1, off - 0.02), 0.06);
    if (held >= 0.5 && !nasalEnd && !sung?.ghost) s.p('nasal').setTargetAtTime(NASAL_RELEASE, off - Math.min(0.3, held / 3), 0.1);
  }

  /**
   * A slot of the sung voice free for a note from `t0` (sounding until `end`, everything it does ended by `busy`); a new one if none is.
   * One left unused longer than REUSE_WITHIN is let go (its worklet ends itself).
   */
  private slotFor(t0: number, end: number, busy: number, rasped: boolean): Slot {
    const ctx = this.ctx;
    const now = Math.max(t0, ctx.currentTime);
    for (let i = this.slots.length - 1; i >= 0; i--) if (this.slots[i]!.end + REUSE_WITHIN < now) this.slots.splice(i, 1);
    let slot = this.slots.find((x) => x.busy <= t0 && !!x.rasp === rasped && !!x.air === voiceTone.mouth);
    if (!slot) {
      const s = sungVoiceNode(ctx, Infinity, voiceTone.mouth);
      let air: GainNode | null = null;
      if (voiceTone.mouth) {
        air = ctx.createGain();
        s.node.connect(air, 1).connect(this.output);
      }
      const shape = ctx.createGain();
      const amp = ctx.createGain();
      amp.gain.value = 0;
      s.node.connect(shape);
      let rasp: Slot['rasp'] = null;
      if (rasped) {
        // (The singer's own rasp, as `grit` makes it a note: pushed, shaped, levelled, its fizz taken off the top.)
        const pre = ctx.createGain();
        const shaper = ctx.createWaveShaper();
        shaper.curve = saturationCurve(RASP_MOST);
        shaper.oversample = '2x';
        const post = ctx.createGain();
        let out: AudioNode = shape.connect(pre).connect(shaper).connect(post);
        for (const q of [0.54, 1.3]) {
          const top = ctx.createBiquadFilter();
          top.type = 'lowpass';
          top.frequency.value = 3600;
          top.Q.value = 20 * Math.log10(q);
          out = out.connect(top);
        }
        out.connect(amp);
        rasp = { pre, post };
      } else shape.connect(amp);
      amp.connect(this.sound);
      slot = { s, shape, amp, air, rasp, busy, end };
      this.slots.push(slot);
    }
    slot.busy = busy;
    slot.end = end;
    return slot;
  }

  /** A breath taken in before a phrase (voiceLayers.inhale): longer and fuller with more time, before a louder note. */
  private inhale(room: number, before: number, velocity: number): void {
    const ctx = this.ctx;
    const size = clamp01(0.45 + 0.35 * clamp01((room - 0.35) / 1.2) + 0.4 * (velocity - 0.6));
    const length = Math.min(0.42, 0.55 * room) * (0.65 + 0.35 * size);
    const end = before - 0.05;
    const start = Math.max(end - length, ctx.currentTime);
    if (end - start < 0.08) return;
    const n = noiseSource(ctx, start, end - start + 0.1);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 450;
    // (Through an open throat: a soft, broad hump, not a hiss.)
    const band = ctx.createBiquadFilter();
    band.type = 'peaking';
    band.frequency.value = 1500 * Math.sqrt(this.body.size);
    band.Q.value = 0.8;
    band.gain.value = 6;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 5500;
    const g = ctx.createGain();
    const peak = INHALE * 0.5 * velocityGain(0.7) * this.body.breath * size;
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(peak, start + 0.7 * (end - start));
    g.gain.linearRampToValueAtTime(0, end);
    n.connect(hp).connect(band).connect(lp).connect(g).connect(this.output);
  }

  /** A puff of breath out (a breath-stop's, a release's): air through the open mouth, dying over `length` s. */
  private puff(at: number, length: number, level: number, hz: number): void {
    const ctx = this.ctx;
    const n = noiseSource(ctx, at, length * 3);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = hz;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 5000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(level, at + 0.012);
    g.gain.setTargetAtTime(0, at + 0.015, length / 2.5);
    n.connect(hp).connect(lp).connect(g).connect(this.sound);
  }

  /** The pitch found and held as a person sings it (see humanPitch). */
  private findTheNote(detunes: AudioParam[], note: Note, sounding: number, t: number, end: number, slid: boolean): void {
    if (this.body.trained >= 1 || !detunes.length) return;
    const h = humanPitch(this.body, sounding, Math.round(t * 1000) + 131 * sounding, slid);
    const by = this.ctx.createConstantSource();
    by.offset.setValueAtTime(h.start, t);
    by.offset.setTargetAtTime(h.sit, t + 0.01, h.settle / 2);
    for (const d of detunes) by.connect(d);
    by.start(t);
    by.stop(end);
  }
}

/**
 * A paired vocal (24 Nov, the author: "both high and low together"): the two singers on the tune, an octave apart, a
 * little to either side and a breath apart in time, as a record's male and female leads sing a chorus together.
 */
export class Duet implements Instrument {
  readonly output: GainNode;
  private readonly singers: { voice: Voice; delay: number }[];

  constructor(ctx: BaseAudioContext, colour: Colour, bodies: [Body, Body], rough = 0) {
    this.output = ctx.createGain();
    // (Level with one singer: check:voices.)
    this.output.gain.value = 1.04;
    this.singers = bodies.map((body, i) => {
      const voice = new Voice(ctx, colour, true, body, rough, true);
      const p = ctx.createStereoPanner();
      p.pan.value = i ? 0.22 : -0.22;
      voice.output.connect(p).connect(this.output);
      return { voice, delay: i ? 0.014 : 0 };
    });
  }

  play(note: Note): void {
    for (const s of this.singers) s.voice.play({ ...note, time: note.time + s.delay });
  }
}

/**
 * A person singing, not a chorister (24 Nov, the author: "many pop singers waver around the pitch or struggle at the
 * ends of their ranges"). Each note is found, not hit: it starts a little off (more often under than over) and
 * settles over a tenth of a second or so; held, it wanders a few cents. Over the easy range the singer strains: the
 * note sits flat, is reached from further under, and takes longer to settle; under it the voice wobbles. A trained
 * singer does all of it far less. A slur lands where the slide takes it, so it only settles.
 */
function humanPitch(body: Body, sounding: number, seed: number, slid: boolean): { start: number; settle: number; sit: number } {
  const loose = 1 - body.trained;
  const r = (k: number) => {
    const x = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  const over = Math.max(0, sounding - body.easy[1]);
  const under = Math.max(0, body.easy[0] - sounding);
  // Found from under two times in three; further under, and slower, high up.
  const miss = (8 + 14 * r(1) + 6 * over) * (r(2) < 0.67 ? -1 : 1) * (slid ? 0.3 : 1);
  return {
    start: loose * Math.max(-45, miss),
    settle: (0.08 + 0.07 * r(3) + 0.02 * over) * (1 + loose),
    // Held a little flat when straining (up to a fifth of a semitone), a touch either way when low.
    sit: loose * (-Math.min(20, 4 * over) + (under > 0 ? (r(4) - 0.5) * 10 : (r(5) - 0.5) * 6)),
  };
}

/**
 * Backing singers: two voices on every note, a little apart in pitch, time and place (left and right), singing what
 * the arrangement gives them (harmonies, a counter-melody, oohs, echoes), softer and further back than the lead.
 */
export class Backing implements Instrument {
  readonly output: GainNode;
  private readonly singers: { voice: Voice; cents: number; delay: number }[];

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly colour: Colour = neutralColour(),
    private readonly lite = false,
    lead: Singer = 'high',
  ) {
    this.output = ctx.createGain();
    // Lite (slower devices): one singer in the middle, without the breath, at the pair's loudness (two voices that
    // don't line up sum about 3 dB above one).
    const pairs = lite ? ([[0, 0, 0]] as const) : ([[-0.55, -6, 0], [0.55, 7, 0.012]] as const);
    if (lite) this.output.gain.value = Math.SQRT2;
    // Two people, not one voice doubled (24 Nov): each its own size, breath and vibrato. Under a low lead they are
    // women, singing where the harmony is written, above him; under a high lead a woman and a man on the line together,
    // the man's darker body under hers (the blend of a mixed pair of backing singers).
    // (Session singers: steady, and at home wherever the harmony is written. With the lead's own easy ranges the man,
    // singing well over his, was held up to 14 cents flat in every style, 24 Nov.)
    const session = (body: Body): Body => ({ ...body, shift: 0, easy: [46, 79], trained: 0.75 });
    const bodies: Body[] = (lead === 'low' ? [varied(BODIES.high, 0.03), varied(BODIES.high, -0.04)] : [varied(BODIES.high, -0.03), varied(BODIES.low, 0.04)]).map(session);
    this.singers = pairs.map(([pan, cents, delay], i) => {
      const voice = new Voice(ctx, colour, !lite, bodies[i]!);
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      voice.output.connect(p).connect(this.output);
      return { voice, cents, delay };
    });
  }

  /** A choir's sections, made when first sung: two or three people each (one in Lite), across the stage. */
  private sections: Partial<Record<NonNullable<Note['choir']>, { voice: Voice; cents: number; delay: number }[]>> = {};
  private section(part: NonNullable<Note['choir']>): { voice: Voice; cents: number; delay: number }[] {
    let s = this.sections[part];
    if (s) return s;
    const where = { soprano: -0.5, alto: 0.4, tenor: -0.25, choirbass: 0.15 }[part];
    const body = part === 'soprano' || part === 'alto' ? BODIES.high : BODIES.low;
    const size = { soprano: 0.04, alto: -0.05, tenor: 0.05, choirbass: -0.06 }[part];
    const people = this.lite ? [[0, 0, 0]] : [[-0.03, -9, 0.004], [0.02, 6, 0.021], [0.05, 1, 0.034]];
    s = people.map(([by, cents, delay], i) => {
      // (Choristers: steady, and at home in their range.)
      const voice = new Voice(this.ctx, this.colour, !this.lite && i === 0, { ...varied(body, size + by!), shift: 0, easy: [36, 84], trained: 0.8 });
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, where + 0.18 * (i - 1)));
      const g = this.ctx.createGain();
      // (Three who don't line up sum to about 5 dB over one.)
      g.gain.value = this.lite ? 0.95 : 0.68;
      voice.output.connect(g).connect(p).connect(this.output);
      return { voice, cents: cents!, delay: delay! };
    });
    return (this.sections[part] = s);
  }

  play(note: Note): void {
    if (note.choir) {
      // (Lite: the inner parts only, one singer each.)
      if (this.lite && (note.choir === 'soprano' || note.choir === 'choirbass')) return;
      for (const s of this.section(note.choir)) s.voice.play({ ...note, time: note.time + s.delay, detune: (note.detune ?? 0) + s.cents });
      return;
    }
    // (One person says the s's, as in any session: the group behind leaves its own out, 25 Nov.)
    const { consonant, stop, lead: _s, ...rest } = note.sing ?? {};
    const soft = note.sing && { ...rest, ...(consonant && !HISSES.has(consonant) ? { consonant } : {}), ...(stop && stop !== 's' ? { stop } : {}) };
    for (const s of this.singers) s.voice.play({ ...note, ...(soft ? { sing: soft } : {}), time: note.time + s.delay, detune: (note.detune ?? 0) + s.cents, velocity: note.velocity * 0.9 });
  }
}

/**
 * A choir: several voices on each note, each a little out of tune with the others and with a vibrato of its own,
 * singing one vowel together, slow in and out. The colour picks the vowel: ooh in the dark, aah in the light.
 */
export class Choir implements Instrument {
  readonly output: GainNode;

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly colour: Colour = neutralColour(),
  ) {
    this.output = ctx.createGain();
  }

  play(note: Note): void {
    const ctx = this.ctx;
    const { time: t, pitch, velocity, detune = 0 } = note;
    const vr = variation(note);
    const f0 = midiToHz(pitch);
    const off = t + note.duration * (1 + 0.1 * vr.decay);
    const end = off + 1.5;
    const v = velocityGain(velocity);
    const { vowel } = syllable(undefined, this.colour);
    // (The voice learned from VocalSet's singers here too, 16 Dec: its buzz and its vowels; ?voice=old for the hand-set ones.)
    const human = voiceSource.human;
    const body = pitch < 57 ? BODIES.low : BODIES.high;
    const tilts = human ? LEARNED_TILTS[learnedFor(body.size)] : undefined;
    const waves = throat(ctx, tilts);
    const balance = tilts ? fullBalance(tilts) : 1;
    const amp = ctx.createGain();
    // Matched to the saw pad's loudness (voices lab, 19 Nov; the learned voice 2.3 LU louder, brought back, 16 Dec).
    const level = (human ? 0.47 : 0.61) * v;
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(level, t + 0.45);
    amp.gain.setValueAtTime(level, off);
    amp.gain.setTargetAtTime(0, off, 0.4);
    const sum = ctx.createGain();
    // The parts sung by who sings them (24 Nov): the low notes by the men, the high by the women, and within each
    // part two sections of slightly different people, each through a mouth of its own size.
    const mouths = [-0.03, 0.03].map((by) => mouth(ctx, t, f0, vowel, null, sum, this.colour.bright, {}, body.size * (1 + by), human));
    sum.connect(amp).connect(this.output);
    const SINGERS = [
      { cents: -11, pan: -0.6, rate: 4.7 },
      { cents: -3, pan: -0.15, rate: 5.4 },
      { cents: 4, pan: 0.2, rate: 5.0 },
      { cents: 12, pan: 0.6, rate: 5.8 },
    ];
    for (const [i, s] of SINGERS.entries()) {
      const osc = ctx.createOscillator();
      osc.setPeriodicWave(i % 2 ? waves.soft : waves.full);
      osc.frequency.value = f0;
      osc.detune.value = s.cents + detune + 3 * vr.tone;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = s.rate * (1 + 0.05 * vr.decay);
      const depth = ctx.createGain();
      depth.gain.setValueAtTime(0, t);
      depth.gain.linearRampToValueAtTime(9 + 4 * this.colour.energy, t + 0.8);
      lfo.connect(depth).connect(osc.detune);
      const g = ctx.createGain();
      g.gain.value = 0.25 * (i % 2 ? 1 : balance);
      const p = ctx.createStereoPanner();
      p.pan.value = s.pan;
      osc.connect(g).connect(p).connect(mouths[i % 2]!);
      for (const o of [osc, lfo]) {
        o.start(t);
        o.stop(end);
      }
    }
  }
}
