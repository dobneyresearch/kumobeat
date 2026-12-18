import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { FAMILIES } from '../../src/families/index.ts';
import { RHYTHMS, rhythmFor } from '../../src/families/rhythm.ts';
import { soundFor } from '../../src/app/route.ts';
import { chordOn } from '../../src/theory/chords.ts';
import { ukeVoicing } from '../../src/theory/guitar.ts';
import { pc } from '../../src/theory/pitch.ts';
import { Scale } from '../../src/theory/scales.ts';

describe('the rhythm guitarists', () => {
  it('the ukulele holds the familiar open shapes, in string order (the G string re-entrant)', () => {
    const major = (root: number) => chordOn(new Scale(root, 'ionian'), 0, 3);
    expect(ukeVoicing(major(0))).toEqual([67, 60, 64, 72]); // C: 0003
    expect(ukeVoicing(major(7))).toEqual([67, 62, 67, 71]); // G: 0232
    expect(ukeVoicing(major(5))).toEqual([69, 60, 65, 69]); // F: 2010
    expect(ukeVoicing(chordOn(new Scale(9, 'aeolian'), 0, 3))).toEqual([69, 60, 64, 69]); // Am: 2000
  });

  it('every ukulele chord has its third and no semitone rub', () => {
    for (let tonic = 0; tonic < 12; tonic++)
      for (const mode of ['ionian', 'aeolian'] as const)
        for (const d of [0, 1, 3, 4, 5]) {
          const chord = chordOn(new Scale(tonic, mode), d, 4);
          const v = ukeVoicing(chord);
          expect(v).toHaveLength(4);
          expect(v.map(pc)).toContain(pc(chord.tones[1]!));
          expect(v.some((x) => v.some((y) => y > x && (y - x) % 12 === 1))).toBe(false);
        }
  });

  it('shares leave each style its own playing at least some of the time', () => {
    for (const [id, list] of Object.entries(RHYTHMS)) {
      expect(FAMILIES[id], id).toBeDefined();
      expect(list.reduce((a, r) => a + r.share, 0), id).toBeLessThanOrEqual(1);
    }
  });

  it('the composer and the sound agree on the rhythm guitarist (a banjo rolls, a ukulele strums its shapes)', () => {
    const seen = new Set<string>();
    for (const id of Object.keys(RHYTHMS)) {
      const f = FAMILIES[id]!;
      for (let seed = 1; seed <= 30; seed++) {
        const r = rhythmFor(f, seed);
        seen.add(r.playing);
        expect(soundFor(f, {}, seed).sound.amp, `${id} ${seed}`).toBe(r.amp);
      }
    }
    for (const p of ['boomchick', 'travis', 'arpeggio', 'roll', 'skank', 'tight']) expect(seen, p).toContain(p);
  });

  it('each picked or strummed rhythm plays in every bar of a verse, inside the bar', () => {
    for (const id of Object.keys(RHYTHMS)) {
      const f = FAMILIES[id]!;
      for (let seed = 1; seed <= 12; seed++) {
        const c = compose(f, seed);
        // (Not an intro the voice sings alone, nor the spoken verse: no chords there, by design, 18 Dec.)
        const s = c.sketch.sections.find((x) => x.roles.includes('chords') && x.kind !== 'break' && x.kind !== 'build' && c.sketch.speaks !== x.id && c.sketch.silences?.[x.startBar] !== 'acappella')!;
        for (let bar = s.startBar; bar < s.startBar + Math.min(4, s.bars); bar++) {
          const ev = c.bar(bar).filter((e) => e.role === 'chords');
          expect(ev.length, `${id} ${seed} ${rhythmFor(f, seed).playing} bar ${bar}`).toBeGreaterThan(0);
        }
      }
    }
  });
});
