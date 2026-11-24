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
  const ghosts = (id: string, scatted: boolean) => [1, 2, 3, 4].reduce((n, seed) => n + compose(FAMILIES[id]!, seed, scatted ? { scatted } : {}).all().filter((e) => e.role === 'hook' && e.sing?.ghost).length, 0);
  for (const id of ['euro-pop', 'british-beat', 'soul']) expect(ghosts(id, true), id).toBeGreaterThan(2 * ghosts(id, false));
});
