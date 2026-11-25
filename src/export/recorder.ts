// Record what you hear: the toy's output sample for sample, and every note as it's played, from the moment Record
// is pressed until it's pressed again. The audio is mastered (−14 LUFS, −1 dBTP) and written as WAV; the notes
// become a MIDI file with the tempo as it was (glides included), a track per part and markers where pieces changed.

import captureUrl from '../sound/worklets/capture.worklet.ts?worker&url';
import { PPQ } from '../core/time.ts';
import type { NoteEvent } from '../compose/types.ts';
import { encodeMidi, type MidiTrack } from './midi.ts';
import { encodeWav } from './wav.ts';
import { masterInWorker } from '../sound/master/master-async.ts';

/** A note as it was played: its audio-clock time, the tempo then, and which piece it came from. */
export interface PlayedNote {
  time: number;
  /** The tempo in quarter notes a minute, as a MIDI file counts it (in 6/8 the dotted quarter is 1.5 quarters). */
  bpm: number;
  note: NoteEvent;
  piece: string;
  /** The piece's metre, if not 4/4. */
  meter?: '3/4' | '6/8';
}

export interface Recording {
  name: string;
  seconds: number;
  wav: Blob;
  midi: Blob;
  lufs: number;
}

const loaded = new WeakMap<BaseAudioContext, Promise<void>>();

/** How much of what was heard the recorder keeps, seconds (Keep the last… offers up to two minutes). */
export const HISTORY = 180;

/**
 * The recorder: always listening once started, keeping the last few minutes of what played (the audio, as 16-bit, and
 * the notes) so what you just heard can be kept (the author, 20 Nov: "I want to record what I just heard, not just
 * what's coming"), and recording forward from Record as before.
 */
export class Recorder {
  private node: AudioWorkletNode | null = null;
  /** The audio heard, oldest first: each chunk with the audio time it started at. */
  private chunks: { at: number; left: Int16Array; right: Int16Array }[] = [];
  private heard = 0;
  private listenFrom = 0;
  private notes: PlayedNote[] = [];
  private startTime = 0;
  recording = false;

  constructor(
    private readonly ctx: AudioContext,
    private readonly source: AudioNode,
  ) {}

