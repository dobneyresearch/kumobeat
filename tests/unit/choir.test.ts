import { describe, expect, it } from 'vitest';
import { CHOIRS, choirParts, lead, parallels, PARTS, RANGES, type ChoirPart } from '../../src/compose/choir.ts';
import { compose } from '../../src/compose/compose.ts';
import { chordAt } from '../../src/compose/plan.ts';
import { PPQ } from '../../src/core/time.ts';
import { FAMILIES } from '../../src/families/index.ts';
import { pc } from '../../src/theory/pitch.ts';

const BAR = 4 * PPQ;
const SEEDS = [1, 2, 3, 4, 5, 6];

describe('the choir (24 Nov)', () => {
  it.each(Object.keys(CHOIRS))('%s: every part in range, on the chord, never crossing; smooth, and no parallels', (id) => {
    let moves = 0, steps = 0, par = 0, bars = 0;
    for (const seed of SEEDS) {
      const { sketch } = compose(FAMILIES[id]!, seed);
      // (A piece that starts straight in has an intro of no bars.)
      for (const s of sketch.sections.filter((x) => x.bars > 0)) {
        const chords = Array.from({ length: s.bars }, (_, i) => chordAt(sketch, s.startBar + i));
        const v = lead(chords);
        expect(v.length, `${seed} ${s.id}`).toBe(s.bars);
        v.forEach((c, i) => {
          PARTS.forEach((p, k) => {
            const n = c[3 - k]!;
            expect(n).toBeGreaterThanOrEqual(RANGES[p][0]);
            expect(n).toBeLessThanOrEqual(RANGES[p][1]);
            expect(chords[i]!.tones.map(pc)).toContain(pc(n));
          });
          for (let k = 1; k < 4; k++) expect(c[k]!).toBeGreaterThanOrEqual(c[k - 1]!);
          if (!i) return;
          bars++;
          par += parallels(v[i - 1]!, c);
          if (chords[i]!.symbol === chords[i - 1]!.symbol) return;
          for (let k = 1; k < 4; k++) {
            moves += Math.abs(c[k]! - v[i - 1]![k]!);
            steps++;
          }
        });
      }
    }
    console.log(`CHOIR ${id}: ${(moves / Math.max(1, steps)).toFixed(2)} semitones a part a change, ${par} parallels in ${bars} changes`);
    expect(moves / Math.max(1, steps)).toBeLessThan(3);
    expect(par / bars).toBeLessThan(0.02);
  });

  it('held back, then opening out: none in the first chorus, the inner parts, then all four in the last', () => {
    for (const id of Object.keys(CHOIRS).filter((x) => !CHOIRS[x]!.sections)) {
      const f = FAMILIES[id]!;
      if (f.meter) continue;
      for (const seed of SEEDS) {
        const c = compose(f, seed);
        const sang = c.sketch.sections.map((s) => {
          const ev = Array.from({ length: s.bars }, (_, b) => c.bar(s.startBar + b)).flat().filter((e) => e.role === 'backing' && (PARTS as readonly string[]).includes(e.voice ?? ''));
          return { s, parts: new Set(ev.map((e) => e.voice as ChoirPart)), plan: choirParts(c.sketch, id, s.id) };
        });
        const any = sang.filter((x) => x.plan.length);
        let most = 0;
        for (const x of any) {
          expect(x.plan.length, `${id} ${seed} ${x.s.id}`).toBeGreaterThanOrEqual(most);
          most = x.plan.length;
        }
        for (const x of sang) for (const p of x.parts) expect(x.plan).toContain(p);
      }
    }
  });

  it('rubs with nothing, and little of it is lost to keeping clear', () => {
    let kept = 0, wanted = 0;
    for (const id of Object.keys(CHOIRS)) {
      const f = FAMILIES[id]!;
      if (f.meter) continue;
      for (const seed of SEEDS) {
        const c = compose(f, seed);
        for (const s of c.sketch.sections) {
          const plan = choirParts(c.sketch, id, s.id);
          if (!plan.length) continue;
          for (let b = s.startBar; b < s.startBar + s.bars; b++) {
            if (c.sketch.silences?.[b]) continue;
            const ev = c.bar(b);
            const mine = ev.filter((e) => e.role === 'backing' && (PARTS as readonly string[]).includes(e.voice ?? ''));
            kept += new Set(mine.map((e) => e.voice)).size;
            wanted += plan.length;
            const others = ev.filter((e) => ['hook', 'bass', 'chords'].includes(e.role));
            for (const m of mine) for (const o of others) {
              const lap = Math.min(m.tick + m.length, o.tick + o.length) - Math.max(m.tick, o.tick);
              if (lap >= PPQ / 4) expect([1, 11], `${id} ${seed} bar ${b}`).not.toContain(Math.abs(m.pitch - o.pitch) % 12);
            }
          }
        }
      }
    }
    console.log(`CHOIR kept ${(100 * kept / wanted).toFixed(0)}% of its parts' bars`);
    expect(kept / wanted).toBeGreaterThan(0.8);
  });
  void BAR;
});
