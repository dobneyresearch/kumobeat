import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { HANDS, STROKES, rhythmHand } from '../../src/compose/hand.ts';
import { PPQ } from '../../src/core/time.ts';
import { FAMILIES } from '../../src/families/index.ts';
import { rhythmFor } from '../../src/families/rhythm.ts';

const BAR = 4 * PPQ;

describe('the rhythm hand (24 Nov)', () => {
  it('every figure is a whole bar of known strokes', () => {
    for (const [id, h] of Object.entries(HANDS)) {
      const steps = FAMILIES[id.split('/')[0]!]!.meter ? 12 : 16;
      for (const p of [...h.verse.flat(), ...h.chorus.flat(), ...h.turn, ...h.lift]) {
        expect(p.length, `${id} ${p}`).toBe(steps);
        for (const c of p) expect(STROKES, `${id} ${p}`).toContain(c);
      }
    }
  });

  // How a bar is played: when, how many strings, down or up, muted or not.
  const gesture = (ev: ReturnType<ReturnType<typeof compose>['bar']>, b: number) => {
    const m = new Map<number, string>();
    for (const e of ev.filter((x) => x.role === 'chords' && x.voice === 'guitar')) {
      const k = e.tick - b * BAR;
      m.set(k, `${m.get(k) ?? ''}${e.stroke?.mute?.[0] ?? (e.stroke ? e.stroke.dir[0] : 's')}`);
    }
    return [...m].map(([k, x]) => `${k}:${x}`).join(' ');
  };

  // As the ornament it is (heard blind, 24 Nov: the plain strum preferred, "a bit of both"): how many bars it plays.
  it.each(Object.keys(HANDS).filter((k) => HANDS[k]!.dose))('%s: plain for the most part, the hand at the ends of phrases', (key) => {
    const [id, playing] = key.split('/') as [string, string];
    let hand = 0;
    let bars = 0;
    for (let seed = 1; seed <= 40 && bars < 250; seed++) {
      if (rhythmFor(FAMILIES[id]!, seed).playing !== playing) continue;
      const c = compose(FAMILIES[id]!, seed);
      rhythmHand.on = false;
      const plain = compose(FAMILIES[id]!, seed);
      const plainBars = Array.from({ length: c.sketch.totalBars }, (_, b) => plain.bar(b));
      rhythmHand.on = true;
      for (let b = 0; b < c.sketch.totalBars; b++) {
        const [a, p] = [gesture(c.bar(b), b), gesture(plainBars[b]!, b)];
        if (!a && !p) continue;
        bars++;
        if (a !== p) hand++;
      }
    }
    const share = hand / bars;
    console.log(`DOSE ${key}: ${(100 * share).toFixed(0)}% of bars`);
    const [lo, hi] = key === 'chanson/strum' ? [0.6, 1] : id === 'irish-jig' ? [0.05, 0.25] : id === 'anthem' ? [0.02, 0.25] : [0.1, 0.5];
    expect(share).toBeGreaterThan(lo);
    expect(share).toBeLessThan(hi);
  });

  describe('playing every bar', () => {
  beforeAll(() => void (rhythmHand.full = true));
  afterAll(() => void (rhythmHand.full = false));
  it.each([...new Set(Object.keys(HANDS).map((k) => k.split('/')[0]!))])('%s: seldom the same bar twice running, and the strings vary', (id) => {
    let same = 0;
    let bars = 0;
    const sizes = new Map<number, number>();
    let muted = 0;
    let strokes = 0;
    for (let seed = 1; seed <= 16; seed++) {
      // (Not where the piece's guitarist is one without a hand: Britpop's and grunge's tight palm-muted 8ths.)
      if (!HANDS[`${id}/${rhythmFor(FAMILIES[id]!, seed).playing}`]) continue;
      const c = compose(FAMILIES[id]!, seed);
      let prev = '';
      for (let b = 0; b < c.sketch.totalBars; b++) {
        const ev = c.bar(b);
        const g = gesture(ev, b);
        if (!g) continue;
        bars++;
        if (g === prev) same++;
        prev = g;
        for (const s of g.split(' ')) {
          const marks = s.split(':')[1]!;
          strokes++;
          sizes.set(marks.length, (sizes.get(marks.length) ?? 0) + 1);
          if (/[dp]/.test(marks[0]!) && ev.some((e) => e.stroke?.mute && e.tick - b * BAR === Number(s.split(':')[0]))) muted++;
        }
      }
    }
    const row = [...sizes].sort((a, b) => a[0] - b[0]).map(([k, v]) => `${k}:${((100 * v) / strokes).toFixed(0)}%`).join(' ');
    console.log(`ROW ${id}: same as the bar before ${((100 * same) / bars).toFixed(0)}%, muted ${((100 * muted) / strokes).toFixed(0)}%, strings ${row}`);
    // (32%: grunge's held power chords under more hook-first pieces, 30 Nov.)
    expect(same / bars).toBeLessThan(0.32);
    expect(Math.max(...sizes.values()) / strokes).toBeLessThan(0.75);
  });

  });

  it('a chorus opens with every string, and the jig keeps inside its bar', () => {
    for (const id of ['british-beat', 'britpop', 'anthem']) {
      const seed = [1, 2, 3, 4, 5, 6].find((x) => HANDS[`${id}/${rhythmFor(FAMILIES[id]!, x).playing}`] && rhythmFor(FAMILIES[id]!, x).playing !== 'arpeggio')!;
      const c = compose(FAMILIES[id]!, seed);
      const s = c.sketch.sections.find((x) => x.kind === 'drop')!;
      const first = c.bar(s.startBar).filter((e) => e.role === 'chords' && e.voice === 'guitar' && e.tick === s.startBar * BAR);
      expect(first.length, id).toBeGreaterThanOrEqual(id === 'anthem' ? 3 : 4);
    }
    const jig = compose(FAMILIES['irish-jig']!, 1);
    for (let b = 0; b < jig.sketch.totalBars; b++) for (const e of jig.bar(b)) if (e.role === 'chords') expect(e.tick + e.length).toBeLessThanOrEqual((b + 1) * BAR);
  });
});
