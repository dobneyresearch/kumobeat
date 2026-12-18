// Synth voices lab (step 24): the classic synths and the wordless voice, to audition and to check.
// Each voice sings a short phrase with a singer's inflections; the colour sliders move its timbre.
// ?auto=1 renders every voice and checks it sounds, is in tune, sings its vowels, bends as asked, follows the
// colour, and sits at the loudness of the sound it stands beside (the soft pluck for tunes, the saw pad for pads).

import type { Consonant, Inflection } from '../src/core/inflection.ts';
import { Accordion, Acid, Bells, Lead, Organ, SoftSquare, Strings, SynthBrass, TalkBox, Whistle } from '../src/sound/instruments/classic.ts';
import { loadSampleSet, Sampler } from '../src/sound/instruments/sampler.ts';
import { Bass, Pad, Pluck } from '../src/sound/instruments/synths.ts';
import { Bodhran, Kick, SideDrum, Snare, Timpani, Vibraslap } from '../src/sound/instruments/drums.ts';
import { neutralColour, type Colour, type Instrument, type Note } from '../src/sound/instruments/types.ts';
import { Backing, BODIES, Choir, Duet, singerFor, trainedAs, PLAYINGS, Voice, voiceSource, voiceTone } from '../src/sound/instruments/voice.ts';
import { noiseSource } from '../src/sound/instruments/types.ts';
import { loudness } from '../src/sound/master/loudness.ts';
import { prepareVoiceNets } from '../src/sound/instruments/modelled.ts';
import { LearnedVoice } from '../src/sound/instruments/voice-net.ts';
import { encodeWav } from '../src/export/wav.ts';

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const FS = 48000;

type Make = (ctx: BaseAudioContext, colour: Colour) => Instrument;
const VOICES: Record<string, { title: string; make: Make; kind: 'tune' | 'pad' | 'bass' }> = {
  voice: { title: 'Voice (wordless)', make: (c, k) => new Voice(c, k), kind: 'tune' },
  // The low (male) singer, 24 Nov: the tune an octave down, a bigger mouth.
  voiceLow: { title: 'Voice, the low singer', make: (c, k) => new Voice(c, k, true, BODIES.low), kind: 'tune' },
  lead: { title: 'Analog lead', make: (c, k) => new Lead(c, k), kind: 'tune' },
  square: { title: 'Soft square', make: (c, k) => new SoftSquare(c, k), kind: 'tune' },
  brass: { title: 'Synth brass', make: (c, k) => new SynthBrass(c, k), kind: 'tune' },
  talkbox: { title: 'Talk box', make: (c, k) => new TalkBox(c, k), kind: 'tune' },
  bells: { title: 'FM bells', make: (c, k) => new Bells(c, k), kind: 'tune' },
  whistle: { title: 'Tin whistle', make: (c, k) => new Whistle(c, k), kind: 'tune' },
  accordion: { title: 'Accordion', make: (c, k) => new Accordion(c, k), kind: 'tune' },
  strings: { title: 'String ensemble', make: (c, k) => new Strings(c, k), kind: 'pad' },
  choir: { title: 'Choir', make: (c, k) => new Choir(c, k), kind: 'pad' },
  organ: { title: 'Gospel organ', make: (c, k) => new Organ(c, k), kind: 'pad' },
  accordionPad: { title: 'Accordion (as a pad)', make: (c, k) => new Accordion(c, k), kind: 'pad' },
  acid: { title: 'Acid line', make: (c, k) => new Acid(c, k), kind: 'bass' },
};
/** What each kind is measured against. */
const REFERENCE: Record<'tune' | 'pad' | 'bass', Make> = { tune: (c) => new Pluck(c), pad: (c) => new Pad(c), bass: (c) => new Bass(c) };

type Sung = [at: number, pitch: number, length: number, sing?: Inflection];
const PHRASES: Record<'tune' | 'pad' | 'bass', Sung[]> = {
  // A tune at 100 BPM: a pickup, a slide, a leap reached for, a held note that shakes, a fall at the end.
  tune: [
    [0, 67, 0.28, { vowel: 'oo', consonant: 'd' }],
    [0.3, 69, 0.28, { vowel: 'oo', slideFrom: -2 }],
    [0.6, 72, 0.9, { vowel: 'ah', scoop: 100, vibrato: 0.8 }],
    [1.5, 71, 0.3, { vowel: 'ah', consonant: 'l' }],
    [1.8, 69, 0.3, { vowel: 'ah', slideFrom: 2 }],
    [2.1, 67, 1.2, { vowel: 'oh', vibrato: 1, swell: 0.5 }],
    [3.4, 64, 0.6, { vowel: 'mm', fall: 220 }],
  ],
  pad: [[0, 57, 3.6], [0, 60, 3.6], [0, 64, 3.6], [0, 67, 3.6]],
  bass: [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3, 3.25].map((t, i): Sung => [t, [36, 48, 36, 43, 46, 36, 48, 41][i % 8]!, 0.24]),
};

/** Scat at 100 BPM: "doo-bee-dat, ba-da-doo-wah, ta-ka-ta-dn-dat, doom". */
const SCAT: Sung[] = [
  [0, 67, 0.28, { vowel: 'oo', consonant: 'd' }],
  [0.3, 69, 0.13, { vowel: 'ee', consonant: 'b' }],
  [0.45, 72, 0.13, { vowel: 'ah', consonant: 'd', stop: 't' }],
  [0.9, 71, 0.13, { vowel: 'ah', consonant: 'b' }],
  [1.05, 69, 0.13, { vowel: 'ah', consonant: 'd' }],
  [1.2, 67, 0.28, { vowel: 'oo', consonant: 'd' }],
  [1.5, 69, 0.55, { vowel: 'ah', consonant: 'w', vibrato: 0.6 }],
  [2.1, 72, 0.13, { vowel: 'ah', consonant: 't' }],
  [2.25, 72, 0.13, { vowel: 'ah', consonant: 'k' }],
  [2.4, 72, 0.13, { vowel: 'ah', consonant: 't' }],
  [2.55, 71, 0.1, { vowel: 'ah', consonant: 'd', ghost: true }],
  [2.7, 69, 0.13, { vowel: 'ah', consonant: 'd', stop: 't' }],
  [3.0, 67, 0.8, { vowel: 'oo', consonant: 'd', stop: 'm', vibrato: 0.7 }],
];

/**
 * Latin sung as words (22 Nov): "STEL-la, LUX ae-TER-na, la-la-da, ooh". An s hissed into the t, a closing k, the
 * silence before each stop, a slurred word that still says its n, a la-la run, and an open "ooh" to end.
 */
const LATIN: Sung[] = [
  [0, 67, 0.4, { vowel: 'eh', consonant: 't', lead: 's', text: 'stel' }],
  [0.45, 69, 0.25, { vowel: 'ah', consonant: 'l', text: 'la' }],
  [0.75, 72, 0.25, { vowel: 'oo', consonant: 'l', stop: 'k', text: 'lux' }],
  [1.2, 71, 0.2, { vowel: 'eh', text: 'ae' }],
  [1.5, 72, 0.45, { vowel: 'eh', consonant: 't', vibrato: 0.5, text: 'ter' }],
  [2.0, 69, 0.3, { vowel: 'ah', consonant: 'n', slideFrom: 3, text: 'na' }],
  [2.4, 67, 0.13, { vowel: 'ah', consonant: 'l', text: 'la' }],
  [2.55, 65, 0.1, { vowel: 'ah', consonant: 'l', text: 'la' }],
  [2.7, 64, 0.2, { vowel: 'ah', consonant: 'd', text: 'da' }],
  [3.0, 67, 0.9, { vowel: 'oo', vibrato: 0.8, text: 'ooh' }],
];

