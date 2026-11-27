import { describe, expect, it } from 'vitest';
import { proposePiece, proposeStyle } from '../../src/app/propose.ts';
import type { Response } from '../../src/app/store.ts';
import { describe as describeTaste, featuresFor, learn, signal } from '../../src/app/taste.ts';
import { compose } from '../../src/compose/compose.ts';
import { critique } from '../../src/compose/critic.ts';
import { FAMILIES } from '../../src/families/index.ts';
import { makeRng } from '../../src/core/rng.ts';

const steering = { energy: null, mood: 0.5, variation: 0.7, evolve: 0.5 };
const at = '2026-11-18T00:00:00Z';
const r = (kind: Response['kind'], familyId: string, seed: number, pieceBar = 20): Response => ({ kind, familyId, seed, steering, pieceBar, at });

describe('the hit-craft critic', () => {
  it('scores every style between 0 and 1, with named measures', () => {
    for (const f of Object.values(FAMILIES)) {
      const c = critique(compose(f, 3));
      expect(c.score).toBeGreaterThan(0);
      expect(c.score).toBeLessThanOrEqual(1);
      expect(c.measures.every((m) => m.name && m.value >= 0 && m.value <= 1)).toBe(true);
    }
  });

  it('tells pieces apart (not every candidate scores the same)', () => {
    const scores = Array.from({ length: 12 }, (_, i) => critique(compose(FAMILIES['euro-house']!, i + 1)).score);
    expect(Math.max(...scores) - Math.min(...scores)).toBeGreaterThan(0.03);
  });

  it('proposes a stronger piece than a random one, on average', () => {
    const rng = makeRng(1, 'test');
    let chosen = 0;
    let random = 0;
    for (let i = 0; i < 10; i++) {
      const p = proposePiece({ familyId: 'euro-pop', taste: learn([]), mood: 0.4, explore: 0, random: () => rng.next() });
      chosen += p.candidates.find((c) => c.seed === p.seed)!.craft;
      random += p.candidates[0]!.craft;
    }
    expect(chosen).toBeGreaterThan(random);
  });

  it('is quick enough to compose six candidates when you press Another one', () => {
    const t0 = performance.now();
    proposePiece({ familyId: 'liquid-dnb', taste: learn([]), mood: 0.5, random: () => 0.37 });
    expect(performance.now() - t0).toBeLessThan(1500);
  });
});

