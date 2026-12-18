// Structural silence (silence.ts): stop-time, pauses, a cappella and false endings, where the style has an appetite.

import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { PPQ } from '../../src/core/time.ts';
import { FAMILIES } from '../../src/families/index.ts';

const BAR = 4 * PPQ;
const STEP = PPQ / 4;
const band = (role: string) => role !== 'hook' && role !== 'backing';
const pieces = (id: string, n = 10) => Array.from({ length: n }, (_, i) => compose(FAMILIES[id]!, i + 1, { chapter: i % 3 }));

describe('structural silence', () => {
  it('Motown and soul fall silent often; the air styles hardly ever', () => {
    const count = (id: string) => pieces(id).reduce((a, c) => a + Object.keys(c.sketch.silences ?? {}).length, 0);
    expect(count('motown')).toBeGreaterThan(5);
    expect(count('soul')).toBeGreaterThan(5);
    expect(count('motown')).toBeGreaterThan(count('furniture') * 2);
  });

  it('each silence plays as it should, and never in the intro', () => {
    const kinds = new Set<string>();
    for (const id of ['motown', 'soul', 'british-beat', 'swing-crooner', 'ska', 'irish-jig', 'chanson', 'soul-ballad']) {
      for (const c of pieces(id)) {
        for (const [b, kind] of Object.entries(c.sketch.silences ?? {}).map(([b, k]) => [Number(b), k] as const)) {
          kinds.add(kind);
          const s = c.sketch.sections.find((x) => b >= x.startBar && b < x.startBar + x.bars)!;
          // (A pause at the intro's end, a breath before the first chorus, is fine.)
          // (Or the voice alone from the intro's start, the voice first: 18 Dec.)
          if (kind !== 'pause' && !(kind === 'acappella' && s.kind === 'intro')) expect(s.kind).not.toBe('intro');
          if (kind === 'acappella' && s.kind === 'intro') for (let k = s.startBar; k < b; k++) expect(c.sketch.silences?.[k]).toBe('acappella');
          const ev = c.bar(b);
          const step = (t: number) => (t - b * BAR) / STEP;
          if (kind === 'stop') expect(ev.filter((e) => band(e.role)).every((e) => step(e.tick) < 0.5)).toBe(true);
          // (The last beat: a quarter of a 4/4 bar, a third of 3/4, half of 6/8.)
          const cut = c.sketch.meter?.name === '3/4' ? (2 * BAR) / 3 : c.sketch.meter?.name === '6/8' ? BAR / 2 : 12 * STEP;
          if (kind === 'pause') expect(ev.every((e) => e.tick + e.length <= b * BAR + cut + 1)).toBe(true);
          if (kind === 'acappella') expect(ev.some((e) => band(e.role))).toBe(false);
          if (kind === 'false-end') expect(ev.every((e) => step(e.tick) < 0.5)).toBe(true);
          if (kind === 'gone') expect(ev.length).toBe(0);
        }
      }
    }
    for (const k of ['stop', 'pause', 'false-end']) expect(kinds.has(k), k).toBe(true);
  });

  it('the same piece always falls silent in the same places', () => {
    expect(JSON.stringify(compose(FAMILIES.motown!, 4).sketch.silences)).toBe(JSON.stringify(compose(FAMILIES.motown!, 4).sketch.silences));
  });
});
