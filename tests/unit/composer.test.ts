import { describe, expect, it } from 'vitest';
import { composeBar } from '../../src/engine/dummy-composer.ts';
import { PPQ } from '../../src/core/time.ts';

describe('stand-in composer', () => {
  it('is deterministic for a seed and bar', () => {
    expect(composeBar(7, 3).events).toEqual(composeBar(7, 3).events);
    expect(composeBar(7, 3).events).not.toEqual(composeBar(8, 3).events);
  });

  it('keeps events inside their bar and gives every player something to play', () => {
    const { events } = composeBar(7, 2);
    for (const e of events) {
      expect(e.tick).toBeGreaterThanOrEqual(2 * 4 * PPQ);
      expect(e.tick).toBeLessThan(3 * 4 * PPQ);
    }
    for (const p of ['kick', 'hat', 'bass', 'chords', 'hook']) expect(events.some((e) => e.player === p)).toBe(true);
  });

  it('voice-leads: chords move little from bar to bar', () => {
    let voicing: number[] | null = null;
    for (let bar = 0; bar < 8; bar++) {
      const r = composeBar(7, bar, voicing);
      if (voicing) {
        const moved = r.voicing.reduce((s, p, i) => s + Math.abs(p - voicing![i]!), 0);
        expect(moved).toBeLessThanOrEqual(10);
      }
      voicing = r.voicing;
    }
  });

  it('composes a bar in well under a millisecond budget per bar on this machine (Node)', () => {
    const t0 = performance.now();
    for (let bar = 0; bar < 200; bar++) composeBar(7, bar);
    const perBar = (performance.now() - t0) / 200;
    // A bar at 126 BPM lasts 1.9 s; anything under 50 ms is ample. Recorded here for comparison with the browser.
    expect(perBar).toBeLessThan(50);
  });
});
