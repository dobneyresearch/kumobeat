// A multisampled instrument: recorded notes at several pitches, velocities and takes.
// Pitched sets retune the nearest recorded note; kits play only exact matches (a drum is never retuned to fill a
// gap). Repeated hits rotate through the recorded takes ("round-robin"), so they never sound machine-identical.

import { recording, THRIFT_SECONDS, thinned, thrifty } from './loading.ts';
import { noiseSource } from './types.ts';
import { variation, velocityGain, type Instrument, type Note } from './types.ts';
import type { Colour } from './types.ts';
import { bite, brassy, JOINS, played as playedAs, plunger, rasp, sing, swellNode, tongue, type Join, type Playing, type Tongue } from './voice.ts';

export interface Sample {
  pitch: number;
  /** The velocity this layer was recorded at, 0–1. */
  velocity: number;
  /** Take number within its pitch and velocity, from 1. */
  rr: number;
  buffer: AudioBuffer;
  /** How long it is heard, seconds (heardFor). */
  heard?: number;
}

export interface SampleSet {
  name: string;
  /** pitched: retune the nearest note. kit: exact pitches only (General MIDI drum numbers). */
  kind: 'pitched' | 'kit';
  samples: Sample[];
  /** Pitches that silence other pitches when played, e.g. a closed hi-hat stopping an open one. */
  chokes: Record<number, number[]>;
  /** Names of kit voices by pitch. */
  names: Record<number, string>;
  /** Licence and credit, for the about page and exports. */
  credit: string;
}

interface Manifest {
  name: string;
  author: string;
  license: string;
  kind?: 'pitched' | 'kit';
  chokes?: Record<string, number[]>;
  names?: Record<string, string>;
  samples: { file: string; pitch: number; velocity: number; rr?: number }[];
}

/**
 * How long a recording is heard: until it has fallen 60 dB under its peak for good (a few hundredths over). Played on to
 * the end of the file, its silence still cost the audio thread a resampled voice (the hats were the dearest part of
 * several styles, 24 Nov).
 */
export function heardFor(buffer: AudioBuffer): number {
  let peak = 0;
  let last = 0;
  for (let c = 0; c < buffer.numberOfChannels; c++) for (const v of buffer.getChannelData(c)) peak = Math.max(peak, Math.abs(v));
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const x = buffer.getChannelData(c);
    let i = x.length - 1;
    while (i > last && Math.abs(x[i]!) < 0.001 * peak) i--;
    last = Math.max(last, i);
  }
  return Math.min(buffer.duration, last / buffer.sampleRate + 0.03);
}

const cache = new Map<string, Promise<SampleSet>>();

/**
 * The rate sample sets are decoded at: 48 kHz, or the live audio's own (Lite runs at 32 kHz; a buffer at another rate
 * is resampled on every note it plays).
 */
let decodeRate = 48000;
export function setDecodeRate(rate: number): void {
  decodeRate = rate;
}

/** In thrift, how many sets are kept for the next piece that wants one (what is playing has hold of its own). */
const KEPT_SETS = 5;

/**
 * Load a sample set from a folder with a manifest.json (see loading.ts: a few files at a time, and one that can't be
 * decoded left out). A set that isn't whole isn't kept, so it is tried again when next wanted.
 */
export function loadSampleSet(baseUrl: string): Promise<SampleSet> {
  const key = `${baseUrl}@${decodeRate}${thrifty() ? ' thrift' : ''}`;
  const had = cache.get(key);
  if (had) {
    // (The most recently wanted last.)
    cache.delete(key);
    cache.set(key, had);
    return had;
  }
  const set = (async () => {
    const response = await fetch(`${baseUrl}/manifest.json`);
    if (!response.ok) throw new Error(`${baseUrl}/manifest.json: HTTP ${response.status}`);
    const manifest = (await response.json()) as Manifest;
    const kind = manifest.kind ?? 'pitched';
    const rate = decodeRate;
    const files = thrifty() ? thinned(manifest.samples, kind) : manifest.samples;
    const loaded = await Promise.all(
      files.map(async (s): Promise<Sample | null> => {
        const buffer = await recording(`${baseUrl}/${s.file}`, rate, THRIFT_SECONDS[kind]);
        return buffer && { pitch: s.pitch, velocity: s.velocity, rr: s.rr ?? 1, buffer, heard: heardFor(buffer) };
      }),
    );
    const samples = loaded.filter((s) => s !== null);
    if (samples.length < files.length) cache.delete(key);
    const numberKeys = <T>(o: Record<string, T> = {}) =>
      Object.fromEntries(Object.entries(o).map(([k, v]) => [Number(k), v])) as Record<number, T>;
    return {
      name: manifest.name,
      kind,
      samples,
      chokes: numberKeys(manifest.chokes),
      names: numberKeys(manifest.names),
      credit: `${manifest.name} by ${manifest.author}, ${manifest.license}`,
    };
  })();
  cache.set(key, set);
  set.catch(() => cache.delete(key));
  if (thrifty()) for (const old of [...cache.keys()].slice(0, Math.max(0, cache.size - KEPT_SETS))) cache.delete(old);
  return set;
}

