import { describe, expect, it } from 'vitest';
import { FAMILIES } from '../../src/families/index.ts';
import { chordOn } from '../../src/theory/chords.ts';
import { GRAMMARS } from '../../src/theory/rhythm.ts';
import { Scale } from '../../src/theory/scales.ts';
import { voiceLead } from '../../src/theory/voicing.ts';

const families = Object.values(FAMILIES);

describe.each(families)('$name', (f) => {
  it('has sensible tempo and swing ranges', () => {
    expect(f.tempo[0]).toBeLessThanOrEqual(f.tempo[1]);
    // (In six-eight the tempo counts dotted quarters: a slow ballad's 50 is 150 eighths.)
    expect(f.tempo[0]).toBeGreaterThanOrEqual(f.meter === '6/8' ? 40 : 60);
    expect(f.tempo[1]).toBeLessThanOrEqual(180);
    expect(f.swing[0]).toBeGreaterThanOrEqual(0);
    expect(f.swing[1]).toBeLessThanOrEqual(0.33);
  });

  it('builds and voice-leads every progression in every mode it allows', () => {
    for (const mode of f.modes) {
      for (const tonic of f.tonics) {
        const scale = new Scale(tonic, mode);
        for (const p of f.progressions) {
          let previous: number[] | null = null;
          for (const d of p.degrees) {
            const chord = typeof d === 'number' ? chordOn(scale, d, p.notes) : chordOn(new Scale(tonic, d[1]), d[0], p.notes);
            const v = voiceLead(chord, previous);
            expect(v.length).toBeGreaterThanOrEqual(3);
            previous = v;
          }
        }
      }
    }
  });

  it('prefers simple progressions (what the listening tests found)', () => {
    const top = Math.max(...f.progressions.map((p) => p.weight));
    expect(f.progressions.filter((p) => p.weight === top).every((p) => p.colour === 'simple')).toBe(true);
  });

  it('only uses sections it defines, each with a length and players', () => {
    for (const form of f.forms) for (const s of form) expect(f.sections[s], s).toBeDefined();
    for (const [name, s] of Object.entries(f.sections)) {
      expect(s.bars.length, name).toBeGreaterThan(0);
      expect(s.roles.length, name).toBeGreaterThan(0);
    }
  });

  it('gives the hook a different colour from the chords (listening test 2)', () => {
    // (But metal: its lead guitar over its rhythm guitar, a lead tone over the chords' drive, is the real thing, 22 Nov.)
    if (f.id !== 'metal') expect(f.palette.hook).not.toBe(f.palette.chords);
  });

  it('names rhythm grammars that exist', () => {
    for (const g of Object.values(f.grammar)) expect(GRAMMARS).toHaveProperty(g);
  });
});

it('keeps the sound choices the listening tests made', () => {
  expect(FAMILIES['euro-house']!.palette).toMatchObject({ drums: 'synth', perc: 'synth', chords: 'piano', hook: 'pluck' });
  expect(FAMILIES['boom-bap']!.palette).toMatchObject({ drums: 'recorded', chords: 'upright', hook: 'vibes' });
});
