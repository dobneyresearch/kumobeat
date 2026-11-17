// A multisampled instrument: recorded notes at several pitches and velocities, retuned to the nearest sample.

import { velocityGain, type Instrument, type Note } from './types.ts';

export interface Sample {
  pitch: number;
  /** The velocity this layer was recorded at, 0–1. */
  velocity: number;
  buffer: AudioBuffer;
}

export interface SampleSet {
  name: string;
  samples: Sample[];
  /** Licence and credit, for the about page and exports. */
  credit: string;
}

interface Manifest {
  name: string;
  author: string;
  license: string;
  samples: { file: string; pitch: number; velocity: number }[];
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
      const manifest = (await (await fetch(`${baseUrl}/manifest.json`)).json()) as Manifest;
      const decoder = new OfflineAudioContext(2, 1, 48000);
      const samples = await Promise.all(
        manifest.samples.map(async (s) => {
          const data = await (await fetch(`${baseUrl}/${s.file}`)).arrayBuffer();
          return { pitch: s.pitch, velocity: s.velocity, buffer: await decoder.decodeAudioData(data) };
        }),
      );
      return { name: manifest.name, samples, credit: `${manifest.name} by ${manifest.author}, ${manifest.license}` };
    })();
    cache.set(baseUrl, set);
  }
  return set;
}

export interface SamplerOptions {
  /** Damper release time constant, seconds. */
  release?: number;
  /** Overall level. */
  level?: number;
}

export class Sampler implements Instrument {
  readonly output: GainNode;
  private readonly layers: number[];

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly set: SampleSet,
    private readonly options: SamplerOptions = {},
  ) {
    this.output = ctx.createGain();
    this.layers = [...new Set(set.samples.map((s) => s.velocity))].sort((a, b) => a - b);
  }

  /** The recorded layer nearest the velocity, then the nearest recorded pitch in that layer. */
  choose(pitch: number, velocity: number): Sample {
    const layer = this.layers.reduce((best, l) => (Math.abs(l - velocity) < Math.abs(best - velocity) ? l : best));
    let best: Sample | null = null;
    for (const s of this.set.samples) {
      if (s.velocity !== layer) continue;
      if (!best || Math.abs(s.pitch - pitch) < Math.abs(best.pitch - pitch)) best = s;
    }
    return best!;
  }

  play({ time: t, pitch, velocity, duration, detune = 0 }: Note): void {
    const ctx = this.ctx;
    const sample = this.choose(pitch, velocity);
    const src = ctx.createBufferSource();
    src.buffer = sample.buffer;
    src.detune.value = (pitch - sample.pitch) * 100 + detune;
    // Smooth between layers: scale by how far the velocity is from the layer it was recorded at.
    const level = (this.options.level ?? 1) * Math.min(1.6, velocityGain(velocity) / velocityGain(sample.velocity));
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(level, t);
    const off = t + duration;
    amp.gain.setTargetAtTime(0, off, this.options.release ?? 0.12);
    src.connect(amp).connect(this.output);
    src.start(t);
    src.stop(Math.min(off + 1.5, t + sample.buffer.duration / Math.max(0.25, 2 ** ((pitch - sample.pitch) / 12))));
  }
}
