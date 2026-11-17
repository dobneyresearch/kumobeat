// Standard MIDI File (type 1) writer. Track 0 carries tempo, meter, key and section markers; each player gets its
// own named track; the intent curves travel as controller lanes on a track of their own, so a producer receives the
// intent as well as the notes.

import type { TempoPoint } from '../core/time.ts';

export interface MidiNote {
  tick: number;
  /** Ticks. */
  length: number;
  pitch: number;
  /** 0–1. */
  velocity: number;
}

export interface MidiControl {
  tick: number;
  controller: number;
  /** 0–1. */
  value: number;
}

export interface MidiTrack {
  name: string;
  /** 1–16 (10 is drums by convention). */
  channel: number;
  /** General MIDI program, 0–127, as a hint for whatever plays the file. */
  program?: number;
  notes: MidiNote[];
  controls?: MidiControl[];
}

export interface MidiSong {
  /** Ticks per quarter note. */
  ppq: number;
  tempo: TempoPoint[];
  meter: [number, number];
  /** Sharps (positive) or flats (negative), −7 to 7, and whether minor. */
  key?: { sharps: number; minor: boolean };
  markers: { tick: number; text: string }[];
  tracks: MidiTrack[];
}

/** Controller numbers for the intent curves. All are "undefined" in the MIDI spec, so they trigger nothing by default. */
export const INTENT_CC = { energy: 20, mood: 21, tension: 22, order: 23, density: 24 } as const;

function vlq(n: number): number[] {
  const bytes = [n & 0x7f];
  n >>>= 7;
  while (n > 0) {
    bytes.unshift((n & 0x7f) | 0x80);
    n >>>= 7;
  }
  return bytes;
}

const text = (s: string) => [...new TextEncoder().encode(s)];
const clamp7 = (v: number) => Math.max(0, Math.min(127, Math.round(v)));

interface Ev {
  tick: number;
  /** Order within a tick: meta first, then note-offs, controls, note-ons. */
  rank: number;
  bytes: number[];
}

function chunk(type: string, body: number[]): number[] {
  const len = body.length;
  return [...text(type), (len >>> 24) & 0xff, (len >>> 16) & 0xff, (len >>> 8) & 0xff, len & 0xff, ...body];
}

function trackChunk(events: Ev[]): number[] {
  events.sort((a, b) => a.tick - b.tick || a.rank - b.rank);
  const body: number[] = [];
  let last = 0;
  for (const e of events) {
    const tick = Math.max(last, Math.round(e.tick));
    body.push(...vlq(tick - last), ...e.bytes);
    last = tick;
  }
  body.push(0, 0xff, 0x2f, 0);
  return chunk('MTrk', body);
}

/**
 * Make notes safe for MIDI: a note of the same pitch can't sound twice at once on one channel (the first note-off
 * would cut the second short), so each note ends before the next of its pitch begins, and notes starting together
 * on the same pitch merge into one, keeping the longer and louder.
 */
export function separateNotes(notes: readonly MidiNote[]): MidiNote[] {
  const byPitch = new Map<number, MidiNote[]>();
  for (const n of notes) {
    const list = byPitch.get(n.pitch) ?? [];
    list.push({ ...n, tick: Math.max(0, Math.round(n.tick)), length: Math.max(1, Math.round(n.length)) });
    byPitch.set(n.pitch, list);
  }
  const out: MidiNote[] = [];
  for (const list of byPitch.values()) {
    list.sort((a, b) => a.tick - b.tick);
    const merged: MidiNote[] = [];
    for (const n of list) {
      const prev = merged[merged.length - 1];
      if (prev && n.tick === prev.tick) {
        prev.length = Math.max(prev.length, n.length);
        prev.velocity = Math.max(prev.velocity, n.velocity);
      } else {
        if (prev && prev.tick + prev.length > n.tick) prev.length = n.tick - prev.tick;
        merged.push(n);
      }
    }
    out.push(...merged);
  }
  return out.sort((a, b) => a.tick - b.tick || a.pitch - b.pitch);
}

const meta = (tick: number, type: number, data: number[]): Ev => ({ tick, rank: 0, bytes: [0xff, type, ...vlq(data.length), ...data] });

export function encodeMidi(song: MidiSong): Uint8Array {
  const conductor: Ev[] = [meta(0, 0x03, text('Kumobeat'))];
  for (const t of song.tempo) {
    const us = Math.round(60_000_000 / t.bpm);
    conductor.push(meta(t.tick, 0x51, [(us >>> 16) & 0xff, (us >>> 8) & 0xff, us & 0xff]));
  }
  const [num, den] = song.meter;
  conductor.push(meta(0, 0x58, [num, Math.round(Math.log2(den)), 24, 8]));
  if (song.key) conductor.push(meta(0, 0x59, [song.key.sharps & 0xff, song.key.minor ? 1 : 0]));
  for (const m of song.markers) conductor.push(meta(m.tick, 0x06, text(m.text)));

  const chunks = [trackChunk(conductor)];
  for (const track of song.tracks) {
    const ch = (track.channel - 1) & 0x0f;
    const events: Ev[] = [meta(0, 0x03, text(track.name))];
    if (track.program !== undefined) events.push({ tick: 0, rank: 1, bytes: [0xc0 | ch, clamp7(track.program)] });
    for (const n of separateNotes(track.notes)) {
      const on = n.tick;
      const off = on + n.length;
      events.push({ tick: on, rank: 4, bytes: [0x90 | ch, clamp7(n.pitch), Math.max(1, clamp7(n.velocity * 127))] });
      events.push({ tick: off, rank: 2, bytes: [0x80 | ch, clamp7(n.pitch), 64] });
    }
    for (const c of track.controls ?? []) {
      events.push({ tick: Math.max(0, c.tick), rank: 3, bytes: [0xb0 | ch, clamp7(c.controller), clamp7(c.value * 127)] });
    }
    chunks.push(trackChunk(events));
  }

  const header = chunk('MThd', [0, 1, (chunks.length >>> 8) & 0xff, chunks.length & 0xff, (song.ppq >>> 8) & 0x7f, song.ppq & 0xff]);
  return new Uint8Array([...header, ...chunks.flat()]);
}

/** Sample a curve every `step` ticks and emit a control only when its 7-bit value changes. */
export function curveToControls(controller: number, from: number, to: number, step: number, curve: (tick: number) => number): MidiControl[] {
  const out: MidiControl[] = [];
  let last = -1;
  for (let tick = from; tick < to; tick += step) {
    const value = Math.max(0, Math.min(1, curve(tick)));
    const v7 = clamp7(value * 127);
    if (v7 !== last) {
      out.push({ tick, controller, value });
      last = v7;
    }
  }
  return out;
}
