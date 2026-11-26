import { expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { bare } from '../../src/engine/live.ts';
import { FAMILIES } from '../../src/families/index.ts';

// The ways of singing (24 Nov): no words at all, and scat throughout.
it('without words, a note keeps its vowel and its phrasing and loses its consonants', () => {
  expect(bare({ vowel: 'ah', consonant: 't', stop: 'n', lead: 's', text: 'tan', scoop: 60 })).toEqual({ vowel: 'ah', scoop: 60 });
  expect(bare({ vowel: 'mm' }).vowel).toBe('oo');
});

it('scatted, the tune is scatted far more than the style would', () => {
  // (Ghost notes are scat's own; a syllable's stops are not.)
  // (Eight pieces: a hook whose rhythm is a game or in triplets keeps it, and scat finds fewer gaps for its ghosts there, 26 Nov.)
  const ghosts = (id: string, scatted: boolean) => [1, 2, 3, 4, 5, 6, 7, 8].reduce((n, seed) => n + compose(FAMILIES[id]!, seed, scatted ? { scatted } : {}).all().filter((e) => e.role === 'hook' && e.sing?.ghost).length, 0);
  // (Each more, and twice as many together: how many there's room for is the tune's rhythm's business.)
  const ids = ['euro-pop', 'british-beat', 'soul'];
  for (const id of ids) expect(ghosts(id, true), id).toBeGreaterThan(ghosts(id, false));
  const all = (s: boolean) => ids.reduce((n, id) => n + ghosts(id, s), 0);
  expect(all(true)).toBeGreaterThan(2 * all(false));
});
