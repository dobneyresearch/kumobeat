import { describe, expect, it } from 'vitest';
import { PPQ, TempoMap } from '../../src/core/time.ts';
import { Scheduler } from '../../src/engine/scheduler.ts';
import { clickSource, type ClickEvent } from '../../src/engine/clicktrack.ts';

function harness(bpm = 120) {
  let now = 0;
  const played: { event: ClickEvent; time: number }[] = [];
  const scheduler = new Scheduler<ClickEvent>({
    now: () => now,
    tempo: TempoMap.constant(bpm),
    source: clickSource(),
    play: (event, time) => played.push({ event, time }),
    lookahead: 0.1,
    interval: 0.025,
    setTimer: () => 1,
    clearTimer: () => {},
  });
  return {
    scheduler,
    played,
    advance(seconds: number, step = 0.025) {
      const end = now + seconds;
      while (now < end - 1e-9) {
        now += step;
        scheduler.tick();
      }
    },
  };
}

describe('Scheduler', () => {
  it('plays every beat exactly once, at exact times', () => {
    const h = harness(120);
    h.scheduler.start(0);
    h.advance(4);
    const times = h.played.map((p) => p.time);
    // Beats every 0.5s; everything up to 4.1s (lookahead) is handed over.
    expect(times).toEqual([0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4]);
    expect(h.played.map((p) => p.event.accent)).toEqual([true, false, false, false, true, false, false, false, true]);
  });

  it('never hands over an event later than the lookahead allows, or after its time', () => {
    const h = harness(97);
    h.scheduler.start(0.2);
    let now = 0;
    const check = () => {
      for (const p of h.played) expect(p.time).toBeLessThanOrEqual(now + 0.1 + 1e-9);
    };
    for (let i = 0; i < 200; i++) {
      h.advance(0.025);
      now += 0.025;
      check();
    }
    const ticks = h.played.map((p) => p.event.tick);
    expect(new Set(ticks).size).toBe(ticks.length);
    expect(ticks.every((t, i) => t === i * PPQ)).toBe(true);
  });

  it('is unaffected by irregular timer wake-ups', () => {
    const steady = harness(124);
    steady.scheduler.start(0);
    steady.advance(3);
    const jittery = harness(124);
    jittery.scheduler.start(0);
    for (const step of [0.01, 0.07, 0.003, 0.09, 0.02, 0.05]) jittery.advance(0.5, step);
    expect(jittery.played.map((p) => p.time)).toEqual(steady.played.map((p) => p.time));
  });

  it('refuses an interval longer than the lookahead', () => {
    expect(
      () =>
        new Scheduler({
          now: () => 0,
          tempo: TempoMap.constant(120),
          source: clickSource(),
          play: () => {},
          lookahead: 0.02,
          interval: 0.025,
        }),
    ).toThrow();
  });
});
