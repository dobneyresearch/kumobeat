// What made Motown, carried to five more styles (20 Nov): a chord bed under every section, and in three of them the
// group singing under each chorus and answering the lead.

import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { FAMILIES } from '../../src/families/index.ts';

describe('the bed and the group', () => {
  it('a pad holds the chords under the verses and choruses', () => {
    for (const id of ['euro-disco', 'disco', 'soul-ballad', 'swing-crooner', 'bossa-nova', 'cafe-jazz', 'pub-folk']) {
      const c = compose(FAMILIES[id]!, 2, { chapter: 1 });
      const sections = c.sketch.sections.filter((s) => s.kind !== 'intro' && s.kind !== 'build' && s.roles.includes('chords'));
      const withPad = sections.filter((s) => c.bar(s.startBar + 1).some((e) => e.role === 'texture' && e.voice === 'pad')).length;
      expect(withPad / sections.length, id).toBeGreaterThan(0.8);
    }
  });

  it('the group sings under the choruses and answers the lead', () => {
    for (const id of ['euro-disco', 'disco', 'soul-ballad']) {
      const all = Array.from({ length: 3 }, (_, i) => compose(FAMILIES[id]!, i + 1, { chapter: 1 }).all()).flat();
      expect(all.some((e) => e.voice === 'ooh'), `${id} oohs`).toBe(true);
      expect(all.some((e) => e.voice === 'echo' || (e.role === 'accents' && e.voice === 'answer')), `${id} answers`).toBe(true);
    }
  });

  it('pub folk: the whistle answers the singer', () => {
    const all = Array.from({ length: 4 }, (_, i) => compose(FAMILIES['pub-folk']!, i + 1, { chapter: 1 }).all()).flat();
    expect(all.some((e) => e.role === 'accents' && e.voice === 'answer')).toBe(true);
  });
});
