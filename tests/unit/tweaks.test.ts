import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { FAMILIES } from '../../src/families/index.ts';

describe('the tweakers', () => {
  it('a tweaked part plays another take; the tune is untouched', () => {
    for (const id of ['funk', 'bossa-nova', 'euro-house', 'british-beat']) {
      const f = FAMILIES[id]!;
      const plain = compose(f, 5).all();
      for (const part of ['drums', 'bass', 'rhythm'] as const) {
        const tweaked = compose(f, 5, { tweaks: { [part]: 1 } }).all();
        const role = part === 'rhythm' ? 'chords' : part;
        const sig = (ev: typeof plain, r: string) => JSON.stringify(ev.filter((e) => e.role === r).map((e) => [e.tick, e.pitch, Math.round(e.velocity * 100)]));
        expect(sig(tweaked, role), `${id} ${part}`).not.toBe(sig(plain, role));
        expect(sig(tweaked, 'hook'), `${id} ${part}: the tune`).toBe(sig(plain, 'hook'));
      }
    }
  });
});
