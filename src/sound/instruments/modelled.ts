// A learned instrument (LEADS.md, section 4: "DDSP-lite"): a harmonic-plus-noise voice playing a model learned from
// real recordings (tools/learn-timbre.py; models in public/models/). One continuous voice, as a wind player or a
// fiddler is one: a slur moves its pitch (no new note), a fresh note starts with the instrument's own learned onset
// (the flute's chiff, the trumpet's blat, the bow's bite), a tongued note in a legato line with a lighter one. The
// singer's phrasing (scoops, slides, vibrato that grows, falls, the effort of a held note) drives its pitch, through
// the instrument's own way of playing it (PLAYINGS).

import { hardness } from '../../core/inflection.ts';
import harmonicUrl from '../worklets/harmonic.worklet.ts?worker&url';
import { midiToHz, neutralColour, variation, velocityGain, type Colour, type Instrument, type Note } from './types.ts';
import { JOIN_OF, JOINS, PLAYINGS, played, sing, type Join } from './voice.ts';

/** The instruments with learned models (a sample set's name: its model is public/models/<name>.json). */
export const MODELLED = ['clarinet', 'sax', 'flute', 'violin', 'trumpet', 'trombone', 'harmonica', 'cello', 'oboe', 'horn'] as const;
export type ModelledName = (typeof MODELLED)[number];
/**
 * The instruments with a learned network (tools/train-timbre-net.py, from Iowa's real players): the learned sound
 * plays these (the author, 22 Nov: "I definitely prefer the network to the table… closer and richer"); the others
 * their table.
 */
export const NETWORKS: readonly ModelledName[] = ['clarinet', 'sax', 'flute', 'violin', 'trumpet', 'trombone', 'cello', 'oboe', 'horn'];

/**
 * How each plays: its release (seconds: the time constant of its dying away, set to the recordings' tails, 22 Nov:
 * the first ones had died twice as fast, and the flute "loses a little on the end sustain"), how wide its natural vibrato on a held note with no phrasing of its own
 * (cents; the clarinet plays straight), its level, set so it is as loud as the recorded instrument as the app plays it
 * (measured in lab/learned.html, 22 Nov: the sample sets' own levels differ widely).
 */
const PROFILES: Record<ModelledName, { release: number; vibrato: number; level: number }> = {
  clarinet: { release: 0.11, vibrato: 0, level: 0.174 },
  sax: { release: 0.1, vibrato: 14, level: 0.19 },
  flute: { release: 0.11, vibrato: 12, level: 0.092 },
  violin: { release: 0.12, vibrato: 16, level: 0.162 },
  trumpet: { release: 0.11, vibrato: 8, level: 0.226 },
  trombone: { release: 0.11, vibrato: 6, level: 0.073 },
  harmonica: { release: 0.11, vibrato: 10, level: 0.155 },
  // Learned only (23 Nov; levels set in lab/learned.html against the violin and trumpet).
  cello: { release: 0.16, vibrato: 14, level: 0.18 },
  oboe: { release: 0.1, vibrato: 7, level: 0.16 },
  horn: { release: 0.14, vibrato: 4, level: 0.262 },
};

/** How an instrument joins touching notes when nothing glides between them (JOINS, in voice.ts). */
export const joinOf = (name: ModelledName): Join => JOIN_OF[name] ?? 'slur';

const loaded = new WeakMap<BaseAudioContext, Promise<void>>();
const models = new Map<string, Promise<unknown>>();

/**
 * Make a context ready for learned instruments (the worklet, once per context) and fetch a model (once): the table
 * (public/models/<name>.json) or, with `net`, the small network (<name>-net.json, tools/train-timbre-net.py).
 */
export async function prepareModelled(ctx: BaseAudioContext, name: ModelledName, base = '/', net = false): Promise<unknown> {
  if (!loaded.has(ctx)) loaded.set(ctx, ctx.audioWorklet.addModule(harmonicUrl));
  const file = `${name}${net ? '-net' : ''}`;
  if (!models.has(file)) models.set(file, fetch(`${base}models/${file}.json`).then((r) => r.json()));
  if (net && !attackLoads.has(name)) attackLoads.set(name, loadAttacks(ctx, name, base));
  await loaded.get(ctx);
  if (net) await attackLoads.get(name);
  return models.get(file)!;
}

