// The guitar (step 2 of the 19 Nov palette plan): a plucked string by the Karplus–Strong method (a burst of noise
// circulating in a delay one period long, losing its top a little each time round, as a string's energy does), into
// a pickup and an amp. Computed once per note and kept (a delay loop in the audio graph can't be shorter than 128
// samples, too long for the top strings), then played as a buffer, so the singer's bends work on it as on any sample.
//
// The playing is rhythm as much as pitch, like the voice's consonants: down and up strokes; dead strokes ("chk", the
// strings muted by the fretting hand: the guitar's t and k); palm mutes (the strings damped at the bridge: a closing
// "t"). The lead bends, slides and shakes as a singer does (voice.ts).

import { ELECTRIC_STRINGS } from './guitar-electric.ts';
import { timed } from '../../engine/perf.ts';
import { hardness, type Stroke } from '../../core/inflection.ts';
import { GUITAR_BODY, GUITAR_BODY_BANDS, GUITAR_STRINGS } from './guitar-learned.ts';
import { sing } from './voice.ts';
import { midiToHz, neutralColour, noiseSource, saturationCurve, variation, velocityGain, type Colour, type Instrument, type Note } from './types.ts';

/** The amp and the guitar into it: an acoustic, a clean electric, a bright jangle, crunch, or full drive. */
export type Amp = 'acoustic' | 'clean' | 'jangle' | 'crunch' | 'drive' | 'metal' | 'bass' | 'banjo' | 'upright' | 'twang' | 'jazz' | 'nylon' | 'ukulele';

/**
 * How a lead guitarist plays (the guitar plan, 22 Nov: "several types of rhythm guitar and lead guitar"): the blues-
 * rock player bends up into long notes and shakes them wide; metal's bends are quick and its vibrato fast; country
 * bends by a half or a whole step, often against a held note above (a double stop) and keeps its vibrato light; slide
 * glides into every note from the last, with a wide, slow vibrato; jazz neither bends nor picks every note (legato, a
 * slow, small vibrato); nylon (the Spanish guitar) and acoustic play the tune cleanly. All of them hammer on and pull
 * off: a small slur is fretted, not picked again.
 */
export type GuitarLead = 'blues' | 'metal' | 'country' | 'slide' | 'jazz' | 'nylon' | 'acoustic';

/**
 * How a lead guitar's notes are started, to be chosen by ear (lab/guitar-listen.html): 'before', as on 23 Nov, every
 * pluck alike; 'picked' (24 Nov), strokes, places and the pick's landing; 'spoken', picked, and each note begun as the
 * composer has a singer begin it (24 Nov, the author: "the pluck itself lacks nuance or feel which would give it a more
 * vocal feel by varying the attack"): the consonant is how the string is struck, the vowel where its tone opens to.
 */
export interface Touch {
  kind: 'before' | 'picked' | 'spoken' | 'played';
  // 'played' (24 Nov, from the author's blind choices): connected as 'before' (a note rings until the next begins; the
  // pick's landing had cut the line up), spoken lightly (what was chosen note by note), the touched notes half as far,
  // and the rakes and squeals only where the song places them (Note.flourish).
  /** For 'spoken' and 'played': how far it goes, 0–1. */
  amount?: number;
}

/** The tone each lead plays through. */
/**
 * Metal's guitars (19 Dec, the author on Metal: "still don't like the sound of the lead guitar and the rhythm has too much grunge. Lead guitar
 * doesn't quite have hammer on/offs - either a slide or clearer hammer-ons… Lead is too much accoustic - full metal guitars have a metal
 * 'scream' to them - very vocal with a lot of musical energy - almost like a guitar violin mix"). `rhythm`: the tight metal amp for its
 * chords (else the drive). `scream`: the lead sustained as a driven string does at volume (a held note blooming into feedback, as a
 * bow keeps a violin's going), its mids pushed. `legato`: its runs hammered on and pulled off (clear, nearly as loud as a picked note, as
 * high gain makes them), and a long note after a leap slid into along the string. `taut` (the author: "By down the string I meant one
 * string played closer to the bridge which is the common more taught sound that many metal guitarists use"): the lead picked close to the
 * bridge and heard by the bridge pickup: thinner, tighter, wiry. ?metal=old for all of them as before.
 */
export const metalTone = { rhythm: true, scream: true, legato: true, taut: true };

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
  // level: matched to the piano playing the same chords (guitar lab, 19 Nov; the wooden ones again with the learned
  // strings, 23 Nov); lead: the lead guitar's further trim,
  // matched to the soft pluck.
  acoustic: { drive: 0, pickup: 9000, q: 0.7, cab: 12000, level: 1.55, pluck: 0.7, lead: 0.274 },
  clean: { drive: 1.2, pickup: 4200, q: 1.4, cab: 7000, level: 3.9, pluck: 0.55, lead: 0.3 },
  // The jangle: a twelve-string, clean and bright (the author found the first, driven version wrong for British beat).
  jangle: { drive: 0.8, pickup: 6500, q: 1.5, cab: 9500, level: 4.865, pluck: 0.85, lead: 0.3 },
  crunch: { drive: 4, pickup: 4000, q: 1.5, cab: 5200, level: 1.123, pluck: 0.6, lead: 0.231 },
  // The banjo (pub folk, 20 Nov): bright, picked hard, short-lived, a drum head for a body (no amp).
  banjo: { drive: 0, pickup: 9000, q: 0.7, cab: 11000, level: 1.868, pluck: 1, lead: 0.3 },
  // The upright bass (the crooner, 20 Nov: the bass guitar was "much too heavy"): plucked with the side of the finger,
  // dark, a short woody note, no amp.
  upright: { drive: 0, pickup: 900, q: 0.8, cab: 2500, level: 1.17, pluck: 0.12, lead: 1 },
  // The bass guitar: round, picked with the fingers, a little hair from the amp.
  bass: { drive: 1.5, pickup: 1100, q: 0.8, cab: 2600, level: 1.24, pluck: 0.18, lead: 1 },
  drive: { drive: 16, pickup: 3800, q: 1.4, cab: 4600, level: 0.42, pluck: 0.55, lead: 0.203 },
  // Metal's rhythm (19 Dec, the author: Metal's "rhythm has too much grunge"; it had the drive amp at the style's grit, about four times
  // Grunge's crunch, and its mids pushed): high gain but tight. The lows cut before the amp (so a chug stays a thud, not a wool), less
  // gain from the grit, the mids scooped after it and a presence peak: the chug's bite. `metalTone.rhythm` (?metal=old for the drive).
  metal: { drive: 24, pickup: 4200, q: 1.3, cab: 6200, level: 0.42, pluck: 0.6, lead: 0.203 },
  // The guitar plan (22 Nov). A Telecaster's twang: bright bridge pickup, clean, picked hard (country, slide).
  twang: { drive: 1.5, pickup: 7500, q: 2.2, cab: 9000, level: 3.743, pluck: 0.8, lead: 0.246 },
  // A jazz box on the neck pickup: warm, round, the top rolled off, picked softly.
  jazz: { drive: 0.9, pickup: 1800, q: 0.9, cab: 4500, level: 4.05, pluck: 0.3, lead: 0.28 },
  // A nylon-string (classical, Spanish): soft-edged, warm, a wooden body, shorter-lived than steel.
  nylon: { drive: 0, pickup: 6000, q: 0.7, cab: 8000, level: 1.62, pluck: 0.35, lead: 0.267 },
  // A ukulele: nylon, bright and short, a small body.
  ukulele: { drive: 0, pickup: 9000, q: 0.7, cab: 11000, level: 1.578, pluck: 0.6, lead: 0.3 },
};

