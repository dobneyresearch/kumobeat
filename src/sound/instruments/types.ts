// The instrument contract. Instruments make sound and know nothing about music theory.

import type { Inflection, Stroke } from '../../core/inflection.ts';

export interface Note {
  /** An answer brought to the front, dB (NoteEvent.front): the part's fader rides up for it. */
  front?: number;
  /** Audio-clock start time, seconds. */
  time: number;
  /** MIDI note number. Drums use General MIDI numbers to choose a sound. */
  pitch: number;
  /** 0 to 1. */
  velocity: number;
  /** Seconds until release. */
  duration: number;
  /** Pitch deviation in cents: analogue drift. */
  detune?: number;
  /**
   * How this hit differs from the last: each −1 to 1, scaled by the instrument. No two real hits are identical; these
   * come from the order map's smooth noise, so they drift as a player's touch does rather than jittering.
   */
  vary?: Variation;
  /** How it is sung: honoured by the instruments that can bend a note (voices, leads, winds, bowed strings). */
  sing?: Inflection;
  /** For a strummed chord's notes: the stroke (direction, place in the sweep, muting). */
  stroke?: Stroke;
  /** Sung by one section of a choir (the backing singers'): which. */
  choir?: 'soprano' | 'alto' | 'tenor' | 'choirbass';
  /** An ornament placed on this note by the song's structure (a lead guitar's rake into a phrase, a squeal at its top). */
  flourish?: 'rake' | 'squeal';
}

export interface Variation {
  /** Brighter or darker, and very slightly higher or lower. */
  tone: number;
  /** Longer or shorter: where the sound ends. */
  decay: number;
  /** Louder or softer. */
  level: number;
  /** Earlier or later (applied by the session, not the instrument). Optional. */
  timing?: number;
}

const NONE: Variation = { tone: 0, decay: 0, level: 0 };
export const variation = (n: Note): Variation => n.vary ?? NONE;

export interface Instrument {
  readonly output: AudioNode;
  play(note: Note): void;
  /** Over for good: stop anything that would go on running by itself. */
  dispose?(): void;
}

/**
 * Where the music is in the colour space, for synth timbres to follow continuously (step 24): brighter, more
 * driven, warmer. Each 0–1, 0.5 neutral. A session shares one with its synths and changes it as the music moves.
 */
export interface Colour {
  /** Dark to bright (the mood): filters open, vowels open from oo to ah. */
  bright: number;
  /** Calm to intense: more resonance and bite, faster vibrato. */
  energy: number;
  /** Clean to warm: softer tops, more drift. */
  warmth: number;
  /** Close (0) to vast (1), 0.5 as mixed: the air. A voice is breathier in it. */
  space?: number;
  /** Clean (0) to driven (1): the earth. */
  grit?: number;
}

export const neutralColour = (): Colour => ({ bright: 0.5, energy: 0.5, warmth: 0.5 });

export const midiToHz = (pitch: number) => 440 * 2 ** ((pitch - 69) / 12);

/** Perceptual velocity curve: amplitude grows faster than velocity. */
export const velocityGain = (velocity: number) => Math.max(0, Math.min(1, velocity)) ** 1.6;

const noiseBuffers = new WeakMap<BaseAudioContext, AudioBuffer>();

/** Two seconds of fixed pseudo-random noise per context, so renders are reproducible. */
export function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  let buffer = noiseBuffers.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, Math.round(ctx.sampleRate * 2), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let s = 0x2545f491;
    for (let i = 0; i < data.length; i++) {
      s ^= s << 13;
      s ^= s >>> 17;
      s ^= s << 5;
      data[i] = ((s >>> 0) / 0xffffffff) * 2 - 1;
    }
    noiseBuffers.set(ctx, buffer);
  }
  return buffer;
}

/** A noise source starting at a different point for each hit, so repeated hits don't sound identical. */
export function noiseSource(ctx: BaseAudioContext, time: number, seconds: number): AudioBufferSourceNode {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx);
  const offset = (Math.abs(Math.sin(time * 12.9898) * 43758.5453) % 1) * 1.4;
  src.start(time, offset);
  src.stop(time + seconds);
  return src;
}

/** tanh saturation curve. Drive 1 is gentle; 3 is heavy. */
export function saturationCurve(drive: number, size = 2048): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(size);
  const norm = Math.tanh(drive);
  for (let i = 0; i < size; i++) {
    const x = (i / (size - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * drive) / norm;
  }
  return curve;
}
