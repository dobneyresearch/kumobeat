import { describe, expect, it } from 'vitest';
import { FAMILIES } from '../../src/families/index.ts';
import { BEATS, beatLikeness, byBeat, likeness, measureBeat } from '../../src/compose/beats.ts';

describe('how alike two styles’ beats are (Style fusion’s partners, 1 Dec)', () => {
  it('the kept beats are the composer’s own (npm run measure:beats after a change to the drums)', () => {
    const stale = Object.values(FAMILIES).filter((f) => JSON.stringify(BEATS[f.id]) !== JSON.stringify(measureBeat(f))).map((f) => f.id);
    expect(stale, 'run npm run measure:beats').toEqual([]);
  });

  it('a beat is most like itself; two without drums alike, one without nothing alike', () => {
    expect(likeness([1, 0, 1], [1, 0, 1])).toBeCloseTo(1);
    expect(likeness([0, 0], [0, 0])).toBe(1);
    expect(likeness([1, 0], [0, 0])).toBe(0);
  });

  it('four on the floor finds four on the floor; a guitar band another guitar band, before Bossa nova', () => {
    const floor = byBeat('deep-house', ['euro-house', 'swing-crooner', 'bossa-nova', 'cafe-jazz']);
    expect(floor[0]).toBe('euro-house');
    expect(beatLikeness('britpop', 'british-beat')).toBeGreaterThan(beatLikeness('britpop', 'bossa-nova'));
    expect(beatLikeness('bossa-nova', 'afro-house')).toBeGreaterThan(beatLikeness('bossa-nova', 'deep-house'));
  });
});
