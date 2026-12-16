// Words that don't matter (words.ts): the chorus sings the same Latin-like syllables on the same notes every time.

import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { fullHook } from '../../src/compose/players.ts';
import { PPQ } from '../../src/core/time.ts';
import { lyricFor, sung, word } from '../../src/compose/words.ts';
import { FAMILIES } from '../../src/families/index.ts';

const BAR = 4 * PPQ;

describe('the chorus has words (when asked for)', () => {
  it('off by default: no words anywhere', () => {
    expect(compose(FAMILIES.motown!, 2).all().some((e) => e.sing?.text)).toBe(false);
  });

  it('letters become what the voice sings', () => {
    expect(sung('lux')).toEqual({ text: 'lux', consonant: 'l', vowel: 'oo', stop: 'k' });
    expect(sung('a')).toEqual({ text: 'a', vowel: 'ah' });
    expect(sung('rem')).toMatchObject({ consonant: 'r', vowel: 'eh', stop: 'm' });
    expect(lyricFor(3, 0, 7).length).toBe(7);
    expect(lyricFor(3, 0, 7)).toEqual(lyricFor(3, 0, 7));
  });

  it('every chorus sings the same syllables where it plays the same notes; the verses have none', () => {
    for (const id of ['euro-pop', 'motown', 'british-beat', 'bossa-nova']) {
      for (let seed = 1; seed <= 4; seed++) {
        const c = compose(FAMILIES[id]!, seed, { words: true });
        const all = c.all().filter((e) => e.role === 'hook' && !e.sing?.ghost);
        const choruses = c.sketch.sections.filter(fullHook);
        const words = (s: (typeof choruses)[number]) =>
          new Map(all.filter((e) => e.tick >= s.startBar * BAR && e.tick < (s.startBar + 2) * BAR && e.sing?.text).map((e) => [`${e.tick - s.startBar * BAR}/${e.pitch}`, e.sing!.text]));
        const first = words(choruses[0]!);
        expect(first.size, `${id} ${seed}`).toBeGreaterThan(0);
        for (const s of choruses.slice(1)) {
          const later = words(s);
          for (const [k, t] of later) if (first.has(k)) expect(t, `${id} ${seed} ${s.id}`).toBe(first.get(k));
        }
        // (An outro's vamp sings the chorus's last line, its words too: 16 Dec.)
        const verses = c.sketch.sections.filter((s) => !fullHook(s) && s.template !== 'outro');
        for (const s of verses) expect(all.some((e) => e.tick >= s.startBar * BAR && e.tick < (s.startBar + s.bars) * BAR && e.sing?.text)).toBe(false);
      }
    }
  });
});