/** A number from 0 to 1 for a note: the same note at the same place always the same. */
const chance01 = (x: number): number => {
  const s = Math.sin(x) * 43758.5453;
  return s - Math.floor(s);
};

/** How long after the stroke a string sounds, seconds: a down stroke sweeps low to high, an up stroke quicker, a dead one quickest. */
export const strumDelay = (s: Stroke): number => s.order * (s.mute === 'dead' ? 0.004 : s.dir === 'down' ? 0.011 : 0.008) * (s.spread ?? 1);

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

/** The amps whose strings are the learned real guitar's (guitar-learned.ts): the wooden-bodied, unamplified ones. */
export const LEARNED_STRINGS: ReadonlySet<Amp> = new Set<Amp>(['acoustic', 'nylon', 'ukulele']);

/**
 * The electric guitars' own strings (16 Dec; tools/learn-electric.py, from NSynth's 47 electric guitars): an electric's harmonics ring
 * one and a half to three times as long as the classical guitar's (E4's fundamental 9.1 s, the classical's 3.7). `learned: false`
 * (`?guitar=old`) plays the electrics on the classical guitar's decays and a picked string's spectrum, as before.
 */
export const electricSource = { learned: true };

/** The learned string at a pitch: its harmonics' decay times and levels, between the measured pitches. */
function learnedAt(pitch: number, rows: { pitch: number; t60: number[]; level: number[]; lift?: number[] }[] = GUITAR_STRINGS): { t60: number[]; level: number[]; lift?: number[] } {
  let i = 0;
  while (i < rows.length - 2 && rows[i + 1]!.pitch <= pitch) i++;
  const a = rows[i]!;
  const b = rows[i + 1]!;
  const w = Math.max(0, Math.min(1, (pitch - a.pitch) / (b.pitch - a.pitch)));
  const lift = a.lift && b.lift ? a.lift.map((v, k) => v * (1 - w) + b.lift![k]! * w) : undefined;
  return { t60: a.t60.map((v, k) => v * (1 - w) + b.t60[k]! * w), level: a.level.map((v, k) => v * (1 - w) + b.level[k]! * w), ...(lift ? { lift } : {}) };
}

/** A harmonic's level against the fundamental by frequency, from the body bands (above the 16th harmonic). */
function bodyAt(hz: number): number {
  const bands = GUITAR_BODY_BANDS;
  const x = Math.log2(Math.max(bands[0]!, Math.min(bands[bands.length - 1]!, hz)) / bands[0]!) * 3;
  const i = Math.min(bands.length - 2, Math.floor(x));
  return GUITAR_BODY[i]! * (1 - (x - i)) + GUITAR_BODY[i + 1]! * (x - i);
}

/**
 * A learned string (the guitar plan, step 4): the plucked string with a real guitar's decays and pluck. Its loop
 * filter is fitted, note by note, so each harmonic loses what the real string's does in a period
 * as a guitar's top rings shorter, but nowhere near as the plain string's average does); its
 * first period is built from the harmonics' measured levels, taken back to the pluck by their decays, so the body and
 * the pluck come with it (the string is linear: shaping what it starts with is the same as filtering what comes
 * out). `pluck` tilts the top (0.35 is the measured nylon guitar's; a steel string's is brighter); `ring` scales the
 * decays (0.75 is the measured guitar's).
 */
