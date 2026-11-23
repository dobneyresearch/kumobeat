import { afterEach, describe, expect, it } from 'vitest';
import { makeRng } from '../../src/core/rng.ts';
import { pickAvoiding, rejectionWeight, reject, setRejections } from '../../src/app/rejections.ts';

const day = 86400000;

describe('the rejection model', () => {
  afterEach(() => setRejections([]));

  it('each rejection makes a thing less likely, never impossible', () => {
    expect(rejectionWeight('lead', 'ocarina', 'bossa-nova')).toBe(1);
    reject('lead', 'ocarina', 'bossa-nova');
    const once = rejectionWeight('lead', 'ocarina', 'bossa-nova');
    expect(once).toBeCloseTo(0.45, 2);
    for (let i = 0; i < 10; i++) reject('lead', 'ocarina', 'bossa-nova');
    expect(rejectionWeight('lead', 'ocarina', 'bossa-nova')).toBe(0.05);
  });

  it('an instrument rejected in another style counts half; styles and scenes count anywhere', () => {
    reject('bass', 'upright', 'funk');
    expect(rejectionWeight('bass', 'upright', 'irish-jig')).toBeCloseTo(0.45 ** 0.5, 2);
    reject('style', 'metal', 'metal');
    expect(rejectionWeight('style', 'metal', 'funk')).toBeCloseTo(0.45, 2);
  });

  it('old rejections fade: half as strong after three weeks', () => {
    const now = Date.now();
    setRejections([{ at: new Date(now - 21 * day).toISOString(), what: 'scene', value: 'quarry', style: 'funk' }]);
    expect(rejectionWeight('scene', 'quarry', undefined, now)).toBeCloseTo(0.45 ** 0.5, 2);
  });

  it('a choice avoids what was rejected', () => {
    for (let i = 0; i < 3; i++) reject('lead', 'sax', 'cafe-jazz');
    const rng = makeRng(7, 'rejections');
    const random = () => rng.next();
    const picks = Array.from({ length: 2000 }, () => pickAvoiding(['sax', 'vibes', 'piano'], 'lead', 'cafe-jazz', random));
    const sax = picks.filter((p) => p === 'sax').length / picks.length;
    // 0.45³ ≈ 0.09 of the others' weight each: about 4%.
    expect(sax).toBeLessThan(0.07);
    expect(sax).toBeGreaterThan(0);
  });
});
