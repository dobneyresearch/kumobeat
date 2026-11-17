import { describe, expect, it } from 'vitest';
import { constant, normaliseCurve, ramp, valueAt } from '../../src/core/curves.ts';
import { IntentBus, NEUTRAL } from '../../src/core/intent.ts';
import { PPQ } from '../../src/core/time.ts';

const BAR = 4 * PPQ;

describe('curves', () => {
  it('holds before the first and after the last keyframe', () => {
    const c = ramp(0.2, 0.8, BAR, 2 * BAR);
    expect(valueAt(c, 0)).toBe(0.2);
    expect(valueAt(c, 5 * BAR)).toBe(0.8);
  });

  it('interpolates linearly, smoothly or in steps', () => {
    expect(valueAt(ramp(0, 1, 0, 100), 25)).toBeCloseTo(0.25);
    expect(valueAt(ramp(0, 1, 0, 100, 'smooth'), 25)).toBeCloseTo(0.15625);
    expect(valueAt(ramp(0, 1, 0, 100, 'step'), 99)).toBe(0);
    expect(valueAt(ramp(0, 1, 0, 100, 'step'), 100)).toBe(1);
  });

  it('finds the right segment among many keyframes', () => {
    const c = normaliseCurve([0, 1, 2, 3, 4, 5].map((i) => ({ tick: i * 10, value: i })));
    for (let t = 0; t <= 50; t++) expect(valueAt(c, t)).toBeCloseTo(t / 10);
  });

  it('keeps the later of two keyframes at the same tick', () => {
    expect(normaliseCurve([{ tick: 0, value: 1 }, { tick: 0, value: 2 }])).toEqual([{ tick: 0, value: 2 }]);
  });
});

describe('intent bus', () => {
  it('is neutral with no layers', () => {
    expect(new IntentBus().snapshot(0)).toEqual(NEUTRAL);
  });

  it('resolves layers bottom to top: base, add, nudge, override', () => {
    const bus = new IntentBus([
      { id: 'family', source: 'family', blend: 'base', curves: { energy: constant(0.5), mood: constant(0.4) } },
      { id: 'build', source: 'section', blend: 'add', curves: { energy: constant(0.2) }, range: [4 * BAR, 8 * BAR] },
      { id: 'taste', source: 'taste', blend: 'nudge', weight: 0.5, curves: { mood: constant(0.2) } },
    ]);
    expect(bus.at(0, 'energy')).toBeCloseTo(0.5);
    expect(bus.at(5 * BAR, 'energy')).toBeCloseTo(0.7);
    expect(bus.at(8 * BAR, 'energy')).toBeCloseTo(0.5);
    expect(bus.at(0, 'mood')).toBeCloseTo(0.3);
    bus.set({ id: 'lever', source: 'lever', blend: 'override', curves: { energy: constant(0.95) } });
    expect(bus.at(5 * BAR, 'energy')).toBeCloseTo(0.95);
    bus.remove('lever');
    expect(bus.at(5 * BAR, 'energy')).toBeCloseTo(0.7);
  });

  it('keeps every value between 0 and 1', () => {
    const bus = new IntentBus([
      { id: 'a', source: 'family', blend: 'base', curves: { energy: constant(0.9) } },
      { id: 'b', source: 'section', blend: 'add', curves: { energy: constant(0.5) } },
    ]);
    expect(bus.at(0, 'energy')).toBe(1);
  });

  it('leads gently: moves towards its target no faster than its rate per bar', () => {
    const bus = new IntentBus([
      { id: 'room', source: 'family', blend: 'base', curves: { energy: constant(0.3) } },
      { id: 'dj', source: 'dj', blend: 'lead', rate: 0.1, curves: { energy: constant(0.9) }, range: [BAR, 100 * BAR] },
    ]);
    expect(bus.at(BAR, 'energy')).toBeCloseTo(0.3, 2);
    expect(bus.at(2 * BAR, 'energy')).toBeCloseTo(0.4, 2);
    expect(bus.at(4 * BAR, 'energy')).toBeCloseTo(0.6, 2);
    expect(bus.at(20 * BAR, 'energy')).toBeCloseTo(0.9, 5);
    // Asking out of order gives the same answers.
    const fresh = new IntentBus(bus.all as never);
    expect(fresh.at(4 * BAR, 'energy')).toBeCloseTo(bus.at(4 * BAR, 'energy'), 10);
  });

  it('summarises a range: is tension rising here?', () => {
    const bus = new IntentBus([{ id: 'build', source: 'section', blend: 'base', curves: { tension: ramp(0.2, 0.8, 0, 4 * BAR) } }]);
    const s = bus.over(0, 4 * BAR, 'tension');
    expect(s.min).toBeCloseTo(0.2);
    expect(s.max).toBeGreaterThan(0.75);
    expect(s.slope).toBeCloseTo(0.15, 2);
  });

  it('replaces a layer with the same id in place', () => {
    const bus = new IntentBus([
      { id: 'family', source: 'family', blend: 'base', curves: { energy: constant(0.4) } },
      { id: 'lever', source: 'lever', blend: 'add', curves: { energy: constant(0.1) } },
    ]);
    bus.set({ id: 'family', source: 'family', blend: 'base', curves: { energy: constant(0.6) } });
    expect(bus.at(0, 'energy')).toBeCloseTo(0.7);
    expect(bus.all.map((l) => l.id)).toEqual(['family', 'lever']);
  });
});