export function learnedStringBuffer(ctx: BaseAudioContext, pitch: number, pluck: number, seconds = 2.4, ring = 0.75, take = 0, body = true, place = 7, pickup = 0, picked = true): AudioBuffer {
  let cache = strings.get(ctx);
  if (!cache) strings.set(ctx, (cache = new Map()));
  const bucket = Math.round(pluck * 8) / 8;
  const key = `L${body ? 'b' : electricSource.learned ? 'E' : 'e'}${pitch}/${bucket}/${ring}/${take}/${place}/${pickup}/${picked ? 1 : 0}`;
  const hit = cache.get(key);
  if (hit) return hit;
  if (cache.size > 240) cache.clear();
  const fs = ctx.sampleRate;
  const f0 = midiToHz(pitch);
  const period = fs / f0;
  // (An electric: its own strings, where learned: their decays as measured, at ring 1; their levels, with the pick's place and the
  // pickup's moved from the average's.)
  const electric = !body && electricSource.learned && ring >= 1;
  const learned = learnedAt(pitch, electric ? ELECTRIC_STRINGS : GUITAR_STRINGS);
  const scale = electric ? ring : ring / 0.75;
  const count = Math.floor((0.47 * fs) / f0);
  // Each harmonic's decay and level: measured up to the 16th; above, the loss (dB/s) growing with frequency as it
  // does through the last two measured, and the level from the body bands.
  const t60: number[] = [];
  const level: number[] = [];
  const l15 = 60 / learned.t60[14]!;
  const l16 = 60 / learned.t60[15]!;
  const slope = Math.max(0, l16 - l15) / f0;
  for (let k = 1; k <= count; k++) {
    const hz = k * f0;
    t60.push(k <= 16 ? learned.t60[k - 1]! * scale : Math.max(0.04, 60 / (l16 + slope * (hz - 16 * f0))) * scale);
    // Without the body (an electric): a picked string's own spectrum, falling 6 dB an octave, with the comb of where
    // it is picked (a seventh of the way along), against its fundamental.
    const comb = (j: number) => 20 * Math.log10(Math.max(0.05, Math.abs(Math.sin((Math.PI * j) / place))) / j);
    // (A wooden guitar's measured levels have their own picking place in them: picked elsewhere, the difference.)
    const at = (j: number, x: number) => 20 * Math.log10(Math.max(0.05, Math.abs(Math.sin((Math.PI * j) / x))));
    const moved = (j: number) => (place === 7 ? 0 : Math.max(-6, Math.min(6, at(j, place) - at(1, place) - at(j, 7) + at(1, 7))));
    // (An electric's pickup hears the string at one place: near the bridge thin and wiry, at the neck round, with the
    // harmonics that stand still there missing. Without it a clean electric was "plasticky", a jazz box "electronic".)
    const heard = pickup ? Math.max(-14, Math.min(7, at(k, 1 / pickup) - at(1, 1 / pickup))) : 0;
    level.push(electric ? (k <= 16 ? learned.level[k - 1]! : learned.level[15]! + comb(k) - comb(16)) + moved(k) + heard : !body ? comb(k) - comb(1) + heard : (k <= 16 ? learned.level[k - 1]! : bodyAt(hz) - bodyAt(f0)) + moved(k));
  }
  // The loop filter: a loss for every harmonic alike (rho) and a one-pole low-pass (a) for the top, which loses more
  // the higher it goes and levels off, as a real string's does (and never gains, so never rings on). Fitted per note
  // to the first 16 harmonics' decays, in loss per period (dB) on a log scale, the low harmonics weighted most.
  const fit = Math.min(16, count);
  const target = Array.from({ length: fit }, (_, k) => 60 / (t60[k]! * f0));
  const poleLoss = (pole: number, w: number) => 10 * Math.log10(1 + ((2 * pole) / (1 - pole) ** 2) * (1 - Math.cos(w)));
  let best = { pole: 0, rhoDb: 0, err: Infinity };
  for (let pole = 0; pole <= 0.9; pole += 0.005) {
    const la = target.map((_, k) => poleLoss(pole, (2 * Math.PI * (k + 1) * f0) / fs));
    let num = 0;
    let den = 0;
    target.forEach((t, k) => {
      const wt = 1 / Math.sqrt(k + 1);
      num += wt * (t - la[k]!);
      den += wt;
    });
    const rhoDb = Math.max(0, num / den);
    let err = 0;
    target.forEach((t, k) => (err += (1 / Math.sqrt(k + 1)) * Math.log((rhoDb + la[k]! + 1e-6) / t) ** 2));
    if (err < best.err) best = { pole, rhoDb, err };
  }
  const pole = best.pole;
  const rho = 10 ** (-best.rhoDb / 20);
  // The low-pass delays the loop a little (its phase delay at the fundamental): the line is shortened to match, the
  // fraction by an all-pass, so the note is in tune.
  const w0 = (2 * Math.PI * f0) / fs;
  const lpDelay = w0 > 0 ? Math.atan2(pole * Math.sin(w0), 1 - pole * Math.cos(w0)) / w0 : 0;
  const n = Math.max(2, Math.floor(period - lpDelay - 0.5));
  const frac = period - lpDelay - n;
  const ap = (1 - frac) / (1 + frac);
  // The first period: the harmonics at their levels at the pluck (each 0.1 s level taken back by its decay), tilted
  // by the pluck's brightness, each at a phase and a little level of its own (the takes differ there).
  let seed = ((pitch + 131 * take) * 2654435761) >>> 0 || 1;
  const rand = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 0xffffffff;
  };
  // (The tilt in dB an octave, up to 5 kHz: a steel string or a hard pick is brighter through the guitar's range, not
  // above it, where it had come out as hiss.)
  const tilt = 8 * (pluck - 0.35);
  const line = new Float64Array(n);
  /** An electric's pick: each harmonic's extra at the pick, as measured (its first 40 ms against a moment later), dying in ~25 ms. */
  const pick: [number, number, number][] = [];
  for (let k = 1; k <= count; k++) {
    // (Taken back to the pluck by at most 4 dB above 3 kHz: further, the first 15 ms had 8 dB of its energy above
    // 6 kHz where the real guitar's has about 21, and the real nail's click, tools/make-plucks.py, belongs there.)
    // (An electric's long-ringing harmonics, taken back by their decays, come to nearly nothing: its pick is a layer of its own, below.)
    const back = electric ? 0 : Math.min(k * f0 > 3000 ? 4 : 20, 6 / t60[k - 1]!);
    const db = level[k - 1]! + back + tilt * Math.log2(Math.min(k * f0, 5000) / f0);
    const amp = 10 ** (db / 20) * (0.8 + 0.4 * rand());
    const phase = 2 * Math.PI * rand();
    if (electric && picked && learned.lift) pick.push([k, amp * Math.max(0, 10 ** (learned.lift[Math.min(15, k - 1)]! / 20) - 1), phase]);
    for (let i = 0; i < n; i++) line[i]! += amp * Math.cos((2 * Math.PI * k * i) / period + phase);
  }
  const length = Math.round(seconds * fs);
  const buffer = ctx.createBuffer(1, length, fs);
  const out = buffer.getChannelData(0);
  let lp = 0;
  let idx = 0;
  let apIn = 0;
  let apOut = 0;
  let peak = 0;
  for (let i = 0; i < length; i++) {
    const y = line[idx]!;
    out[i] = y;
    peak = Math.max(peak, Math.abs(y));
    lp = (1 - pole) * y * rho + pole * lp;
    const f = lp;
    const a = ap * f + apIn - ap * apOut;
    apIn = f;
    apOut = a;
    line[idx] = a;
    idx = (idx + 1) % n;
  }
  // (The pick's brightness, over the ringing string: a picked note had started as softly as a hammer-on, 16 Dec.)
  if (pick.length) {
    const span = Math.min(length, Math.round(0.12 * fs));
    for (let i = 0; i < span; i++) {
      const fade = Math.exp(-i / (0.025 * fs));
      let v = 0;
      for (const [k, a, ph] of pick) v += a * Math.cos((2 * Math.PI * k * i) / period + ph);
      out[i]! += v * fade;
      peak = Math.max(peak, Math.abs(out[i]!));
    }
  }
  // By its level over the first quarter second, not its peak (a learned pluck's peak depends on how its harmonics'
  // phases happen to line up: a note, and so a chord, came out a few dB either way), never past full scale.
  const n2 = Math.min(length, Math.round(0.25 * fs));
  let e = 0;
  for (let i = 0; i < n2; i++) e += out[i]! * out[i]!;
  const rms = Math.sqrt(e / n2);
  const norm = rms > 0 ? Math.min(0.2 / rms, 0.98 / peak) : 1;
  for (let i = 0; i < length; i++) out[i]! *= norm;
  cache.set(key, buffer);
  return buffer;
}


