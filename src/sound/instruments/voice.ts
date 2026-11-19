// The wordless voice (step 24) and the singer's phrasing that other instruments borrow.
//
// A voice is a buzz from the throat shaped by the mouth: a source rich in harmonics through three resonances (the
// formants) whose positions make the vowel. "Ooh" has both low; "aah" opens the first and second wide. A singer also
// moves the pitch: reaching up into a note (a scoop), sliding between notes, a vibrato that only starts once a note
// is held and then grows, falling away at the end of a phrase. Those moves are the order map in music (DIRECTIONS
// 6b), so they live here as `sing()`, which any instrument with a pitch it can bend calls.

import type { Vowel } from '../../core/inflection.ts';
import { midiToHz, neutralColour, noiseSource, variation, velocityGain, type Colour, type Instrument, type Note } from './types.ts';

// ---- The singer's phrasing, for any instrument ------------------------------------------------------------------

/**
 * Carry out a note's inflection on the pitch of everything sounding it: `targets` are detune parameters (cents),
 * which the bend is added to. Scoops and slides at the start, a vibrato that grows as the note is held, a fall at the
 * end. The vibrato's speed and width drift with the order map, as a singer's do. `width` scales the vibrato (bowed
 * strings and winds use less than a voice).
 */
export function sing(ctx: BaseAudioContext, targets: AudioParam[], note: Note, off: number, colour: Colour = neutralColour(), width = 1): void {
  const s = note.sing;
  if (!s || targets.length === 0) return;
  const t = note.time;
  const vr = variation(note);
  const end = off + 0.8;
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
    lfo.start(t);
    lfo.stop(end);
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
const VOWELS: Record<'oo' | 'oh' | 'ah' | 'eh' | 'ee' | 'mm' | 'l' | 'd', [number, number][]> = {
  oo: [[330, 0], [760, -12], [2600, -30]],
  oh: [[460, 0], [850, -8], [2800, -22]],
  ah: [[780, 0], [1180, -4], [2850, -18]],
  eh: [[560, 0], [1750, -9], [2550, -17]],
  ee: [[290, 0], [2150, -12], [2950, -16]],
  // Humming: the mouth closed, sound through the nose: low and soft-edged.
  mm: [[260, 0], [1050, -26], [2350, -36]],
  // The tongue for an "l" and a "d", where those syllables start.
  l: [[360, 0], [1300, -12], [2700, -26]],
  d: [[300, 0], [1700, -14], [2600, -26]],
};
const WIDTHS = [80, 100, 140];

type Shape = keyof typeof VOWELS;

/** The vowel a syllable settles on, and the shape it starts from (a consonant), if any. */
function syllable(v: Vowel | undefined, colour: Colour): { onset: Shape | null; vowel: Shape } {
  switch (v) {
    case 'la':
      return { onset: 'l', vowel: 'ah' };
    case 'doo':
      return { onset: 'd', vowel: 'oo' };
    case 'oo':
    case 'oh':
    case 'ah':
    case 'eh':
    case 'mm':
      return { onset: null, vowel: v };
    default:
      // Unsung: the colour chooses. Dark or warm sings "ooh"; bright opens to "aah".
      return { onset: null, vowel: colour.bright < 0.38 ? 'oo' : colour.bright > 0.62 ? 'ah' : 'oh' };
  }
}

/**
 * A mouth: three resonances in a row (a cascade, as speech synthesisers since Klatt's have it), set to a vowel and
 * moving there from a consonant if given. In a row, each resonance lifts the harmonics near it and the ones between
 * fall away, so the vowel's shape comes out of the frequencies alone. The first formant rises with the note when it
 * is sung above it (singers open their mouths on high notes, so the note still rings).
 */
export function mouth(ctx: BaseAudioContext, t: number, f0: number, vowel: Shape, onset: Shape | null, out: AudioNode, brightness = 0.5): AudioNode {
  const target = formantsFor(VOWELS[vowel], f0, brightness);
  const from = onset ? formantsFor(VOWELS[onset], f0, brightness) : target;
  const input = ctx.createGain();
  let node: AudioNode = input;
  target.forEach(([f, q], i) => {
    const r = ctx.createBiquadFilter();
    r.type = 'lowpass';
    r.frequency.setValueAtTime(from[i]![0], t);
    if (onset) r.frequency.setTargetAtTime(f, t + 0.015, 0.03);
    r.Q.value = vowel === 'mm' && i > 0 ? q * 0.5 : q;
    node.connect(r);
    node = r;
  });
  // What the cascade loses above the third formant, restored a little: the air in a voice.
  const air = ctx.createBiquadFilter();
  air.type = 'highshelf';
  air.frequency.value = 3200;
  air.gain.value = vowel === 'mm' ? 0 : 9 + 6 * brightness;
  const level = ctx.createGain();
  // Every note as loud as any other: a harmonic landing on a resonance would otherwise jump out.
  level.gain.value = 0.5 * levelling(ctx, target, f0, vowel === 'mm');
  node.connect(air).connect(level).connect(out);
  return input;
}

/**
 * A vowel's resonances for a note, as [Hz, Q in dB]. The first formant rises with the note when it is sung above it
 * (singers open their mouths on high notes, so the note still rings), the second keeps clear of it, and resonances
 * are kept from towering (no more than 14 dB), which a real mouth's damping does.
 */
function formantsFor(shape: [number, number][], f0: number, brightness: number): [number, number][] {
  const f1 = Math.max(shape[0]![0], f0 * 1.08);
  const f2 = Math.max(shape[1]![0] * (0.94 + 0.12 * brightness), f1 * 1.35);
  const f3 = Math.max(shape[2]![0] * (0.94 + 0.12 * brightness), f2 * 1.3);
  return [f1, f2, f3].map((f, i) => [f, Math.min(14, 20 * Math.log10(f / (WIDTHS[i]! * (1 + f0 / 1000)))) ] as [number, number]);
}

const probes = new WeakMap<BaseAudioContext, BiquadFilterNode>();

/** The gain that brings a note through these resonances to the level of the bare buzz (by its first harmonics). */
function levelling(ctx: BaseAudioContext, formants: [number, number][], f0: number, hum: boolean): number {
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
  let bare = 0;
  let shaped = 0;
  for (let k = 0; k < n; k++) {
    const a = 1 / (k + 1);
    bare += a * a;
    shaped += (a * total[k]!) ** 2;
  }
  return Math.sqrt(bare / Math.max(1e-9, shaped));
}

const throats = new WeakMap<BaseAudioContext, { soft: PeriodicWave; full: PeriodicWave }>();

/**
 * The throat's buzz: harmonics falling away, steeper when sung softly (a soft voice is nearly a pure tone; a full one
 * is rich). Built once per context.
 */
function throat(ctx: BaseAudioContext): { soft: PeriodicWave; full: PeriodicWave } {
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

// ---- The voice ---------------------------------------------------------------------------------------------------

/**
 * A wordless voice singing the tune: ooh, aah, mm, la, doo. A buzz through a mouth, with breath in it, a scoop or a
 * slide into notes and a vibrato that grows on held ones (the composer's inflections; the colour picks the vowel when
 * the composer hasn't).
 */
export class Voice implements Instrument {
  readonly output: GainNode;

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly colour: Colour = neutralColour(),
  ) {
    this.output = ctx.createGain();
    // Matched to the soft pluck's loudness (voices lab, 19 Nov).
    this.output.gain.value = 0.46;
  }

  play(note: Note): void {
    const ctx = this.ctx;
    const { time: t, pitch, velocity, detune = 0 } = note;
    const vr = variation(note);
    const f0 = midiToHz(pitch);
    const off = t + note.duration * (1 + 0.1 * vr.decay);
    const end = off + 0.5;
    const v = velocityGain(velocity);
    const { onset, vowel } = syllable(note.sing?.vowel, this.colour);
    const slide = !!note.sing?.slideFrom;

    const amp = ctx.createGain();
    const mouthOut = ctx.createGain();
    const into = mouth(ctx, t, f0, vowel, slide ? null : onset, mouthOut, this.colour.bright);
    // Soft and full voices: crossfaded by how hard the note is sung and how bright the music is.
    const full = Math.max(0, Math.min(1, 0.25 + 0.6 * velocity + 0.3 * (this.colour.bright - 0.5)));
    const waves = throat(ctx);
    const oscs: OscillatorNode[] = [];
    for (const [wave, level] of [[waves.soft, 1 - full], [waves.full, full]] as const) {
      if (level < 0.02) continue;
      const osc = ctx.createOscillator();
      osc.setPeriodicWave(wave);
      osc.frequency.value = f0;
      // No voice holds a pitch exactly: a few cents off, drifting with the order map.
      osc.detune.value = detune + 7 * vr.tone;
      const g = ctx.createGain();
      g.gain.value = level;
      osc.connect(g).connect(into);
      oscs.push(osc);
    }
    // Breath: air through the same mouth, more of it in soft notes, and a little puff where a phrase begins.
    const breath = noiseSource(ctx, t, end - t);
    breath.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 900;
    const air = ctx.createGain();
    const airLevel = 0.05 + 0.08 * (1 - velocity) + 0.04 * this.colour.warmth;
    air.gain.setValueAtTime(slide ? airLevel : airLevel * 3, t);
    air.gain.setTargetAtTime(airLevel, t + 0.02, 0.05);
    breath.connect(hp).connect(air).connect(into);

    // Mm stays soft-edged; a "d" closes and opens; the rest start with a short swell.
    const attack = slide ? 0.03 : onset === 'd' ? 0.012 : vowel === 'mm' ? 0.09 : 0.055;
    const level = 0.5 * v * (vowel === 'mm' ? 1.3 : 1);
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(level, t + attack);
    amp.gain.setTargetAtTime(level * 0.88, t + attack, 0.4);
    amp.gain.setTargetAtTime(0, off, 0.07 * (1 + 0.3 * vr.decay));
    const sw = swellNode(ctx, note, off);
    if (sw) mouthOut.connect(sw).connect(amp);
    else mouthOut.connect(amp);
    amp.connect(this.output);
    sing(ctx, oscs.map((o) => o.detune), note, off, this.colour);
    for (const o of oscs) {
      o.start(t);
      o.stop(end);
    }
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
    const waves = throat(ctx);
    const amp = ctx.createGain();
    // Matched to the saw pad's loudness (voices lab, 19 Nov).
    const level = 0.61 * v;
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(level, t + 0.45);
    amp.gain.setValueAtTime(level, off);
    amp.gain.setTargetAtTime(0, off, 0.4);
    const sum = ctx.createGain();
    const into = mouth(ctx, t, f0, vowel, null, sum, this.colour.bright);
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
      g.gain.value = 0.25;
      const p = ctx.createStereoPanner();
      p.pan.value = s.pan;
      osc.connect(g).connect(p).connect(into);
      for (const o of [osc, lfo]) {
        o.start(t);
        o.stop(end);
      }
    }
  }
}
