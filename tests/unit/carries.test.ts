// Carries (19 Nov): what joins one phrase to the next. The newer styles "lack fills or carries (very simple chords)".

import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { chordAt } from '../../src/compose/plan.ts';
import { PPQ } from '../../src/core/time.ts';
import { FAMILIES } from '../../src/families/index.ts';

const BAR = 4 * PPQ;
const STEP = PPQ / 4;
const GROOVE_STYLES = Object.values(FAMILIES).filter((f) => f.groove);
const stepOf = (tick: number) => Math.round((tick % BAR) / STEP);

describe('carries', () => {
  it('every groove style marks its phrase ends: fills at eight bars, pickups at four, fills into new sections', () => {
    for (const f of GROOVE_STYLES) {
      let ends = 0;
      let marked = 0;
      for (let seed = 1; seed <= 4; seed++) {
        const c = compose(f, seed);
        for (const s of c.sketch.sections) {
          if (!s.roles.includes('drums') || s.kind === 'build' || s.kind === 'intro') continue;
          for (let b = s.startBar + 3; b < s.startBar + s.bars; b += 4) {
            ends++;
            const same = b - 4 >= s.startBar ? c.bar(b - 4) : null;
            const late = (bar: number) => c.bar(bar).filter((e) => e.role === 'drums' && stepOf(e.tick) >= 12 && e.voice !== 'hat' && e.voice !== 'ride' && e.voice !== 'shaker').map((e) => `${stepOf(e.tick)}${e.voice}`).join();
            // A phrase end plays something in its last beat that a bar of the groove doesn't.
            const plain = c.bar(b - 1).filter((e) => e.role === 'drums' && stepOf(e.tick) >= 12 && e.voice !== 'hat' && e.voice !== 'ride' && e.voice !== 'shaker').map((e) => `${stepOf(e.tick)}${e.voice}`).join();
            if (late(b) !== plain || (same && late(b) !== late(b - 4))) marked++;
          }
        }
      }
      expect(marked / ends, f.id).toBeGreaterThan(0.5);
    }
  });

  it('the bass leads into chord changes in the riff styles', () => {
    for (const id of ['bossa-nova', 'uk-garage', 'reggaeton', 'amapiano', 'trap', 'liquid-dnb']) {
      const f = FAMILIES[id]!;
      let changes = 0;
      let led = 0;
      for (let seed = 1; seed <= 4; seed++) {
        const c = compose(f, seed);
        for (let b = 2; b < c.sketch.totalBars - 1; b++) {
          const now = chordAt(c.sketch, b);
          const next = chordAt(c.sketch, b + 1);
          if (now.root === next.root) continue;
          const last = c.bar(b).filter((e) => e.role === 'bass' && stepOf(e.tick) >= 12).at(-1);
          if (!last) continue;
          changes++;
          const nextPc = next.root % 12;
          const d = Math.min((last.pitch - nextPc + 120) % 12, (nextPc - last.pitch + 120) % 12);
          if (d <= 2 || d === 5) led++;
        }
      }
      expect(led / Math.max(1, changes), id).toBeGreaterThan(0.3);
    }
  });

  it('café jazz comps with a different rhythm from bar to bar', () => {
    const c = compose(FAMILIES['cafe-jazz']!, 2);
    const s = c.sketch.sections.find((x) => x.roles.includes('chords') && x.bars >= 8)!;
    const rhythms = new Set<string>();
    for (let b = s.startBar; b < s.startBar + 8; b++) rhythms.add([...new Set(c.bar(b).filter((e) => e.role === 'chords').map((e) => stepOf(e.tick)))].join());
    expect(rhythms.size).toBeGreaterThanOrEqual(4);
  });

  it('the comping styles push into some chord changes, with the bass', () => {
    let pushes = 0;
    for (const id of ['bossa-nova', 'ska', 'reggaeton', 'cafe-jazz']) {
      for (let seed = 1; seed <= 4; seed++) {
        const c = compose(FAMILIES[id]!, seed);
        for (let b = 2; b < c.sketch.totalBars - 1; b++) {
          const next = chordAt(c.sketch, b + 1);
          const at14 = c.bar(b).filter((e) => e.role === 'chords' && stepOf(e.tick) === 14);
          if (at14.length && at14.every((e) => next.tones.some((t) => (t - e.pitch + 120) % 12 === 0)) && chordAt(c.sketch, b).root !== next.root) pushes++;
        }
      }
    }
    expect(pushes).toBeGreaterThan(10);
  });

  it('bossa nova and café jazz lean to richer chords; the house styles stay simple', () => {
    const rich = (id: string) => Array.from({ length: 20 }, (_, i) => compose(FAMILIES[id]!, i + 1).sketch.progression.notes >= 5).filter(Boolean).length;
    expect(rich('bossa-nova')).toBeGreaterThan(4);
    expect(rich('cafe-jazz')).toBeGreaterThan(6);
    expect(rich('euro-house')).toBe(0);
  });
});
