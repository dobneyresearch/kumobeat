import { describe, expect, it } from 'vitest';
import { curveToControls, encodeMidi, INTENT_CC, separateNotes, type MidiSong } from '../../src/export/midi.ts';

/** A minimal Standard MIDI File reader, written separately from the encoder, to check what it writes. */
function readMidi(bytes: Uint8Array) {
  let p = 0;
  const u32 = () => ((bytes[p++]! << 24) | (bytes[p++]! << 16) | (bytes[p++]! << 8) | bytes[p++]!) >>> 0;
  const u16 = () => (bytes[p++]! << 8) | bytes[p++]!;
  const str = (n: number) => String.fromCharCode(...bytes.slice(p, (p += n)));
  const vlq = () => {
    let v = 0;
    for (;;) {
      const b = bytes[p++]!;
      v = (v << 7) | (b & 0x7f);
      if (!(b & 0x80)) return v;
    }
  };
  expect(str(4)).toBe('MThd');
  expect(u32()).toBe(6);
  const format = u16();
  const count = u16();
  const ppq = u16();
  const tracks = [];
  for (let t = 0; t < count; t++) {
    expect(str(4)).toBe('MTrk');
    const end = u32() + p;
    let tick = 0;
    let status = 0;
    const events: { tick: number; type: string; data: number[]; text?: string }[] = [];
    while (p < end) {
      tick += vlq();
      let b = bytes[p]!;
      if (b & 0x80) {
        status = b;
        p++;
      }
      b = status;
      if (b === 0xff) {
        const type = bytes[p++]!;
        const len = vlq();
        const data = [...bytes.slice(p, p + len)];
        p += len;
        events.push({ tick, type: `meta${type.toString(16)}`, data, text: new TextDecoder().decode(new Uint8Array(data)) });
      } else {
        const kind = b & 0xf0;
        const size = kind === 0xc0 || kind === 0xd0 ? 1 : 2;
        const data = [b & 0x0f, ...bytes.slice(p, p + size)];
        p += size;
        events.push({ tick, type: { 0x80: 'off', 0x90: 'on', 0xb0: 'cc', 0xc0: 'program' }[kind] ?? String(kind), data });
      }
    }
    tracks.push(events);
  }
  return { format, ppq, tracks };
}

const song: MidiSong = {
  ppq: 960,
  tempo: [{ tick: 0, bpm: 122 }],
  meter: [4, 4],
  key: { sharps: 0, minor: true },
  markers: [
    { tick: 0, text: 'Intro' },
    { tick: 8 * 960, text: 'Hook' },
  ],
  tracks: [
    { name: 'Kick', channel: 10, notes: [0, 960, 1920].map((tick) => ({ tick, length: 240, pitch: 36, velocity: 1 })) },
    {
      name: 'Keys',
      channel: 2,
      program: 0,
      notes: [
        { tick: 0, length: 960, pitch: 60, velocity: 0.8 },
        { tick: 960, length: 960, pitch: 60, velocity: 0.5 },
      ],
    },
    { name: 'Intent', channel: 16, notes: [], controls: curveToControls(INTENT_CC.energy, 0, 4 * 960, 240, (t) => t / (4 * 960)) },
  ],
};

describe('MIDI export', () => {
  const file = readMidi(encodeMidi(song));

  it('writes a type 1 file with a conductor track and one track per part', () => {
    expect(file.format).toBe(1);
    expect(file.ppq).toBe(960);
    expect(file.tracks).toHaveLength(4);
  });

  it('carries tempo, meter, key and section markers on the conductor track', () => {
    const c = file.tracks[0]!;
    const tempo = c.find((e) => e.type === 'meta51')!.data;
    expect(Math.round(60_000_000 / ((tempo[0]! << 16) | (tempo[1]! << 8) | tempo[2]!))).toBe(122);
    expect(c.find((e) => e.type === 'meta58')!.data.slice(0, 2)).toEqual([4, 2]);
    expect(c.find((e) => e.type === 'meta59')!.data).toEqual([0, 1]);
    expect(c.filter((e) => e.type === 'meta6').map((e) => [e.tick, e.text])).toEqual([
      [0, 'Intro'],
      [7680, 'Hook'],
    ]);
  });

  it('names tracks, puts drums on channel 10 and keeps notes, lengths and velocities', () => {
    const kick = file.tracks[1]!;
    expect(kick.find((e) => e.type === 'meta3')!.text).toBe('Kick');
    const ons = kick.filter((e) => e.type === 'on');
    expect(ons.map((e) => e.tick)).toEqual([0, 960, 1920]);
    expect(ons.every((e) => e.data[0] === 9 && e.data[1] === 36 && e.data[2] === 127)).toBe(true);
    expect(kick.filter((e) => e.type === 'off').map((e) => e.tick)).toEqual([240, 1200, 2160]);
  });

  it('ends a note before a repeated note of the same pitch starts', () => {
    const keys = file.tracks[2]!.filter((e) => e.type === 'on' || e.type === 'off').map((e) => `${e.tick}:${e.type}`);
    expect(keys).toEqual(['0:on', '960:off', '960:on', '1920:off']);
    expect(file.tracks[2]!.find((e) => e.type === 'program')!.data).toEqual([1, 0]);
  });

  it('writes intent curves as controller 20–24 lanes, only when the value changes', () => {
    const ccs = file.tracks[3]!.filter((e) => e.type === 'cc');
    expect(ccs.every((e) => e.data[0] === 15 && e.data[1] === 20)).toBe(true);
    expect(ccs.map((e) => e.data[2])).toEqual([0, 8, 16, 24, 32, 40, 48, 56, 64, 71, 79, 87, 95, 103, 111, 119]);
  });
});

describe('separateNotes', () => {
  it('ends a note before the next of the same pitch, so swung repeats never overlap', () => {
    const out = separateNotes([
      { tick: 19, length: 228, pitch: 70, velocity: 0.5 },
      { tick: 240, length: 228, pitch: 70, velocity: 0.5 },
    ]);
    expect(out.map((n) => [n.tick, n.length])).toEqual([
      [19, 221],
      [240, 228],
    ]);
  });

  it('merges notes of the same pitch that start together, keeping the longer and louder', () => {
    const out = separateNotes([
      { tick: 0, length: 100, pitch: 60, velocity: 0.4 },
      { tick: 0, length: 300, pitch: 60, velocity: 0.9 },
      { tick: 0, length: 300, pitch: 64, velocity: 0.5 },
    ]);
    expect(out).toEqual([
      { tick: 0, length: 300, pitch: 60, velocity: 0.9 },
      { tick: 0, length: 300, pitch: 64, velocity: 0.5 },
    ]);
  });
});