export interface SamplerOptions {
  /** Lite (slower devices): no drift of pitch on a recording played at its own. */
  lite?: boolean;
  /** Damper release time constant, seconds (pitched sets). Kits let hits ring out. */
  release?: number;
  /** Overall level. */
  level?: number;
  /**
   * Damp kit hits: after `after` seconds the sound fades with time constant `tau`. A producer shortens a sampled
   * kick this way so its tail doesn't ring into the bass.
   */
  damp?: { after: number; tau: number };
  /**
   * A tune instrument's colour follows the touch: each note through its own low-pass, darker when played softly or
   * when the variation leans dark, and a little more out of tune with itself (cents at full variation).
   */
  colour?: { cents: number };
  /**
   * The instrument can bend its notes as a singer does (winds, bowed strings): it carries out the composer's scoops,
   * slides, vibrato, swells and falls. The number scales the vibrato's width (a violin's is narrower than a voice's).
   */
  sings?: number;
  /** The session's colour, shared and read note by note (its grit roughens a bowed or blown attack). */
  shade?: Colour;
  /** What the instrument takes from the singer's phrasing (see Playing in voice.ts); everything, if not given. */
  playing?: Playing;
  /** How the instrument borrows the tune's consonants: tonguing for winds and brass, the bite of a bow. */
  tongue?: Tongue;
  /**
   * How a tune player joins touching notes (JOINS): a slur is one breath, the new recording started past its attack
   * and crossfaded; a tongued, bowed or breathed note stops the one before for an instant, so its real attack is heard
   * (22 Nov, the author on headphones: the lines smoothed together, no "pop" of the string or the breath).
   */
  join?: Join;
  /**
   * Played as a harmonica (the author, 22 Nov: neither harmonica "really sound[s] like a harmonica"): what makes one is
   * as much the playing as the reed. Neighbouring holes sound together (a double stop on the chord tone below, most
   * longer notes); cupped hands open and close on a held note (a tremolo, ~5 a second); each note starts on a breath,
   * a little "huh", its pitch dipping and recovering as the reed speaks.
   */
  harmonica?: boolean;
}

