import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { planStory } from '../../src/compose/story.ts';
import { PPQ } from '../../src/core/time.ts';
import { FAMILIES } from '../../src/families/index.ts';

const BAR = 4 * PPQ;
const STEP = PPQ / 4;

describe('the song as a story', () => {
  const styles = Object.values(FAMILIES).filter((f) => !f.meter);

  it('the chorus opens up from the first verse: open hats where the verse keeps them closed', () => {
    let compared = 0;
    for (const f of styles) {
      const c = compose(f, 1);
      const story = planStory(c.sketch, f);
      const verse = c.sketch.sections.find((s) => story.dress[s.id] === 'close');
      const chorus = c.sketch.sections.find((s) => story.dress[s.id] === 'open');
      if (!verse || !chorus) continue;
      const inS = (s: typeof verse, half = false) => c.all().filter((e) => e.tick >= s.startBar * BAR && e.tick < (s.startBar + (half ? Math.max(2, Math.floor(s.bars / 2)) : s.bars)) * BAR);
      const verseOpen = inS(verse, true).filter((e) => e.voice === 'openhat' || e.voice === 'crash').length;
      expect(verseOpen, `${f.id}: the first verse's first half is closed`).toBe(0);
      if (inS(chorus).some((e) => e.voice === 'hat' || e.voice === 'openhat')) {
        expect(inS(chorus).some((e) => e.voice === 'openhat'), `${f.id}: the chorus opens its hats`).toBe(true);
        compared++;
      }
    }
    expect(compared).toBeGreaterThan(10);
  });

  it('every song with two choruses goes somewhere else once: a turn in half time', () => {
    for (const f of styles) {
      for (const seed of [1, 2]) {
        const c = compose(f, seed);
        const story = planStory(c.sketch, f);
        const choruses = Object.values(story.dress).filter((d) => d === 'open' || d === 'full').length;
        const turn = c.sketch.sections.find((s) => story.dress[s.id] === 'turn');
        if (choruses < 2 || !turn) continue;
        // The backbeat, where there is one, falls on three.
        const back = c.all().filter((e) => (e.voice === 'snare' || e.voice === 'clap') && e.velocity > 0.5 && e.tick >= turn.startBar * BAR && e.tick < (turn.startBar + turn.bars) * BAR);
        for (const e of back) expect(Math.round((e.tick % BAR) / STEP), `${f.id} #${seed} ${turn.id}`).not.toBe(4);
      }
    }
  });

  it('the moments sound only where the band plays, never in a build', () => {
    for (const f of styles) {
      const c = compose(f, 3);
      for (const e of c.all().filter((x) => x.voice === 'perc' && x.pitch >= 113 && x.pitch <= 116)) {
        const s = c.sketch.sections.find((x) => Math.floor(e.tick / BAR) >= x.startBar && Math.floor(e.tick / BAR) < x.startBar + x.bars)!;
        expect(s.roles).toContain('drums');
        expect(s.kind).not.toBe('build');
      }
    }
  });
});

describe('complex into simple', () => {
  it('the weave: in a middle chorus the backing singers answer the tune a beat later; the unison: the band on the tune', () => {
    let weaves = 0;
    let unisons = 0;
    for (const f of Object.values(FAMILIES).filter((x) => !x.meter)) {
      for (const seed of [1, 2, 3, 4]) {
        const c = compose(f, seed);
        const story = planStory(c.sketch, f);
        if (story.weave) {
          const s = c.sketch.sections.find((x) => x.id === story.weave)!;
          if (c.all().some((e) => e.voice === 'canon' && e.tick >= s.startBar * BAR && e.tick < (s.startBar + s.bars) * BAR)) weaves++;
        }
        if (story.unison) {
          const s = c.sketch.sections.find((x) => x.id === story.unison)!;
          // (Where the tune plays in the last two bars: a bar where it rests has nothing to play in unison.)
          for (const lastBar of [s.startBar + s.bars - 2, s.startBar + s.bars - 1]) {
            const inBar = c.all().filter((e) => Math.floor(e.tick / BAR) === lastBar);
            const tune = new Set(inBar.filter((e) => e.role === 'hook' && !e.sing?.ghost).map((e) => e.tick));
            if (!tune.size) continue;
            const bass = inBar.filter((e) => e.role === 'bass' && e.tick !== lastBar * BAR);
            // Every bass note after the one falls with a note of the tune.
            if (bass.every((e) => tune.has(e.tick))) unisons++;
            expect(inBar.some((e) => e.voice === 'hat' || e.voice === 'openhat'), `${f.id} #${seed}: the hats fall silent`).toBe(false);
          }
        }
      }
    }
    expect(weaves).toBeGreaterThan(5);
    expect(unisons).toBeGreaterThan(5);
  }, 60000);
});

describe('the voice persona', () => {
  it('a low verse sits under the chorus; spoken verses are clipped; a twin doubles the tune', () => {
    const mean = (xs: number[]) => xs.reduce((a, x) => a + x, 0) / Math.max(1, xs.length);
    let lower = 0;
    for (const seed of [1, 2, 3, 4]) {
      const c = compose(FAMILIES['britpop']!, seed);
      const story = planStory(c.sketch, FAMILIES['britpop']!);
      const pitches = (d: string) => c.all().filter((e) => e.role === 'hook' && c.sketch.sections.some((s) => story.dress[s.id] === d && e.tick >= s.startBar * BAR && e.tick < (s.startBar + s.bars) * BAR)).map((e) => e.pitch);
      // (Four semitones: a verse with its own tune sits low already, 30 Nov.)
      if (mean(pitches('close')) < mean(pitches('open')) - 4) lower++;
    }
    expect(lower).toBeGreaterThan(0);
    const pop = compose(FAMILIES['euro-pop']!, 1);
    const popStory = planStory(pop.sketch, FAMILIES['euro-pop']!);
    const verse = pop.sketch.sections.find((s) => popStory.dress[s.id] === 'close')!;
    const verseNotes = pop.all().filter((e) => e.role === 'hook' && e.tick >= verse.startBar * BAR && e.tick < (verse.startBar + verse.bars) * BAR);
    expect(verseNotes.every((e) => e.length <= 1.5 * STEP)).toBe(true);
    const bossa = compose(FAMILIES['bossa-nova']!, 1).all();
    const tune = bossa.filter((e) => e.role === 'hook' && !e.sing?.ghost);
    const twins = new Set(bossa.filter((e) => e.voice === 'twin').map((e) => `${e.tick}/${e.pitch}`));
    expect(tune.filter((e) => twins.has(`${e.tick}/${e.pitch}`)).length / tune.length).toBeGreaterThan(0.9);
  }, 30000);
});
