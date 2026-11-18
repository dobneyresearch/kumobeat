import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { family } from '../../src/families/index.ts';
import { describeRound } from '../../src/ui/rounds.ts';

describe('describing a new time round', () => {
  it('says what changed, in words', () => {
    const f = family('euro-pop');
    let found = false;
    for (let seed = 1; seed < 40 && !found; seed++) {
      const a = compose(f, seed, { chapter: 0, evolve: 1 }).sketch;
      const b = compose(f, seed, { chapter: 1, evolve: 1 }).sketch;
      const text = describeRound(a, b);
      expect(text).toMatch(/^Second time round: /);
      if (/new chords|new shape|tune developed|up a key/.test(text)) found = true;
    }
    expect(found).toBe(true);
  });
  it('says much the same when nothing changes', () => {
    const f = family('deep-house');
    const a = compose(f, 7, { chapter: 0, evolve: 0 }).sketch;
    const b = { ...a, chapter: 1 };
    expect(describeRound(a, b)).toBe('Second time round: much the same, still varying.');
  });
});
