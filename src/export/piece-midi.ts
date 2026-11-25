// A written-out piece as MIDI: a track per part, the tempo and its glides, the metre, the key, a marker at each section,
// and the intent curves as controllers on a track of their own. Bar 1 is the piece's first bar, as in its stems.

import { PPQ, type TempoPoint } from '../core/time.ts';
import type { WrittenBar } from '../engine/live.ts';
import { MODES, type Mode } from '../theory/scales.ts';
import { curveToControls, encodeMidi, INTENT_CC } from './midi.ts';
import { midiTracks } from './recorder.ts';

const BAR = 4 * PPQ;
/** How far above its parent major's home note each mode's is. */
const ABOVE: Partial<Record<Mode, number>> = { ionian: 0, dorian: 2, phrygian: 4, lydian: 5, mixolydian: 7, aeolian: 9, locrian: 11, harmonicMinor: 9, melodicMinor: 9 };
const SHARPS = [0, -5, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5];

export function keySignature(tonic: number, mode: Mode): { sharps: number; minor: boolean } {
  return { sharps: SHARPS[(((tonic - (ABOVE[mode] ?? 0)) % 12) + 12) % 12]!, minor: MODES[mode][2] === 3 };
}

/** `tempo`: the schedule's tempo at each of its changes (see writtenTempo); `names`: what sections are called. */
export function pieceMidi(bars: readonly WrittenBar[], tempo: readonly TempoPoint[], names: Record<string, string> = {}): Uint8Array {
  const sketch = bars[0]!.composition.sketch;
  // Three-four and six-eight are scheduled four quarters to the bar; in MIDI a bar of either is three.
  const m = sketch.meter;
  const f = m ? 0.75 : 1;
  const at = (tick: number) => Math.round(tick * f);
  const quarter = m ? (m.name === '3/4' ? m.beatBpm : m.beatBpm * 1.5) / sketch.bpm : 1;
  const notes = bars.flatMap((b) => b.events).map((e) => ({ ...e, tick: at(e.tick), length: at(e.length) }));
  const markers = bars.flatMap((b, i) => {
    const was = bars[i - 1];
    return !was || was.section.id !== b.section.id || was.chapter !== b.chapter ? [{ tick: at(i * BAR), text: names[b.section.template] ?? b.section.template }] : [];
  });
  const end = at(bars.length * BAR);
  const controls = (Object.keys(INTENT_CC) as (keyof typeof INTENT_CC)[]).flatMap((k) =>
    curveToControls(INTENT_CC[k], 0, end, PPQ, (tick) => {
      const n = Math.min(bars.length - 1, Math.floor(tick / f / BAR));
      const b = bars[n]!;
      return b.composition.intent.at(b.pieceBar * BAR + (tick / f - n * BAR), k);
    }),
  );
  return encodeMidi({
    ppq: PPQ,
    tempo: tempo.map((t) => ({ tick: at(t.tick), bpm: t.bpm * quarter })),
    meter: m?.name === '3/4' ? [3, 4] : m?.name === '6/8' ? [6, 8] : [4, 4],
    key: keySignature(sketch.scale.tonic, sketch.scale.mode),
    markers,
    tracks: [...midiTracks(notes).filter((t) => t.notes.length), { name: 'Intent', channel: 16, notes: [], controls }],
  });
}
