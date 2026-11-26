// The tune sung (step 24): the composer's inflections, which voices, leads, winds and bowed strings carry out.

import { describe, expect, it } from 'vitest';
import { ACID_STYLES, STYLE_HOOKS, STYLE_PADS, padFor, soundFor } from '../../src/app/route.ts';
import { compose } from '../../src/compose/compose.ts';
import { fullHook } from '../../src/compose/players.ts';
import { PPQ } from '../../src/core/time.ts';
import { FAMILIES } from '../../src/families/index.ts';
import { SYNTH_HOOKS } from '../../src/sound/session.ts';

const BAR = 4 * PPQ;
const STEP = PPQ / 4;

describe('the tune, sung', () => {
  const pieces = Array.from({ length: 8 }, (_, i) => compose(FAMILIES['euro-pop']!, i + 1));

  it('every tune note says how it is sung, with a syllable', () => {
    for (const c of pieces) {
      for (const e of c.all().filter((x) => x.role === 'hook')) {
        expect(e.sing).toBeDefined();
        expect(e.sing!.vowel).toBeDefined();
      }
    }
  });

  it('the first statement is sung plainly: no scoops, slides or falls (only vibrato on held notes)', () => {
    for (const c of pieces) {
      const first = c.sketch.sections.find(fullHook)!;
      const notes = c.all().filter((e) => e.role === 'hook' && e.tick >= first.startBar * BAR && e.tick < (first.startBar + first.bars) * BAR);
      for (const e of notes) {
        expect(e.sing!.scoop ?? 0).toBe(0);
        expect(e.sing!.fall ?? 0).toBe(0);
        expect(e.sing!.swell ?? 0).toBe(0);
      }
    }
  });

  it('later, the tune scoops, slides, swells and falls, but only now and then', () => {
    let notes = 0;
    const count = { scoop: 0, slideFrom: 0, swell: 0, fall: 0, vibrato: 0 };
    for (const c of pieces) {
      for (const e of c.all().filter((x) => x.role === 'hook')) {
        notes++;
        for (const k of Object.keys(count) as (keyof typeof count)[]) if (e.sing?.[k]) count[k]++;
      }
    }
    for (const k of ['scoop', 'slideFrom', 'swell', 'fall', 'vibrato'] as const) {
      expect(count[k], k).toBeGreaterThan(0);
      expect(count[k] / notes, k).toBeLessThan(0.5);
    }
  });

  it('vibrato only on held notes; slides only from a near neighbour joined to the note', () => {
    for (const c of pieces) {
      const hook = c.all().filter((x) => x.role === 'hook');
      for (const e of hook) {
        // Held: at least three 16ths as written (phrasing may shorten it, and the next consonant's closure by up to
        // 0.9 of a 16th: the author's own stops shut for 110-130 ms).
        if (e.sing?.vibrato) expect(e.length, 'vibrato on a short note').toBeGreaterThanOrEqual(1.75 * STEP);
        if (e.sing?.slideFrom) {
          expect(Math.abs(e.sing.slideFrom)).toBeLessThanOrEqual(5);
          expect(e.sing.slideFrom).not.toBe(0);
          // The note it slides from sounds up to it, at that pitch (a dotted quarter held into it too: a hook's game, 26 Nov).
          const before = hook.filter((x) => x.tick < e.tick && x.tick + x.length >= e.tick - STEP);
          expect(before.some((x) => x.pitch === e.pitch + e.sing!.slideFrom!), `slide into ${e.pitch} at ${e.tick}`).toBe(true);
        }
      }
    }
  });

  it('darker music sings darker syllables', () => {
    // Bossa nova moves between major and minor (ionian to aeolian), so its mood can go either way.
    const shareDark = (mood: number) => {
      let dark = 0;
      let all = 0;
      for (let seed = 1; seed <= 8; seed++) {
        for (const e of compose(FAMILIES['bossa-nova']!, seed, { mood }).all()) {
          if (e.role !== 'hook') continue;
          all++;
          if (['oo', 'mm'].includes(e.sing!.vowel!)) dark++;
        }
      }
      return dark / all;
    };
    expect(shareDark(0.1)).toBeGreaterThan(shareDark(0.9) + 0.2);
  });
});

