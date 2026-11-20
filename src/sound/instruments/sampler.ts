// A multisampled instrument: recorded notes at several pitches, velocities and takes.
// Pitched sets retune the nearest recorded note; kits play only exact matches (a drum is never retuned to fill a
// gap). Repeated hits rotate through the recorded takes ("round-robin"), so they never sound machine-identical.

import { variation, velocityGain, type Instrument, type Note } from './types.ts';
import type { Colour } from './types.ts';
import { bite, brassy, played as playedAs, plunger, rasp, sing, swellNode, tongue, type Playing, type Tongue } from './voice.ts';

export interface Sample {
  pitch: number;
  /** The velocity this layer was recorded at, 0–1. */
  velocity: number;
  /** Take number within its pitch and velocity, from 1. */
  rr: number;
  buffer: AudioBuffer;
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

const cache = new Map<string, Promise<SampleSet>>();

/**
 * Load a sample set from a folder with a manifest.json. Decoding uses an offline context at 48 kHz, so the
 * buffers suit both live playback and offline renders.
 */
export function loadSampleSet(baseUrl: string): Promise<SampleSet> {
  let set = cache.get(baseUrl);
  if (!set) {
    set = (async () => {
      const response = await fetch(`${baseUrl}/manifest.json`);
      if (!response.ok) throw new Error(`${baseUrl}/manifest.json: HTTP ${response.status}`);
      const manifest = (await response.json()) as Manifest;
      const decoder = new OfflineAudioContext(2, 1, 48000);
      const samples = await Promise.all(
        manifest.samples.map(async (s) => {
          const r = await fetch(`${baseUrl}/${s.file}`);
          if (!r.ok) throw new Error(`${baseUrl}/${s.file}: HTTP ${r.status}`);
          const data = await r.arrayBuffer();
          return { pitch: s.pitch, velocity: s.velocity, rr: s.rr ?? 1, buffer: await decoder.decodeAudioData(data) };
        }),
      );
      const numberKeys = <T>(o: Record<string, T> = {}) =>
        Object.fromEntries(Object.entries(o).map(([k, v]) => [Number(k), v])) as Record<number, T>;
      return {
        name: manifest.name,
        kind: manifest.kind ?? 'pitched',
        samples,
        chokes: numberKeys(manifest.chokes),
        names: numberKeys(manifest.names),
        credit: `${manifest.name} by ${manifest.author}, ${manifest.license}`,
      };
    })();
    cache.set(baseUrl, set);
  }
  return set;
}

export interface SamplerOptions {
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
}

export class Sampler implements Instrument {
  readonly output: GainNode;
  /** Velocity layers per pitch, ascending. */
  private readonly layersByPitch = new Map<number, number[]>();
  private readonly pitches: number[];
  private readonly turn = new Map<string, number>();
  /** Gains of sounding notes per pitch, for choking. */
  private readonly sounding = new Map<number, GainNode[]>();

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

  play(played: Note): void {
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
    src.detune.value = (pitch - sample.pitch) * 100 + detune + (this.options.colour?.cents ?? 3) * vr.tone;
    // Smooth between layers: softer than the recorded layer scales down; never louder than the recording, as a real
    // instrument can't be played louder than its hardest take.
    const level =
      (this.options.level ?? 1) *
      Math.min(1, velocityGain(velocity) / velocityGain(sample.velocity)) *
      // With variation, some notes are a little softer (never louder than the recording); without it, none are.
      (note.vary ? 1 - 0.22 * (0.5 + 0.5 * vr.level) : 1);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(level, t);
    const rate = 2 ** ((pitch - sample.pitch + detune / 100) / 12);
    const natural = t + sample.buffer.duration / rate;
    let end = natural;
    if (this.set.kind === 'pitched') {
      const off = t + duration * (1 + 0.12 * vr.decay);
      amp.gain.setTargetAtTime(0, off, (this.options.release ?? 0.12) * (1 + 0.3 * vr.decay));
      end = Math.min(off + 1.5, natural);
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
    src.start(t, Math.max(0, 0.0006 * vr.tone));
    src.stop(end);

    if (Object.values(this.set.chokes).some((list) => list.includes(pitch))) {
      const list = this.sounding.get(pitch) ?? [];
      list.push(amp);
      this.sounding.set(pitch, list.slice(-4));
    }
  }
}
