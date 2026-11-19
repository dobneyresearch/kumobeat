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
        // Held: at least three 16ths as written (phrasing may shorten it a little).
        if (e.sing?.vibrato) expect(e.length, 'vibrato on a short note').toBeGreaterThanOrEqual(2 * STEP);
        if (e.sing?.slideFrom) {
          expect(Math.abs(e.sing.slideFrom)).toBeLessThanOrEqual(5);
          expect(e.sing.slideFrom).not.toBe(0);
          // The note it slides from sounds just before it, at that pitch.
          const before = hook.filter((x) => x.tick < e.tick && x.tick >= e.tick - 4 * STEP);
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
          if (['oo', 'doo', 'mm'].includes(e.sing!.vowel!)) dark++;
        }
      }
      return dark / all;
    };
    expect(shareDark(0.1)).toBeGreaterThan(shareDark(0.9) + 0.2);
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