async function render(make: Make, notes: Sung[], colour: Colour = neutralColour(), seconds = 5, velocity = 0.8): Promise<Float32Array[]> {
  const off = new OfflineAudioContext(2, Math.round(seconds * FS), FS);
  const inst = make(off, colour);
  inst.output.connect(off.destination);
  for (const [at, pitch, length, sing] of notes) inst.play({ time: 0.1 + at, pitch, velocity, duration: length, sing });
  const buf = await off.startRendering();
  return [buf.getChannelData(0), buf.getChannelData(1)];
}

const rmsOf = (x: Float32Array, from: number, seconds: number) => {
  const a = Math.round(from * FS), n = Math.round(seconds * FS);
  let s = 0;
  for (let i = a; i < a + n && i < x.length; i++) s += x[i]! * x[i]!;
  return Math.sqrt(s / n);
};
/** bandShare averaged over windows through a stretch (in energy), dB. */
function bandOver(x: Float32Array, from: number, seconds: number, lo: number, hi: number): number {
  const at: number[] = [];
  for (let t = from; t + 1024 / FS <= from + seconds + 1e-9; t += 512 / FS) at.push(t);
  const e = at.map((t) => 10 ** (bandShare(x, t, lo, hi) / 10));
  return 10 * Math.log10(e.reduce((p, q) => p + q, 0) / e.length);
}

/** The pitch of a stretch of sound, Hz, by autocorrelation (between 50 and 1500 Hz). */
function pitchAt(x: Float32Array, from: number, seconds = 0.05): number {
  const a = Math.round(from * FS);
  const n = Math.round(seconds * FS);
  const seg = x.subarray(a, a + n);
  let best = 0;
  let bestLag = 0;
  const corr = (lag: number) => {
    let s = 0;
    for (let i = 0; i + lag < seg.length; i++) s += seg[i]! * seg[i + lag]!;
    return s / (seg.length - lag);
  };
  const minLag = Math.floor(FS / 1500);
  const maxLag = Math.floor(FS / 50);
  const values: number[] = [];
  for (let lag = minLag; lag <= maxLag; lag++) values[lag] = corr(lag);
  // The shortest lag nearly as strong as the strongest: the period (not a multiple of it, nor a formant's ringing).
  let top = -Infinity;
  for (let lag = minLag; lag <= maxLag; lag++) top = Math.max(top, values[lag]!);
  for (let lag = minLag + 1; lag < maxLag; lag++) {
    const v = values[lag]!;
    if (v > values[lag - 1]! && v >= values[lag + 1]! && v >= 0.9 * top) {
      best = v;
      bestLag = lag;
      break;
    }
  }
  // Parabolic interpolation for a fractional lag.
  const l = values[bestLag - 1] ?? best;
  const r = values[bestLag + 1] ?? best;
  const shift = (l - r) / (2 * (l - 2 * best + r) || 1);
  return FS / (bestLag + shift);
}

const cents = (hz: number, pitch: number) => 1200 * Math.log2(hz / (440 * 2 ** ((pitch - 69) / 12)));

/** Spectral centroid of a stretch, Hz: where the sound's weight sits, low (dark) to high (bright). */
function centroid(x: Float32Array, from: number, seconds = 0.2): number {
  const a = Math.round(from * FS);
  const n = 2048;
  let num = 0;
  let den = 0;
  const hops = Math.max(1, Math.floor((seconds * FS) / n));
  for (let h = 0; h < hops; h++) {
    const seg = x.subarray(a + h * n, a + (h + 1) * n);
    for (let k = 1; k < n / 2; k += 2) {
      let re = 0;
      let im = 0;
      const w = (2 * Math.PI * k) / n;
      for (let i = 0; i < seg.length; i++) {
        const win = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n);
        re += seg[i]! * win * Math.cos(w * i);
        im -= seg[i]! * win * Math.sin(w * i);
      }
      const mag = Math.hypot(re, im);
      num += mag * ((k * FS) / n);
      den += mag;
    }
  }
  return den ? num / den : 0;
}

/** The same weighted by power (as the learned voice's network is measured: the quiet top and the breath counting as the ear's loudness
 * does, not by amplitude). */
function powerCentroid(x: Float32Array, from: number, seconds = 0.2): number {
  const a = Math.round(from * FS);
  const n = 2048;
  let num = 0;
  let den = 0;
  const hops = Math.max(1, Math.floor((seconds * FS) / n));
  for (let h = 0; h < hops; h++) {
    const seg = x.subarray(a + h * n, a + (h + 1) * n);
    for (let k = 1; k < n / 2; k += 2) {
      let re = 0;
      let im = 0;
      const w = (2 * Math.PI * k) / n;
      for (let i = 0; i < seg.length; i++) {
        const win = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n);
        re += seg[i]! * win * Math.cos(w * i);
        im -= seg[i]! * win * Math.sin(w * i);
      }
      const mag = re * re + im * im;
      num += mag * ((k * FS) / n);
      den += mag;
    }
  }
  return den ? num / den : 0;
}

