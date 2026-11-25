import { describe, expect, it } from 'vitest';
import { makeRng } from '../../src/core/rng.ts';
import { DialSearch, MOST_STEP, type At } from '../../src/app/search.ts';

const far = (a: At, b: At) => Math.hypot(a.x - b.x, a.y - b.y);
/** A listener who likes one place, their dial unsteady, judging a stretch of about 25 s at a time. */
function listen(likes: At, start: At, stretches: number, seed: number, attends = 1) {
  const rng = makeRng(seed, 'listener');
  const s = new DialSearch(start, () => rng.next());
  const path: At[] = [{ ...start }];
  for (let i = 0; i < stretches; i++) {
    const here = path[path.length - 1]!;
    const felt = rng.next() < attends ? Math.max(-1, Math.min(1, 1 - 2.6 * far(here, likes) + (rng.next() - 0.5) * 0.25)) : null;
    path.push(s.judge(felt) ?? here);
  }
  return { s, path };
}

describe('the dial as a search', () => {
  it('leads to the region a listener likes, from anywhere, within about ten minutes', () => {
    const places = [0.2, 0.5, 0.8].flatMap((x) => [0.2, 0.5, 0.8].map((y) => ({ x, y })));
    let there = 0;
    let runs = 0;
    for (const likes of places) {
      for (const start of places) {
        for (let seed = 1; seed <= 5; seed++) {
          const { path } = listen(likes, start, 24, seed);
          runs++;
          if (far(path[path.length - 1]!, likes) < 0.25) there++;
        }
      }
    }
    console.log(`there: ${there} of ${runs}`);
    expect(there / runs).toBeGreaterThan(0.8);
  });
  it('never jumps: each move is a small one, and stays on the map', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const { path } = listen({ x: 0.9, y: 0.1 }, { x: 0.1, y: 0.9 }, 60, seed);
      path.forEach((p, i) => {
        expect(Math.min(p.x, p.y)).toBeGreaterThanOrEqual(0.05);
        expect(Math.max(p.x, p.y)).toBeLessThanOrEqual(0.95);
        if (i) expect(far(p, path[i - 1]!)).toBeLessThanOrEqual(MOST_STEP + 1e-9);
      });
    }
  });
  it('left alone it stays where it is', () => {
    const { path } = listen({ x: 0.9, y: 0.9 }, { x: 0.3, y: 0.3 }, 50, 1, 0);
    expect(path.every((p) => far(p, path[0]!) === 0)).toBe(true);
  });
  it('loved, it stays; disliked, it moves away; worse than home, it comes back', () => {
    const s = new DialSearch({ x: 0.5, y: 0.5 }, () => 0.1);
    expect(s.judge(0.8)).toBeNull();
    const t = new DialSearch({ x: 0.5, y: 0.5 }, () => 0.1);
    const away = t.judge(-0.6)!;
    expect(far(away, { x: 0.5, y: 0.5 })).toBeCloseTo(MOST_STEP, 6);
    expect(t.judge(-0.9)).toEqual({ x: 0.5, y: 0.5 });
  });
  it('steered by hand, that is home', () => {
    const s = new DialSearch({ x: 0.5, y: 0.5 }, () => 0.1);
    s.judge(-0.5);
    s.taken({ x: 0.9, y: 0.2 });
    expect(s.at).toEqual({ x: 0.9, y: 0.2 });
  });
  it('follows a listener who changes their mind', () => {
    let there = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const rng = makeRng(seed, 'fickle');
      const s = new DialSearch({ x: 0.5, y: 0.5 }, () => rng.next());
      let here: At = { x: 0.5, y: 0.5 };
      for (let i = 0; i < 70; i++) {
        const likes = i < 25 ? { x: 0.2, y: 0.2 } : { x: 0.75, y: 0.7 };
        here = s.judge(Math.max(-1, Math.min(1, 1 - 2.6 * far(here, likes) + (rng.next() - 0.5) * 0.25))) ?? here;
      }
      if (far(here, { x: 0.75, y: 0.7 }) < 0.28) there++;
    }
    expect(there).toBeGreaterThan(30);
  });
});
