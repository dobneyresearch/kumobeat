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

export class Recorder {
  private node: AudioWorkletNode | null = null;
  private chunks: { left: Float32Array; right: Float32Array }[] = [];
  private notes: PlayedNote[] = [];
  private startTime = 0;
  private flushed: (() => void) | null = null;
  recording = false;

  constructor(
    private readonly ctx: AudioContext,
    private readonly source: AudioNode,
  ) {}

  async start(): Promise<void> {
    if (!loaded.has(this.ctx)) loaded.set(this.ctx, this.ctx.audioWorklet.addModule(captureUrl));
    await loaded.get(this.ctx);
    if (!this.node) {
      this.node = new AudioWorkletNode(this.ctx, 'kumobeat-capture', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit' });
      this.node.port.onmessage = (e: MessageEvent<{ left: Float32Array; right: Float32Array }>) => {
        this.chunks.push(e.data);
        if (!this.recording) this.flushed?.();
      };
      // The node only runs while it's pulled by the destination; it outputs silence.
      const silent = this.ctx.createGain();
      silent.gain.value = 0;
      this.source.connect(this.node).connect(silent).connect(this.ctx.destination);
    }
    this.chunks = [];
    this.notes = [];
    this.startTime = this.ctx.currentTime;
    this.recording = true;
    this.node.port.postMessage({ record: true });
  }

  /** Called for every note the player plays. */
  played(n: PlayedNote): void {
    if (this.recording && n.time >= this.startTime) this.notes.push(n);
  }

  async stop(name: string): Promise<Recording | null> {
    if (!this.node || !this.recording) return null;
    const done = new Promise<void>((r) => (this.flushed = r));
    this.recording = false;
    this.node.port.postMessage({ record: false });
    await Promise.race([done, new Promise((r) => setTimeout(r, 500))]);
    const frames = this.chunks.reduce((a, c) => a + c.left.length, 0);
    if (frames < this.ctx.sampleRate * 0.5) return null;
    const join = (side: 'left' | 'right') => {
      const out = new Float32Array(frames);
      let at = 0;
      for (const c of this.chunks) {
        out.set(c[side], at);
        at += c[side].length;
      }
      return out;
    };
    const { output, report } = await masterInWorker([join('left'), join('right')], this.ctx.sampleRate);
    const wav = new Blob([encodeWav(output, this.ctx.sampleRate, 24) as BlobPart], { type: 'audio/wav' });
    const midi = new Blob([midiOf(this.notes, this.startTime) as BlobPart], { type: 'audio/midi' });
    return { name, seconds: frames / this.ctx.sampleRate, wav, midi, lufs: report.outputLufs };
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
const percPitch = (p: number) => (p === 110 ? 64 : p === 111 ? 63 : p === 112 ? 62 : p);

/**
 * The played notes as MIDI. Times become ticks by following the tempo as it was played: a tempo change is written
 * wherever the tempo moved, so the notes sit on the beat in a DAW even through a glide between pieces.
 */
export function midiOf(notes: readonly PlayedNote[], startTime: number): Uint8Array {
  const { tempo, markers, placed } = placeNotes(notes, startTime);
  const tracks: MidiTrack[] = ROLES.map(([role, name, channel, program]) => ({
    name,
    channel,
    program,
    notes: placed
      .filter((p) => p.n.note.role === role)
      .map((p) => ({ tick: p.tick, length: p.n.note.length, pitch: p.n.note.voice === 'perc' || p.n.note.voice === 'tom' ? percPitch(p.n.note.pitch) : p.n.note.voice ? (DRUM_PITCH[p.n.note.voice] ?? p.n.note.pitch) : p.n.note.pitch, velocity: p.n.note.velocity })),
  }));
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