const boxes = new WeakMap<BaseAudioContext, Map<string, AudioBuffer>>();
/**
 * What a wooden guitar adds to its string, as an impulse: the air and the top's modes, a dense short wash above them, and
 * the open strings sounding in sympathy (their harmonics, quietly, long). `sympathy` scales the strings.
 */
function boxBuffer(ctx: BaseAudioContext, amp: Amp, sympathy: number): AudioBuffer {
  let cache = boxes.get(ctx);
  if (!cache) boxes.set(ctx, (cache = new Map()));
  const key = `${amp}/${sympathy}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const fs = ctx.sampleRate;
  const n = Math.round(1.4 * fs);
  const buffer = ctx.createBuffer(1, n, fs);
  const x = buffer.getChannelData(0);
  let seed = 9187;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  const up = amp === 'ukulele' ? 2.4 : amp === 'nylon' ? 0.95 : 1;
  const ringAt = (hz: number, t60: number, gain: number) => {
    const k = 6.91 / t60;
    const w = (2 * Math.PI * hz) / fs;
    const phase = 2 * Math.PI * rand();
    const end = Math.min(n, Math.round(t60 * fs));
    for (let i = 0; i < end; i++) x[i]! += gain * Math.exp((-k * i) / fs) * Math.sin(w * i + phase);
  };
  // The modes: the air, the top, then closer and closer together.
  for (const [hz, t60, gain] of [[98, 0.22, 0.0035], [192, 0.2, 0.0045], [235, 0.16, 0.003], [370, 0.13, 0.0028], [440, 0.12, 0.0024], [560, 0.1, 0.002], [720, 0.09, 0.0018], [910, 0.08, 0.0015]] as const) ringAt(hz * up, t60, gain);
  for (let k = 0; k < 60; k++) ringAt(1000 * 5 ** rand(), 0.05 + 0.06 * rand(), 0.0007);
  if (sympathy > 0 && amp !== 'ukulele') {
    for (const open of [40, 45, 50, 55, 59, 64]) for (let h = 1; h <= 6; h++) ringAt(440 * 2 ** ((open - 69) / 12) * h * (1 + 0.0004 * (rand() - 0.5)), 1.4 - 0.12 * h, (sympathy * 0.0006) / h);
  }
  cache.set(key, buffer);
  return buffer;
}

/** The real plucks' noise (tools/make-plucks.py): per context, the clips and their manifest, once loaded. */
const plucks = new WeakMap<BaseAudioContext, { pitch: number; gain: number; buffer: AudioBuffer }[]>();
const plucking = new WeakMap<BaseAudioContext, Promise<void>>();

/**
 * Fetch the real plucks (the click of a nail leaving the string, its harmonics taken out) for the wooden guitars,
 * once per context. Until they arrive, or if they can't be had, the guitar plays without them.
 */
let decoded: Promise<{ pitch: number; gain: number; buffer: AudioBuffer }[]> | null = null;
export function preparePlucks(ctx: BaseAudioContext, base: string): Promise<void> {
  const had = plucking.get(ctx);
  if (had) return had;
  const p = (async () => {
    try {
      // (Decoded once and shared: a decoded sound plays in any context, and rendering ahead makes one every couple of seconds, 30 Nov.)
      decoded ??= (async () => {
        const m = (await (await fetch(`${base}models/plucks/manifest.json`)).json()) as { plucks: { pitch: number; file: string; gain: number }[] };
        return Promise.all(m.plucks.map(async (c) => ({ pitch: c.pitch, gain: c.gain, buffer: await ctx.decodeAudioData(await (await fetch(`${base}models/plucks/${c.file}`)).arrayBuffer()) })));
      })();
      plucks.set(ctx, await decoded);
    } catch {
      // (Without them: the learned string alone.)
      decoded = null;
    }
  })();
  plucking.set(ctx, p);
  return p;
}

/** How many real plucks a context has loaded (for the lab's checks). */
export const plucksLoaded = (ctx: BaseAudioContext): number => plucks.get(ctx)?.length ?? 0;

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
  /** The tone's level after the amp (the real plucks join there, past the cabinet's top cut). */
  private trim = 1;

  constructor(
    private readonly ctx: BaseAudioContext,
    readonly amp: Amp = 'clean',
    private readonly colour: Colour = neutralColour(),
    private readonly sings = 0,
    /** For the basses: how much of the fundamental's body (1, round and thick; less, picked and punchy, as disco's). */
    private readonly body = 1,
    /** For the lead: how its player plays (bends, vibrato, double stops, slides). */
    private readonly lead?: GuitarLead,
    /** Lite (slower devices): one string a note, no pick noise. */
    private readonly lite = false,
    private readonly touch: Touch = { kind: 'played' },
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
    // Spoken: held in less, so how a note is struck reaches the amp.
    if (sings && (touch.kind === 'spoken' || touch.kind === 'played')) {
      squeeze.threshold.value = -20 + 8 * (touch.amount ?? (touch.kind === 'played' ? 0.42 : 0.6));
      squeeze.ratio.value = 4 - 1.5 * (touch.amount ?? (touch.kind === 'played' ? 0.42 : 0.6));
      squeeze.attack.value = 0.004 + 0.012 * (touch.amount ?? (touch.kind === 'played' ? 0.42 : 0.6));
    }
    const cab = ctx.createBiquadFilter();
    cab.type = 'lowpass';
    cab.frequency.value = a.cab;
    cab.Q.value = 0.8;
    const tight = ctx.createBiquadFilter();
    tight.type = 'highpass';
    // The basses keep their fundamentals (a low E is 41 Hz: a 70 Hz high-pass made the bass thin, 20 Nov).
    tight.frequency.value = amp === 'bass' || amp === 'upright' ? 28 : amp === 'metal' ? 170 : a.drive > 3 ? 110 : 70;
    const level = ctx.createGain();
    // A bass with less body is quieter: made up, so swapping its body keeps its level (guitar lab, 20 Nov).
    const bodyMakeup = amp === 'bass' ? 1 + 1.03 * (1 - body) : 1;
    // (Metal's lead with its scream sustains, so it is louder for the same tune: 1.9 LU over the soft pluck, measured; brought back.)
    level.gain.value = a.level * (sings ? a.lead : 1) * bodyMakeup * (sings && lead === 'metal' && metalTone.scream ? 0.8 : 1);
    this.trim = level.gain.value;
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
      // (The learned strings carry the measured guitar's body: the nylon none added, a steel-string's bigger box a
      // little, the ukulele its own small one.)
      body.gain.value = amp === 'ukulele' ? 5 : amp === 'nylon' ? 0 : 2;
      if (amp === 'ukulele') tight.frequency.value = 160;
      this.shaper = null;
      this.input.connect(squeeze).connect(tight).connect(body).connect(cab).connect(level).connect(this.output);
      // The box and the other strings (24 Nov, the author: an acoustic "often has the bigger reverb sound from the guitar
      // box and co-vibrating strings"): the wood's modes and a short wash of the box, and for a lead line the open
      // strings ringing in sympathy (under a strum the hand stops most of them). Not in Lite.
      if (!lite && (touch.kind === 'played' || !sings)) {
        const box = ctx.createConvolver();
        box.normalize = false;
        box.buffer = boxBuffer(ctx, amp, sings ? 1 : 0.3);
        const wet = ctx.createGain();
        wet.gain.value = sings ? 0.5 : 0.2;
        body.connect(box).connect(wet).connect(cab);
      }
    } else {
      this.shaper = ctx.createWaveShaper();
      this.shaper.oversample = '2x';
      this.setDrive();
      // Mids pushed before the drive, as an overdrive pedal does; the cab's top cut after it.
      const mids = ctx.createBiquadFilter();
      mids.type = 'peaking';
      mids.frequency.value = 800;
      mids.Q.value = 0.7;
      mids.gain.value = amp === 'metal' ? 1.5 : a.drive > 3 ? 5 : 1;
      // Into the amp at a guitar's level, well below full scale, so a clean amp stays clean and only drive (or grit)
      // breaks it up.
      const pre = ctx.createGain();
      pre.gain.value = 0.3;
      // A bass's weight is its fundamental and second harmonic: lifted, so it is round and thick, not all string.
      const weight = ctx.createBiquadFilter();
      weight.type = 'lowshelf';
      weight.frequency.value = 140;
      weight.gain.value = amp === 'bass' ? 9 : 0;
      if (amp === 'metal') {
        // After the amp: the mids scooped, a presence peak (a metal rhythm's tight bite).
        const scoop = ctx.createBiquadFilter();
        scoop.type = 'peaking';
        scoop.frequency.value = 550;
        scoop.Q.value = 0.8;
        scoop.gain.value = -6;
        const presence = ctx.createBiquadFilter();
        presence.type = 'peaking';
        presence.frequency.value = 2800;
        presence.Q.value = 1;
        presence.gain.value = 3;
        this.input.connect(squeeze).connect(tight).connect(weight).connect(mids).connect(pre).connect(this.shaper).connect(this.makeup).connect(scoop).connect(presence).connect(cab).connect(level).connect(this.output);
      } else if (sings && lead === 'metal' && metalTone.scream) {
        // The metal lead's voice (19 Dec, the author: "full metal guitars have a metal 'scream' to them - very vocal… almost like a guitar
        // violin mix"): a resonance after the amp around where a cocked wah sits (before it, the drive flattened it: no change measured),
        // so it sings, as well as the sustain (`play`).
        const wah = ctx.createBiquadFilter();
        wah.type = 'peaking';
        wah.frequency.value = 1200;
        wah.Q.value = 1.4;
        wah.gain.value = 5;
        this.input.connect(squeeze).connect(tight).connect(weight).connect(mids).connect(pre).connect(this.shaper).connect(this.makeup).connect(wah).connect(cab).connect(level).connect(this.output);
      } else this.input.connect(squeeze).connect(tight).connect(weight).connect(mids).connect(pre).connect(this.shaper).connect(this.makeup).connect(cab).connect(level).connect(this.output);
    }
  }

  /** The amp's drive, harder with the colour's grit (the earth). */
  private setDrive(): void {
    if (!this.shaper) return;
    const grit = this.colour.grit ?? 0;
    if (Math.abs(grit - this.lastGrit) < 0.05) return;
    this.lastGrit = grit;
    const base = AMPS[this.amp].drive;
    // (Metal's rhythm takes less from the grit: tight, not fuzzed.)
    const d = this.amp === 'metal' ? base * (1 + grit) : base * (1 + 3 * grit) + 6 * grit;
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
    const { pitch, velocity, detune = 0 } = note;
    let { time: t } = note;
    const vr = variation(note);
    const stroke: Stroke | undefined = note.stroke;
    const v = velocityGain(velocity);
    // Harder picking is brighter; the colour's brightness opens it too.
    // A bass with less body is picked harder and brighter, so it punches through instead.
    const picked = this.amp === 'bass' ? 0.25 * (1 - this.body) : 0;
    const pluck = Math.max(0, Math.min(1, a.pluck + picked + 0.25 * (velocity - 0.7) + 0.2 * (this.colour.bright - 0.5) + 0.1 * vr.tone));
    // A lead line is picked (24 Nov, the author: the lead guitar "can still sound mechanical at the level of basic
    // plucks"): down and up strokes in turn (down again after a rest), each at a place of its own along the string,
    // the first of a phrase dug into; the harder, the brighter. And a small slur isn't picked at all.
    const line = !!this.lead && this.sings > 0 && !!note.sing && !note.stroke;
    const leading = line && this.touch.kind !== 'before';
    const played = this.touch.kind === 'played';
    const spoken0 = leading && (this.touch.kind === 'spoken' || played) ? this.touch.amount ?? (played ? 0.42 : 0.6) : 0;
    const prior = line ? this.lastLead : null;
    const rested = !prior || t - prior.off > 0.25;
    const near = !!prior && t <= prior.off + 0.03 && t > prior.start;
    const slur = note.sing?.slideFrom;
    // (Metal, metalTone.legato: a quick run's steps hammered on and pulled off; a long note after a leap of up to a fifth slid into, about
    // two in three, along the string. A metal player plays a line on one string or two, moving down the neck, not picking every note.)
    const metalLine = this.lead === 'metal' && metalTone.legato && line && near && !!prior && prior.pitch !== pitch;
    const run = metalLine && Math.abs(prior!.pitch - pitch) <= 3 && note.duration < 0.3;
    const legato = line && near && ((slur !== undefined && Math.abs(slur) <= 2) || run);
    const leap = metalLine && !legato && Math.abs(prior!.pitch - pitch) >= 3 && Math.abs(prior!.pitch - pitch) <= 7 && note.duration >= 0.3 && chance01(pitch * 3.7 + t * 13.1) < 0.65;
    const glided = (line && this.lead === 'slide' && near && prior!.pitch !== pitch && Math.abs(prior!.pitch - pitch) <= 7) || leap;
    const clear = this.lead === 'metal' && metalTone.legato;
    if (leading) this.down = rested || legato ? true : !this.down;
    const pickRoll = leading ? chance01(pitch * 7.13 + t * 91.7) : 0.5;
    // (Metal's lead taut, metalTone.taut: picked close to the bridge, a tenth to a fourteenth of the way along, not a fifth to an eighth.)
    const taut = leading && this.lead === 'metal' && metalTone.taut;
    const place = taut ? [10, 12, 14][Math.floor(pickRoll * 3)]! : leading ? [4.6, 5.6, 7, 8.6][Math.floor(pickRoll * 4)]! : 7;
    // (A pull-off plucks the string a little as the finger leaves; a hammer-on hardly at all.)
    // (Clear, metal's: at high gain a hammer-on comes out nearly as bright and loud as a picked note.)
    const how = !leading ? 0 : legato ? ((slur ?? pitch - prior!.pitch) > 0 ? -0.22 : -0.4) * (played ? 0.5 : 1) * (clear ? 0.3 : 1) : (rested ? 0.1 : 0) + (this.down ? 0.03 : -0.06) + 0.35 * (velocity - 0.7) + 0.14 * (pickRoll - 0.5);
    // Spoken: how the note is struck, from how a singer would begin it.
    //   dug (a t, k or p; or the first of a phrase, loud): the pick bites, choked a moment before, bright, sharp, the
    //     level spiking and settling; sometimes raked into across muted strings.
    //   touched (an l, n, w, h, d, or a note in the middle of a line): the flesh of the finger or the side of the pick,
    //     dark, a little late, blooming after the start.
    //   struck: the pick as usual.
    const c = note.sing?.consonant;
    const hard = hardness(c);
    const gesture: 'dug' | 'touched' | 'struck' = !spoken0 || legato || glided ? 'struck' : hard === 'hard' || (rested && velocity > 0.75 && hard !== 'soft') ? 'dug' : hard === 'soft' || (!hard && !rested) || velocity < 0.5 ? 'touched' : 'struck';
    const spoken = played && gesture === 'touched' ? 0.5 * spoken0 : spoken0;
    const raked = played ? note.flourish === 'rake' && gesture !== 'touched' : gesture === 'dug' && rested && (this.lead === 'blues' || this.lead === 'metal' || this.lead === 'country') && pickRoll > 0.45;
    const vowel = note.sing?.vowel;
    // (A squeal: the thumb's edge catches the string as it is picked; metal, on a long note struck hard up high.)
    const squeal = played ? note.flourish === 'squeal' && this.lead === 'metal' && pitch >= 64 : spoken > 0 && this.lead === 'metal' && gesture === 'dug' && note.duration > 0.45 && pitch >= 64 && pickRoll > 0.6;
    // (A touched note speaks a moment late.)
    if (gesture === 'touched') t += 0.01 * spoken;
    const src = ctx.createBufferSource();
    // Round-robin: each note takes the next of three picks of its string.
    const take = (this.takes.get(pitch) ?? 0) % 3;
    this.takes.set(pitch, take + 1);
    const ring = this.amp === 'banjo' ? 0.3 : this.amp === 'upright' ? 0.35 : this.amp === 'ukulele' ? 0.4 : this.amp === 'nylon' ? 0.75 : 1;
    // (A fingerpicked string: the flesh, then the nail: rounder than a pick's, and it comes up over a few milliseconds.)
    const fingered = !!stroke?.finger && LEARNED_STRINGS.has(this.amp);
    // (Metal's taut lead heard by the bridge pickup, as the twang's is: thin, tight, wiry.)
    const pickupAt = this.sings && this.touch.kind === 'played' ? (this.amp === 'twang' || taut ? 0.1 : this.amp === 'jazz' ? 0.26 : 0) : 0;
    const struck = fingered ? Math.max(0, pluck - 0.3) : stroke?.mute === 'palm' ? Math.min(pluck, 0.25) : Math.max(0, Math.min(1, pluck + how + spoken * (gesture === 'dug' ? 0.3 : gesture === 'touched' ? -0.45 : 0)));
    // The wooden guitars play the learned real guitar's strings (its decays and pluck; a steel string rings a third
    // longer than the measured nylon one, a ukulele's barely half as long).
    // The electrics and the banjo the learned decays too (a steel string loses its top as the measured one does), with
    // a picked string's own spectrum for a pluck; the basses keep the plain string.
    src.buffer = timed('guitar', () =>
      LEARNED_STRINGS.has(this.amp)
        ? learnedStringBuffer(ctx, pitch, struck, 2.4, ring, take, true, place)
        : this.amp === 'bass' || this.amp === 'upright'
          ? stringBuffer(ctx, pitch, struck, 2.4, ring, take)
          : learnedStringBuffer(ctx, pitch, struck, 2.4, ring, take, false, place, pickupAt, !legato),
    );
    // (Lite: a string plays as it was made: shifted by a cent or two, it is resampled.)
    const drift = this.lite && !this.sings ? 0 : 3 * vr.tone;
    src.detune.value = detune + drift;
    if (leading && !legato && !glided) {
      // A string struck hard is stretched: it starts a few cents sharp and settles as it loses energy (more on the
      // low strings and the harder it is picked).
      const sharp = (4 + 16 * velocity * velocity) * (pitch < 64 ? 1 : pitch < 72 ? 0.75 : 0.5) * (0.7 + 0.6 * pickRoll) * (this.lead === 'nylon' || this.lead === 'jazz' ? 0.6 : 1) * (1 + spoken * (gesture === 'dug' ? 0.9 : gesture === 'touched' ? -0.8 : 0));
      src.detune.setValueAtTime(detune + 3 * vr.tone + sharp, t);
      src.detune.setTargetAtTime(detune + 3 * vr.tone, t + 0.008, 0.05);
    }
    const off = t + note.duration * (1 + 0.08 * vr.decay);
    const g = ctx.createGain();
    // An up stroke catches the strings more lightly.
    let level = 0.5 * v * (stroke?.dir === 'up' ? 0.75 : 1) * (leading && !legato ? (rested ? 1.08 : this.down ? 1 : 0.9) * (0.94 + 0.12 * pickRoll) : 1);
    // The lead guitarist's habits (HABITS): a small slur hammered on or pulled off (no new pick: the note before
    // stops, this one comes in softer, past its pick); the slide player glides from the note before; long notes bent
    // up into; held ones shaken; some held notes double stops against the chord tone below.
    let skip = 0;
    // (Bends, slides and shakes move both of the string's swings; see `other`, below.)
    const swings: AudioBufferSourceNode[] = [src];
    const shakes: AudioNode[] = [];
    const rates: ((p: AudioParam) => void)[] = [];
    const habits = this.lead && this.sings && note.sing && !stroke ? HABITS[this.lead] : null;
    const before = this.lastLead;
    if (habits) {
      const s = note.sing!;
      const held = note.duration;
      const hash = (k: number) => ((Math.round(pitch * 13 + t * 16 + k * 7) % 100) + 100) % 100 / 100;
      const slides = glided;
      if (legato || slides) {
        before!.g.gain.cancelScheduledValues(t);
        before!.g.gain.setTargetAtTime(0, t, 0.006);
        skip = 0.012;
        level *= legato ? (clear ? 0.95 : 0.75) : 0.9;
        if (slides) {
          rates.push((p) => {
            p.setValueAtTime(2 ** ((before!.pitch - pitch) / 12), t);
            p.exponentialRampToValueAtTime(1, t + 0.06 + 0.015 * Math.abs(before!.pitch - pitch));
          });
        }
      } else if (habits.bend && held >= 0.35 && hash(1) < habits.bend && s.slideFrom === undefined) {
        // Bent up into from a half or whole step below, held a moment, then pushed up to pitch.
        const by = habits.by[Math.floor(hash(2) * habits.by.length)] ?? 2;
        rates.push((p) => {
          p.setValueAtTime(2 ** (-by / 12), t);
          p.setValueAtTime(2 ** (-by / 12), t + 0.03);
          p.exponentialRampToValueAtTime(1, t + 0.03 + habits.bendTime * by);
        });
      }
      if (held >= 0.4 && !s.vibrato && habits.vib > 0) {
        // The fretting hand's vibrato, growing once the note has rung a moment.
        const lfo = ctx.createOscillator();
        lfo.frequency.value = habits.rate * (1 + 0.05 * vr.tone);
        const depth = ctx.createGain();
        depth.gain.setValueAtTime(0, t);
        depth.gain.setValueAtTime(0, t + 0.22);
        depth.gain.linearRampToValueAtTime(habits.vib, t + Math.min(held, 0.6));
        lfo.connect(depth);
        shakes.push(depth);
        lfo.start(t);
        lfo.stop(t + held + 0.4);
      }
      if (habits.doubles && s.below && held >= 0.2 && hash(3) < habits.doubles) {
        // (Both strings ring about equally on a real double stop: the lower at 0.7 of the velocity had come out an
        // eighth of the top's strength.)
        this.play({ ...note, pitch: pitch - s.below, velocity: velocity * 0.95, sing: undefined });
      }
    }
    if (leading) {
      // The pick (or finger) rests on the string before it lets go: the note before is stopped as it lands, a moment
      // before this one sounds, and this one comes up over a millisecond or two (longer picked softly, or with the
      // flesh of a finger; a hammer-on over six). Cut in at full level they had started with a click, every one alike.
      if (!played && near && !legato && !glided && prior!.off > t - 0.012 && Math.abs(prior!.pitch - pitch) <= 5) {
        const at = Math.max(prior!.start + 0.02, t - 0.012 - 0.01 * pickRoll);
        prior!.g.gain.cancelScheduledValues(at);
        prior!.g.gain.setTargetAtTime(0, at, 0.005);
      }
      const rise = gesture === 'touched' ? 0.002 + 0.007 * spoken : (legato || glided) && clear ? 0.0025 : legato || glided ? 0.006 : this.lead === 'nylon' || this.lead === 'jazz' ? 0.003 : 0.0012 + 0.002 * (1 - velocity);
      g.gain.setValueAtTime(0, t);
      if (gesture === 'dug' && spoken) {
        g.gain.linearRampToValueAtTime(level * (1 + 0.6 * spoken), t + rise);
        g.gain.setTargetAtTime(level * (1 - 0.12 * spoken), t + rise + 0.012, 0.03);
      } else if (gesture === 'touched') {
        g.gain.linearRampToValueAtTime(level * (1 - 0.45 * spoken), t + rise);
        g.gain.setTargetAtTime(level * (1 + 0.15 * spoken), t + rise, 0.07);
      } else g.gain.linearRampToValueAtTime(level, t + rise);
    } else if (fingered) {
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(level, t + 0.004);
    } else g.gain.setValueAtTime(level, t);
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
      if (spoken) {
        // The vowel: the tone opens (or closes) to where the mouth would be, from the consonant's.
        const open = vowel === 'oo' || vowel === 'mm' ? 0.5 : vowel === 'oh' ? 0.68 : vowel === 'ee' ? 1.25 : vowel === 'eh' ? 1.1 : 1;
        const to = a.pickup * (1 + spoken * (open - 1));
        const from = to * (gesture === 'dug' ? 1 + 0.7 * spoken : gesture === 'touched' || legato ? 1 - 0.5 * spoken : 1);
        pu.frequency.setValueAtTime(from, t);
        pu.frequency.setTargetAtTime(to, t + 0.015, gesture === 'dug' ? 0.04 : 0.09);
        pu.Q.value = a.q * (1 + 0.5 * spoken);
        // A held note goes on speaking: it opens a little as it swells, and closes at its end.
        if (note.duration > 0.5) {
          pu.frequency.setTargetAtTime(to * (1 + 0.35 * spoken), t + 0.3, 0.25);
          pu.frequency.setTargetAtTime(to * (1 - 0.35 * spoken), off - 0.12, 0.08);
        }
        if (gesture === 'dug') {
          // Choked, the pick against the string, just before it lets go; raked, across two muted strings to it.
          for (const [k, before] of (raked ? [[2, 0.052], [1, 0.03], [0, 0.012]] : [[0, 0.014]]) as [number, number][]) {
            const at = t - before;
            if (at < ctx.currentTime) continue;
            const chk = noiseSource(ctx, at, 0.03);
            const cb = ctx.createBiquadFilter();
            cb.type = 'bandpass';
            cb.frequency.value = 1500 - 250 * k + 600 * pickRoll;
            cb.Q.value = 1.6;
            const cg = ctx.createGain();
            cg.gain.setValueAtTime((k ? 0.1 : 0.13) * v * spoken, at);
            cg.gain.setTargetAtTime(0, at + 0.004, 0.005);
            chk.connect(cb).connect(cg).connect(this.input);
          }
        }
        if (squeal) {
          // The squeal's harmonic (the fifth, two octaves up or so) screams over the note as it starts to fade.
          const high = ctx.createBufferSource();
          high.buffer = learnedStringBuffer(ctx, Math.min(96, pitch + (pickRoll > 0.8 ? 19 : 24)), 0.8, 2.4, ring, take, false, place);
          const hg = ctx.createGain();
          hg.gain.setValueAtTime(0.7 * spoken, t);
          hg.gain.setTargetAtTime(0.25 * spoken, t + 0.25, 0.4);
          high.connect(hg).connect(g);
          swings.push(high);
        }
      }
      if (leading && !legato && !this.lite) {
        // The string's other way of swinging (towards the top, as well as across it): a little apart in pitch, so the
        // note's harmonics beat slowly and never ring down dead straight.
        const other = ctx.createBufferSource();
        const og = ctx.createGain();
        og.gain.value = 0.3;
        other.buffer = learnedStringBuffer(ctx, pitch, Math.max(0, struck - 0.15), 2.4, ring, (take + 1) % 3, LEARNED_STRINGS.has(this.amp), place, pickupAt);
        other.detune.value = src.detune.value + 1.2 + 1.2 * pickRoll;
        swings.push(other);
        other.connect(og).connect(pu);
        // An electric's pick: plastic on wire, a tiny scrape into the amp just before the note (the wooden guitars
        // have the real nail's click).
        if (!LEARNED_STRINGS.has(this.amp) && this.lead !== 'jazz' && t > 0.006) {
          const scrape = noiseSource(ctx, t - 0.005, 0.02);
          const sb = ctx.createBiquadFilter();
          sb.type = 'bandpass';
          sb.frequency.value = 2200 + 1800 * pickRoll + (this.down ? 0 : 500);
          sb.Q.value = 1.1;
          const sg = ctx.createGain();
          sg.gain.setValueAtTime(0, t - 0.005);
          sg.gain.linearRampToValueAtTime(0.07 * v * (rested ? 1.3 : 1) * (0.5 + pickRoll), t - 0.0005);
          sg.gain.setTargetAtTime(0, t, 0.002);
          scrape.connect(sb).connect(sg).connect(this.input);
        }
      }
      if (this.lead === 'metal' && metalTone.scream && leading && note.duration >= 0.3 && !this.lite) {
        // The scream (metalTone): a driven string at volume doesn't die away. The string's own sound held on (looped a few of its cycles
        // from a moment in, in step with the string as it plays), coming up as the pluck fades and blooming over a long note into the
        // amp, as feedback does and as a bow keeps a violin's string going: the vibrato and bends move it with the string.
        const held = ctx.createBufferSource();
        held.buffer = src.buffer;
        const period = 1 / midiToHz(pitch);
        held.loop = true;
        held.loopStart = 0.2;
        held.loopEnd = 0.2 + Math.max(1, Math.round(0.05 / period)) * period;
        held.detune.value = src.detune.value;
        const hg = ctx.createGain();
        hg.gain.setValueAtTime(0, t);
        hg.gain.linearRampToValueAtTime(0.5, t + 0.25);
        hg.gain.setTargetAtTime(1.1, t + 0.3, 0.6);
        held.connect(hg).connect(pu);
        swings.push(held);
      }
      if (this.sings && note.sing) sing(ctx, swings.map((n) => n.detune), note, off, this.colour, this.sings, { param: g.gain, value: level });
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
    // The wooden guitars' real pluck: the nail's click as it leaves the string, at the proportion the real guitar's
    // has to its note (each string buffer is levelled to 0.2 over its first quarter second), more for a hard pick or
    // a steel string; not under a hammer-on, a dead stroke or a palm mute.
    const clips = LEARNED_STRINGS.has(this.amp) && !skip && !stroke?.mute ? plucks.get(ctx) : undefined;
    if (clips?.length) {
      const clip = clips.reduce((a, b) => (Math.abs(b.pitch - pitch) < Math.abs(a.pitch - pitch) ? b : a));
      const ps = ctx.createBufferSource();
      ps.buffer = clip.buffer;
      const pg = ctx.createGain();
      // (Past the compressor and the cabinet: the click is at 7-11 kHz, which the cabinet's top cut took away, 23 Nov.)
      pg.gain.value = clip.gain * 0.2 * level * this.trim * (0.6 + struck) * (stroke?.dir === 'up' ? 0.7 : 1) * (fingered ? 0.4 : 1);
      ps.connect(pg).connect(this.output);
      // (The clip starts 4 ms before its pluck.)
      ps.start(Math.max(ctx.currentTime, t - 0.004));
    }
    for (const n of swings) {
      for (const move of rates) move(n.playbackRate);
      for (const x of shakes) x.connect(n.detune);
      n.start(t, skip);
      n.stop(end);
    }
    if (habits) this.lastLead = { g, pitch, start: t, off };
  }

  /** The lead's last pick stroke was down. */
  private down = false;

  /** The lead's note before (its level, pitch, when it started and stops): to hammer on, pull off or slide from it. */
  private lastLead: { g: GainNode; pitch: number; start: number; off: number } | null = null;
}
