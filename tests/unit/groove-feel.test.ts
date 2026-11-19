// The groove's feel part by part (grooveOffset): ska's hats and skank swing harder than its bass, the skank sits on
// top of the beat and the rimshot behind it; styles without a feel swing every part alike.

import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import type { NoteEvent } from '../../src/compose/types.ts';
import { PPQ } from '../../src/core/time.ts';
import { grooveOffset } from '../../src/engine/live.ts';
import { FAMILIES } from '../../src/families/index.ts';

const EIGHTH = PPQ / 2;
const note = (tick: number, role: NoteEvent['role'], voice?: string): NoteEvent => ({ tick, length: EIGHTH, pitch: 60, velocity: 0.8, role, ...(voice ? { voice } : {}) });

describe('the groove, part by part', () => {
  const ska = FAMILIES.ska!;
  const sketch = compose(ska, 1).sketch;
  const off = (e: NoteEvent) => grooveOffset(ska, sketch, e, sketch.bpm);

  it('ska swings: the off-beat 8th lands late, the hats more than the bass', () => {
    const t = 16 * PPQ + EIGHTH; // the "and" of beat 1, a few bars in
    expect(off(note(t, 'drums', 'hat'))).toBeGreaterThan(off(note(t, 'bass')) + 0.008);
    expect(off(note(t, 'drums', 'hat'))).toBeGreaterThan(0.03);
  });

  it('the skank sits on top of the beat and the rimshot lays back', () => {
    const beat = 16 * PPQ + PPQ;
    expect(off(note(beat, 'chords'))).toBeLessThan(0);
    expect(off(note(beat, 'drums', 'snare'))).toBeGreaterThan(0);
  });

  it('a style without a feel swings every part alike, and on the beat nothing moves', () => {
    const house = FAMILIES['euro-house']!;
    const hs = compose(house, 1).sketch;
    const t = 16 * PPQ + PPQ / 4;
    expect(grooveOffset(house, hs, note(t, 'drums', 'hat'), hs.bpm)).toBeCloseTo(grooveOffset(house, hs, note(t, 'bass'), hs.bpm), 6);
    expect(grooveOffset(house, hs, note(16 * PPQ, 'bass'), hs.bpm)).toBe(0);
  });
});
