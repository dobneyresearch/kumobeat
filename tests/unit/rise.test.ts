import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { FAMILIES } from '../../src/families/index.ts';

// The build's rising arpeggio (23 Nov, the author on drum and bass: "a rogue note… squeaky and out of line with the
// playing sequence"): it had climbed past three octaves and been clamped to E6 in every key.
describe('the build rise', () => {
  it('climbs through the chords it plays over and stays out of the squeaky top', () => {
    let rises = 0;
    for (const f of Object.values(FAMILIES)) {
      for (let seed = 1; seed <= 4; seed++) {
        const all = compose(f, seed).all();
        const chords = all.filter((e) => e.role === 'chords' && e.voice !== 'answer');
        for (const r of all.filter((e) => e.voice === 'rise')) {
          rises++;
          expect(r.pitch, `${f.id} seed ${seed}`).toBeLessThanOrEqual(84);
          const sounding = chords.filter((c) => c.tick <= r.tick && r.tick < c.tick + c.length).map((c) => c.pitch % 12);
          // (A chord, not a left hand's root still ringing by itself.)
          if (new Set(sounding).size >= 3) expect(sounding, `${f.id} seed ${seed} rise ${r.pitch} at ${r.tick}`).toContain(r.pitch % 12);
        }
      }
    }
    expect(rises).toBeGreaterThan(100);
  });
});
