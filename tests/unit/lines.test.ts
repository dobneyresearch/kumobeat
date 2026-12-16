import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { pushLine, pushSize } from '../../src/compose/lines.ts';
import { FAMILIES } from '../../src/families/index.ts';

const BAR = 3840;
const BEAT = 960;

describe('a line sung against the beat (lines.ts)', () => {
  const line = [
    { step: 0, length: 4, pitch: 64 },
    { step: 6, length: 2, pitch: 65 },
    { step: 8, length: 4, pitch: 67 },
    { step: 16, length: 4, pitch: 69 },
    { step: 24, length: 8, pitch: 67 },
  ];

  it('pushes only beat notes, ahead of their beat and held over it, never the first, without overlaps, the same each time', () => {
    for (const id of ['britpop', 'motown', 'country', 'euro-pop']) {
      for (const seed of [1, 2, 3, 4, 5]) {
        const sketch = compose(FAMILIES[id]!, seed).sketch;
        const out = pushLine(sketch, FAMILIES[id]!, line, 'test');
        expect(pushLine(sketch, FAMILIES[id]!, line, 'test')).toEqual(out);
        expect(out[0]).toEqual(line[0]);
        const size = pushSize(sketch.bpm);
        out.forEach((n, i) => {
          if (n.pushed) {
            expect(line[i]!.step % 4).toBe(0);
            expect(n.step).toBe(line[i]!.step - size);
            expect(n.step + n.length).toBe(line[i]!.step + line[i]!.length);
          }
          if (i > 0) expect(out[i - 1]!.step + out[i - 1]!.length).toBeLessThanOrEqual(n.step);
          expect(n.length).toBeGreaterThanOrEqual(1);
        });
      }
    }
  });

  it('leaves a style that sings on the beat as written', () => {
    const f = FAMILIES['celtic-air']!;
    const sketch = compose(f, 1).sketch;
    expect(pushLine(sketch, f, line, 'test')).toEqual(line);
  });

  // (16 Dec: 6-7% of verse notes had been pushed, 27-39% of the eighth pushes ahead of beats 1 and 3; in rock about 15% and 77%. Disco's
  // own hook rhythms push ahead of 2 and 4.)
  it('pushes the verses of pop styles ahead of the beat, more of them ahead of beats 1 and 3 than before', () => {
    let notes = 0;
    let pushed = 0;
    let strong = 0;
    for (const id of ['britpop', 'euro-pop', 'pop-funk', 'disco']) {
      for (const seed of [3, 11, 29]) {
        const c = compose(FAMILIES[id]!, seed);
        for (const s of c.sketch.sections.filter((x) => x.kind !== 'drop' && /verse/.test(x.template))) {
          for (let b = s.startBar; b < s.startBar + s.bars; b++) {
            for (const e of c.bar(b)) {
              if (e.role !== 'hook') continue;
              notes++;
              const inBeat = e.tick % BEAT;
              if (inBeat === BEAT / 2 && e.tick + e.length > e.tick - inBeat + BEAT) {
                pushed++;
                if (Math.floor((e.tick % BAR) / BEAT) % 2 === 1) strong++;
              }
            }
          }
        }
      }
    }
    expect(pushed / notes).toBeGreaterThan(0.08);
    expect(strong / pushed).toBeGreaterThan(0.4);
  });
});
