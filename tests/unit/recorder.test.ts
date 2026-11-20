import { describe, expect, it, vi } from 'vitest';
vi.mock('../../src/sound/worklets/capture.worklet.ts?worker&url', () => ({ default: '' }));
import { midiOf, placeNotes, type PlayedNote } from '../../src/export/recorder.ts';
import { PPQ } from '../../src/core/time.ts';

const note = (time: number, bpm: number, piece = 'A #1'): PlayedNote => ({ time, bpm, piece, note: { tick: 0, length: PPQ / 2, pitch: 60, velocity: 0.8, role: 'chords' } });

describe('recording to MIDI', () => {
  it('puts notes on the beat, following the tempo as it was played', () => {
    // Recording starts at 10 s; beats at 120 BPM every 0.5 s, then the tempo moves to 100 (0.6 s a beat).
    const notes = [note(10, 120), note(10.5, 120), note(11, 120), note(11.5, 100), note(12.1, 100), note(12.7, 100, 'B #2')];
    const { tempo, placed, markers } = placeNotes(notes, 10);
    expect(placed.map((p) => p.tick)).toEqual([0, 1, 2, 3, 4, 5].map((b) => b * PPQ));
    expect(tempo).toEqual([{ tick: 0, bpm: 120 }, { tick: 3 * PPQ, bpm: 100 }]);
    expect(markers.map((m) => m.text)).toEqual(['A #1', 'B #2']);
  });

  it('writes a MIDI file', () => {
    const bytes = midiOf([note(1, 120), note(1.5, 120)], 1);
    expect(String.fromCharCode(...bytes.slice(0, 4))).toBe('MThd');
  });
});

import { describe as describe2, expect as expect2, it as it2 } from 'vitest';
describe2('MIDI in other metres', () => {
  it2('a waltz is written in 3/4, a jig in 6/8; the bodhrán on the congas', () => {
    const n = (time: number, meter?: '3/4' | '6/8', voice?: string, pitch = 60): PlayedNote => ({ time, bpm: 150, note: { tick: 0, length: 240, pitch, velocity: 0.8, role: voice ? 'drums' : 'hook', ...(voice ? { voice } : {}) }, piece: 'x', ...(meter ? { meter } : {}) });
    const has = (bytes: Uint8Array, seq: number[]) => bytes.some((_, i) => seq.every((b, k) => bytes[i + k] === b));
    // The time signature meta event: FF 58 04 nn dd…
    expect2(has(midiOf([n(1, '3/4')], 1), [0xff, 0x58, 0x04, 3, 2])).toBe(true);
    expect2(has(midiOf([n(1, '6/8')], 1), [0xff, 0x58, 0x04, 6, 3])).toBe(true);
    expect2(has(midiOf([n(1)], 1), [0xff, 0x58, 0x04, 4, 2])).toBe(true);
    // A bodhrán's open stroke (110) is written as a low conga (64), not a note off the drum map.
    const bytes = midiOf([n(1, undefined, 'perc', 110)], 1);
    expect2(has(bytes, [0x99, 64])).toBe(true);
  });
});
