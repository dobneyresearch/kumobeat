import { afterEach, describe, expect, it } from 'vitest';
import { learning, playAround } from '../../src/app/learning.ts';
import { learnDials, learnedDials, learnedMix, learnMix, setDials, setMix } from '../../src/app/mix.ts';
import { reject, rejectionWeight, setRejections, unreject } from '../../src/app/rejections.ts';

describe('playing around (1 Dec): nothing is learnt while it is ticked', () => {
  afterEach(() => {
    playAround(false);
    setRejections([]);
    setMix({});
    setDials({});
  });

  it('learns as usual until it is ticked', () => {
    expect(learning()).toBe(true);
    reject('lead', 'ocarina', 'bossa-nova');
    expect(rejectionWeight('lead', 'ocarina', 'bossa-nova')).toBeLessThan(1);
  });

  it('leaves the rejections, the balance and the dials alone, and still uses what was learnt before', () => {
    reject('style', 'metal', 'metal');
    const before = rejectionWeight('style', 'metal', 'metal');
    playAround(true);
    expect(learning()).toBe(false);
    reject('lead', 'ocarina', 'bossa-nova');
    unreject('style', 'metal', 'metal');
    expect(rejectionWeight('lead', 'ocarina', 'bossa-nova')).toBe(1);
    // (Rejections fade with time: a moment later, the same to six places.)
    expect(rejectionWeight('style', 'metal', 'metal')).toBeCloseTo(before, 6);
    expect(learnMix('euro-disco', { bass: 6 })).toEqual([]);
    expect(learnedMix('euro-disco')).toEqual({});
    expect(learnDials('euro-disco', { variation: 0.2, tempo: 1.1 })).toEqual([]);
    expect(learnedDials('euro-disco')).toEqual({});
  });

  it('learns again once unticked', () => {
    playAround(true);
    playAround(false);
    expect(learnDials('euro-disco', { variation: 0.2 }).length).toBe(1);
  });
});
