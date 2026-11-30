import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { chordAt } from '../../src/compose/plan.ts';
import { SCENES, type Scene } from '../../src/compose/scenery.ts';
import { keyFor } from '../../src/engine/live.ts';
import { FAMILIES } from '../../src/families/index.ts';
import { pc } from '../../src/theory/pitch.ts';
import { Scale } from '../../src/theory/scales.ts';

// Key changes banned outright (24 Nov, the author: "cheesy… still happening in a couple of styles").
describe('a piece never changes key', () => {
  it.each(Object.values(FAMILIES).map((f) => [f.id, f] as const))('%s: one key through every scene and chapter', { timeout: 30000 }, (_id, f) => {
    for (const seed of [1, 2]) {
      const key = compose(f, seed).sketch.scale;
      for (const scene of Object.keys(SCENES) as Scene[]) {
        for (const chapter of [1, 2, 3]) {
          const { scale } = compose(f, seed, { chapter, evolve: 1, scene, from: 'motorway' }).sketch;
          expect(`${scale.tonic} ${scale.mode}`, `${scene}, chapter ${chapter}`).toBe(`${key.tonic} ${key.mode}`);
        }
      }
    }
  });

  it('nor when the mood moves in the middle of it: the key it started in is the player’s to keep', () => {
    for (const f of Object.values(FAMILIES)) {
      const piece = { family: f, seed: 1 };
      const steering = { energy: null, mood: 0.2, variation: 0.5 };
      const key = keyFor(piece, steering);
      const { scale } = compose(f, 1, { mood: 0.95, ...key, chapter: 2, scene: 'lake' }).sketch;
      expect([scale.tonic, scale.mode], f.id).toEqual([key.tonic, key.mode]);
    }
  });

  it('no section is all outside its key', () => {
    for (const f of Object.values(FAMILIES)) {
      for (const seed of [1, 2, 3]) {
        const { sketch } = compose(f, seed);
        // (A one-bar tag may stand on a borrowed chord: two bars or more, 30 Nov.)
        for (const s of sketch.sections.filter((x) => x.bars > 1)) {
          // (A verse in its other view, on the same home note, by its own mode: 26 Nov.)
          const scale = s.harmony === 'verse' && sketch.verseMode ? new Scale(sketch.scale.tonic, sketch.verseMode) : sketch.scale;
          const out = Array.from({ length: s.bars }, (_, i) => chordAt(sketch, s.startBar + i)).filter((c) => c.tones.some((t) => !scale.contains(pc(t))));
          expect(out.length / s.bars, `${f.id} ${seed} ${s.id}`).toBeLessThanOrEqual(0.5);
        }
      }
    }
  });
});