/** The share of a stretch's energy between two frequencies (a Hann-windowed DFT of 1024 samples), in dB. */
function bandShare(x: Float32Array, from: number, lo: number, hi: number): number {
  const n = 1024;
  const a = Math.round(from * FS);
  let band = 0;
  let all = 0;
  for (let k = 1; k < n / 2; k++) {
    let re = 0;
    let im = 0;
    const w = (2 * Math.PI * k) / n;
    for (let i = 0; i < n; i++) {
      const v = (x[a + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
      re += v * Math.cos(w * i);
      im -= v * Math.sin(w * i);
    }
    const e = re * re + im * im;
    const hz = (k * FS) / n;
    all += e;
    if (hz >= lo && hz < hi) band += e;
  }
  return 10 * Math.log10(band / Math.max(1e-20, all));
}

/** Energy of a stretch above a frequency (one-pole high-pass; 0 for the whole band). */
function highEnergy(x: Float32Array, from: number, seconds: number, hz: number): number {
  const a = hz > 0 ? 1 / (1 + (2 * Math.PI * hz) / FS) : 0;
  let y = 0;
  let prev = 0;
  let e = 0;
  const i0 = Math.max(0, Math.round(from * FS) - 64);
  const i1 = Math.round((from + seconds) * FS);
  for (let i = i0; i < i1 && i < x.length; i++) {
    y = hz > 0 ? a * (y + x[i]! - prev) : x[i]!;
    prev = x[i]!;
    if (i >= i0 + 64) e += y * y;
  }
  return e;
}

const peakOf = (ch: Float32Array[]) => Math.max(...ch.map((c) => c.reduce((m, v) => Math.max(m, Math.abs(v)), 0)));

// ---- Audition -------------------------------------------------------------------------------------------------

let audio: AudioContext | null = null;
const colourNow = (): Colour => ({
  bright: Number($<HTMLInputElement>('#bright').value),
  energy: Number($<HTMLInputElement>('#energy').value),
  warmth: Number($<HTMLInputElement>('#warmth').value),
});

async function play(name: string): Promise<void> {
  audio ??= new AudioContext();
  if (audio.state !== 'running') await audio.resume();
  const v = VOICES[name]!;
  const inst = v.make(audio, colourNow());
  const verb = audio.createGain();
  verb.gain.value = 0.8;
  inst.output.connect(verb).connect(audio.destination);
  const t0 = audio.currentTime + 0.05;
  const phrase = v.kind !== 'tune' ? PHRASES[v.kind] : $<HTMLInputElement>('#latin').checked ? LATIN : $<HTMLInputElement>('#scat').checked ? SCAT : PHRASES[v.kind];
  // Plain: the consonants and vowels kept, the singer's bends left out (as the app's "Latin, plain").
  const plain = $<HTMLInputElement>('#plain').checked;
  const straight = (s?: Inflection): Inflection | undefined => {
    if (!s || !plain) return s;
    const { slideFrom: _a, scoop: _b, fall: _c, swell: _d, vibrato: _e, ...rest } = s;
    return rest;
  };
  for (const [at, pitch, length, sing] of phrase) inst.play({ time: t0 + at, pitch, velocity: sing?.ghost ? 0.4 : 0.8, duration: length, sing: $<HTMLInputElement>('#sung').checked ? straight(sing) : undefined });
}

/**
 * The alphabet (22 Nov, the author: "work through all the letter sounds"): each consonant on "ah", once and then
 * four quick ("la-la-la-la"), and "ah-Ca-ah" between vowels, by class. Played by the wordless voice.
 */
const ALPHABET: [string, Consonant[]][] = [
  ['Stops, voiceless (silence, burst, puff)', ['p', 't', 'k']],
  ['Stops, voiced (a low hum while shut, a softer burst)', ['b', 'd', 'g']],
  ['Nasals (a hum through the nose, a click as it opens)', ['m', 'n']],
  ['Tongue (l bright round the tongue, then flicked; r one tap)', ['l', 'r']],
  ['Hisses (noise ahead of the beat)', ['s', 'sh', 'f', 'h', 'v']],
  ['The glide (the wah)', ['w']],
];

function sayLetter(c: Consonant): void {
  audio ??= new AudioContext();
  void audio.resume();
  const inst = new Voice(audio, colourNow());
  inst.output.connect(audio.destination);
  const t0 = audio.currentTime + 0.1;
  const syl: Inflection = { vowel: 'ah', consonant: c };
  const notes: Sung[] = [
    [0, 67, 0.4, syl],
    [0.7, 67, 0.12, syl], [0.85, 69, 0.12, syl], [1.0, 67, 0.12, syl], [1.15, 65, 0.3, syl],
    [1.8, 64, 0.25, { vowel: 'ah' }], [2.1, 67, 0.4, syl],
  ];
  for (const [at, pitch, length, sing] of notes) inst.play({ time: t0 + at, pitch, velocity: 0.8, duration: length, sing });
}

function main(): void {
  for (const [title, letters] of ALPHABET) {
    const row = document.createElement('p');
    row.textContent = `${title}: `;
    for (const c of letters) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = `${c}a`;
      b.title = `${c}a · ${c}a-${c}a-${c}a-${c}a · a-${c}a`;
      b.addEventListener('click', () => sayLetter(c));
      row.append(b);
    }
    $('#alphabet').append(row);
  }
  for (const [name, v] of Object.entries(VOICES)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = `▶ ${v.title}`;
    b.addEventListener('click', () => void play(name));
    $('#voices').append(b);
  }
}

// ---- Checks -----------------------------------------------------------------------------------------------------

async function check(port: string): Promise<void> {
  const results: { name: string; ok: boolean; detail: string }[] = [];
  const add = (name: string, ok: boolean, detail: string) => results.push({ name, ok, detail });
  const save = (name: string, ch: Float32Array[]) =>
    fetch(`http://127.0.0.1:${port}/file/voice-${name}.wav`, { method: 'POST', body: encodeWav(ch, FS, 24) as BlobPart, mode: 'no-cors' });
  try {
    const refs: Record<string, number> = {};
    for (const kind of ['tune', 'pad', 'bass'] as const) refs[kind] = loudness(await render(REFERENCE[kind], PHRASES[kind]), FS).integrated;
    for (const [name, v] of Object.entries(VOICES)) {
      const ch = await render(v.make, PHRASES[v.kind]);
      await save(name, ch);
      const peak = peakOf(ch);
      const bad = ch.some((c) => c.some((x) => !Number.isFinite(x)));
      let first = -1;
      for (let i = 0; i < ch[0]!.length; i++) if (Math.abs(ch[0]![i]!) > peak * 0.02) { first = i; break; }
      const lateMs = (first / FS - 0.1) * 1000;
      const lu = loudness(ch, FS).integrated - refs[v.kind]!;
      add(`${v.title}: sounds, on time, without clipping`, !bad && peak > 0.01 && peak < 1 && lateMs > (name === 'voice' || name === 'voiceLow' ? -20 : -1) && lateMs < 40, `peak ${peak.toFixed(2)}, onset ${lateMs.toFixed(1)} ms`);
      // Within 1.5 LU of the sound it stands beside, so swapping it in keeps the mix.
      add(`${v.title}: as loud as the ${v.kind === 'tune' ? 'soft pluck' : v.kind === 'pad' ? 'saw pad' : 'synth bass'}`, Math.abs(lu) <= 1.5, `${lu >= 0 ? '+' : ''}${lu.toFixed(1)} LU`);
      // In tune: a held note, unbent, measured after any attack.
      const pitch = v.kind === 'bass' ? 48 : 69;
      const held = await render(v.make, [[0, pitch, 1.4]], neutralColour(), 2);
      // (The low singer sings it an octave down.)
      const sounding = pitch + (name === 'voiceLow' ? BODIES.low.shift : 0);
      const off = [0.5, 0.7, 0.9, 1.1].map((t) => cents(pitchAt(held[0]!, 0.1 + t, 0.06), sounding));
      const mean = off.reduce((a, b) => a + b, 0) / off.length;
      add(`${v.title}: in tune`, Math.abs(mean) <= (v.kind === 'pad' ? 15 : 10), `${mean >= 0 ? '+' : ''}${mean.toFixed(1)} cents (A${v.kind === 'bass' ? 2 : 4})`);
    }

    // The learned voice (LEADS 18, stage 2: a network taught by VocalSet's singers), a woman's and a man's: it sounds, as loud as the
    // soft pluck, in tune, its vowels told apart, its consonants heard.
    {
      const learned = async (sex: 'f' | 'm', notes: Sung[], seconds = 5, velocity = 0.8, rough = 0): Promise<Float32Array[]> => {
        const off = new OfflineAudioContext(2, Math.round(seconds * FS), FS);
        const nets = await prepareVoiceNets(off, '/');
        const inst = new LearnedVoice(off, nets[sex], neutralColour(), sex === 'm' ? BODIES.low : BODIES.high, rough);
        inst.output.connect(off.destination);
        for (const [at, pitch, length, sing] of notes) inst.play({ time: 0.1 + at, pitch, velocity, duration: length, sing });
        const buf = await off.startRendering();
        return [buf.getChannelData(0), buf.getChannelData(1)];
      };
      for (const sex of ['f', 'm'] as const) {
        const who = sex === 'f' ? 'Learned voice (a woman\'s)' : 'Learned voice (a man\'s)';
        const ch = await learned(sex, PHRASES.tune);
        await save(`learned-${sex}`, ch);
        const peak = peakOf(ch);
        const bad = ch.some((c) => c.some((x) => !Number.isFinite(x)));
        add(`${who}: sounds, without clipping`, !bad && peak > 0.01 && peak < 1, `peak ${peak.toFixed(2)}`);
        const lu = loudness(ch, FS).integrated - refs.tune!;
        add(`${who}: as loud as the soft pluck`, Math.abs(lu) <= 1.5, `${lu >= 0 ? '+' : ''}${lu.toFixed(1)} LU`);
        const held = await learned(sex, [[0, 69, 1.4]], 2);
        const sounding = 69 + (sex === 'm' ? BODIES.low.shift : 0);
        const off = [0.5, 0.7, 0.9, 1.1].map((t) => cents(pitchAt(held[0]!, 0.1 + t, 0.06), sounding));
        const mean = off.reduce((a, b) => a + b, 0) / off.length;
        add(`${who}: in tune`, Math.abs(mean) <= 10, `${mean >= 0 ? '+' : ''}${mean.toFixed(1)} cents`);
        const vc = async (vowel: Inflection['vowel']) => powerCentroid((await learned(sex, [[0, 67, 1, { vowel }]], 1.5))[0]!, 0.4, 0.3);
        const [oo, ee, ah] = [await vc('oo'), await vc('ee'), await vc('ah')];
        add(`${who}: sings different vowels (ooh darker than aah and ee, by power)`, ah > oo * 1.3 && ee > oo * 1.3, `centroid oo ${oo.toFixed(0)} Hz, ah ${ah.toFixed(0)} Hz, ee ${ee.toFixed(0)} Hz`);
        const x = (await learned(sex, [[0, 67, 0.4, { vowel: 'ah', consonant: 's' }]], 1))[0]!;
        const d = 10 * Math.log10((highEnergy(x, 0.04, 0.04, 0) / 0.04) / Math.max(1e-12, highEnergy(x, 0.25, 0.1, 0) / 0.1));
        add(`${who}: "s" heard, 4–14 dB under its vowel`, d > -14 && d < -4, `${d.toFixed(1)} dB`);
        // The singer's own rasp on pushed notes (a style's voiceGrit): more up top, at about the same loudness.
        const [plain, raspy] = [await learned(sex, PHRASES.tune, 5, 0.95), await learned(sex, PHRASES.tune, 5, 0.95, 0.3)];
        const share = (y: Float32Array[]) => highEnergy(y[0]!, 0.1, 3.5, 1500) / Math.max(1e-12, highEnergy(y[0]!, 0.1, 3.5, 0));
        const rlu = loudness(raspy, FS).integrated - loudness(plain, FS).integrated;
        add(`${who}: with a rasp, rougher at about the same loudness`, share(raspy) > 1.3 * share(plain) && Math.abs(rlu) <= 1.5, `energy above 1.5 kHz ×${(share(raspy) / share(plain)).toFixed(2)}, ${rlu >= 0 ? '+' : ''}${rlu.toFixed(1)} LU`);
      }
    }

    // The voice as a person's (16 Dec): measured against the voice as it was (voiceSource.human false). Its level beside the soft pluck
    // is checked above; here the brightness as a note opens, the presence band, and the size of the jitter and shimmer themselves.
    {
      const HUMAN0 = voiceSource.human;
      const take = async (human: boolean) => {
        voiceSource.human = human;
        try {
          return (await render((c, k) => new Voice(c, k), [[0, 64, 1.4, { vowel: 'ah' }]], neutralColour(), 2))[0]!;
        } finally {
          voiceSource.human = HUMAN0;
        }
      };
      const [was, now] = [await take(false), await take(true)];
      const bloom = (x: Float32Array) => bandOver(x, 0.3, 0.15, 1500, 20000) - bandOver(x, 0.1, 0.04, 1500, 20000);
      add('Voice as a person: brighter as the note opens than as it starts', bloom(now) > bloom(was) + 1.5, `+${bloom(now).toFixed(1)} dB above 1.5 kHz from the start to the held note (was ${bloom(was) >= 0 ? '+' : ''}${bloom(was).toFixed(1)})`);
      const presence = (x: Float32Array) => bandOver(x, 0.4, 0.6, 3000, 4500);
      const top = (x: Float32Array) => bandOver(x, 0.4, 0.6, 6000, 20000);
      // (Against VocalSet's singers on the same vowel and note, mid loudness: −22.5 dB at 3-4.5 kHz, −46.5 above 6 kHz, by
      // tools/learn-voice.py; the voice as it was had −53 and −89.)
      add('Voice as a person: the presence near 3.5 kHz within 5 dB of real singers\'', Math.abs(presence(now) + 22.5) <= 5 && top(now) >= top(was) - 1, `3-4.5 kHz ${presence(now).toFixed(1)} dB (singers −22.5; was ${presence(was).toFixed(1)}); above 6 kHz ${top(now).toFixed(1)} (singers −46.5; was ${top(was).toFixed(1)})`);
      // The jitter and shimmer as the voice makes them: its noise through the same filters, measured.
      const off = new OfflineAudioContext(1, FS, FS);
      const n = noiseSource(off, 0, 1);
      const lp = off.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 45;
      n.connect(lp).connect(off.destination);
      const b = (await off.startRendering()).getChannelData(0);
      const r = rmsOf(b, 0.2, 0.8);
      add('Voice as a person: jitter of a few cents, never a wobble', r * 150 > 2 && r * 150 < 8, `${(r * 150).toFixed(1)} cents rms (lowpassed at 45 Hz)`);
    }

    // A person sings (24 Nov): each note found from a little off and settling; high notes strained flat; a trained
    // singer surer. Averaged over a few notes (each finds its note its own way).
    {
      const settling = async (make: Make, pitch: number) => {
        let early = 0;
        let held = 0;
        // (Eight notes, 16 Dec: with the voice's jitter, four were too few to average a coarse pitch reading over.)
        for (let k = 0; k < 8; k++) {
          const x = (await render(make, [[0.05 * k, pitch, 1]], neutralColour(), 1.6))[0]!;
          early += Math.abs(cents(pitchAt(x, 0.1 + 0.05 * k + 0.02, 0.03), pitch));
          held += cents(pitchAt(x, 0.1 + 0.05 * k + 0.45, 0.1), pitch);
        }
        return { early: early / 8, held: held / 8 };
      };
      const mid = await settling((c, k) => new Voice(c, k), 67);
      const top = await settling((c, k) => new Voice(c, k), 77);
      const chorister = await settling((c, k) => new Voice(c, k, true, trainedAs(BODIES.high, 0.85)), 67);
      add('Voice: finds each note (starts off, settles)', mid.early > 5 && Math.abs(mid.held) < 6, `${mid.early.toFixed(1)} cents off at 20 ms, ${mid.held.toFixed(1)} held`);
      add('Voice: strains flat at the top of the range', top.held < mid.held - 5, `held ${top.held.toFixed(1)} cents on F5, ${mid.held.toFixed(1)} on G4`);
      add('Voice: a trained singer finds the note surer', chorister.early < mid.early * 0.5, `${chorister.early.toFixed(1)} cents off at 20 ms, against ${mid.early.toFixed(1)}`);
    }

    // The choir (24 Nov): four parts together a little over the backing singers' three oohs, each part in tune and the
    // sections across the stage.
    {
      const sung = async (notes: { pitch: number; choir?: Note['choir'] }[], lite = false) => {
        const off = new OfflineAudioContext(2, 3 * FS, FS);
        const b = new Backing(off, neutralColour(), lite, 'high');
        b.output.connect(off.destination);
        for (const n of notes) b.play({ time: 0.1, pitch: n.pitch, velocity: 0.42, duration: 2, sing: { vowel: 'ah', swell: 0.35, vibrato: 0.5 }, ...(n.choir ? { choir: n.choir } : {}) });
        const r = await off.startRendering();
        return [r.getChannelData(0), r.getChannelData(1)];
      };
      const oohs = loudness(await sung([{ pitch: 57 }, { pitch: 64 }, { pitch: 69 }]), FS).integrated;
      const four = [{ pitch: 45, choir: 'choirbass' as const }, { pitch: 52, choir: 'tenor' as const }, { pitch: 61, choir: 'alto' as const }, { pitch: 69, choir: 'soprano' as const }];
      const all = await sung(four);
      const lu = loudness(all, FS).integrated - oohs;
      const inner = loudness(await sung(four.slice(1, 3)), FS).integrated - oohs;
      add('Choir of sections: four parts about as loud as three oohs, two parts under them', lu > -2 && lu < 4 && inner < lu, `${lu.toFixed(1)} LU, the inner two ${inner.toFixed(1)}`);
      const off: string[] = [];
      let worst = 0;
      for (const n of four) {
        const x = (await sung([n], true))[0]!;
        const full = await sung([n]);
        const y = full[0]!.map((v, i) => v + full[1]![i]!);
        const c = cents(pitchAt(n.choir === 'tenor' || n.choir === 'alto' ? x : y, 1, 0.2), n.pitch);
        off.push(c.toFixed(0));
        worst = Math.max(worst, Math.abs(c));
      }
      add('Choir of sections: each part in tune', worst < 15, `${off.join(', ')} cents (bass, tenor, alto, soprano)`);
    }

    // The lead's range (24 Nov): towards opera, trained, a wide vibrato and the singer's ring; towards pop the opposite.
    {
      const sung = async (r: number) => (await render((c, k) => new Voice(c, k, true, singerFor('high', r)), [[0, 69, 2, { vowel: 'ah', vibrato: 1 }]], neutralColour(), 2.6))[0]!;
      const [pop, opera] = [await sung(0.2), await sung(1)];
      const ringOf = (x: Float32Array) => {
        // The share of a held note between 2.4 and 3.5 kHz.
        let part = 0;
        for (let f = 440; f < 6000; f += 440) if (f > 2400 && f < 3500) part += mag(x, f, 0.4, 0.4) ** 2;
        let all = 0;
        for (let f = 440; f < 6000; f += 440) all += mag(x, f, 0.4, 0.4) ** 2;
        return 10 * Math.log10(part / all);
      };
      const mag = (x: Float32Array, hz: number, at: number, seconds: number) => {
        let re = 0;
        let im = 0;
        for (let i = Math.round(at * FS); i < Math.round((at + seconds) * FS); i++) {
          re += x[i]! * Math.cos((2 * Math.PI * hz * i) / FS);
          im += x[i]! * Math.sin((2 * Math.PI * hz * i) / FS);
        }
        return Math.hypot(re, im);
      };
      const wide = (x: Float32Array) => {
        const c = Array.from({ length: 40 }, (_, i) => cents(pitchAt(x, 1.1 + 0.02 * i, 0.03), 69));
        return Math.max(...c) - Math.min(...c);
      };
      add('Voice: the operatic end rings (the singer’s formant), and shakes wider', ringOf(opera) > ringOf(pop) + 3 && wide(opera) > wide(pop) * 1.3, `ring ${ringOf(pop).toFixed(1)} dB pop, ${ringOf(opera).toFixed(1)} opera; vibrato ${wide(pop).toFixed(0)} and ${wide(opera).toFixed(0)} cents across`);
      const lus = [loudness(await render((c, k) => new Voice(c, k, true, singerFor('high', 0)), PHRASES.tune), FS).integrated, loudness(await render((c, k) => new Voice(c, k, true, singerFor('high', 1)), PHRASES.tune), FS).integrated];
      add('Voice: as loud from pop to opera', Math.abs(lus[0]! - lus[1]!) <= 1.5, `${(lus[1]! - lus[0]!).toFixed(1)} LU`);
      const duo = await render((c, k) => new Duet(c, k, [singerFor('high', 0.4), singerFor('low', 0.4)]), PHRASES.tune);
      const one = loudness(await render((c, k) => new Voice(c, k, true, singerFor('high', 0.4)), PHRASES.tune), FS).integrated;
      add('Voice: the pair about as loud as one', Math.abs(loudness(duo, FS).integrated - one) <= 1.5 && duo[0]!.every(Number.isFinite), `${(loudness(duo, FS).integrated - one).toFixed(1)} LU`);
      // The backing singers (a man under a high lead): in tune up where the harmonies are written.
      for (const lead of ['high', 'low'] as const) {
        const off: string[] = [];
        let worst = 0;
        for (const p of [55, 62, 69, 74]) {
          const ch = await render((c, k) => new Backing(c, k, false, lead), [[0, p, 1.4]], neutralColour(), 2);
          for (const x of ch) {
            const c = [0.6, 0.8, 1].map((t) => cents(pitchAt(x, 0.1 + t, 0.08), p)).reduce((m, v) => m + v / 3, 0);
            off.push(c.toFixed(0));
            worst = Math.max(worst, Math.abs(c));
          }
        }
        add(`Backing singers, ${lead} lead: in tune wherever the harmony is`, worst <= 14, `${off.join(' ')} cents (each side, G3 to D5; they sing 6 cents apart from the note on purpose)`);
      }
    }

    // The low singer is a bigger body, not the high one slowed down: on the same note, his "aah" sits lower.
    {
      const at = async (make: Make) => centroid((await render(make, [[0, 57, 1, { vowel: 'ah' }]], neutralColour(), 1.5))[0]!, 0.4, 0.3);
      const [her, him] = [await at((c, k) => new Voice(c, k)), await at((c, k) => new Voice(c, k, true, { ...BODIES.low, shift: 0 }))];
      add('Voice: the low singer is a bigger body (darker on the same note)', him < her * 0.92, `centroid on A3 "aah": high singer ${her.toFixed(0)} Hz, low ${him.toFixed(0)} Hz`);
    }

    // The voice's vowels: "aah" sits higher in the spectrum than "ooh", and "mm" lowest.
    const vowelCentroid = async (vowel: Inflection['vowel']) => centroid((await render(VOICES.voice!.make, [[0, 67, 1, { vowel }]], neutralColour(), 1.5))[0]!, 0.4, 0.3);
    const [oo, ah, mm] = [await vowelCentroid('oo'), await vowelCentroid('ah'), await vowelCentroid('mm')];
    add('Voice: sings different vowels (ooh, aah, mm)', ah > oo * 1.3 && oo > mm, `centroid mm ${mm.toFixed(0)} Hz, oo ${oo.toFixed(0)} Hz, ah ${ah.toFixed(0)} Hz`);

    // Even across the range: no note jumps out where a harmonic lands on a resonance (the voice, every vowel).
    for (const name of ['voice', 'talkbox'] as const) {
      const levels: number[] = [];
      for (const vowel of ['oo', 'ah', 'eh'] as const) {
        for (let p = 53; p <= 89; p += 3) levels.push(loudness(await render(VOICES[name]!.make, [[0, p, 0.9, { vowel }]], neutralColour(), 1.2), FS).integrated);
      }
      const range = Math.max(...levels) - Math.min(...levels);
      add(`${VOICES[name]!.title}: even from low to high, on every vowel`, range <= 8, `${range.toFixed(1)} LU between the loudest and softest note (F3 to F6)`);
    }

    // A scoop starts low and arrives; a slide starts from the last note; vibrato waits, then shakes.
    const track = (x: Float32Array, from: number, to: number, pitch: number) => {
      const out: number[] = [];
      for (let t = from; t < to; t += 0.02) out.push(cents(pitchAt(x, 0.1 + t, 0.04), pitch));
      return out;
    };
    const spread = (xs: number[]) => {
      const m = xs.reduce((a, b) => a + b, 0) / xs.length;
      return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length);
    };
    for (const name of ['voice', 'lead'] as const) {
      const make = VOICES[name]!.make;
      const scooped = (await render(make, [[0, 69, 0.8, { scoop: 120 }]], neutralColour(), 1.5))[0]!;
      const start = cents(pitchAt(scooped, 0.11, 0.03), 69);
      const settled = cents(pitchAt(scooped, 0.45, 0.06), 69);
      add(`${VOICES[name]!.title}: scoops up into a note`, start < -40 && Math.abs(settled) < 12, `${start.toFixed(0)} cents at the start, ${settled.toFixed(0)} after 0.35 s`);
      const shaken = (await render(make, [[0, 69, 1.8, { vibrato: 1 }]], neutralColour(), 2.5))[0]!;
      const early = spread(track(shaken, 0.04, 0.2, 69));
      const late = spread(track(shaken, 0.9, 1.7, 69));
      add(`${VOICES[name]!.title}: vibrato waits, then grows`, early < 6 && late > 8, `spread ${early.toFixed(1)} cents in the first 0.2 s, ${late.toFixed(1)} later`);
    }

    // The colour moves the timbre: the same note brighter and darker.
    for (const name of ['lead', 'brass', 'square', 'voice'] as const) {
      const make = VOICES[name]!.make;
      const at = async (bright: number) => centroid((await render(make, [[0, 64, 1]], { bright, energy: 0.5, warmth: 0.5 }, 1.5))[0]!, 0.5, 0.3);
      const [dark, light] = [await at(0), await at(1)];
      add(`${VOICES[name]!.title}: follows the colour (dark to bright)`, light > dark * 1.2, `centroid ${dark.toFixed(0)} Hz dark, ${light.toFixed(0)} Hz bright`);
    }

    // Consonants: a "t" clicks (more high-frequency energy around the start than a bare vowel), a closing "t" stops the
    // note (less sound just after it ends), and scat is as loud as sung notes.
    const voice = VOICES.voice!.make;
    const bare = await render(voice, [[0, 67, 0.4, { vowel: 'ah' }]], neutralColour(), 1);
    const tee = await render(voice, [[0, 67, 0.4, { vowel: 'ah', consonant: 't' }]], neutralColour(), 1);
    const click = (x: Float32Array[]) => highEnergy(x[0]!, 0.075, 0.03, 3000);
    add('Voice: a "t" clicks', click(tee) > 2 * click(bare), `energy above 3 kHz at the start ×${(click(tee) / Math.max(1e-12, click(bare))).toFixed(1)}`);
    const stopped = await render(voice, [[0, 67, 0.4, { vowel: 'ah', stop: 't' }]], neutralColour(), 1);
    const tail = (x: Float32Array[]) => highEnergy(x[0]!, 0.1 + 0.4 + 0.06, 0.08, 0);
    add('Voice: a closing "t" stops the note', tail(stopped) < 0.3 * tail(bare), `sound 60–140 ms after the end ×${(tail(stopped) / Math.max(1e-12, tail(bare))).toFixed(2)}`);
    // The words' consonants (22 Nov): an "s" hisses ahead of the note (the vowel lands on the beat); an "m" hums with
    // the lips shut before it opens, ahead of the beat (darker in the 40 ms before the note than the open vowel later).
    const ess = await render(voice, [[0, 67, 0.4, { vowel: 'ah', consonant: 's' }]], neutralColour(), 1);
    const ahead = (x: Float32Array[]) => highEnergy(x[0]!, 0.03, 0.06, 5000);
    add('Voice: an "s" hisses ahead of the note', ahead(ess) > 5 * ahead(bare), `energy above 5 kHz before it ×${(ahead(ess) / Math.max(1e-12, ahead(bare))).toFixed(1)}`);
    const em = (await render(voice, [[0, 67, 0.5, { vowel: 'ah', consonant: 'm' }]], neutralColour(), 1))[0]!;
    const [lipsShut, lipsOpen] = [centroid(em, 0.058, 0.03), centroid(em, 0.35, 0.1)];
    add('Voice: an "m" hums before it opens', lipsShut < 0.8 * lipsOpen, `centroid ${lipsShut.toFixed(0)} Hz lips shut, ${lipsOpen.toFixed(0)} Hz open`);
    // No wah (the author, 22 Nov: "still getting a bit of wah-wah with the latin words"): from a consonant the mouth
    // reaches its vowel within about 40 ms, as a real mouth does; a slow sweep of its resonances is a wah pedal. The
    // centroid 30–50 ms in, against the settled vowel 200–260 ms in, for "la", "na", "da" and "ma" on "ah".
    for (const c of ['l', 'n', 'd', 'm'] as const) {
      const x = (await render(voice, [[0, 67, 0.5, { vowel: 'ah', consonant: c }]], neutralColour(), 1))[0]!;
      const [early, settled] = [centroid(x, 0.13, 0.02), centroid(x, 0.3, 0.06)];
      const off = Math.abs(1 - early / settled);
      add(`Voice: "${c}ah" opens to its vowel quickly (no wah)`, off < 0.15, `centroid at 30–50 ms ${early.toFixed(0)} Hz, settled ${settled.toFixed(0)} Hz (${(100 * off).toFixed(0)}% off)`);
    }
    // No warble on a held note (22 Nov, "a wabbidy-wah at the end of the phrase"): the vibrato moves the note's
    // harmonics across the mouth's resonances, and where one sits on a resonance the level pulses with the vibrato.
    // The loudness over a held, shaking note, in 25 ms frames: its swing in dB, for each vowel low and high.
    for (const [vowel, pitch] of [['oo', 67], ['oh', 67], ['ah', 67], ['ee', 72], ['oo', 60]] as const) {
      const x = (await render(voice, [[0, pitch, 1.4, { vowel, vibrato: 0.8 }]], neutralColour(), 1.8))[0]!;
      const frames: number[] = [];
      for (let a = 0.7; a < 1.4; a += 0.025) frames.push(10 * Math.log10(highEnergy(x, a, 0.025, 0) + 1e-12));
      const swing = Math.max(...frames) - Math.min(...frames);
      add(`Voice: a held "${vowel}" (${pitch}) shakes in pitch, not in level`, swing < 3, `level swings ${swing.toFixed(1)} dB`);
    }
    // The front of an "l" and the click of an "n" (22 Nov): the tongue leaving the ridge is a bright tick on the beat.
    for (const c of ['l', 'n'] as const) {
      const x = await render(voice, [[0, 67, 0.4, { vowel: 'ah', consonant: c }]], neutralColour(), 1);
      const tick = (y: Float32Array[]) => highEnergy(y[0]!, 0.098, 0.012, 2500);
      add(`Voice: "${c}a" ticks as the tongue leaves the ridge`, tick(x) > 4 * tick(bare), `energy above 2.5 kHz at the release ×${(tick(x) / Math.max(1e-12, tick(bare))).toFixed(1)}`);
    }
    // Consonants you can hear (22 Nov, the author: "I can't hear the differences on the alphabet board at all"): each
    // against its own vowel, in dB. A sung "s" or "sh" 4–14 dB under the vowel; a "t" or "k" burst cracking within 10
    // dB of it (peak against the vowel's peak).
    const db = (a: number, b: number) => 10 * Math.log10(a / Math.max(1e-12, b));
    for (const c of ['s', 'sh'] as const) {
      const x = (await render(voice, [[0, 67, 0.4, { vowel: 'ah', consonant: c }]], neutralColour(), 1))[0]!;
      const hissE = highEnergy(x, 0.04, 0.04, 0) / 0.04;
      const vowelE = highEnergy(x, 0.25, 0.1, 0) / 0.1;
      const d = db(hissE, vowelE);
      add(`Voice: "${c}" heard, 4–14 dB under its vowel`, d > -14 && d < -4, `${d.toFixed(1)} dB`);
    }
    // A "t" or "k" is its breath (22 Nov: the clicks were a typewriter's): over the 25 ms before the beat, air you can
    // hear (6–30 dB under the vowel, where a bare vowel is silent), with no voice in it yet (the voice onset time).
    for (const c of ['t', 'k', 'p'] as const) {
      const x = await render(voice, [[0, 67, 0.4, { vowel: 'ah', consonant: c }]], neutralColour(), 1);
      const before = highEnergy(x[0]!, 0.075, 0.025, 0) / 0.025;
      const vowelE = highEnergy(x[0]!, 0.25, 0.1, 0) / 0.1;
      const quiet = highEnergy(bare[0]!, 0.075, 0.025, 0) / 0.025;
      const d = db(before, vowelE);
      add(`Voice: a "${c}" breathes before the voice`, d > -30 && d < -6 && before > 10 * quiet, `${d.toFixed(1)} dB under the vowel; ×${(before / Math.max(1e-12, quiet)).toFixed(0)} a bare vowel's start`);
    }
    // A held note running into a "t" (as one held over a bar line does): the voice shuts it ~115 ms before, as the
    // author's own did (22 Nov: 110-130 ms: ~65 ms of silence, then the t's breath), not just the 10 ms of its end.
    {
      const x = (await render(voice, [[0, 67, 0.6, { vowel: 'ah' }], [0.6, 67, 0.4, { vowel: 'ah', consonant: 't' }]], neutralColour(), 1.2))[0]!;
      const pow = (from: number, secs: number) => {
        let e = 0;
        for (let i = Math.round(from * FS); i < Math.round((from + secs) * FS); i++) e += x[i]! * x[i]!;
        return e / (secs * FS);
      };
      const d = db(pow(0.1 + 0.6 - 0.1, 0.03), pow(0.1 + 0.25, 0.2));
      add('Voice: a held note shuts before the next note\'s "t"', d < -20, `${d.toFixed(1)} dB, 70-100 ms before the "t" (the silence before its breath, ~55 ms), against the held note`);
    }
    // "Ba", "da", "ga": told apart by where the second resonance comes from (low for the lips, high for the tongue),
    // so over their first 25 ms "ba" has the least energy around 1.5–2.5 kHz, against the settled vowel.
    const f2: number[] = [];
    for (const c of ['b', 'd', 'g'] as const) {
      const x = (await render(voice, [[0, 67, 0.4, { vowel: 'ah', consonant: c }]], neutralColour(), 1))[0]!;
      f2.push(bandShare(x, 0.1, 1500, 2500) - bandShare(x, 0.3, 1500, 2500));
    }
    add('Voice: "ba", "da" and "ga" differ at their start', f2[1]! - f2[0]! > 3 && f2[2]! - f2[0]! > 3, `share of energy at 1.5–2.5 kHz over the first 21 ms, against the vowel: ba ${f2[0]!.toFixed(1)}, da ${f2[1]!.toFixed(1)}, ga ${f2[2]!.toFixed(1)} dB`);
    await save('scat', await render(voice, SCAT));
    await save('latin', await render(voice, LATIN));
    await save('scat-sax-like-lead', await render(VOICES.lead!.make, SCAT));
    for (const name of ['voice', 'lead', 'talkbox'] as const) {
      const lu = loudness(await render(VOICES[name]!.make, SCAT), FS).integrated - loudness(await render(VOICES[name]!.make, PHRASES.tune), FS).integrated;
      add(`${VOICES[name]!.title}: scat as loud as sung`, Math.abs(lu) <= 2, `${lu >= 0 ? '+' : ''}${lu.toFixed(1)} LU`);
    }
    // The plunger: synth brass on a "w" opens from dark to bright ("wah").
    const wah = (await render(VOICES.brass!.make, [[0, 64, 0.8, { consonant: 'w' }]], neutralColour(), 1.2))[0]!;
    const [shut, opened] = [centroid(wah, 0.1, 0.04), centroid(wah, 0.35, 0.2)];
    add('Synth brass: a "w" says "wah" (plunger)', opened > shut * 1.3, `centroid ${shut.toFixed(0)} Hz closed, ${opened.toFixed(0)} Hz open`);
    const leadAccent = async (consonant: 't' | 'd') => peakOf(await render(VOICES.lead!.make, [[0, 67, 0.4, { consonant }]], neutralColour(), 0.6));
    const [lt, ld] = [await leadAccent('t'), await leadAccent('d')];
    add('Analog lead: a "t" accents, a "d" is soft', lt > ld * 1.1, `peak ${lt.toFixed(2)} on t, ${ld.toFixed(2)} on d`);

    // The recorded winds and strings bend too: a violin's held note with vibrato shakes, without it doesn't.
    const violin = await loadSampleSet('/sounds/violin');
    const bow = async (sing?: Inflection) => {
      const off = new OfflineAudioContext(2, 2.5 * FS, FS);
      const s = new Sampler(off, violin, { sings: 0.75 });
      s.output.connect(off.destination);
      s.play({ time: 0.1, pitch: 69, velocity: 0.8, duration: 1.8, sing });
      return (await off.startRendering()).getChannelData(0);
    };
    const plain = spread(track(await bow(), 0.9, 1.6, 69));
    const sung = spread(track(await bow({ vibrato: 1 }), 0.9, 1.6, 69));
    add('Violin (recorded): bends as a singer when asked', sung > plain + 4, `spread ${plain.toFixed(1)} cents plain, ${sung.toFixed(1)} with vibrato`);
    // ... and bites a "t" with the bow: a stronger start than a soft "d".
    const bitten = async (consonant: 't' | 'd') => {
      const off = new OfflineAudioContext(2, 1 * FS, FS);
      const s = new Sampler(off, violin, { sings: 0.75, tongue: 'bow' });
      s.output.connect(off.destination);
      s.play({ time: 0.1, pitch: 69, velocity: 0.8, duration: 0.5, sing: { consonant } });
      const x = (await off.startRendering()).getChannelData(0);
      return highEnergy(x, 0.09, 0.06, 0);
    };
    const [vt, vd] = [await bitten('t'), await bitten('d')];
    add('Violin (recorded): bites a "t", eases into a "d"', vt > vd * 1.3, `start energy ×${(vt / Math.max(1e-12, vd)).toFixed(2)}`);
    // The effort of holding a note: a long, high note wanders and trembles more as it goes on, in pitch and level,
    // without a vibrato asked for, and stays in tune on average.
    for (const name of ['voice', 'lead', 'whistle'] as const) {
      const held = (await render(VOICES[name]!.make, [[0, 79, 2.2, { vowel: 'ah' }]], neutralColour(), 2.8))[0]!;
      const early = track(held, 0.15, 0.5, 79);
      const late = track(held, 1.5, 2.0, 79);
      const mean = [...early, ...late].reduce((a, b) => a + b, 0) / (early.length + late.length);
      add(`${VOICES[name]!.title}: a held note wavers more as it goes on`, spread(late) > spread(early) * 1.6 && spread(late) > 2 && Math.abs(mean) < 12, `spread ${spread(early).toFixed(1)} cents early, ${spread(late).toFixed(1)} late; mean ${mean.toFixed(1)}`);
      const rmsAt = (from: number) => Array.from({ length: 10 }, (_, k) => Math.sqrt(highEnergy(held, 0.1 + from + k * 0.04, 0.04, 0) / (0.04 * FS)));
      const unevenness = (xs: number[]) => {
        const m = xs.reduce((a, b) => a + b, 0) / xs.length;
        return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length) / m;
      };
      add(`${VOICES[name]!.title}: the breath behind it is uneven`, unevenness(rmsAt(1.5)) > 0.005, `level varies ${(100 * unevenness(rmsAt(1.5))).toFixed(1)}% late in the note`);
    }

    // What each instrument takes from the singer: a clarinet slurs without gliding and starts a soft syllable plainly
    // (no swell in, no "wah"); the voice glides.
    const clarinet = await loadSampleSet('/sounds/clarinet');
    const clar = async (sing: Inflection) => {
      const off = new OfflineAudioContext(2, 1.5 * FS, FS);
      const s = new Sampler(off, clarinet, { sings: 0.35, tongue: 'reed', playing: PLAYINGS.clarinet });
      s.output.connect(off.destination);
      s.play({ time: 0.1, pitch: 69, velocity: 0.8, duration: 0.9, sing });
      return (await off.startRendering()).getChannelData(0);
    };
    const slurred = await clar({ vowel: 'ah', slideFrom: -3 });
    const start = cents(pitchAt(slurred, 0.13, 0.04), 69);
    add('Clarinet: a slur goes straight to the note (no glide)', Math.abs(start) < 25, `${start.toFixed(0)} cents at the start`);
    const rise = (x: Float32Array) => highEnergy(x, 0.5, 0.1, 0) / Math.max(1e-12, highEnergy(x, 0.12, 0.1, 0));
    const [softly, plainly] = [await clar({ vowel: 'ah', consonant: 'l', swell: 0.6 }), await clar({ vowel: 'ah' })];
    add('Clarinet: a soft syllable and a swell start as a plain note does (no "wah")', rise(softly) < 1.1 * rise(plainly), `level later over the start ×${rise(softly).toFixed(2)}, a plain note ×${rise(plainly).toFixed(2)}`);

    // With grit, the voice rasps (a shouted pub chorus): more of its sound up high, at about the same loudness.
    {
      // (The band's grit is kept off the voice since 18 Dec, voiceTone.clean; ?voice=old puts it back, and that is what is checked here.)
      const CLEAN0 = voiceTone.clean;
      voiceTone.clean = false;
      let clean: Float32Array[];
      let raspy: Float32Array[];
      try {
        clean = await render(VOICES.voice!.make, PHRASES.tune, neutralColour());
        raspy = await render(VOICES.voice!.make, PHRASES.tune, { ...neutralColour(), grit: 0.5 });
      } finally {
        voiceTone.clean = CLEAN0;
      }
      const share = (x: Float32Array[]) => highEnergy(x[0]!, 0.1, 3.5, 2500) / Math.max(1e-12, highEnergy(x[0]!, 0.1, 3.5, 0));
      const lu = loudness(raspy, FS).integrated - loudness(clean, FS).integrated;
      add('Voice: with grit it rasps, at about the same loudness', share(raspy) > 1.3 * share(clean) && Math.abs(lu) <= 2.5, `energy above 2.5 kHz ×${(share(raspy) / share(clean)).toFixed(2)}, ${lu >= 0 ? '+' : ''}${lu.toFixed(1)} LU`);
    }

    // With grit, the fiddle's bow scratches (an organic session): more noise up high, from the attack and under the note.
    {
      const fiddle = async (grit: number) => {
        const off = new OfflineAudioContext(2, 1.5 * FS, FS);
        const s = new Sampler(off, violin, { sings: 0.75, tongue: 'bow', playing: PLAYINGS.violin, shade: { ...neutralColour(), grit } });
        s.output.connect(off.destination);
        s.play({ time: 0.1, pitch: 69, velocity: 0.8, duration: 0.9, sing: { consonant: 't' } });
        return (await off.startRendering()).getChannelData(0);
      };
      const [smooth, rough] = [await fiddle(0), await fiddle(0.5)];
      // The two differ only by the scratch: its level against the note's, audible but well under it.
      let d = 0;
      let e = 0;
      for (let i = 0; i < smooth.length; i++) {
        d += (rough[i]! - smooth[i]!) ** 2;
        e += smooth[i]! ** 2;
      }
      const db = 10 * Math.log10(Math.max(1e-12, d / e));
      add('Violin: with grit the bow scratches, under the note', db > -26 && db < -8, `the scratch ${db.toFixed(1)} dB under the note`);
    }

    // The bodhrán: its open stroke about as loud as a kick drum, pressed and tip strokes softer; the vibraslap rattles
    // for about a second.
    {
      const hits = async (make: (c: BaseAudioContext) => Instrument, pitch: number) => {
        const off = new OfflineAudioContext(2, 2 * FS, FS);
        const i = make(off);
        i.output.connect(off.destination);
        for (let k = 0; k < 4; k++) i.play({ time: 0.1 + 0.4 * k, pitch, velocity: 0.9, duration: 0.2 });
        const b = await off.startRendering();
        return [b.getChannelData(0), b.getChannelData(1)];
      };
      const kick = loudness(await hits((c) => new Kick(c), 36), FS).integrated;
      const open = loudness(await hits((c) => new Bodhran(c), 110), FS).integrated - kick;
      const tip = loudness(await hits((c) => new Bodhran(c), 112), FS).integrated - kick;
      // Crescendo's orchestra (24 Nov): timpani near a kick's loudness and in tune; the side drum near a kit snare's.
      const timp = loudness(await hits((c) => new Timpani(c), 43), FS).integrated - kick;
      const kettle = await hits((c) => new Timpani(c), 43);
      // (Its modes at 1, 1.5, 2 and 2.44 confuse an autocorrelation: the energy at the note against a semitone either side.)
      const goertzel = (x: Float32Array, hz: number) => {
        let s1 = 0, s2 = 0;
        const k = 2 * Math.cos((2 * Math.PI * hz) / FS);
        for (let i = Math.round(0.1 * FS); i < Math.round(0.4 * FS); i++) [s1, s2] = [x[i]! + k * s1 - s2, s1];
        return s1 * s1 + s2 * s2 - k * s1 * s2;
      };
      const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
      const [at, below, above] = [goertzel(kettle[0]!, hz(43)), goertzel(kettle[0]!, hz(42)), goertzel(kettle[0]!, hz(44))];
      const timpCents = at > 4 * Math.max(below, above) ? 0 : 100;
      add('Timpani: about as loud as a kick, and in tune', Math.abs(timp) <= 4 && Math.abs(timpCents) <= 25, `${timp.toFixed(1)} LU against the kick; G2 ${(10 * Math.log10(at / Math.max(below, above))).toFixed(1)} dB above the semitones either side`);
      const kitSnare = loudness(await hits((c) => new Snare(c), 38), FS).integrated;
      const side = loudness(await hits((c) => new SideDrum(c), 38), FS).integrated - kitSnare;
      add('Side drum: about as loud as the kit snare', Math.abs(side) <= 4, `${side.toFixed(1)} LU against the kit snare`);
      add('Bodhrán: the open stroke about as loud as a kick, the tip softer', Math.abs(open) <= 4 && tip < open, `open ${open.toFixed(1)} LU, tip ${tip.toFixed(1)} LU against the kick`);
      const slap = (await hits((c) => new Vibraslap(c), 58))[0]!;
      const tail = highEnergy(slap, 0.1 + 0.25, 0.1, 0) / Math.max(1e-12, highEnergy(slap, 0.1, 0.1, 0));
      add('Vibraslap: the rattle carries on, dying away', tail > 0.05 && tail < 1, `a quarter second in ×${tail.toFixed(2)} of its start`);
    }

    // The horns: every note tongued (a slur re-tongued), short ones stopped ("bip"), at much the level they had.
    const trumpet = await loadSampleSet('/sounds/trumpet');
    const horn = async (notes: Sung[], tongued: boolean) => {
      const off = new OfflineAudioContext(2, 3 * FS, FS);
      const s = new Sampler(off, trumpet, { sings: 0.45, ...(tongued ? { tongue: 'brass' as const } : {}) });
      s.output.connect(off.destination);
      for (const [at, pitch, length, sing] of notes) s.play({ time: 0.1 + at, pitch, velocity: 0.8, duration: length, sing });
      const b = await off.startRendering();
      return [b.getChannelData(0), b.getChannelData(1)];
    };
    const riff: Sung[] = [[0, 67, 0.15, { vowel: 'ah' }], [0.25, 69, 0.15, { slideFrom: -2 }], [0.5, 72, 0.6, { vowel: 'ah' }], [1.25, 71, 0.15], [1.5, 67, 0.15]];
    const [plainH, tonguedH] = [await horn(riff, false), await horn(riff, true)];
    await save('horns-tongued', tonguedH);
    const slurAttack = (x: Float32Array[]) => highEnergy(x[0]!, 0.1 + 0.25, 0.04, 0) / Math.max(1e-12, highEnergy(x[0]!, 0.1 + 0.2, 0.04, 0));
    add('Horns: a slurred note is tongued afresh', slurAttack(tonguedH) > 1.15 * slurAttack(plainH), `attack over the note before ×${slurAttack(plainH).toFixed(2)} plain, ×${slurAttack(tonguedH).toFixed(2)} tongued`);
    const tailOf = (x: Float32Array[]) => highEnergy(x[0]!, 0.1 + 1.25 + 0.2, 0.05, 0);
    add('Horns: a short note stops dead ("bip")', tailOf(tonguedH) < 0.5 * tailOf(plainH), `sound just after a short note ×${(tailOf(tonguedH) / Math.max(1e-12, tailOf(plainH))).toFixed(2)}`);
    const hornLu = loudness(tonguedH, FS).integrated - loudness(plainH, FS).integrated;
    add('Horns: tongued at much the same level', Math.abs(hornLu) <= 2, `${hornLu >= 0 ? '+' : ''}${hornLu.toFixed(1)} LU`);
  } catch (e) {
    add('voices check completed', false, String(e));
  }
  await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
}

const params = new URLSearchParams(location.search);
const port = params.get('report');
if (params.get('auto') === '1' && port) void check(port);
else main();
