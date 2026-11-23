// Structural variety: pieces of one style differ in shape, and the middle eight brings its own chords.

import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { chordAt } from '../../src/compose/plan.ts';
import { FAMILIES } from '../../src/families/index.ts';

describe('forms', () => {
  // (Not a style whose form is the piece: the crescendo is one long build, the same shape every time.)
  for (const f of Object.values(FAMILIES).filter((x) => !x.fixedForm)) {
    it(`${f.name}: pieces come in several shapes`, () => {
      const shapes = new Set(Array.from({ length: 24 }, (_, i) => compose(f, i + 1).sketch.sections.map((s) => s.template).join()));
      expect(shapes.size).toBeGreaterThanOrEqual(4);
    });
  }

  it('the middle eight has its own chords and leaves the hook out', () => {
    let found = 0;
    for (let seed = 1; seed <= 40 && found < 5; seed++) {
      const c = compose(FAMILIES['euro-pop']!, seed);
      const bridge = c.sketch.sections.find((s) => s.template === 'bridge');
      if (!bridge) continue;
      found++;
      const symbols = (from: number, n: number) => Array.from({ length: n }, (_, i) => chordAt(c.sketch, from + i).symbol).join();
      expect(symbols(bridge.startBar, 4)).not.toBe(symbols(c.sketch.sections[1]!.startBar, 4));
      for (let b = bridge.startBar; b < bridge.startBar + bridge.bars; b++) expect(c.bar(b).some((e) => e.role === 'hook')).toBe(false);
    }
    expect(found).toBeGreaterThan(0);
  });

  it('a chapter may take another shape', () => {
    const f = FAMILIES['boom-bap']!;
    const shape = (chapter: number) => compose(f, 7, { chapter, evolve: 1 }).sketch.sections.map((s) => s.template).join();
    expect(new Set([0, 1, 2, 3, 4, 5].map(shape)).size).toBeGreaterThanOrEqual(3);
  });
});
