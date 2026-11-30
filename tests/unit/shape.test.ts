import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { chordAt } from '../../src/compose/plan.ts';
import { fullHook } from '../../src/compose/players.ts';
import { FAMILIES } from '../../src/families/index.ts';
import { pc } from '../../src/theory/pitch.ts';

// The remaining watermarks, the pre-chorus, the darker verse and the theme developed (30 Nov, the author): each by the piece, sometimes.
const BAR = 3840;
const pieces = Object.values(FAMILIES).flatMap((f) => Array.from({ length: 12 }, (_, i) => ({ f, c: compose(f, i + 1) })));
const share = (xs: boolean[]) => xs.filter(Boolean).length / xs.length;

describe('sometimes so, sometimes not (30 Nov)', () => {
  it('measures, and keeps each to its share', { timeout: 180000 }, () => {
    const notTriple = pieces.filter(({ c }) => !c.sketch.meter);
    const pre = share(notTriple.map(({ c }) => c.sketch.sections.some((s) => s.harmony === 'pre')));
    const odd = share(notTriple.map(({ c }) => c.sketch.sections.some((s) => s.bars % 2 === 1)));
    const outro = share(pieces.map(({ c }) => /outro|end/.test(c.sketch.sections.at(-1)!.template)));
    const home = share(pieces.map(({ c }) => pc(chordAt(c.sketch, c.sketch.sections.find((s) => s.bars > 0 && s.kind !== 'intro')?.startBar ?? 0).root) === pc(c.sketch.scale.tonic)));
    let roots = 0;
    let bassBars = 0;
    for (const { c } of pieces) {
      const bass = c.all().filter((e) => e.role === 'bass');
      for (let b = 0; b < c.sketch.totalBars; b++) {
        const n = bass.find((e) => e.tick === b * BAR);
        if (!n) continue;
        bassBars++;
        if (pc(n.pitch) === pc(chordAt(c.sketch, b).root)) roots++;
      }
    }
    const developed = share(notTriple.map(({ c }) => !!c.sketch.develop));
    const leans = pieces.filter(({ c }) => c.all().some((e) => e.voice === 'lean')).length;
    const half = notTriple.filter(({ c }) => c.sketch.verseHalf).length;
    console.log(`SHAPE ${pieces.length} pieces: a pre-chorus ${Math.round(100 * pre)}%; a section of odd length ${Math.round(100 * odd)}%; an outro ${Math.round(100 * outro)}% (was 93%); the first chord home ${Math.round(100 * home)}% (was 88%); the bass on the root on the one ${Math.round((100 * roots) / bassBars)}% of bars; the theme developed ${Math.round(100 * developed)}%, with leaning notes ${leans} pieces; the darker verse in half time ${half}`);
    expect(pre).toBeGreaterThan(0.08);
    expect(pre).toBeLessThan(0.4);
    expect(odd).toBeGreaterThan(0.1);
    expect(outro).toBeLessThan(0.9);
    expect(home).toBeLessThan(0.8);
    expect(roots / bassBars).toBeLessThan(0.97);
    expect(developed).toBeGreaterThan(0.2);
    expect(developed).toBeLessThan(0.5);
    expect(half).toBeGreaterThan(5);
  });

  it('a pre-chorus climbs into the chorus, ending on its V', { timeout: 120000 }, () => {
    let climbs = 0;
    let n = 0;
    for (const { c } of pieces) {
      for (const s of c.sketch.sections.filter((x) => x.harmony === 'pre')) {
        n++;
        const hook = c.all().filter((e) => e.role === 'hook');
        const mean = (b: number) => { const p = hook.filter((e) => Math.floor(e.tick / BAR) === b).map((e) => e.pitch); return p.length ? p.reduce((x, y) => x + y, 0) / p.length : NaN; };
        if (mean(s.startBar + s.bars - 1) > mean(s.startBar)) climbs++;
        const last = chordAt(c.sketch, s.startBar + s.bars - 1);
        expect(pc(last.root), c.sketch.familyId).toBe(pc(c.sketch.scale.tonic + 7));
        const next = c.sketch.sections[c.sketch.sections.indexOf(s) + 1]!;
        expect(fullHook(next) || next.kind === 'drop', `${c.sketch.familyId}: a chorus after it`).toBe(true);
      }
    }
    expect(n).toBeGreaterThan(20);
    expect(climbs / n).toBeGreaterThan(0.8);
  });

  it('the darker verse goes half time; the full hook still within 40 seconds', { timeout: 120000 }, () => {
    for (const { c } of pieces) {
      const first = c.sketch.sections.find(fullHook);
      if (first) expect((first.startBar * 240) / c.sketch.bpm, c.sketch.familyId).toBeLessThan(44);
      if (!c.sketch.verseHalf) continue;
      const v = c.sketch.sections.find((s) => s.harmony === 'verse')!;
      expect(c.intent.at((v.startBar + 1) * BAR, 'feel')).toBeGreaterThan(0.8);
    }
  });
});
