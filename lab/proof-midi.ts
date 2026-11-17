// The proof loop as a Standard MIDI File: a track per part, section markers and intent curves.

import { PPQ, TempoMap } from '../src/core/time.ts';
import { curveToControls, encodeMidi, INTENT_CC, type MidiTrack } from '../src/export/midi.ts';
import { BARS, eventTime, loopInfo, proofLoop, type LoopOptions, type Part } from './proof-loop.ts';

const STEP = PPQ / 4;
const BAR = 4 * PPQ;

/** General MIDI drum numbers for the drum parts; the congas' tuning notes become high and low conga. */
const DRUM_PITCH: Partial<Record<Part, (pitch: number) => number>> = {
  kick: () => 36,
  clap: () => 39,
  hat: (p) => p,
  shaker: () => 70,
  conga: (p) => (p >= 62 ? 63 : 64),
};

const TRACKS: { part: Part; name: string; channel: number; program?: number }[] = [
  { part: 'kick', name: 'Kick', channel: 10 },
  { part: 'clap', name: 'Clap', channel: 10 },
  { part: 'hat', name: 'Hi-hats', channel: 10 },
  { part: 'shaker', name: 'Shaker', channel: 10 },
  { part: 'conga', name: 'Congas', channel: 10 },
  { part: 'bass', name: 'Bass', channel: 1, program: 38 },
  { part: 'keys', name: 'Keys', channel: 2, program: 0 },
  { part: 'pad', name: 'Pad', channel: 3, program: 89 },
  { part: 'hook', name: 'Hook', channel: 4, program: 81 },
];

/** The loop's intent, as it was arranged: intro, groove, then the hook section with a lift into it. */
function intent(name: keyof typeof INTENT_CC, tick: number, groove: number): number {
  const bar = tick / BAR;
  switch (name) {
    case 'energy':
      return bar < 2 ? 0.35 : bar < 4 ? 0.6 : 0.9;
    case 'mood':
      return 0.35;
    case 'tension':
      return bar >= 3 && bar < 4 ? 0.3 + 0.5 * (bar - 3) : bar < 4 ? 0.3 : 0.45;
    case 'order':
      return 1 - groove * 0.375;
    case 'density':
      return bar < 2 ? 0.3 : bar < 4 ? 0.5 : 0.85;
  }
}

/**
 * asPlayed: swing and groove move notes off the grid, as heard. Otherwise every note sits exactly on its 16th,
 * for a producer who wants to apply their own feel.
 */
export function proofMidi(options: Partial<LoopOptions> = {}, asPlayed = true): Uint8Array {
  const events = proofLoop(options);
  const { bpm } = loopInfo(options);
  const tempo = TempoMap.constant(bpm);
  const tracks: MidiTrack[] = TRACKS.map(({ part, name, channel, program }) => ({
    name,
    channel,
    program,
    notes: events
      .filter((e) => e.part === part)
      .map((e) => {
        const grid = (e.bar * 16 + e.step) * STEP;
        const tick = asPlayed ? Math.round(tempo.secondsToTicks(eventTime(e))) : grid;
        const map = DRUM_PITCH[part];
        return { tick, length: Math.round(e.length * STEP * 0.95), pitch: map ? map(e.pitch) : e.pitch, velocity: e.velocity };
      }),
  }));
  const end = BARS * BAR;
  tracks.push({
    name: 'Intent (CC20 energy, CC21 mood, CC22 tension, CC23 order, CC24 density)',
    channel: 16,
    notes: [],
    controls: (Object.keys(INTENT_CC) as (keyof typeof INTENT_CC)[]).flatMap((k) =>
      curveToControls(INTENT_CC[k], 0, end, STEP, (t) => intent(k, t, options.groove ?? 0)),
    ),
  });
  return encodeMidi({
    ppq: PPQ,
    tempo: [{ tick: 0, bpm }],
    meter: [4, 4],
    key: { sharps: 0, minor: true },
    markers: [
      { tick: 0, text: 'Intro' },
      { tick: 2 * BAR, text: 'Groove' },
      { tick: 4 * BAR, text: 'Hook' },
    ],
    tracks,
  });
}
