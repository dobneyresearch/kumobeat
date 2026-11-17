import { describe, expect, it } from 'vitest';
import { PPQ, TempoMap, ticksPerBar, toBarBeat } from '../../src/core/time.ts';

describe('TempoMap', () => {
  it('converts at a constant tempo', () => {
    const map = TempoMap.constant(120);
    expect(map.ticksToSeconds(PPQ)).toBeCloseTo(0.5, 12);
    expect(map.ticksToSeconds(4 * PPQ)).toBeCloseTo(2, 12);
    expect(map.secondsToTicks(2)).toBeCloseTo(4 * PPQ, 9);
  });

  it('handles tempo changes in both directions', () => {
    const map = new TempoMap([
      { tick: 0, bpm: 120 },
      { tick: 4 * PPQ, bpm: 60 },
    ]);
    // Four beats at 120 = 2s, then one beat at 60 = 1s.
    expect(map.ticksToSeconds(5 * PPQ)).toBeCloseTo(3, 12);
    expect(map.secondsToTicks(3)).toBeCloseTo(5 * PPQ, 9);
    expect(map.bpmAt(4 * PPQ - 1)).toBe(120);
    expect(map.bpmAt(4 * PPQ)).toBe(60);
  });

  it('round-trips ticks and seconds', () => {
    const map = new TempoMap([
      { tick: 0, bpm: 122 },
      { tick: 8 * PPQ, bpm: 126 },
      { tick: 20 * PPQ, bpm: 90 },
    ]);
    for (const tick of [0, 1, 700, 8 * PPQ, 13 * PPQ + 5, 30 * PPQ]) {
      expect(map.secondsToTicks(map.ticksToSeconds(tick))).toBeCloseTo(tick, 6);
    }
  });

  it('rejects maps that do not start at tick 0 or have bad tempos', () => {
    expect(() => new TempoMap([{ tick: 10, bpm: 120 }])).toThrow();
    expect(() => new TempoMap([{ tick: 0, bpm: 0 }])).toThrow();
    expect(() => new TempoMap([])).toThrow();
  });
});

describe('bars and beats', () => {
  it('counts ticks per bar', () => {
    expect(ticksPerBar([4, 4])).toBe(4 * PPQ);
    expect(ticksPerBar([12, 8])).toBe(6 * PPQ);
  });

  it('formats positions from 1', () => {
    expect(toBarBeat(0)).toEqual({ bar: 1, beat: 1, tick: 0 });
    expect(toBarBeat(5 * PPQ + 10)).toEqual({ bar: 2, beat: 2, tick: 10 });
  });
});
