import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { breathAfter, breathed, pushLine, pushSize, runInto, runs, scanned, verseLines, wordsFirst } from '../../src/compose/lines.ts';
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
    for (const id of ['britpop', 'euro-pop', 'reggaeton', 'disco']) {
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

  it('lets a chorus line breathe at its end, longer after the answer; the answer home early keeps its last note', () => {
    const phrase = [
      { step: 0, length: 2, pitch: 60 },
      { step: 2, length: 2, pitch: 62 },
      { step: 4, length: 3, pitch: 64 },
      { step: 7, length: 4, pitch: 65 },
      { step: 11, length: 3, pitch: 64 },
      { step: 14, length: 6, pitch: 62 },
      { step: 20, length: 2, pitch: 64 },
      { step: 22, length: 10, pitch: 60 },
    ];
    const call = breathed(phrase, false, false);
    expect(call.length).toBe(phrase.length);
    expect(call[7]!.step + call[7]!.length).toBe(32 - breathAfter(false));
    const answer = breathed(phrase, true, true);
    expect(answer.length).toBe(phrase.length - 1);
    expect(answer[6]).toEqual({ step: 20, length: 12 - breathAfter(true), pitch: 60 });
    // (A line already ending before the bar line is left as it is.)
    const short = [...phrase.slice(0, 7), { step: 22, length: 6, pitch: 60 }];
    expect(breathed(short, false, false)).toEqual(short);
  });

  it('gives most chorus lines a breath before the next (16 Dec: 96% of hook phrases had been held to the bar line)', () => {
    let lines = 0;
    let held = 0;
    for (const id of ['britpop', 'motown', 'euro-pop', 'country', 'disco']) {
      for (const seed of [1, 2, 3, 4]) {
        const c = compose(FAMILIES[id]!, seed);
        const s = c.sketch.sections.find((x) => x.kind === 'drop')!;
        const tune = [];
        for (let b = s.startBar; b < s.startBar + s.bars; b++) tune.push(...c.bar(b).filter((e) => e.role === 'hook'));
        for (let b = s.startBar + 2; b < s.startBar + s.bars; b += 2) {
          const before = tune.filter((e) => e.tick < b * BAR);
          const last = before[before.length - 1];
          if (!last || !tune.some((e) => e.tick === b * BAR)) continue;
          lines++;
          if (last.tick + last.length >= b * BAR) held++;
        }
      }
    }
    expect(held / lines).toBeLessThan(0.3);
  });

  it('scans a verse line from its stresses: on the half bars, unstressed syllables between, the last held to a breath', () => {
    for (const stresses of [3, 4]) {
      for (const after of [[0, 0, 0], [1, 2, 3], [3, 3, 3], [2, 1, 0]]) {
        for (const late of [false, true]) {
          const line = scanned(stresses, after, late);
          const start = late && stresses === 3 ? 4 : 0;
          const stressed = Array.from({ length: stresses }, (_, k) => start + 8 * k);
          for (const at of stressed) expect(line.some(([st]) => st === at)).toBe(true);
          line.forEach(([st, len], i) => {
            expect(len).toBeGreaterThanOrEqual(2);
            if (i > 0) expect(line[i - 1]![0] + line[i - 1]![1]).toBeLessThanOrEqual(st);
          });
          const [lastAt, lastLen] = line[line.length - 1]!;
          expect(lastAt).toBe(stressed[stressed.length - 1]);
          expect(lastLen).toBeGreaterThanOrEqual(6);
          expect(lastAt + lastLen).toBeLessThanOrEqual(30);
        }
      }
    }
  });

  it('makes verses words first in most pieces, a pair of lines on one metre, the same every time', () => {
    let on = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const sketch = compose(FAMILIES['britpop']!, seed).sketch;
      if (wordsFirst(sketch)) on++;
      const [a, b] = verseLines(sketch);
      expect(verseLines(sketch)).toEqual([a, b]);
      expect(a.length).toBeGreaterThanOrEqual(3);
      expect(b.length).toBeGreaterThanOrEqual(3);
    }
    expect(on / 60).toBeGreaterThan(0.45);
    expect(on / 60).toBeLessThan(0.85);
  });

  it("a gospel run turns on the five-note scale into its word: down from above, or up from below where there's no room", () => {
    const c = [0, 2, 4, 7, 9];
    const tones = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79];
    expect(runInto(67, tones, c, 4)).toEqual([74, 72, 69, 64]);
    // (At the very top of the range, no note to go over: no run.)
    expect(runInto(79, tones, c, 4)).toEqual([]);
    const up = runInto(76, tones, c, 4);
    expect(up).toEqual([69, 72, 74, 79]);
    for (const p of [...runInto(67, tones, c, 4), ...up]) expect(c).toContain(p % 12);
  });

  it('runs and vamps in some pieces, most in the soul styles, never in the folk or the machines', () => {
    const share = (id: string) => Array.from({ length: 40 }, (_, i) => compose(FAMILIES[id]!, i + 1).sketch).filter((s) => runs(s, FAMILIES[id]!)).length / 40;
    expect(share('motown')).toBeGreaterThan(share('britpop'));
    expect(share('motown')).toBeGreaterThan(0.4);
    expect(share('britpop')).toBeLessThan(0.45);
    expect(share('celtic-air')).toBe(0);
    expect(share('minimal')).toBe(0);
  });
});

