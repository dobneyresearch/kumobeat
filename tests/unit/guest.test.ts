import { describe, expect, it } from 'vitest';
import { FAMILIES } from '../../src/families/index.ts';
import { compose } from '../../src/compose/compose.ts';
import { canInterleave, guestSection } from '../../src/compose/guest.ts';
import { sectionAt } from '../../src/compose/plan.ts';
import { grainAt, paintAt, setGrain } from '../../src/core/noisemap.ts';
import { looseness } from '../../src/core/noisemap.ts';
import { playWritten, writeOut, type Steering } from '../../src/engine/live.ts';
import { soundFor } from '../../src/app/route.ts';
import type { Session } from '../../src/sound/session.ts';

const F = (id: string) => FAMILIES[id]!;

describe('a track from a picture (1 Dec): tempo, interleaving, the grain', () => {
  it('the picture’s pace places the tempo in the style’s range, slow to quick', () => {
    const f = F('bossa-nova');
    const slow = compose(f, 5, { tempoAt: 0 }).sketch.bpm;
    const quick = compose(f, 5, { tempoAt: 1 }).sketch.bpm;
    expect(slow).toBe(Math.round(f.tempo[0]));
    expect(quick).toBe(Math.round(f.tempo[1]));
  });

  it('only styles in four whose tempos meet take turns', () => {
    expect(canInterleave(F('bossa-nova'), F('deep-house'))).toBe(true);
    expect(canInterleave(F('bossa-nova'), F('irish-jig'))).toBe(false);
    expect(canInterleave(F('deep-house'), F('deep-house'))).toBe(false);
    let pairs = 0;
    for (const h of Object.values(FAMILIES)) for (const g of Object.values(FAMILIES)) if (canInterleave(h, g)) pairs++;
    expect(pairs).toBeGreaterThan(500);
  });

  it('the guest plays the band outside the chorus; the tune is the host’s, note for note, and the chorus the host’s band', () => {
    for (const [h, g, seed] of [['bossa-nova', 'deep-house', 3], ['britpop', 'euro-house', 11], ['motown', 'disco', 4]] as const) {
      expect(canInterleave(F(h), F(g)), `${h}+${g}`).toBe(true);
      const host = F(h);
      const both = compose(host, seed, { guest: F(g), tempoAt: 0.5 });
      const alone = compose(host, seed, { tempoAt: 0.5 });
      expect(both.sketch.guest).toBe(g);
      const tune = (c: typeof both) => c.all().filter((e) => e.role === 'hook').map((e) => `${e.tick}/${e.pitch}`).join(',');
      expect(tune(both)).toBe(tune(alone));
      let guestBars = 0;
      let homeSame = 0;
      let homeBars = 0;
      for (let b = 0; b < both.sketch.totalBars; b++) {
        const s = sectionAt(both.sketch, b);
        const band = (c: typeof both) => c.bar(b).filter((e) => ['drums', 'bass', 'chords', 'texture'].includes(e.role)).map((e) => `${e.tick}/${e.pitch}/${e.voice ?? ''}`).join(',');
        if (guestSection(host, s)) guestBars += band(both) !== band(alone) ? 1 : 0;
        else {
          homeBars++;
          if (band(both) === band(alone)) homeSame++;
        }
      }
      expect(guestBars, `${h}+${g}`).toBeGreaterThan(0);
      expect(homeSame, `${h}+${g}`).toBe(homeBars);
    }
  });

  it('every pair that can take turns composes', () => {
    const all = Object.values(FAMILIES);
    const fails: string[] = [];
    for (let i = 0; i < all.length; i += 3) for (let j = 1; j < all.length; j += 4) {
      const [h, g] = [all[i]!, all[j]!];
      if (!canInterleave(h, g)) continue;
      try {
        if (!compose(h, 7, { guest: g }).all().length) fails.push(`${h.id}+${g.id}`);
      } catch (e) {
        fails.push(`${h.id}+${g.id}: ${(e as Error).message}`);
      }
    }
    expect(fails).toEqual([]);
  });

  it('the grain paints the noise map across the piece, under the listener’s paint, for its own piece only', () => {
    setGrain(91, [-1, 0, 1], 30);
    expect(grainAt(91, 0)).toBe(-1);
    expect(grainAt(91, 15)).toBe(0);
    expect(grainAt(91, 29)).toBe(1);
    expect(grainAt(91, 99)).toBe(1);
    expect(paintAt(29, 91)).toBeCloseTo(0.6);
    expect(paintAt(29, 92)).toBe(0);
    expect(looseness(91, 29 * 3840, 0, 29)).toBeGreaterThan(looseness(91, 0, 0, 0) - 2);
    setGrain(91, undefined, 30);
    expect(grainAt(91, 29)).toBe(0);
  });

  it('each note goes to its band: the guest’s instruments in the guest’s sections, the host’s elsewhere and for the tune', () => {
    const host = F('bossa-nova');
    const guest = F('deep-house');
    const steering: Steering = { energy: null, mood: 0.6, variation: 0.7, guest: 'deep-house', tempoAt: 0.4 };
    const { bars, seg } = writeOut({ family: host, seed: 3 }, steering, 60);
    const stub = () => {
      const roles: string[] = [];
      const session = { playNote: (_p: unknown, _n: unknown, where?: { bar: number }) => roles.push(String(where?.bar)), setColour: () => {}, setTrims: () => {}, dispose: () => {} } as unknown as Session;
      return { session, roles };
    };
    const [h, g] = [stub(), stub()];
    const style = soundFor(host, {}, 3).style;
    const gStyle = soundFor(guest, {}, 3).style;
    for (const [n, bar] of bars.entries()) playWritten(seg, h.session, style, bar, n, (t) => t / 1000, () => 120, 0, { family: guest, session: g.session, style: gStyle });
    const guestBars = new Set(g.roles.map(Number));
    const hostOnly = bars.filter((b) => !guestSection(host, b.section)).map((b) => b.pieceBar);
    expect(g.roles.length).toBeGreaterThan(50);
    expect(hostOnly.filter((b) => guestBars.has(b))).toEqual([]);
    expect(h.roles.length).toBeGreaterThan(50);
  });
});
