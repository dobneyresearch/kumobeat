import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { FEELS, isFeel, mainNotes } from '../../src/compose/feels.ts';
import { fullHook } from '../../src/compose/players.ts';
import { FAMILIES } from '../../src/families/index.ts';

const tune = (id: string, seeds = 12, options = {}) =>
  Array.from({ length: seeds }, (_, i) => compose(FAMILIES[id]!, i + 1, options)).flatMap((c) =>
    c.sketch.sections.filter(fullHook).flatMap((s) => Array.from({ length: s.bars }, (_, k) => c.bar(s.startBar + k).filter((e) => e.role === 'hook' && !e.sing?.ghost).map((e) => ({ ...e, step: e.tick / 240 - (s.startBar + k) * 16 })))),
  );
const onBeat = (bars: ReturnType<typeof tune>) => {
  const all = bars.flat();
  return all.filter((e) => Math.abs(e.step % 4) < 0.03).length / all.length;
};

describe('the tune’s own rhythms (25 Nov)', () => {
  it('every cell is two bars, in order, no note over the next or past the end', () => {
    for (const [id, { share, cells }] of Object.entries(FEELS)) {
      expect(FAMILIES[id], id).toBeDefined();
      expect(share).toBeLessThanOrEqual(1);
      for (const c of cells) {
        c.forEach(([st, len], i) => {
          expect(len).toBeGreaterThan(0);
          expect(st + len, `${id} ${JSON.stringify(c)}`).toBeLessThanOrEqual((c[i + 1]?.[0] ?? 36) + 1e-6);
        });
        expect(c.some(([st]) => st < 16) && c.some(([st]) => st >= 16), id).toBe(true);
        expect(mainNotes(c).some(Boolean) && isFeel(c)).toBe(true);
      }
    }
  });
  it('the Latin, African, funk and two-step styles are mostly off the beat; crowd anthems still on it', () => {
    for (const id of ['reggaeton', 'uk-garage', 'funk', 'afro-house', 'disco-funk']) expect(onBeat(tune(id)), id).toBeLessThan(0.47);
    expect(onBeat(tune('reggaeton'))).toBeLessThan(0.38);
    expect(onBeat(tune('anthem'))).toBeGreaterThan(0.5);
  });
  it('trap, café jazz, Dilla and metal have triplets; minimal and the nocturne none of these', () => {
    const triplets = (id: string) => {
      const all = tune(id).flat();
      return all.filter((e) => { const x = (e.step * 3) % 4; return Math.abs(e.step - Math.round(e.step)) > 0.05 && Math.abs(x - Math.round(x)) < 0.03; }).length / all.length;
    };
    for (const id of ['trap', 'cafe-jazz', 'dilla', 'metal']) expect(triplets(id), id).toBeGreaterThan(0.08);
    expect(FEELS.minimal ?? FEELS.nocturne ?? FEELS.country).toBeUndefined();
  });
  it('soul, Motown and Britpop have a few: some pieces, not most', () => {
    for (const id of ['soul', 'motown', 'britpop']) {
      const some = Array.from({ length: 200 }, (_, i) => compose(FAMILIES[id]!, i + 1).motif.a.some((n) => Math.abs(n.step - Math.round(n.step)) > 0.05)).filter(Boolean).length / 200;
      console.log(`${id}: ${Math.round(100 * some)}% of pieces have triplets`);
      expect(some, id).toBeGreaterThan(0.08);
      expect(some, id).toBeLessThan(0.28);
    }
  });
  it('metal’s lead is quick: seven notes a bar or more; sung, the same tune with its quick notes left out', () => {
    const bars = tune('metal').filter((b) => b.length);
    const sung = tune('metal', 12, { sung: true }).filter((b) => b.length);
    const per = (b: typeof bars) => b.flat().length / b.length;
    expect(per(bars)).toBeGreaterThan(7);
    expect(per(sung)).toBeLessThan(per(bars) - 1.5);
    // (Never so quick a hand couldn't: 32nds at the fastest.)
    for (const b of bars) {
      const t = b.map((e) => e.tick).sort((x, y) => x - y);
      for (let i = 1; i < t.length; i++) expect(t[i]! - t[i - 1]! >= 119 || t[i] === t[i - 1]).toBe(true);
    }
  });
});
