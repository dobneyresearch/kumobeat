// Disco, Euro-disco pop, furniture music and the Celtic air: each has its signature in the notes.

import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { PPQ } from '../../src/core/time.ts';
import { FAMILIES } from '../../src/families/index.ts';
import { pc } from '../../src/theory/pitch.ts';

const BAR = 4 * PPQ;
const STEP = PPQ / 4;
const pieces = (id: string, n = 4) => Array.from({ length: n }, (_, i) => compose(FAMILIES[id]!, i + 1, { chapter: i % 2 }));
const stepOf = (t: number) => Math.round((t % BAR) / STEP);

describe('disco and the air styles', () => {
  it('disco: open hats on the off-beats, the octave bass', () => {
    const e = pieces('disco').flatMap((c) => c.all());
    const open = e.filter((x) => x.voice === 'openhat').map((x) => stepOf(x.tick));
    expect(open.filter((s) => s % 4 === 2).length / open.length).toBeGreaterThan(0.9);
    const bass = e.filter((x) => x.role === 'bass');
    const jumps = bass.filter((x, i) => i > 0 && Math.abs(x.pitch - bass[i - 1]!.pitch) === 12).length;
    expect(jumps / bass.length).toBeGreaterThan(0.3);
  });

  it('Euro-disco pop: the piano pumps 8ths, and the backing singers stack two harmonies', () => {
    const cs = pieces('euro-disco', 6);
    // Outside the builds, whose stabs speed up to 16ths.
    const c0 = cs[0]!;
    const inBuild = (t: number) => c0.sketch.sections.some((s) => s.kind === 'build' && t >= s.startBar * BAR && t < (s.startBar + s.bars) * BAR);
    const chords = c0.all().filter((x) => x.role === 'chords' && x.voice !== 'answer' && !inBuild(x.tick));
    expect(chords.every((x) => stepOf(x.tick) % 2 === 0)).toBe(true);
    let stacked = 0;
    for (const c of cs) {
      const h = c.all().filter((x) => x.voice === 'harmony');
      const byTick = new Map<number, number>();
      for (const x of h) byTick.set(x.tick, (byTick.get(x.tick) ?? 0) + 1);
      stacked += [...byTick.values()].filter((n) => n >= 2).length;
    }
    expect(stacked).toBeGreaterThan(0);
  });

  it('furniture music: no drums; the bass on the one, the chord on beat two', () => {
    for (const c of pieces('furniture')) {
      const e = c.all();
      expect(e.some((x) => x.role === 'drums')).toBe(false);
      const chords = e.filter((x) => x.role === 'chords' && x.voice !== 'answer');
      const sections = (t: number) => c.sketch.sections.find((s) => t >= s.startBar * BAR && t < (s.startBar + s.bars) * BAR)!;
      expect(chords.filter((x) => sections(x.tick).kind !== 'break').every((x) => stepOf(x.tick) === 4)).toBe(true);
    }
  });

  it('the Celtic air: no drums, a drone on the home note in every bar', () => {
    for (const c of pieces('celtic-air')) {
      const e = c.all();
      expect(e.some((x) => x.role === 'drums')).toBe(false);
      const tonic = pc(c.sketch.scale.tonic);
      const bars = new Set(e.filter((x) => x.role === 'bass' && pc(x.pitch) === tonic).map((x) => Math.floor(x.tick / BAR)));
      const withBass = new Set(e.filter((x) => x.role === 'bass').map((x) => Math.floor(x.tick / BAR)));
      expect(bars.size / withBass.size).toBeGreaterThan(0.8);
    }
  });
});

describe('the minor verse and the major chorus', () => {
  it('Euro-disco pop: the verses start on the relative minor, the choruses on the home chord', async () => {
    const { chordAt } = await import('../../src/compose/plan.ts');
    for (let seed = 1; seed <= 6; seed++) {
      const c = compose(FAMILIES['euro-disco']!, seed);
      for (const s of c.sketch.sections) {
        const first = chordAt(c.sketch, s.startBar);
        if (s.template === 'verse') expect(pc(first.root), `verse ${seed}`).toBe(pc(c.sketch.scale.tonic + 9));
        if (s.template === 'chorus') expect(pc(first.root), `chorus ${seed}`).toBe(pc(c.sketch.scale.tonic));
      }
    }
  });
});
