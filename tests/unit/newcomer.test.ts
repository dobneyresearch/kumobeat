import { describe, expect, it } from 'vitest';
import { ELECTRONIC, heardSoFar, newcomerPlaylist } from '../../src/app/newcomer.ts';
import { proposeStyle } from '../../src/app/propose.ts';
import { learn } from '../../src/app/taste.ts';
import { FAMILIES } from '../../src/families/index.ts';

describe('a newcomer’s first three tracks', () => {
  it('the electronic styles exist', () => {
    for (const id of ELECTRONIC) expect(FAMILIES[id], id).toBeDefined();
  });
  it('are electronic, each different from the one before; the fourth may be anything', () => {
    const fourths = new Set<string>();
    for (let run = 0; run < 400; run++) {
      let current = 'euro-pop';
      for (let before = 0; before < 4; before++) {
        const next = proposeStyle(learn([]), current, Math.random, 0.3, new Set(), [], newcomerPlaylist(before, null));
        if (before < 3) expect(ELECTRONIC).toContain(next);
        else fourths.add(next);
        expect(next).not.toBe(current);
        current = next;
      }
    }
    expect(fourths.size).toBeGreaterThan(30);
  });
  it('respect the playlist and what was skipped; with nothing electronic left, the playlist as it is', () => {
    expect([...newcomerPlaylist(0, new Set(['uk-garage', 'ska']))!]).toEqual(['uk-garage']);
    expect(newcomerPlaylist(0, null, new Set(['uk-garage']))!.has('uk-garage')).toBe(false);
    const folk = new Set(['country', 'irish-jig']);
    expect(newcomerPlaylist(0, folk)).toBe(folk);
    expect(newcomerPlaylist(3, null)).toBe(null);
  });
  it('someone who has been before isn’t a newcomer; a count in progress is kept', () => {
    expect(heardSoFar(null, false)).toBe(0);
    expect(heardSoFar(null, true)).toBe(3);
    expect(heardSoFar('1', true)).toBe(1);
    expect(heardSoFar('rubbish', false)).toBe(0);
  });
});
