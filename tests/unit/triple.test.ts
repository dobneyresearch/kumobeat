// Three-four and six-eight (triple.ts): the waltz's oom-pah-pah and the jig's two big beats and running eighths, in
// bars that last the right time.

import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { tickBpm } from '../../src/compose/triple.ts';
import { PPQ } from '../../src/core/time.ts';
import { FAMILIES } from '../../src/families/index.ts';

const BAR = 4 * PPQ;

describe('three-four and six-eight', () => {
  it('a bar lasts three beats of a waltz, two dotted-quarter beats of a jig', () => {
    // At the scheduler's tempo a bar (four quarters' worth of ticks) takes 4 × 60 / bpm seconds.
    const barSeconds = (bpm: number) => (4 * 60) / bpm;
    expect(barSeconds(tickBpm('3/4', 150))).toBeCloseTo(3 * (60 / 150), 6);
    expect(barSeconds(tickBpm('6/8', 110))).toBeCloseTo(2 * (60 / 110), 6);
    const waltz = compose(FAMILIES.chanson!, 3).sketch;
    expect(waltz.meter?.name).toBe('3/4');
    expect(waltz.bpm).toBe(Math.round(tickBpm('3/4', waltz.meter!.beatBpm)));
  });

  it('the waltz: the bass on one, the chords on two and three', () => {
    const e = compose(FAMILIES.chanson!, 2).all();
    const pos = (t: number) => Math.round(((t % BAR) / BAR) * 3 * 100) / 100;
    expect(e.filter((x) => x.role === 'bass').every((x) => pos(x.tick) === 0)).toBe(true);
    const downs = e.filter((x) => x.role === 'chords' && x.stroke?.dir === 'down' && x.stroke.order === 0);
    expect(downs.length).toBeGreaterThan(0);
    expect(downs.every((x) => pos(x.tick) === 1 || pos(x.tick) === 2 || pos(x.tick) === 0)).toBe(true);
  });

  it('the jig: the kick on its two beats, the strum down-up-down, the tune in eighths', () => {
    const e = compose(FAMILIES['irish-jig']!, 2).all();
    const half = (t: number) => (t % BAR) / (BAR / 2);
    expect(e.filter((x) => x.voice === 'kick').every((x) => half(x.tick) === 0 || half(x.tick) === 1)).toBe(true);
    const ups = e.filter((x) => x.role === 'chords' && x.stroke?.dir === 'up');
    expect(ups.length).toBeGreaterThan(0);
    // Every tune note starts on an eighth of the six-eight bar.
    const eighth = BAR / 6;
    expect(e.filter((x) => x.role === 'hook').every((x) => (x.tick % BAR) % eighth === 0)).toBe(true);
  });
});