describe('the tune, scatted', () => {
  const tuneOf = (id: string, seeds = 10) =>
    Array.from({ length: seeds }, (_, i) => [0, 1, 2].map((chapter) => compose(FAMILIES[id]!, i + 1, { chapter }))).flat();
  const share = (id: string, test: (e: ReturnType<ReturnType<typeof compose>['all']>[number]) => boolean) => {
    const notes = tuneOf(id).flatMap((c) => c.all().filter((e) => e.role === 'hook'));
    return notes.filter(test).length / notes.length;
  };

  it('notes carry consonants, and a slurred note never does', () => {
    for (const c of tuneOf('cafe-jazz', 4)) {
      for (const e of c.all().filter((x) => x.role === 'hook')) if (e.sing?.slideFrom) expect(e.sing.consonant).toBeUndefined();
    }
    expect(share('euro-house', (e) => !!e.sing?.consonant)).toBeGreaterThan(0.3);
  });

  it('the jazz-rooted styles scat more: more stops ("dat") and ghost notes than house', () => {
    const scatty = (e: { sing?: { stop?: string; ghost?: boolean } }) => !!(e.sing?.stop || e.sing?.ghost);
    expect(share('cafe-jazz', scatty)).toBeGreaterThan(1.5 * share('euro-house', scatty));
  });

  it('ghost notes are short, soft and within their bar; never in the first statement', () => {
    let ghosts = 0;
    for (const c of tuneOf('cafe-jazz', 6)) {
      const first = c.sketch.chapter ? null : c.sketch.sections.find(fullHook)!;
      for (const e of c.all().filter((x) => x.sing?.ghost)) {
        ghosts++;
        expect(e.length).toBeLessThanOrEqual(STEP);
        expect(e.velocity).toBeLessThan(0.5);
        expect(Math.floor(e.tick / BAR)).toBe(Math.floor((e.tick + e.length - 1) / BAR));
        if (first) expect(e.tick < first.startBar * BAR || e.tick >= (first.startBar + first.bars) * BAR).toBe(true);
      }
    }
    expect(ghosts).toBeGreaterThan(0);
  });

  it('the first statement is never re-rhythmed: its notes are the motif\'s', () => {
    for (const c of tuneOf('cafe-jazz', 6).filter((x) => !x.sketch.chapter)) {
      const first = c.sketch.sections.find(fullHook)!;
      const notes = c.all().filter((e) => e.role === 'hook' && e.tick >= first.startBar * BAR && e.tick < (first.startBar + 2) * BAR);
      expect(notes.length).toBe(c.motif.segments[0]!.length);
    }
  });
});

describe('the synth voices in the styles', () => {
  it('the wordless voice and the classic synths are offered by the styles they suit', () => {
    const offered = new Set(Object.values(STYLE_HOOKS).flat());
    for (const h of SYNTH_HOOKS) expect(offered.has(h), h).toBe(true);
    expect(STYLE_HOOKS['bossa-nova']).toContain('voice');
  });

  it('a piece has one pad, chosen by its seed from its style’s', () => {
    for (const f of Object.values(FAMILIES)) {
      const choices = STYLE_PADS[f.id] ?? ['saw'];
      for (let seed = 1; seed <= 20; seed++) {
        expect(choices).toContain(padFor(f, seed));
        expect(padFor(f, seed)).toBe(padFor(f, seed));
      }
    }
    const nuDisco = new Set(Array.from({ length: 40 }, (_, i) => padFor(FAMILIES['nu-disco']!, i + 1)));
    expect(nuDisco.has('strings')).toBe(true);
  });

  it('an acid line plays the bass in some house pieces, never elsewhere', () => {
    for (const f of Object.values(FAMILIES)) {
      const basses = Array.from({ length: 60 }, (_, i) => soundFor(f, {}, i + 1).sound.bass);
      if (ACID_STYLES.includes(f.id)) {
        const share = basses.filter((b) => b === 'acid').length / basses.length;
        expect(share).toBeGreaterThan(0.05);
        expect(share).toBeLessThan(0.4);
      } else expect(basses).not.toContain('acid');
    }
  });
});

describe('the tune with a sharp beat', () => {
  // (A piece after another: sorted together, eight pieces' notes were measured against each other, until 25 Nov.)
  const tune = (id: string) => Array.from({ length: 8 }, (_, i) => compose(FAMILIES[id]!, i + 1, { chapter: i % 2 }).all().filter((e) => e.role === 'hook' && !e.sing?.ghost).map((e) => ({ ...e, tick: e.tick + i * 10_000_000 }))).flat();
  const share = (notes: ReturnType<typeof tune>, f: (e: (typeof notes)[number]) => boolean) => notes.filter(f).length / notes.length;

  it('in ska, the tune is detached and rarely slides; in bossa nova it sings across the beat', () => {
    const ska = tune('ska');
    const bossa = tune('bossa-nova');
    // Gaps between notes: the next note starts after this one ends.
    const detached = (notes: typeof ska) => {
      const sorted = [...notes].sort((a, b) => a.tick - b.tick);
      return sorted.filter((e, i) => i + 1 < sorted.length && sorted[i + 1]!.tick - (e.tick + e.length) >= STEP / 2).length / sorted.length;
    };
    expect(detached(ska)).toBeGreaterThan(detached(bossa) + 0.15);
    expect(share(ska, (e) => !!e.sing?.slideFrom)).toBeLessThan(0.5 * share(bossa, (e) => !!e.sing?.slideFrom));
  });

  it('with a sharp beat, every note has a syllable: no long held vowels', () => {
    for (const id of ['ska', 'funk', 'soul', 'disco']) {
      const notes = tune(id).filter((e) => !e.sing?.slideFrom);
      expect(share(notes, (e) => !!e.sing?.consonant), id).toBeGreaterThan(0.9);
    }
  });
});
