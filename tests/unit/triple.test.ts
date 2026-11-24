// Three-four and six-eight (triple.ts): the waltz's oom-pah-pah and the jig's two big beats and running eighths, in
// bars that last the right time.

import { describe, expect, it } from 'vitest';
import { lilted } from '../../src/compose/triple.ts';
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
    // (The rhythm hand, 24 Nov: chops and turns on the eighths between, but the chord on two and three in most bars.)
    expect(downs.every((x) => (pos(x.tick) * 2) % 1 === 0)).toBe(true);
    const bars = new Set(downs.map((x) => Math.floor(x.tick / BAR)));
    const pah = [...bars].filter((b) => [1, 2].some((p) => downs.some((x) => Math.floor(x.tick / BAR) === b && pos(x.tick) === p)));
    expect(pah.length / bars.size).toBeGreaterThan(0.7);
  });

  it('the jig: the kick on its two beats, the strum down-up-down, the tune in eighths', () => {
    const e = compose(FAMILIES['irish-jig']!, 2).all();
    const half = (t: number) => (t % BAR) / (BAR / 2);
    // The bodhrán's open stroke (110) only on its two beats.
    const open = e.filter((x) => x.voice === 'perc' && x.pitch === 110);
    expect(open.length).toBeGreaterThan(0);
    expect(open.every((x) => half(x.tick) === 0 || half(x.tick) === 1)).toBe(true);
    expect(e.some((x) => x.voice === 'kick')).toBe(false);
    const ups = e.filter((x) => x.role === 'chords' && x.stroke?.dir === 'up');
    expect(ups.length).toBeGreaterThan(0);
    // Every tune note starts on an eighth of the six-eight bar, as the jig lilts them (24 Nov): the second late, the
    // third a little after its place, the beats where they were.
    const places = new Set([0, 1, 2, 3, 4, 5].map((k) => lilted((k * BAR) / 6, 0)));
    expect(e.filter((x) => x.role === 'hook').every((x) => places.has(x.tick % BAR))).toBe(true);
    expect(lilted(BAR / 2, 0)).toBe(BAR / 2);
    expect(lilted(BAR / 6, 0)).toBeGreaterThan(BAR / 6);
  });
});

describe('the jig drives; the soul ballad', () => {
  it('the jig: its strum changes from bar to bar, with chops and the across-the-beat turn; no oom-pah in the bass', () => {
    const c = compose(FAMILIES['irish-jig']!, 4, { chapter: 1 });
    const bars = Array.from({ length: c.sketch.totalBars }, (_, b) => c.bar(b));
    const shapes = new Set(bars.map((ev, b) => ev.filter((e) => e.role === 'chords' && e.stroke?.order === 0).map((e) => `${(e.tick - b * BAR) / (BAR / 12)}${e.stroke!.dir[0]}${e.stroke!.mute ? 'x' : ''}`).join(' ')));
    expect(shapes.size).toBeGreaterThanOrEqual(3);
    const all = bars.flat();
    expect(all.some((e) => e.stroke?.mute === 'dead')).toBe(true);
    // The bass on the second beat in well under half the bars.
    const withBass = bars.filter((ev) => ev.some((e) => e.role === 'bass'));
    const second = withBass.filter((ev, i) => ev.some((e) => e.role === 'bass' && (e.tick % BAR) === BAR / 2)).length;
    expect(second / withBass.length).toBeLessThan(0.5);
  });

  it('the soul ballad: the backbeat on the second big beat, the piano in triplets', () => {
    const e = compose(FAMILIES['soul-ballad']!, 2).all();
    const snares = e.filter((x) => x.voice === 'snare' && x.velocity > 0.8);
    expect(snares.length).toBeGreaterThan(0);
    expect(snares.every((x) => x.tick % BAR === BAR / 2)).toBe(true);
    const piano = e.filter((x) => x.role === 'chords');
    expect(piano.every((x) => (x.tick % BAR) % (BAR / 6) === 0)).toBe(true);
  });
});
