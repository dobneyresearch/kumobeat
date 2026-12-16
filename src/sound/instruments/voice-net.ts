// The learned voice (LEADS 18, stage 2): a singer played by a small network taught by VocalSet's singers (tools/train-voice-net.py; a
// woman's and a man's, each from all of that sex's singers, so no one singer is the voice), on the harmonic-plus-noise worklet the
// learned instruments play. One continuous voice, as a singer is one: the network sings the vowels, gliding from one to the next as its
// controls move (the vowel's weights and how loud the singer is), and the consonants are the synthesised voice's own (consonantNoise),
// cut into the line where the mouth closes. The singer's moves (sing()) bend its pitch. Lead sound: Learned, with the voice.

import { hardness } from '../../core/inflection.ts';
import { midiToHz, neutralColour, saturationCurve, variation, velocityGain, type Colour, type Instrument, type Note } from './types.ts';
import { BODIES, consonantNoise, sing, type Body } from './voice.ts';

const ORDER = ['ah', 'eh', 'ee', 'oh', 'oo'] as const;
/** Each sung shape as the network's vowels: the hum an "oo" through a near-closed mouth (quieter), the consonants' places as the
 * vowel they lean to. */
const WEIGHTS: Record<string, number[]> = {
  ah: [1, 0, 0, 0, 0],
  eh: [0, 1, 0, 0, 0],
  ee: [0, 0, 1, 0, 0],
  oh: [0, 0, 0, 1, 0],
  oo: [0, 0, 0, 0, 1],
  mm: [0, 0, 0, 0.3, 0.7],
};
/** Matched to the soft pluck's loudness (check:voices). */
export const LEARNED_VOICE_LEVEL = 0.076;
/** The consonants' noise against the vowel (an "s" 4-14 dB under it; check:voices). */
const SAID = 5;
/** The rasp's drive into its curve and its level after (set level with the clean voice by check:voices). */
const RASP_DRIVE = 2;
const RASP_LEVEL = 0.9;

export class LearnedVoice implements Instrument {
  readonly output: GainNode;
  private readonly node: AudioWorkletNode;
  private readonly freq: AudioParam;
  private readonly detune: AudioParam;
  private readonly amp: AudioParam;
  private readonly dynamic: AudioParam;
  private readonly onset: AudioParam;
  private readonly controls: AudioParam[];
  private readonly said: GainNode;
  private sounding = -1;
  private started = -1;
  private lastLevel = 0;
  private lastBend: GainNode | null = null;
  /** The clean voice and its rasp (a singer pushing: a curve, its fizz taken off the top), crossfaded note by note. */
  private readonly clean: GainNode;
  private readonly rasp: GainNode;

  constructor(
    private readonly ctx: BaseAudioContext,
    model: unknown,
    private readonly colour: Colour = neutralColour(),
    private readonly body: Body = BODIES.high,
    /** A rasp of the singer's own on the notes they push (the style's: Palette.voiceGrit), as the synthesised voice's. */
    private readonly rough = 0,
  ) {
    this.node = new AudioWorkletNode(ctx, 'harmonic-voice', { numberOfInputs: 0, outputChannelCount: [1], processorOptions: { model, pulse: 1 } });
    const p = this.node.parameters;
    this.freq = p.get('frequency')!;
    this.detune = p.get('detune')!;
    this.amp = p.get('amp')!;
    this.dynamic = p.get('dynamic')!;
    this.onset = p.get('onset')!;
    this.controls = [0, 1, 2, 3, 4, 5].map((i) => p.get(`c${i}`)!);
    this.output = ctx.createGain();
    this.output.gain.value = LEARNED_VOICE_LEVEL;
    this.clean = ctx.createGain();
    this.node.connect(this.clean).connect(this.output);
    this.rasp = ctx.createGain();
    this.rasp.gain.value = 0;
    if (rough > 0 || (colour.grit ?? 0) > 0) {
      const pre = ctx.createGain();
      pre.gain.value = RASP_DRIVE;
      const shaper = ctx.createWaveShaper();
      shaper.curve = saturationCurve(6);
      shaper.oversample = '2x';
      // Added beside the clean voice, only where a rasp is heard (about 1.2-5 kHz): the throat's grain, not an amp's fizz, and the
      // learned voice's own top kept (crossfaded into it, the rasp had dulled it: energy above 1.5 kHz ×0.7, 16 Dec).
      const low = ctx.createBiquadFilter();
      low.type = 'highpass';
      low.frequency.value = 1200;
      const top = ctx.createBiquadFilter();
      top.type = 'lowpass';
      top.frequency.value = 5000;
      this.node.connect(pre).connect(shaper).connect(low).connect(top).connect(this.rasp).connect(this.output);
    }
    this.said = ctx.createGain();
    this.said.gain.value = SAID;
    this.said.connect(this.output);
  }

  dispose(): void {
    this.node.port.postMessage({ type: 'end' });
    this.node.disconnect();
  }

  /** Move the mouth to a vowel (its weights) by `at`, over about `tau` seconds. */
  private shape(name: string, at: number, tau: number): void {
    const w = WEIGHTS[name] ?? WEIGHTS.oh!;
    ORDER.forEach((_, i) => this.controls[i]!.setTargetAtTime(w[i]!, at, tau));
  }

