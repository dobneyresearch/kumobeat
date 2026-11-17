import { describe, expect, it } from 'vitest';
import { BAR, BEAT, BUILD_BARS, buildProgress, buildStep, dropTick, phaseAt, SIXTEENTH } from '../../src/engine/build-drop.ts';

describe('dropTick', () => {
  it('lands on the next bar start after everything already scheduled', () => {
    expect(dropTick(BAR * 3 + 100)).toBe(BAR * 4);
    expect(dropTick(BAR * 3 + BEAT)).toBe(BAR * 4);
  });

  it('moves to the following bar when the gap would start before what is already scheduled', () => {
    // Only a quarter of a beat left before the bar line: no room for a half-beat gap.
    expect(dropTick(BAR * 4 - BEAT / 4)).toBe(BAR * 5);
    expect(dropTick(BAR * 4)).toBe(BAR * 5);
  });

  it('always lands on a downbeat', () => {
    for (let t = 0; t < BAR * 8; t += 37) expect(dropTick(t) % BAR).toBe(0);
  });
});

describe('build', () => {
  it('rises from 0 to 1 over the build and holds there', () => {
    expect(buildProgress(BAR, BAR)).toBe(0);
    expect(buildProgress(BAR + (BUILD_BARS * BAR) / 2, BAR)).toBe(0.5);
    expect(buildProgress(BAR * 20, BAR)).toBe(1);
  });

  it('doubles the roll speed each quarter of the build', () => {
    const claps = (fromBar: number) => {
      let n = 0;
      for (let t = fromBar * BAR; t < (fromBar + 1) * BAR; t += SIXTEENTH) n += buildStep(t, 0).filter((h) => h.part === 'clap').length;
      return n;
    };
    expect([claps(0), claps(1), claps(2), claps(3)]).toEqual([4, 8, 16, 32]);
  });

  it('drops the kick halfway through and gets louder', () => {
    expect(buildStep(0, 0).some((h) => h.part === 'kick')).toBe(true);
    expect(buildStep(2 * BAR, 0).some((h) => h.part === 'kick')).toBe(false);
    expect(buildStep(3 * BAR, 0)[0]!.velocity).toBeGreaterThan(buildStep(0, 0)[0]!.velocity);
  });
});

describe('phaseAt', () => {
  it('goes groove, build, gap, drop', () => {
    const start = 2 * BAR;
    const drop = 5 * BAR;
    expect(phaseAt(BAR, start, drop)).toBe('groove');
    expect(phaseAt(3 * BAR, start, drop)).toBe('build');
    expect(phaseAt(drop - BEAT / 4, start, drop)).toBe('gap');
    expect(phaseAt(drop, start, drop)).toBe('drop');
    expect(phaseAt(3 * BAR, start, null)).toBe('build');
  });
});