/**
 * Make a context ready for the learned voice (LEADS 18, stage 2: tools/train-voice-net.py, from VocalSet's singers) and fetch its two
 * networks, a woman's and a man's (once each).
 */
export async function prepareVoiceNets(ctx: BaseAudioContext, base = '/'): Promise<{ f: unknown; m: unknown }> {
  if (!loaded.has(ctx)) loaded.set(ctx, ctx.audioWorklet.addModule(harmonicUrl));
  for (const sex of ['f', 'm']) {
    const file = `voice-${sex}-net`;
    if (!models.has(file)) models.set(file, fetch(`${base}models/${file}.json`).then((r) => r.json()));
  }
  await loaded.get(ctx);
  return { f: await models.get('voice-f-net')!, m: await models.get('voice-m-net')! };
}

/**
 * Real players' attacks (tools/make-attacks.py, from Iowa's recordings): the first 90 ms of a note every two or three
 * semitones, its `gain` bringing its settled level to 1. The network plays one at each fresh or re-tongued note and
 * crossfades into its own sound (the author, 22 Nov: the learned violin "lacks a little of the sound of the contact
 * with the string"; the catch of a bow, the split of a tongue, are what a learned average smooths away).
 */
interface Attack {
  pitch: number;
  gain: number;
  lead: number;
  buffer: AudioBuffer;
}
const attackLoads = new Map<string, Promise<void>>();
const attackSets = new Map<string, Attack[]>();
/** How many real attacks an instrument has loaded (for the lab's checks). */
export const attacksLoaded = (name: ModelledName): number => attackSets.get(name)?.length ?? 0;