  play(note: Note): void {
    const ctx = this.ctx;
    const { time: t, velocity } = note;
    const pitch = note.pitch + this.body.shift;
    const vr = variation(note);
    const off = t + note.duration * (1 + 0.08 * vr.decay);
    const level = velocityGain(velocity) * (note.sing?.vowel === 'mm' ? 0.5 : 1);
    const s = note.sing;
    const vowel = s?.vowel ?? (this.colour.bright < 0.38 ? 'oo' : this.colour.bright > 0.62 ? 'ah' : 'oh');
    const consonant = s?.consonant && (!s.slideFrom || s.text) ? s.consonant : undefined;
    const how = hardness(consonant);
    const joined = t <= this.sounding + 0.02;
    // How loud the singer is (the network's last control): from how hard the note is sung and the music's energy.
    this.controls[5]!.setTargetAtTime(Math.max(0, Math.min(1, (velocity - 0.35) / 0.55 + 0.2 * (this.colour.energy - 0.5))), t - 0.02, 0.03);
    this.dynamic.setValueAtTime(Math.max(0, Math.min(1, velocity)), t);
    // The vowel: a slur glides to it (a word's syllable after a soft consonant a little quicker); a fresh note opens on it.
    if (joined && !how) this.shape(vowel, t - 0.03, 0.04);
    else if (joined) this.shape(vowel, t - 0.01, 0.02);
    else {
      this.shape(vowel, Math.max(0, t - 0.06), 0.005);
    }
    this.freq.cancelScheduledValues(t);
    this.freq.setValueAtTime(midiToHz(pitch), t);
    this.detune.cancelScheduledValues(t);
    this.detune.setValueAtTime((note.detune ?? 0) + 5 * vr.tone, t);
    // The rasp on the notes pushed hardest (the chorus's and the line's high points, never a ghost), or the music's own grit.
    const pushed = this.rough * Math.max(0, Math.min(1, (velocity - 0.7) / 0.2)) * (s?.ghost ? 0 : 1);
    const grit = Math.min(0.35, Math.max(this.colour.grit ?? 0, pushed));
    const mix = grit > 0.1 ? grit / 0.35 : 0;
    this.clean.gain.setTargetAtTime(1 - 0.3 * mix, t - 0.01, 0.01);
    this.rasp.gain.setTargetAtTime(RASP_LEVEL * mix, t - 0.01, 0.01);
    const v0 = 0.5 * velocityGain(velocity);
    const crisp = 0.32 * v0 * (0.8 + 0.4 * this.colour.bright);
    if (joined && !how) {
      // A slur, or a word's syllable joined on a hum or a glide (l, m, n, w, r): the line carries on.
      this.amp.cancelScheduledValues(t);
      this.amp.setTargetAtTime(level, t, 0.025);
    } else if (joined) {
      // The mouth shuts for the consonant (p, t, k longest: the silence before them; a b or g shorter), then opens on the beat.
      const gap = Math.min(how === 'hard' ? 0.07 : 0.045, Math.max(0.01, (t - this.started) / 3));
      const from = Math.max(0, t - gap);
      this.amp.cancelScheduledValues(from);
      this.amp.setTargetAtTime(how === 'hard' ? 0 : this.lastLevel * 0.25, from, gap / 5);
      this.amp.setValueAtTime(how === 'hard' ? 0 : this.lastLevel * 0.25, t);
      this.amp.linearRampToValueAtTime(level, t + (how === 'hard' ? 0.006 : 0.015));
      this.onset.setValueAtTime(how === 'hard' ? 0.9 : 0.6, t);
      this.onset.setValueAtTime(0, t + 0.004);
    } else {
      // A fresh phrase: the voice opens on the vowel (quick after a hard consonant, eased after none).
      this.amp.cancelScheduledValues(t);
      this.amp.setValueAtTime(0, Math.max(0, t - 0.001));
      this.amp.linearRampToValueAtTime(level, t + (how === 'hard' ? 0.006 : how ? 0.015 : 0.05));
      this.onset.setValueAtTime(how === 'hard' ? 1 : 0.7, t);
      this.onset.setValueAtTime(0, t + 0.004);
    }
    if (consonant) consonantNoise(ctx, this.said, consonant, t, crisp * (consonant === 's' || consonant === 'sh' || consonant === 'f' || consonant === 'v' || consonant === 'h' ? 2.6 : 1.6));
    if (s?.lead === 's' && consonant) consonantNoise(ctx, this.said, 's', t - 0.035, crisp * 2.4);
    if (s?.swell) {
      this.amp.setValueAtTime(level * (1 - 0.5 * s.swell), t + 0.02);
      this.amp.linearRampToValueAtTime(level, t + Math.max(0.06, (off - t) * 0.85));
    }
    // A stopped end: the mouth shuts (an "m" or "n" hums on into it), the stop's release after.
    if (s?.stop) {
      if (s.stop === 'm' || s.stop === 'n') this.shape('mm', off - 0.08, 0.02);
      consonantNoise(ctx, this.said, `-${s.stop}`, off, crisp * (s.stop === 's' ? 2.3 : 2));
      this.amp.setTargetAtTime(0, s.stop === 'm' || s.stop === 'n' ? off : off - 0.025, 0.012);
    } else this.amp.setTargetAtTime(0, off, 0.07);
    this.sounding = off;
    this.started = t;
    this.lastLevel = level;
    this.lastBend?.gain.setValueAtTime(0, t);
    const bends = ctx.createConstantSource();
    bends.offset.value = 0;
    const gate = ctx.createGain();
    bends.connect(gate).connect(this.detune);
    bends.start(t);
    bends.stop(off + 1);
    this.lastBend = gate;
    sing(ctx, [bends.offset], { ...note, pitch }, off, this.colour, this.body.vibrato, { param: this.amp, value: level }, 1);
  }
}
