import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { FAMILIES } from '../../src/families/index.ts';
import { gridOf, laneOf, noteName, stepsOf } from '../../src/ui/stepgrid.ts';

describe('the step grid', () => {
  it.each(Object.keys(FAMILIES))('%s: every note of every bar is in exactly one mark, on its own lane, where it falls', (id) => {
    const c = compose(FAMILIES[id]!, 7);
    for (const s of c.sketch.sections) {
      for (let b = s.startBar; b < s.startBar + s.bars; b += 2) {
        const bars = [b, b + 1].filter((x) => x < s.startBar + s.bars).map((pieceBar) => ({ sketch: c.sketch, section: s, pieceBar, events: c.bar(pieceBar) }));
        const events = bars.flatMap((x) => x.events);
        const lines = gridOf(bars);
        expect(lines.reduce((n, l) => n + l.cells.reduce((m, k) => m + k.notes, 0), 0)).toBe(events.length);
        for (const lane of new Set(events.map(laneOf))) {
          const here = events.filter((e) => laneOf(e) === lane);
          const cells = lines.filter((l) => l.lane === lane).flatMap((l) => l.cells);
          expect(cells.reduce((m, k) => m + k.notes, 0)).toBe(here.length);
          for (const e of here) expect(cells.some((k) => Math.abs(k.start - (e.tick / 3840 - b)) < 1 / 64 + 1e-9)).toBe(true);
        }
        for (const l of lines) for (const k of l.cells) expect(k.at).toBeGreaterThanOrEqual(0);
      }
    }
  });
  it('steps and note names', () => {
    expect(noteName(60)).toBe('C4');
    expect(noteName(70)).toBe('B♭4');
    expect(stepsOf(compose(FAMILIES['irish-jig']!, 1).sketch)).toBe(12);
    expect(stepsOf(compose(FAMILIES['euro-house']!, 1).sketch)).toBe(16);
  });
});