async function loadAttacks(ctx: BaseAudioContext, name: string, base: string): Promise<void> {
  try {
    const r = await fetch(`${base}models/attacks/${name}/manifest.json`);
    if (!r.ok || !(r.headers.get('content-type') ?? '').includes('json')) return;
    const m = (await r.json()) as { attacks: { pitch: number; file: string; gain: number; lead: number }[] };
    const list = await Promise.all(
      m.attacks.map(async (a) => ({ ...a, buffer: await ctx.decodeAudioData(await (await fetch(`${base}models/attacks/${name}/${a.file}`)).arrayBuffer()) })),
    );
    attackSets.set(name, list);
  } catch {
    // Without them the network plays its own learned attack.
  }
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

  dispose(): void {
    this.node.port.postMessage({ type: 'end' });
    this.node.disconnect();
  }

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly name: ModelledName,
    model: unknown,
    private readonly colour: Colour = neutralColour(),
  ) {
    // (A bow's noise bursts sharply with each catch of the string; a reed's or a lip's pulses softly.)
    this.node = new AudioWorkletNode(ctx, 'harmonic-voice', { numberOfInputs: 0, outputChannelCount: [1], processorOptions: { model, pulse: JOIN_OF[name] === 'bow' ? 4 : 1 } });
    const p = this.node.parameters;
    this.onset = p.get('onset')!;
    this.freq = p.get('frequency')!;
    this.detune = p.get('detune')!;
    this.amp = p.get('amp')!;
    this.dynamic = p.get('dynamic')!;
    this.output = ctx.createGain();
    this.output.gain.value = PROFILES[name].level;
    // (The crossfade from a real attack has a gain of its own: the phrasing moves `amp`, and Firefox refuses any
    // change scheduled inside a curve.)
    this.fade = ctx.createGain();
    this.node.connect(this.fade).connect(this.output);
    this.attacks = (model as { kind?: string }).kind === 'net' ? (attackSets.get(name) ?? []) : [];
  }

  /** Real attacks to start notes with (the network's); the voice's crossfade from them, and when the last one ends. */
  private readonly attacks: Attack[];
  private readonly fade: GainNode;
  private fadeEnd = -1;

  /**
   * A real player's attack at a note's start: the nearest recorded one, moved to this pitch, alone for 25 ms, then
   * crossfading (equal power) into the voice by 65 ms. `strength` is the tongue's: a lighter one, quieter.
   */
  private attackAt(t: number, pitch: number, cents: number, level: number, strength: number, from: number): boolean {
    // (Not while the last crossfade still runs: a note that soon after plays the voice's own attack.)
    if (!this.attacks.length || t < this.fadeEnd + 0.005 || level <= 0) return false;
    const a = this.attacks.reduce((b, x) => (Math.abs(x.pitch - pitch) < Math.abs(b.pitch - pitch) ? x : b));
    const src = this.ctx.createBufferSource();
    src.buffer = a.buffer;
    src.playbackRate.value = 2 ** ((pitch - a.pitch + cents / 100) / 12);
    const g = this.ctx.createGain();
    const peak = level * a.gain * Math.min(1, strength);
    const n = 16;
    const fadeOut = new Float32Array(n).map((_, i) => peak * Math.cos(((i / (n - 1)) * Math.PI) / 2));
    const f0 = Math.min(1, from / level);
    const fadeIn = new Float32Array(n).map((_, i) => f0 + (1 - f0) * Math.sin(((i / (n - 1)) * Math.PI) / 2));
    g.gain.setValueAtTime(peak, t);
    g.gain.setValueCurveAtTime(fadeOut, t + 0.025, 0.04);
    src.connect(g).connect(this.output);
    src.start(Math.max(0, t - a.lead));
    src.stop(t + 0.1);
    // The voice (at this note's level) waits under the real attack, then comes in as it goes.
    this.amp.setValueAtTime(level, t);
    this.fade.gain.setValueAtTime(f0, t);
    this.fade.gain.setValueCurveAtTime(fadeIn, t + 0.025, 0.04);
    this.fadeEnd = t + 0.065;
    return true;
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
    const join = JOINS[joinOf(this.name)];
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
      const strength = Math.min(1, j.onset * (how === 'hard' ? 1.15 : how === 'soft' ? 0.8 : 1));
      if (!this.attackAt(t, pitch, (note.detune ?? 0) + 4 * vr.tone, level, strength, this.lastLevel * dip)) {
        this.amp.setValueAtTime(this.lastLevel * dip, t);
        this.amp.linearRampToValueAtTime(level, t + 0.006);
      }
      this.onset.setValueAtTime(strength, t);
      this.onset.setValueAtTime(0, t + 0.004);
    } else {
      // A fresh note: the learned onset shapes its start. One that follows close on the note before (a tongued run,
      // its notes a little apart) is tongued lightly, as a player does in a line, not attacked afresh each time (the
      // author, 22 Nov: the tongued runs were "a little t-t-t-y").
      this.amp.cancelScheduledValues(t);
      const close = t <= this.sounding + 0.1;
      const strength = close ? (join?.onset ?? 0.6) * 0.85 : hardness(s?.consonant) === 'soft' ? 0.7 : 1;
      this.onset.setValueAtTime(strength, t);
      this.onset.setValueAtTime(0, t + 0.004);
      if (!this.attackAt(t, pitch, (note.detune ?? 0) + 4 * vr.tone, level, strength, 0)) {
        this.amp.setValueAtTime(0, Math.max(0, t - 0.001));
        this.amp.linearRampToValueAtTime(level, t + 0.004);
      }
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
    if (this.name === 'harmonica' && !slur) {
      // Played as a harmonica (as the sampler's, which see): the pitch dips as the reed speaks, and cupped hands open
      // and close on a held note.
      bends.offset.setValueAtTime(-30, t);
      bends.offset.setTargetAtTime(0, t + 0.005, 0.02);
      if (off - t > 0.4) {
        const lfo = this.ctx.createOscillator();
        lfo.frequency.value = 4.6 + 0.4 * (1 + vr.tone);
        const depth = this.ctx.createGain();
        depth.gain.setValueAtTime(0, t + 0.25);
        depth.gain.linearRampToValueAtTime(0.16 * level, Math.min(off, t + 0.7));
        depth.gain.setValueAtTime(0, off);
        lfo.connect(depth).connect(this.amp);
        lfo.start(t);
        lfo.stop(off + 0.2);
      }
    }
  }
}
