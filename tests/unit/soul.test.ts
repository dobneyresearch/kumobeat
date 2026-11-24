// Motown, funky soul and funk: each has its signature in the notes.

import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { PPQ } from '../../src/core/time.ts';
import { FAMILIES } from '../../src/families/index.ts';

const BAR = 4 * PPQ;
const STEP = PPQ / 4;
const events = (id: string) => Array.from({ length: 4 }, (_, i) => compose(FAMILIES[id]!, i + 1).all()).flat();
const stepOf = (t: number) => Math.round((t % BAR) / STEP);

describe('soul and funk', () => {
  it('Motown: the tambourine on two and four, the snare on every beat', () => {
    const e = events('motown');
    // Every bar with the tambourine has it on two and four (louder there), whatever else it plays.
    const tamb = e.filter((x) => x.voice === 'perc' && x.pitch === 54);
    expect(tamb.length).toBeGreaterThan(0);
    const backbeat = tamb.filter((x) => stepOf(x.tick) === 4 || stepOf(x.tick) === 12);
    const others = tamb.filter((x) => stepOf(x.tick) !== 4 && stepOf(x.tick) !== 12);
    expect(backbeat.length).toBeGreaterThan(0);
    if (others.length) expect(Math.min(...backbeat.map((x) => x.velocity))).toBeGreaterThan(Math.max(...others.map((x) => x.velocity)));
    const snares = new Set(e.filter((x) => x.voice === 'snare').map((x) => stepOf(x.tick)));
    for (const s of [0, 4, 8, 12]) expect(snares.has(s)).toBe(true);
  });

  it('Motown (rebuilt): the snare on every beat, a syncopated bass, the guitar chopping, the group under every chorus', () => {
    const cs = Array.from({ length: 4 }, (_, i) => compose(FAMILIES.motown!, i + 1, { chapter: 1 }));
    const e = cs.flatMap((c) => c.all());
    const snareSteps = new Set(e.filter((x) => x.voice === 'snare' && x.velocity > 0.4).map((x) => stepOf(x.tick)));
    for (const st of [0, 4, 8, 12]) expect(snareSteps.has(st)).toBe(true);
    const bass = e.filter((x) => x.role === 'bass');
    expect(bass.filter((x) => stepOf(x.tick) % 2 === 1).length / bass.length).toBeGreaterThan(0.2);
    expect(e.some((x) => x.role === 'chords' && x.stroke?.mute === 'dead')).toBe(true);
    for (const c of cs) {
      for (const sec of c.sketch.sections.filter((x) => x.template === 'chorus')) {
        const bars = Array.from({ length: sec.bars }, (_, k) => sec.startBar + k);
        const withOohs = bars.filter((b) => c.bar(b).some((x) => x.voice === 'ooh' || x.voice === 'alto' || x.voice === 'tenor')).length;
        expect(withOohs / bars.length).toBeGreaterThan(0.6);
      }
    }
  });

  it("Motown's gospel organ holds the chords under the verses and choruses alike", () => {
    const c = compose(FAMILIES.motown!, 2, { chapter: 1 });
    for (const sec of c.sketch.sections.filter((x) => x.template === 'verse' || x.template === 'chorus')) {
      expect(c.bar(sec.startBar + 1).some((x) => x.role === 'texture' && x.voice === 'pad'), sec.id).toBe(true);
    }
  });

  it('funky soul and funk never change key', () => {
    for (const id of ['soul', 'funk']) {
      const tonic = compose(FAMILIES[id]!, 3).sketch.scale.tonic;
      for (let chapter = 1; chapter <= 6; chapter++) expect(compose(FAMILIES[id]!, 3, { chapter, evolve: 1 }).sketch.scale.tonic, id).toBe(tonic);
      expect(compose(FAMILIES[id]!, 3, { chapter: 1, scene: 'hills' }).sketch.scale.tonic, `${id} hills`).toBe(tonic);
    }
  });

  it('funky soul: the chicken scratch, mostly dead strokes, with the chord cutting through', () => {
    const g = events('soul').filter((x) => x.role === 'chords' && x.stroke);
    const dead = g.filter((x) => x.stroke!.mute === 'dead').length;
    expect(dead / g.length).toBeGreaterThan(0.5);
    expect(dead).toBeLessThan(g.length);
  });

  it('funk: the bass hits hardest on the one, with ghost notes and space', () => {
    for (const id of ['soul', 'funk']) {
      const bass = events(id).filter((x) => x.role === 'bass');
      const one = bass.filter((x) => stepOf(x.tick) === 0);
      const rest = bass.filter((x) => stepOf(x.tick) !== 0);
      const mean = (xs: typeof bass) => xs.reduce((a, x) => a + x.velocity, 0) / xs.length;
      expect(mean(one), id).toBeGreaterThan(mean(rest) + 0.1);
      expect(bass.filter((x) => x.velocity < 0.5).length, `${id} ghosts`).toBeGreaterThan(0);
      // Space: fewer notes than 16ths, well under half.
      const one1 = compose(FAMILIES[id]!, 1).all().filter((x) => x.role === 'bass');
      const bars = new Set(one1.map((x) => Math.floor(x.tick / BAR))).size;
      expect(one1.length / bars).toBeLessThan(8);
    }
  });
});
