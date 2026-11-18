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