describe('the taste model', () => {
  it('reads responses as signals: keeps and likes for, early skips against', () => {
    expect(signal({ kind: 'keep' })).toBeGreaterThan(signal({ kind: 'like' }));
    expect(signal({ kind: 'skip', pieceBar: 2 })).toBeLessThan(signal({ kind: 'skip', pieceBar: 30 }));
    expect(signal({ kind: 'play' })).toBe(0);
  });

  it('learns a leaning and says it in words', () => {
    const responses = [
      r('like', 'bossa-nova', 11), r('keep', 'bossa-nova', 12), r('like', 'cafe-jazz', 13), r('record', 'bossa-nova', 14),
      r('skip', 'trap', 15, 2), r('skip', 'trap', 16, 1), r('skip', 'trap', 17, 3),
    ];
    const taste = learn(responses);
    expect(taste.leaning.get('style:bossa-nova')!).toBeGreaterThan(0.3);
    expect(taste.leaning.get('style:trap')!).toBeLessThan(-0.3);
    const words = describeTaste(taste)!;
    expect(words).toMatch(/lean towards .*Bossa nova/);
    expect(words).toMatch(/skip .*Trap/);
  });

  it('reads reactions and the dial: samey and wrong against, groove for, a dial left in the middle says nothing', () => {
    expect(signal({ kind: 'groove' })).toBeGreaterThan(0);
    expect(signal({ kind: 'samey' })).toBeLessThan(0);
    expect(signal({ kind: 'wrong' })).toBeLessThan(0);
    expect(signal({ kind: 'dial', dial: 0.6 })).toBeGreaterThan(signal({ kind: 'dial', dial: 0.2 }));
    expect(signal({ kind: 'dial', dial: 0.02 })).toBe(0);
  });

  it('learns where the dial rises and what makes you move, and says so', () => {
    const dial = (seed: number, bySection: Record<string, number>): Response => ({ ...r('dial', 'uk-garage', seed), dial: 0.3, bySection });
    const taste = learn([
      dial(1, { drop: 0.7, build: -0.4 }), dial(2, { drop: 0.5, build: -0.3 }), dial(3, { drop: 0.6 }),
      r('groove', 'uk-garage', 4), r('groove', 'uk-garage', 5),
    ]);
    const words = describeTaste(taste)!;
    expect(words).toMatch(/UK garage makes you move/);
    expect(words).toMatch(/dial rises in drops/);
    expect(words).toMatch(/drops in builds/);
  });

  it('stays quiet until it has something to go on', () => {
    expect(describeTaste(learn([r('like', 'ska', 1)]))).toBeNull();
  });

  it('describes a piece by features a person would recognise', () => {
    const f = featuresFor(r('like', 'cafe-jazz', 5))!;
    expect(f.style).toBe('cafe-jazz');
    expect(['slow', 'medium', 'fast']).toContain(f.tempo);
    expect(f.tune).toBe('sax');
  });

  // The design plan's acceptance test, simulated: a listener who loves the mellow styles and rich chords and skips
  // the rest. The fifth proposal should suit them better than the first.
  it('the fifth proposal is closer to a listener’s taste than the first', () => {
    const loves = (familyId: string, seed: number) => {
      const f = featuresFor({ familyId, seed, steering })!;
      return (FAMILIES[familyId]!.group === 'Mellow' ? 1 : 0) + (f.chords === 'rich' ? 0.5 : 0);
    };
    let firsts = 0;
    let fifths = 0;
    for (let trial = 0; trial < 30; trial++) {
      const rng = makeRng(trial, 'listener');
      const random = () => rng.next();
      const history: Response[] = [];
      let style = 'euro-house';
      const scores: number[] = [];
      for (let round = 0; round < 5; round++) {
        const taste = learn(history);
        style = proposeStyle(taste, style, random);
        const p = proposePiece({ familyId: style, taste, mood: 0.5, candidates: 4, random });
        const enjoyed = loves(style, p.seed);
        scores.push(enjoyed);
        history.push(enjoyed >= 1 ? r('keep', style, p.seed) : r('skip', style, p.seed, 2));
      }
      firsts += scores[0]!;
      fifths += scores[4]!;
    }
    // (Less steeply since 27 Nov: a group liked is held back after it has played, so the session goes round the styles.)
    expect(fifths).toBeGreaterThan(firsts * 1.1);
  });

  // Surprise me with a strong favourite (23 Nov, the author: the same style came round too often): it still comes up
  // most, but seldom again within two tracks.
  it('a surprise seldom goes back to a style just played, even a favourite', () => {
    const history: Response[] = Array.from({ length: 6 }, (_, i) => r('keep', 'deep-house', i + 1));
    const taste = learn(history);
    const rng = makeRng(7, 'surprises');
    const random = () => rng.next();
    const recent: string[] = [];
    let style = 'euro-house';
    let back = 0;
    let favourite = 0;
    for (let i = 0; i < 300; i++) {
      recent.push(style);
      if (recent.length > 4) recent.shift();
      const next = proposeStyle(taste, style, random, 0.3, new Set(), recent.slice(0, -1));
      if (recent.slice(-2).includes(next)) back++;
      if (next === 'deep-house') favourite++;
      style = next;
    }
    expect(back / 300).toBeLessThan(0.12);
    expect(favourite / 300).toBeGreaterThan(1 / Object.keys(FAMILIES).length);
  });

  // Around the styles (27 Nov, the author: "I seemed to get stuck in Dance and then repeating styles… it feels unbalanced"; measured, a
  // dance-leaning taste had 72% Dance and runs of fifteen): a liked group comes up most, but seldom twice running, never on and on.
  it('a surprise goes round the groups, even with a favourite group', () => {
    const history: Response[] = ['nu-disco', 'nu-disco', 'afro-house', 'uk-garage', 'disco'].map((id, i) => ({ ...r('stars', id, i + 1), stars: 5 }) as Response);
    const taste = learn(history);
    let dance = 0;
    let same = 0;
    let longest = 0;
    let n = 0;
    for (let t = 0; t < 10; t++) {
      const rng = makeRng(t, 'groups');
      const random = () => rng.next();
      const recent: string[] = [];
      let style = 'euro-house';
      let run = 1;
      for (let i = 0; i < 60; i++) {
        recent.push(style);
        if (recent.length > 8) recent.shift();
        const next = proposeStyle(taste, style, random, 0.3, new Set(), recent.slice(0, -1));
        const g = FAMILIES[next]!.group;
        if (g === 'Dance') dance++;
        if (g === FAMILIES[style]!.group) {
          same++;
          run++;
        } else run = 1;
        longest = Math.max(longest, run);
        n++;
        style = next;
      }
    }
    expect(dance / n).toBeLessThan(0.45);
    expect(dance / n).toBeGreaterThan(9 / 44);
    expect(same / n).toBeLessThan(0.2);
    expect(longest).toBeLessThanOrEqual(5);
  });
});
