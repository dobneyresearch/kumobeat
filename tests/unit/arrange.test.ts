// The arrangement around the tune (arrange.ts): backing singers' harmonies, counter-melodies, oohs and echoes, and the
// accents (punches and answering fills). Never in the first statement; never rubbing with the tune.

import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { fullHook } from '../../src/compose/players.ts';
import type { NoteEvent } from '../../src/compose/types.ts';
import { PPQ } from '../../src/core/time.ts';
import { FAMILIES } from '../../src/families/index.ts';

const BAR = 4 * PPQ;
const STEP = PPQ / 4;
const pieces = (id: string, n = 8) => Array.from({ length: n }, (_, i) => [0, 1].map((chapter) => compose(FAMILIES[id]!, i + 1, { chapter }))).flat();
const overlap = (a: NoteEvent, b: NoteEvent) => Math.min(a.tick + a.length, b.tick + b.length) - Math.max(a.tick, b.tick);

describe('the arrangement', () => {
  it('nothing in the intro, the builds or the first statement of the tune', () => {
    for (const id of Object.keys(FAMILIES)) {
      for (const c of pieces(id, 3).filter((x) => !x.sketch.chapter)) {
        const first = c.sketch.sections.find(fullHook)!;
        for (const e of c.all().filter((x) => x.role === 'backing' || x.role === 'accents')) {
          const s = c.sketch.sections.find((x) => e.tick >= x.startBar * BAR && e.tick < (x.startBar + x.bars) * BAR)!;
          // Call and response (crooners, harmony groups) answers from the first statement on: it is part of the song.
          if (FAMILIES[id]!.respond && s.id === first.id && (e.voice === 'echo' || e.voice === 'answer' || (e.voice === 'ooh' && FAMILIES[id]!.oohs === 'chorus'))) continue;
          // A twin voice is the lead's own (the persona, 20 Nov), not an arrangement layer.
          if (e.voice === 'twin') continue;
          expect(s.kind === 'intro' || s.kind === 'build' || s.id === first.id, `${id} ${e.voice} in ${s.id}`).toBe(false);
        }
      }
    }
  });

  it('every style has backing singers somewhere, and the styles with accents use them', () => {
    // (Not yet in three-four and six-eight: the triple-time players have no arrangement.)
    for (const id of Object.keys(FAMILIES).filter((x) => !FAMILIES[x]!.meter)) {
      const all = pieces(id, 6).flatMap((c) => c.all());
      expect(all.some((e) => e.role === 'backing'), id).toBe(true);
      if (FAMILIES[id]!.palette.accent && FAMILIES[id]!.palette.accent !== 'none') expect(all.some((e) => e.role === 'accents'), id).toBe(true);
    }
  });

  it('a harmony sits a third or a sixth under its tune note, at the same moment', () => {
    let n = 0;
    for (const c of pieces('euro-pop')) {
      const all = c.all();
      for (const h of all.filter((e) => e.voice === 'harmony')) {
        const t = all.find((e) => e.role === 'hook' && e.tick === h.tick)!;
        expect(t).toBeDefined();
        expect([3, 4, 8, 9]).toContain(t.pitch - h.pitch);
        n++;
      }
    }
    expect(n).toBeGreaterThan(0);
  });

  it('a counter-melody never sounds a second or seventh against the tune, and moves while the tune holds', () => {
    let notes = 0;
    let onTuneOnsets = 0;
    for (const id of ['euro-pop', 'cafe-jazz', 'british-beat', 'nu-disco']) {
      for (const c of pieces(id)) {
        const all = c.all();
        const tune = all.filter((e) => e.role === 'hook' && !e.sing?.ghost);
        for (const k of all.filter((e) => e.voice === 'counter')) {
          notes++;
          for (const t of tune.filter((x) => overlap(x, k) >= STEP)) expect([1, 2, 10, 11].includes(Math.abs(t.pitch - k.pitch) % 12) ? `${t.pitch}/${k.pitch}` : 'ok').toBe('ok');
          if ((k.tick % BAR) !== 0 && tune.some((t) => Math.abs(t.tick - k.tick) < STEP)) onTuneOnsets++;
        }
      }
    }
    expect(notes).toBeGreaterThan(10);
    expect(onTuneOnsets / notes).toBeLessThan(0.2);
  });

  it('echoes only where the tune rests; backing and accents never a semitone from the tune or the bass', () => {
    for (const id of ['ska', 'bossa-nova', 'euro-house', 'grunge']) {
      for (const c of pieces(id, 4)) {
        const all = c.all();
        // An echo never sounds over the tune (it answers in the space after it).
        for (const e of all.filter((x) => x.voice === 'echo')) expect(all.some((x) => x.role === 'hook' && overlap(x, e) >= STEP)).toBe(false);
        for (const e of all.filter((x) => x.role === 'backing' || x.role === 'accents')) {
          for (const x of all.filter((y) => (y.role === 'hook' || y.role === 'bass') && overlap(y, e) >= STEP / 2)) expect([1, 11]).not.toContain(Math.abs(x.pitch - e.pitch) % 12);
        }
      }
    }
  });

  it('in ska, the voice carries the tune and the horns punch the ends of phrases', () => {
    const punches = pieces('ska', 6).flatMap((c) => c.all().filter((e) => e.voice === 'punch'));
    expect(punches.length).toBeGreaterThan(0);
    // At the end of a four-bar phrase, or on a section's downbeat.
    for (const p of punches) expect((p.tick % BAR) / STEP >= 6 || p.tick % BAR === 0).toBe(true);
  });
});