describe('sung like words, not wah-wah (22 Nov)', () => {
  it('clusters, soft c, and the endings that hum or hiss', () => {
    expect(sung('stel')).toMatchObject({ lead: 's', consonant: 't', vowel: 'eh' });
    expect(sung('dunt')).toMatchObject({ consonant: 'd', vowel: 'oo', stop: 't' });
    expect(sung('cem')).toMatchObject({ consonant: 'sh', stop: 'm' });
    expect(sung('scing')).toMatchObject({ consonant: 'sh', stop: 'n' });
    expect(sung('qua')).toMatchObject({ consonant: 'k', vowel: 'ah' });
    expect(sung('tas')).toMatchObject({ consonant: 't', stop: 's' });
  });

  it("Latin's stress: the first of a short word, the heavy second-last of a long one, else the one before", () => {
    const stressed = (w: string) => word(w).findIndex((s) => s.stress);
    expect(stressed('lo-rem')).toBe(0);
    expect(stressed('ae-ter-na')).toBe(1);
    expect(stressed('ca-ri-tas')).toBe(0);
    expect(stressed('con-se-cte-tur')).toBe(1);
    expect(stressed('in-ci-di-dunt')).toBe(1);
  });

  it('fitted to the rhythm: stressed syllables land on the beats far more often than not', () => {
    const slots = [0, 2, 4, 6, 8, 10, 12, 14].map((step) => ({ step, length: 2 }));
    let on = 0;
    let off = 0;
    for (let seed = 1; seed <= 40; seed++) {
      lyricFor(seed, 0, slots).forEach((s, i) => {
        if (s.stress) slots[i]!.step % 4 === 0 ? on++ : off++;
      });
    }
    expect(on).toBeGreaterThan(2 * off);
  });

  it("mixes in the singer's own sounds, and joins a closing consonant onto a next vowel", () => {
    const texts = Array.from({ length: 30 }, (_, seed) => lyricFor(seed, 0, [0, 1, 2, 3, 4, 6, 8, 12].map((step) => ({ step, length: 1 })))).flat();
    expect(texts.some((s) => ['la', 'da', 'doo', 'na', 'ba', 'bee', 'sha'].includes(s.text))).toBe(true);
    const line = lyricFor(5, 1, 40);
    for (let i = 0; i + 1 < line.length; i++) if (line[i]!.stop) expect(line[i + 1]!.consonant, line.map((s) => s.text).join(' ')).toBeDefined();
  });

  it('in the music: a stop gets its silence, and a slurred word still says its consonant', () => {
    let gaps = 0;
    let slurredSaid = 0;
    for (const id of ['euro-pop', 'bossa-nova', 'motown']) {
      for (let seed = 1; seed <= 4; seed++) {
        const hook = compose(FAMILIES[id]!, seed, { words: true }).all().filter((e) => e.role === 'hook').sort((a, b) => a.tick - b.tick);
        for (let i = 1; i < hook.length; i++) {
          const [a, b] = [hook[i - 1]!, hook[i]!];
          if (b.sing?.text && ['t', 'k', 'p'].includes(b.sing.consonant ?? '') && a.tick + a.length <= b.tick - PPQ / 16) gaps++;
          if (b.sing?.text && b.sing.slideFrom !== undefined && b.sing.consonant) slurredSaid++;
        }
      }
    }
    expect(gaps).toBeGreaterThan(10);
    expect(slurredSaid).toBeGreaterThan(0);
  });

  it("a stop's silence is as long as a singer's (the author's own: 110-130 ms), unless the note before is short", () => {
    const STEP = PPQ / 4;
    let checked = 0;
    for (const id of ['euro-pop', 'bossa-nova', 'motown']) {
      for (let seed = 1; seed <= 4; seed++) {
        const hook = compose(FAMILIES[id]!, seed, { words: true }).all().filter((e) => e.role === 'hook').sort((a, b) => a.tick - b.tick);
        for (let i = 1; i < hook.length; i++) {
          const [a, b] = [hook[i - 1]!, hook[i]!];
          // (Within a bar: the composer phrases a bar at a time; across the bar line the voice shuts the note.)
          if (!b.sing?.text || !['t', 'k', 'p'].includes(b.sing.consonant ?? '') || a.tick >= b.tick || Math.floor(a.tick / (4 * PPQ)) !== Math.floor(b.tick / (4 * PPQ))) continue;
          // Shut for 0.9 of a 16th, or the note before keeps half its span (or its shortest), whichever bites first.
          const want = Math.min(0.9 * STEP, (b.tick - a.tick) / 2, b.tick - a.tick - STEP / 2);
          expect(b.tick - (a.tick + a.length), `${id} ${seed} at ${b.tick}`).toBeGreaterThanOrEqual(Math.floor(want) - 1);
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(10);
  });
});

describe('Latin plain: the words without the singer\'s bends (22 Nov)', () => {
  it('plain words carry no slides, scoops, falls, swells or vibrato; sung ones do', () => {
    let sungBends = 0;
    for (const id of ['euro-pop', 'bossa-nova', 'motown']) {
      for (let seed = 1; seed <= 3; seed++) {
        const bends = (words: true | 'plain') =>
          compose(FAMILIES[id]!, seed, { words }).all().filter((e) => e.role === 'hook' && e.sing?.text && (e.sing.slideFrom !== undefined || e.sing.scoop || e.sing.fall || e.sing.swell || e.sing.vibrato)).length;
        expect(bends('plain'), `${id} ${seed}`).toBe(0);
        sungBends += bends(true);
      }
    }
    expect(sungBends).toBeGreaterThan(0);
  });
});

