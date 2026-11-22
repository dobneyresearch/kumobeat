// A learned instrument (LEADS.md, section 4: "DDSP-lite"): a harmonic-plus-noise voice playing a model learned from
// real recordings (tools/learn-timbre.py; models in public/models/). One continuous voice, as a wind player or a
// fiddler is one: a slur moves its pitch (no new note), a fresh note starts with the instrument's own learned onset
// (the flute's chiff, the trumpet's blat, the bow's bite), a tongued note in a legato line with a lighter one. The
// singer's phrasing (scoops, slides, vibrato that grows, falls, the effort of a held note) drives its pitch, through
// the instrument's own way of playing it (PLAYINGS).

import { hardness } from '../../core/inflection.ts';
import harmonicUrl from '../worklets/harmonic.worklet.ts?worker&url';
import { midiToHz, neutralColour, variation, velocityGain, type Colour, type Instrument, type Note } from './types.ts';
import { PLAYINGS, played, sing } from './voice.ts';

/** The instruments with learned models (a sample set's name: its model is public/models/<name>.json). */
export const MODELLED = ['clarinet', 'sax', 'flute', 'violin', 'trumpet', 'trombone', 'harmonica'] as const;
export type ModelledName = (typeof MODELLED)[number];

/**
 * How each plays: its release (seconds), how wide its natural vibrato on a held note with no phrasing of its own
 * (cents; the clarinet plays straight), and its level, set so it is as loud as the recorded instrument as the app
 * plays it (measured in lab/learned.html, 22 Nov: the sample sets' own levels differ widely).
 */
const PROFILES: Record<ModelledName, { release: number; vibrato: number; level: number }> = {
  clarinet: { release: 0.06, vibrato: 0, level: 0.174 },
  sax: { release: 0.07, vibrato: 14, level: 0.19 },
  flute: { release: 0.07, vibrato: 12, level: 0.092 },
  violin: { release: 0.12, vibrato: 16, level: 0.162 },
  trumpet: { release: 0.05, vibrato: 8, level: 0.226 },
  trombone: { release: 0.07, vibrato: 6, level: 0.073 },
  harmonica: { release: 0.05, vibrato: 10, level: 0.155 },
};

const loaded = new WeakMap<BaseAudioContext, Promise<void>>();
const models = new Map<ModelledName, Promise<unknown>>();

/** Make a context ready for learned instruments (the worklet, once per context) and fetch a model (once). */
export async function prepareModelled(ctx: BaseAudioContext, name: ModelledName, base = '/'): Promise<unknown> {
  if (!loaded.has(ctx)) loaded.set(ctx, ctx.audioWorklet.addModule(harmonicUrl));
  if (!models.has(name)) models.set(name, fetch(`${base}models/${name}.json`).then((r) => r.json()));
  await loaded.get(ctx);
  return models.get(name)!;
}

export class Modelled implements Instrument {
  readonly output: GainNode;
  private readonly node: AudioWorkletNode;
  private readonly freq: AudioParam;
  private readonly detune: AudioParam;
  private readonly amp: AudioParam;
  private readonly dynamic: AudioParam;
  private readonly onset: AudioParam;
  /** When the note sounding now ends (its release starts), to know a slur or a fresh note. */
  private sounding = -1;
  /** The pitch movements of the note before (its vibrato, its bends), cut off when the next note starts. */
  private lastBend: GainNode | null = null;

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly name: ModelledName,
    model: unknown,
    private readonly colour: Colour = neutralColour(),
  ) {
    this.node = new AudioWorkletNode(ctx, 'harmonic-voice', { numberOfInputs: 0, outputChannelCount: [1], processorOptions: { model } });
    const p = this.node.parameters;
    this.onset = p.get('onset')!;
    this.freq = p.get('frequency')!;
    this.detune = p.get('detune')!;
    this.amp = p.get('amp')!;
    this.dynamic = p.get('dynamic')!;
    this.output = ctx.createGain();
    this.output.gain.value = PROFILES[name].level;
    this.node.connect(this.output);
  }

  play(input: Note): void {
    const prof = PROFILES[this.name];
    // A held note with no phrasing of its own still lives: the player's own vibrato (none on a clarinet).
    const raw: Note = !input.sing && input.duration > 0.45 && prof.vibrato ? { ...input, sing: { vibrato: prof.vibrato / 22 } } : input;
    const note = played(raw, PLAYINGS[this.name] ?? PLAYINGS.clarinet!);
    const { time: t, pitch, velocity } = note;
    const vr = variation(note);
    const off = t + note.duration * (1 + 0.08 * vr.decay);
    const level = velocityGain(velocity);
    const s = note.sing;
    // Joined to the note before (still sounding as this one starts): a slur if the phrasing says so, else re-tongued.
    const joined = t <= this.sounding + 0.02;
    // (A clarinet or a flute slurs without gliding: the phrasing leaves the note joined, with no new consonant.)
    const slur = joined && (s?.slideFrom !== undefined || !s?.consonant);
    this.freq.cancelScheduledValues(t);
    this.freq.setValueAtTime(midiToHz(pitch), t);
    this.detune.cancelScheduledValues(t);
    this.detune.setValueAtTime((note.detune ?? 0) + 4 * vr.tone, t);
    this.dynamic.setValueAtTime(Math.max(0, Math.min(1, velocity + 0.15 * (this.colour.energy - 0.5))), t);
    this.amp.cancelScheduledValues(t);
    if (slur) {
      // The line carries on: the level moves to this note's, the pitch glides (by the phrasing, on detune).
      this.amp.setTargetAtTime(level, t, 0.02);
    } else {
      // A fresh note, or one tongued again in a line: the learned onset shapes its start.
      const how = hardness(s?.consonant);
      const strength = joined ? (how === 'hard' ? 0.8 : 0.45) : how === 'soft' ? 0.7 : 1;
      this.onset.setValueAtTime(strength, t);
      this.onset.setValueAtTime(0, t + 0.004);
      this.amp.setValueAtTime(joined ? level * 0.7 : 0, Math.max(0, t - 0.001));
      this.amp.linearRampToValueAtTime(level, t + 0.004);
    }
    // A swell grows through the note.
    if (s?.swell) {
      this.amp.setValueAtTime(level * (1 - 0.5 * s.swell), t + 0.01);
      this.amp.linearRampToValueAtTime(level, t + Math.max(0.05, (off - t) * 0.85));
    }
    this.amp.setTargetAtTime(0, off, prof.release);
    this.sounding = off;
    // This note's pitch movements on a channel of their own into the one voice's detune, so the note before's
    // vibrato stops where this note starts.
    this.lastBend?.gain.setValueAtTime(0, t);
    const bends = this.ctx.createConstantSource();
    bends.offset.value = 0;
    const gate = this.ctx.createGain();
    bends.connect(gate).connect(this.detune);
    bends.start(t);
    bends.stop(off + 1);
    this.lastBend = gate;
    sing(this.ctx, [bends.offset], note, off, this.colour, 0.8, { param: this.amp, value: level }, 0.7);
  }
}