export class Sampler implements Instrument {
  readonly output: GainNode;
  /** Velocity layers per pitch, ascending. */
  private readonly layersByPitch = new Map<number, number[]>();
  private readonly pitches: number[];
  private readonly turn = new Map<string, number>();
  /** Gains of sounding notes per pitch, for choking. */
  private readonly sounding = new Map<number, GainNode[]>();
  /** The tune note before (its level node, when it started, when it ends): to join the next one to it. */
  private last: { amp: GainNode; start: number; off: number } | null = null;

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly set: SampleSet,
    private readonly options: SamplerOptions = {},
  ) {
    this.output = ctx.createGain();
    for (const s of set.samples) {
      const layers = this.layersByPitch.get(s.pitch) ?? [];
      if (!layers.includes(s.velocity)) layers.push(s.velocity);
      this.layersByPitch.set(s.pitch, layers.sort((a, b) => a - b));
    }
    this.pitches = [...this.layersByPitch.keys()].sort((a, b) => a - b);
  }

  /** The pitches this set can play. */
  get voices(): number[] {
    return this.pitches;
  }

  /**
   * The sample for a note: the recorded pitch (exact for kits, nearest otherwise), the velocity layer nearest the
   * note's velocity, and the next take in rotation. Undefined if a kit has no such pitch.
   */
  choose(pitch: number, velocity: number): Sample | undefined {
    let source = pitch;
    if (this.set.kind === 'kit') {
      if (!this.layersByPitch.has(pitch)) return undefined;
    } else {
      // (None, if none of the set's recordings could be decoded.)
      if (!this.pitches.length) return undefined;
      source = this.pitches.reduce((best, p) => (Math.abs(p - pitch) < Math.abs(best - pitch) ? p : best));
    }
    const layers = this.layersByPitch.get(source)!;
    const layer = layers.reduce((best, l) => (Math.abs(l - velocity) < Math.abs(best - velocity) ? l : best));
    const takes = this.set.samples.filter((s) => s.pitch === source && s.velocity === layer);
    const key = `${source}/${layer}`;
    const n = this.turn.get(key) ?? 0;
    this.turn.set(key, n + 1);
    return takes[n % takes.length];
  }

  /** The harmonica's second notes (played by the double stop, so not doubled again). */
  private readonly seconds = new WeakSet<Note>();

  play(played: Note): void {
    if (this.options.harmonica && this.set.kind === 'pitched' && !this.seconds.has(played)) {
      const below = played.sing?.below;
      // Most longer notes, by a steady hash of the note (no two tunes alike, each the same each time it plays).
      const often = (Math.round(played.pitch * 7 + played.time * 8) % 10 + 10) % 10 < 6;
      if (below && played.duration >= 0.18 && often) {
        const second: Note = { ...played, pitch: played.pitch - below, velocity: played.velocity * 0.62, sing: { ...played.sing, scoop: undefined, slideFrom: undefined, below: undefined } };
        this.seconds.add(second);
        this.play(second);
      }
    }
    // Horns tongue every note and stop the short ones (see brassy).
    // Only what the instrument does of the singer's phrasing; horns tongue every note and stop the short ones.
    const own = this.options.playing && played.sing ? playedAs(played, this.options.playing) : played;
    const note = this.options.tongue === 'brass' && this.set.kind === 'pitched' ? brassy(own) : own;
    const { time: t, pitch, velocity, duration, detune = 0 } = note;
    const vr = variation(note);
    const ctx = this.ctx;
    const sample = this.choose(pitch, velocity);
    if (!sample) return;

    for (const choked of this.set.chokes[pitch] ?? []) {
      for (const g of this.sounding.get(choked) ?? []) g.gain.setTargetAtTime(0, t, 0.006);
      this.sounding.set(choked, []);
    }

    const src = ctx.createBufferSource();
    src.buffer = sample.buffer;
    // A few cents either way: a real instrument is never exactly in tune with itself.
    // (Lite: a recording at its own pitch plays as it is. Shifted by a cent or two it is resampled, the dear part.)
    const drift = (this.options.colour?.cents ?? 3) * vr.tone;
    src.detune.value = (pitch - sample.pitch) * 100 + detune + (this.options.lite && pitch === sample.pitch ? 0 : drift);
    // Smooth between layers: softer than the recorded layer scales down; never louder than the recording, as a real
    // instrument can't be played louder than its hardest take.
    const level =
      (this.options.level ?? 1) *
      Math.min(1, velocityGain(velocity) / velocityGain(sample.velocity)) *
      // With variation, some notes are a little softer (never louder than the recording); without it, none are.
      (note.vary ? 1 - 0.22 * (0.5 + 0.5 * vr.level) : 1);
    const amp = ctx.createGain();
    // Joined to the note before (a tune player's line): a slur as written (or a slurring player's untongued note), or
    // the player's own way of re-articulating.
    const join = this.options.join && this.set.kind === 'pitched' ? this.options.join : null;
    const before = this.last;
    const joined = !!join && !!before && t <= before.off + 0.02 && t > before.start;
    const slur = joined && (played.sing?.slideFrom !== undefined || (join === 'slur' && !played.sing?.consonant));
    let skip = 0;
    if (slur) {
      // One breath: this recording comes in past its attack (a flute's speaks over ~70 ms) over 25 ms, as the one
      // before fades more slowly, so the line never dips.
      skip = 0.08;
      amp.gain.setValueAtTime(0, t);
      amp.gain.linearRampToValueAtTime(level, t + 0.025);
      before!.amp.gain.cancelScheduledValues(t);
      before!.amp.gain.setTargetAtTime(0, t + 0.01, 0.03);
    } else {
      amp.gain.setValueAtTime(level, t);
      const j = joined ? JOINS[join!] : null;
      if (j) {
        // The tongue, the bow change, the breath: the note before stops just before this one (never more than a third
        // of it), and this one's own recorded attack is the pop.
        const gap = Math.min(j.gap, (t - before!.start) / 3);
        before!.amp.gain.cancelScheduledValues(t - gap);
        before!.amp.gain.setTargetAtTime(0, t - gap, gap / 4);
      } else if (joined) {
        // A slurring player's tongued note: the one before is cut on the beat.
        before!.amp.gain.cancelScheduledValues(t);
        before!.amp.gain.setTargetAtTime(0, t, 0.01);
      }
    }
    const rate = 2 ** ((pitch - sample.pitch + detune / 100) / 12);
    const natural = t + (sample.heard ?? sample.buffer.duration) / rate;
    let end = natural;
    if (this.set.kind === 'pitched') {
      const off = t + duration * (1 + 0.12 * vr.decay);
      amp.gain.setTargetAtTime(0, off, (this.options.release ?? 0.12) * (1 + 0.3 * vr.decay));
      // (Until it is 60 dB down: seven time constants.)
      end = Math.min(off + Math.max(0.3, 7.5 * (this.options.release ?? 0.12) * (1 + 0.3 * Math.max(0, vr.decay))), natural);
    } else if (this.options.damp) {
      const { after, tau } = this.options.damp;
      amp.gain.setTargetAtTime(0, t + after * (1 + 0.15 * vr.decay), tau);
      end = Math.min(end, t + after + tau * 8);
    } else if (vr.decay < 0) {
      // Kits: some hits are damped a little sooner.
      amp.gain.setTargetAtTime(0, t + sample.buffer.duration * (0.6 + 0.4 * (1 + vr.decay)) / rate, 0.08);
    }
    let into: AudioNode = amp;
    if (this.options.sings && note.sing && this.set.kind === 'pitched') {
      const off = t + duration * (1 + 0.12 * vr.decay);
      sing(ctx, [src.detune], note, off, undefined, this.options.sings, { param: amp.gain, value: level }, this.options.playing?.effort ?? 1);
      const sw = swellNode(ctx, note, off);
      if (sw) {
        sw.connect(amp);
        into = sw;
      }
      const grit = this.options.shade?.grit ?? 0;
      const tg = this.options.tongue ? tongue(ctx, note, off, this.output, this.options.tongue, grit) : null;
      if (this.options.tongue) rasp(ctx, note, off, this.output, this.options.tongue, grit);
      if (tg) {
        tg.connect(into);
        into = tg;
      }
      const wah = this.options.tongue === 'brass' ? plunger(ctx, note, off) : null;
      if (wah) {
        wah.connect(into);
        into = wah;
      }
      if (this.options.tongue === 'brass') {
        const edge = bite(ctx, note);
        edge.connect(into);
        into = edge;
      }
    }
    if (this.options.harmonica && this.set.kind === 'pitched') {
      // The breath at the start: a soft "huh", and the pitch dipping as the reed speaks.
      const huh = noiseSource(ctx, t, 0.08);
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1500;
      band.Q.value = 0.9;
      const hg = ctx.createGain();
      hg.gain.setValueAtTime(0.0001, t);
      hg.gain.linearRampToValueAtTime(0.05 * level, t + 0.01);
      hg.gain.setTargetAtTime(0, t + 0.02, 0.02);
      huh.connect(band).connect(hg).connect(this.output);
      src.detune.setValueAtTime(src.detune.value - 30, t);
      src.detune.setTargetAtTime(src.detune.value, t + 0.005, 0.02);
      // Cupped hands on a held note: a tremolo, growing after the note has sounded a moment.
      const off = t + duration * (1 + 0.12 * vr.decay);
      if (off - t > 0.4) {
        const hand = ctx.createGain();
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 4.6 + 0.8 * (0.5 + 0.5 * vr.tone);
        const depth = ctx.createGain();
        depth.gain.setValueAtTime(0, t);
        depth.gain.setValueAtTime(0, t + 0.25);
        depth.gain.linearRampToValueAtTime(0.32, Math.min(off, t + 0.7));
        lfo.connect(depth).connect(hand.gain);
        hand.gain.value = 0.84;
        lfo.start(t);
        lfo.stop(off + 0.3);
        hand.connect(into);
        into = hand;
      }
    }
    if (this.options.colour && note.vary) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = 0.5;
      lp.frequency.value = Math.min(18000, 7000 * 2 ** (1.3 * vr.tone + 1.5 * (velocity - 0.7)));
      src.connect(lp).connect(into);
    } else {
      src.connect(into);
    }
    amp.connect(this.output);
    // Starting a fraction of a millisecond later changes the attack slightly, like a different strike.
    src.start(t, skip + Math.max(0, 0.0006 * vr.tone));
    if (join) this.last = { amp, start: t, off: t + duration * (1 + 0.12 * vr.decay) };
    src.stop(end);

    if (Object.values(this.set.chokes).some((list) => list.includes(pitch))) {
      const list = this.sounding.get(pitch) ?? [];
      list.push(amp);
      this.sounding.set(pitch, list.slice(-4));
    }
  }
}
