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
 * How each plays: its release (seconds: the time constant of its dying away, set to the recordings' tails, 22 Nov:
 * the first ones had died twice as fast, and the flute "loses a little on the end sustain"), how wide its natural vibrato on a held note with no phrasing of its own
 * (cents; the clarinet plays straight), its level, set so it is as loud as the recorded instrument as the app plays it
 * (measured in lab/learned.html, 22 Nov: the sample sets' own levels differ widely), and how it joins one note to the
 * next in a line (JOINS).
 */
const PROFILES: Record<ModelledName, { release: number; vibrato: number; level: number; join: Join }> = {
  clarinet: { release: 0.11, vibrato: 0, level: 0.174, join: 'slur' },
  sax: { release: 0.1, vibrato: 14, level: 0.19, join: 'tongue' },
  flute: { release: 0.11, vibrato: 12, level: 0.092, join: 'slur' },
  violin: { release: 0.12, vibrato: 16, level: 0.162, join: 'bow' },
  trumpet: { release: 0.11, vibrato: 8, level: 0.226, join: 'tongue' },
  trombone: { release: 0.11, vibrato: 6, level: 0.073, join: 'tongue' },
  harmonica: { release: 0.11, vibrato: 10, level: 0.155, join: 'breath' },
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
const JOINS: Record<Join, { gap: number; dip: number; onset: number } | null> = {
  slur: null,
  tongue: { gap: 0.022, dip: 0.12, onset: 0.8 },
  bow: { gap: 0.016, dip: 0.3, onset: 0.95 },
  breath: { gap: 0.03, dip: 0.08, onset: 0.85 },
};

/** How an instrument joins touching notes when nothing glides between them (JOINS). */
export const joinOf = (name: ModelledName): Join => PROFILES[name].join;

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
  /** When the note before started (a gap before this one is never more than a third of it). */
  private started = -1;
  /** The note before's level (the dip before a re-articulated note falls from it). */
  private lastLevel = 0;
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
    // Joined to the note before (still sounding as this one starts): a slur if the phrasing glides, or the player
    // slurs and nothing re-tongues it; else the player's own way of joining (JOINS).
    const joined = t <= this.sounding + 0.02;
    const join = JOINS[prof.join];
    // (Slurred as the phrasing wrote it: a player who can't glide, a trumpet, still slurs, straight to the pitch.)
    const slur = joined && (raw.sing?.slideFrom !== undefined || (!join && !s?.consonant));
    this.freq.cancelScheduledValues(t);
    this.freq.setValueAtTime(midiToHz(pitch), t);
    this.detune.cancelScheduledValues(t);
    this.detune.setValueAtTime((note.detune ?? 0) + 4 * vr.tone, t);
    this.dynamic.setValueAtTime(Math.max(0, Math.min(1, velocity + 0.15 * (this.colour.energy - 0.5))), t);
    if (slur) {
      this.amp.cancelScheduledValues(t);
      // The line carries on: the level moves to this note's, the pitch glides (by the phrasing, on detune).
      this.amp.setTargetAtTime(level, t, 0.02);
    } else if (joined) {
      // Re-articulated in a line: the air (or the bow) stops for an instant just before the note, then its learned
      // onset. A hard consonant stops it further, a soft one less (a slurring player's tongued note: a light one).
      const how = hardness(s?.consonant);
      const j = join ?? { gap: 0.012, dip: 0.6, onset: 0.6 };
      const gap = Math.min(j.gap, Math.max(0.004, (t - this.started) / 3));
      const dip = Math.min(1, j.dip * (how === 'hard' ? 0.5 : how === 'soft' ? 1.6 : 1));
      const from = Math.max(0, t - gap);
      this.amp.cancelScheduledValues(from);
      this.amp.setTargetAtTime(this.lastLevel * dip, from, gap / 4);
      this.amp.setValueAtTime(this.lastLevel * dip, t);
      this.amp.linearRampToValueAtTime(level, t + 0.006);
      this.onset.setValueAtTime(Math.min(1, j.onset * (how === 'hard' ? 1.15 : how === 'soft' ? 0.8 : 1)), t);
      this.onset.setValueAtTime(0, t + 0.004);
    } else {
      // A fresh note: the learned onset shapes its start.
      this.amp.cancelScheduledValues(t);
      const strength = hardness(s?.consonant) === 'soft' ? 0.7 : 1;
      this.onset.setValueAtTime(strength, t);
      this.onset.setValueAtTime(0, t + 0.004);
      this.amp.setValueAtTime(0, Math.max(0, t - 0.001));
      this.amp.linearRampToValueAtTime(level, t + 0.004);
    }
    // A swell grows through the note.
    if (s?.swell) {
      this.amp.setValueAtTime(level * (1 - 0.5 * s.swell), t + 0.01);
      this.amp.linearRampToValueAtTime(level, t + Math.max(0.05, (off - t) * 0.85));
    }
    this.amp.setTargetAtTime(0, off, prof.release);
    this.sounding = off;
    this.started = t;
    this.lastLevel = level;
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