  /** Start listening (once): from now on the last few minutes are always kept. */
  async listen(): Promise<void> {
    if (this.node) return;
    if (!loaded.has(this.ctx)) loaded.set(this.ctx, this.ctx.audioWorklet.addModule(captureUrl));
    await loaded.get(this.ctx);
    if (this.node) return;
    this.node = new AudioWorkletNode(this.ctx, 'kumobeat-capture', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit' });
    this.listenFrom = this.ctx.currentTime;
    this.heard = 0;
    const toInt = (x: Float32Array) => {
      const out = new Int16Array(x.length);
      for (let i = 0; i < x.length; i++) out[i] = Math.max(-32768, Math.min(32767, Math.round(x[i]! * 32767)));
      return out;
    };
    this.node.port.onmessage = (e: MessageEvent<{ left: Float32Array; right: Float32Array }>) => {
      const at = this.listenFrom + this.heard / this.ctx.sampleRate;
      this.heard += e.data.left.length;
      this.chunks.push({ at, left: toInt(e.data.left), right: toInt(e.data.right) });
      // Forget what is older than the history (but never anything since Record was pressed).
      const keepFrom = Math.min(this.ctx.currentTime - HISTORY, this.recording ? this.startTime : Infinity);
      while (this.chunks.length && this.chunks[0]!.at + this.chunks[0]!.left.length / this.ctx.sampleRate < keepFrom) this.chunks.shift();
      while (this.notes.length && this.notes[0]!.time < keepFrom) this.notes.shift();
    };
    // The node only runs while it's pulled by the destination; it outputs silence.
    const silent = this.ctx.createGain();
    silent.gain.value = 0;
    this.source.connect(this.node).connect(silent).connect(this.ctx.destination);
    this.node.port.postMessage({ record: true });
  }

  /** Record forward from now. */
  async start(): Promise<void> {
    await this.listen();
    this.startTime = this.ctx.currentTime;
    this.recording = true;
  }

  /** Called for every note the player plays. */
  played(n: PlayedNote): void {
    if (this.node) this.notes.push(n);
  }

  /** How many seconds of what was heard are there to keep. */
  available(): number {
    return this.chunks.length ? this.ctx.currentTime - this.chunks[0]!.at : 0;
  }

  /** Stop recording forward and master what was recorded. */
  async stop(name: string): Promise<Recording | null> {
    if (!this.recording) return null;
    this.recording = false;
    return this.master(name, this.startTime);
  }

  /** Keep the last `seconds` of what was heard, mastered (recording forward, if it is, carries on). */
  async keepLast(seconds: number, name: string): Promise<Recording | null> {
    return this.master(name, this.ctx.currentTime - seconds);
  }

  private async master(name: string, from: number): Promise<Recording | null> {
    // Let the last block in flight arrive.
    await new Promise((r) => setTimeout(r, 150));
    const sr = this.ctx.sampleRate;
    const parts = this.chunks.filter((c) => c.at + c.left.length / sr > from);
    const frames = parts.reduce((a, c) => a + c.left.length, 0);
    if (frames < sr * 0.5) return null;
    const join = (side: 'left' | 'right') => {
      const out = new Float32Array(frames);
      let at = 0;
      for (const c of parts) {
        const x = c[side];
        for (let i = 0; i < x.length; i++) out[at + i] = x[i]! / 32767;
        at += x.length;
      }
      return out;
    };
    const startsAt = parts[0]!.at;
    const { output, report } = await masterInWorker([join('left'), join('right')], sr);
    const wav = new Blob([encodeWav(output, sr, 24) as BlobPart], { type: 'audio/wav' });
    const midi = new Blob([midiOf(this.notes.filter((n) => n.time >= startsAt), startsAt) as BlobPart], { type: 'audio/midi' });
    return { name, seconds: frames / sr, wav, midi, lufs: report.outputLufs };
  }
}

const ROLES: [NoteEvent['role'], string, number, number?][] = [
  ['drums', 'Drums', 10],
  ['bass', 'Bass', 1, 38],
  ['chords', 'Chords', 2, 0],
  ['hook', 'Hook', 3, 81],
  ['texture', 'Pad', 4, 89],
  ['backing', 'Backing vocals', 5, 54],
  ['accents', 'Accents', 6, 61],
];
const DRUM_PITCH: Record<string, number> = { kick: 36, clap: 39, snare: 38, hat: 42, openhat: 46, shaker: 70, conga: 63, crash: 49 };
/** Hand percussion keeps its own General MIDI note; the bodhrán's strokes (110–112) go to the low and high congas. */
// (The moments: the swell and the riser as a crash, the burst as a second crash, the impact as a low kick.)
const percPitch = (p: number) => (p === 110 ? 64 : p === 111 ? 63 : p === 112 ? 62 : p === 113 || p === 115 || p === 117 ? 49 : p === 114 ? 57 : p === 116 ? 35 : p);

/** A track per part, each note at its own tick, the drums in General MIDI. */
export function midiTracks(notes: readonly NoteEvent[]): MidiTrack[] {
  return ROLES.map(([role, name, channel, program]) => ({
    name,
    channel,
    program,
    notes: notes
      .filter((e) => e.role === role)
      .map((e) => ({ tick: e.tick, length: e.length, pitch: e.voice === 'perc' || e.voice === 'tom' ? percPitch(e.pitch) : e.voice ? (DRUM_PITCH[e.voice] ?? e.pitch) : e.pitch, velocity: e.velocity })),
  }));
}

/**
 * The played notes as MIDI. Times become ticks by following the tempo as it was played: a tempo change is written
 * wherever the tempo moved, so the notes sit on the beat in a DAW even through a glide between pieces.
 */
export function midiOf(notes: readonly PlayedNote[], startTime: number): Uint8Array {
  const { tempo, markers, placed } = placeNotes(notes, startTime);
  const tracks = midiTracks(placed.map((p) => ({ ...p.n.note, tick: p.tick })));
  // The metre of the first piece (a waltz in 3/4, a jig in 6/8; 4/4 otherwise).
  const m = notes.find((n) => n.meter)?.meter;
  return encodeMidi({ ppq: PPQ, tempo, meter: m === '3/4' ? [3, 4] : m === '6/8' ? [6, 8] : [4, 4], markers, tracks });
}

/** Played notes placed in ticks, following the tempo as it was, with a tempo change wherever it moved. */
export function placeNotes(notes: readonly PlayedNote[], startTime: number) {
  const sorted = [...notes].sort((a, b) => a.time - b.time);
  const tempo: { tick: number; bpm: number }[] = [{ tick: 0, bpm: sorted[0]?.bpm ?? 120 }];
  const markers: { tick: number; text: string }[] = [];
  let lastTime = startTime;
  let lastTick = 0;
  let bpm = tempo[0]!.bpm;
  let piece = '';
  const placed: { tick: number; n: PlayedNote }[] = [];
  for (const n of sorted) {
    const tick = Math.round(lastTick + ((n.time - lastTime) * bpm * PPQ) / 60);
    lastTime = n.time;
    lastTick = tick;
    if (Math.abs(n.bpm - bpm) > 0.01) {
      bpm = n.bpm;
      if (tempo[tempo.length - 1]!.tick === tick) tempo[tempo.length - 1]!.bpm = bpm;
      else tempo.push({ tick, bpm });
    }
    if (n.piece !== piece) {
      piece = n.piece;
      markers.push({ tick, text: piece });
    }
    placed.push({ tick, n });
  }
  return { tempo, markers, placed };
}
