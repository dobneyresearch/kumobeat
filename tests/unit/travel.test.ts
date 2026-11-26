// Hooks that travel and return (step 23): head, travel, head; and small catches along the way.

import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { FAMILIES } from '../../src/families/index.ts';

describe('head, travel, head', () => {
  it('back on the motorway after a detour, the theme comes home undeveloped', () => {
    for (const f of Object.values(FAMILIES)) {
      for (let seed = 1; seed <= 6; seed++) {
        for (const from of ['backroad', 'hills', 'lake', 'castle'] as const) {
          expect(compose(f, seed, { chapter: 3, evolve: 1, from }).sketch.motifVariant, `${f.id} ${seed} from ${from}`).toBe(0);
        }
      }
    }
  });

  it('the further the journey, the further the theme travels', () => {
    const away = (variant: number) => {
      let total = 0;
      for (let seed = 1; seed <= 20; seed++) {
        const f = FAMILIES['euro-pop']!;
        // (Chords-first pieces: a hook written first has chords of its own, and a detour's are the style's, a change of another kind.)
        if (compose(f, seed).sketch.hookFirst) continue;
        const own = compose(f, seed, { chapter: variant, evolve: 0 }).motif.a.map((n) => n.pitch);
        const dev = compose(f, seed, { chapter: variant, evolve: 0, scene: 'backroad' }).motif.a.map((n) => n.pitch);
        // (A whole phrase moved an octave to fit the range is the same tune: not travel.)
        total += Math.min(...[-12, 0, 12].map((k) => own.reduce((t, p, i) => t + Math.abs(p - dev[i]! - k), 0)));
      }
      return total;
    };
    expect(away(6)).toBeGreaterThan(away(1));
  });
});

describe('catches', () => {
  it('the keys sometimes answer the tune where it rests, never over the full hook', () => {
    let answers = 0;
    for (const f of Object.values(FAMILIES)) {
      for (let seed = 1; seed <= 3; seed++) {
        const c = compose(f, seed);
        for (let b = 0; b < c.sketch.totalBars; b++) {
          const ev = c.bar(b);
          // (The keys' catches: the group's and the horns' answers come in the tune's rests by design.)
          const a = ev.filter((e) => e.voice === 'answer' && e.role === 'chords');
          if (a.length) {
            answers++;
            expect(ev.some((e) => e.role === 'hook'), `${f.id} bar ${b}`).toBe(false);
          }
        }
      }
    }
    expect(answers).toBeGreaterThan(10);
  });
});
