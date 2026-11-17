import { describe, expect, it } from 'vitest';
import { BAR, BEAT, BUILD_BARS, buildKeeps, buildProgress, buildStartTick, buildStep, dropTick, phaseAt, SIXTEENTH } from '../../src/engine/build-drop.ts';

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

  it('gets louder as it goes', () => {
    expect(buildStep(3 * BAR, 0)[0]!.velocity).toBeGreaterThan(buildStep(0, 0)[0]!.velocity);
  });

  it('takes layers away one bar at a time, keeping the keys to the end', () => {
    expect([...buildKeeps(0.1)].sort()).toEqual(['bass', 'conga', 'hat', 'keys', 'kick', 'shaker']);
    expect([...buildKeeps(0.3)].sort()).toEqual(['hat', 'keys', 'kick']);
    expect([...buildKeeps(0.6)]).toEqual(['keys']);
    expect([...buildKeeps(1)]).toEqual(['keys']);
  });

  it('starts on the next beat after a press', () => {
    expect(buildStartTick(BEAT * 5 + 1)).toBe(BEAT * 6);
    expect(buildStartTick(BEAT * 5)).toBe(BEAT * 5);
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
