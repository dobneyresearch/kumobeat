import { describe, expect, it } from 'vitest';
import { lastStars, settingsReport } from '../../src/app/settings-report.ts';
import type { Response } from '../../src/app/store.ts';

const said = (more: Partial<Response>): Response => ({ kind: 'stars', familyId: 'motown', seed: 4, steering: {} as never, at: '2026-11-25T20:00:00Z', ...more }) as Response;
const base = {
  build: 'abc1234', at: new Date('2026-11-25T22:00:00Z'), now: { style: 'motown', seed: 4, playing: true, lead: 'voice', trims: { bass: 3, lead: 0 }, dials: { tempo: 1.04 } },
  settings: [['Listen as', 'drive']] as const, mix: { 'euro-disco': { bass: 2, lead: -1.5 }, plain: {} }, dials: { 'euro-disco': { tempo: 1.05 }, trap: { range: 0.4 } },
  rejections: [
    { at: '2026-11-25T20:00:00Z', what: 'lead' as const, value: 'ocarina', style: 'trap' }, { at: '2026-11-25T20:01:00Z', what: 'lead' as const, value: 'ocarina', style: 'trap' },
    { at: '2026-11-25T20:02:00Z', what: 'style' as const, value: 'metal', style: 'metal' },
  ],
  responses: [said({ stars: 2 }), said({ stars: 5 }), said({ seed: 9, stars: 3 }), said({ seed: 9, stars: 0 }), said({ kind: 'keep', familyId: 'soul' })], taste: 'Likes soul.',
};

describe('copy settings', () => {
  it('says what was learned by style, what was turned down, the stars that count and what is playing', () => {
    const t = settingsReport(base);
    expect(t).toContain('Build abc1234, 2026-11-25 22:00 UTC');
    expect(t).toContain('motown #4, lead voice');
    expect(t).toContain('this track: bass +3\n');
    expect(t).toContain('this track: tempo ×1.04');
    expect(t).toContain('euro-disco: bass +2, lead -1.5, tempo ×1.05');
    expect(t).toContain('trap: range 0.4');
    expect(t).toContain('lead: ocarina in trap ×2');
    expect(t).toContain('style: metal');
    expect(t).toContain('motown #4: 5');
    expect(t).not.toContain('#9');
    expect(t).not.toContain('plain');
    expect(t).toContain('keep in soul');
    expect(t).not.toMatch(/undefined|NaN|\[object/);
  });
  it('a newcomer’s is short, and says only what there is', () => {
    const t = settingsReport({ ...base, mix: {}, dials: {}, rejections: [], responses: [], taste: null });
    expect(t).not.toMatch(/Learned|Turned down|Stars|Said|makes of/);
  });
  it('stars: the last for each track, none if taken back', () => {
    expect(lastStars(base.responses)).toEqual([{ style: 'motown', seed: 4, stars: 5 }]);
  });
});
