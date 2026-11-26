import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { chordAt } from '../../src/compose/plan.ts';
import { fullHook } from '../../src/compose/players.ts';
import { freeze, thaw } from '../../src/compose/frozen.ts';
import { FAMILIES } from '../../src/families/index.ts';
import { isChordTone } from '../../src/theory/chords.ts';
import { pc } from '../../src/theory/pitch.ts';
import { Scale } from '../../src/theory/scales.ts';

// The verse's own tune and its other view (26 Nov, the author: "bands will write a hook or theme and then construct the
// song around that idea… you might get the classic upbeat chorus with the hook, but they might run a verse as something
// mournful in a slightly different mode - blending the two ideas together to a unified piece").
const BAR = 3840;
const STYLES = Object.values(FAMILIES).filter((f) => f.ownVerse).map((f) => f.id);
const SEEDS = Array.from({ length: 16 }, (_, i) => i + 1);
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

describe('the verse, a tune of its own', () => {
  it.each(STYLES)('%s: lower, narrower and nearer to speech than the hook, in its own mode where it has one, the key never moved', (id) => {
    const f = FAMILIES[id]!;
    let viewed = 0;
    let tuned = 0;
    for (const seed of SEEDS) {
      const c = compose(f, seed);
      const { sketch } = c;
      if (sketch.verseMode) viewed++;
      if (!c.motif.verse) {
        // (Sometimes the verse sings the hook's call, as before: then in the verse's mode, if it has one.)
        if (sketch.verseMode) for (const s of sketch.sections.filter((x) => x.template === 'verse')) expect(s.harmony).toBe('verse');
        continue;
      }
      tuned++;
      const hook = c.all().filter((e) => e.role === 'hook');
      const inS = (s: { startBar: number; bars: number }) => hook.filter((e) => e.tick >= s.startBar * BAR && e.tick < (s.startBar + s.bars) * BAR);
      const verses = sketch.sections.filter((s) => s.template === 'verse');
      const choruses = sketch.sections.filter((s) => fullHook(s) && s.kind !== 'break');
      if (!verses.length) continue;
      const v = verses.flatMap(inS);
      const ch = choruses.flatMap(inS);
      expect(v.length, `${id} ${seed}`).toBeGreaterThan(0);
      // (Within the tune's range: under a hook already at the bottom of it, as low as it can sit, a little over its middle.)
      expect(mean(v.map((e) => e.pitch)), `${id} ${seed}: lower`).toBeLessThan(mean(ch.map((e) => e.pitch)) + 3);
      const written = c.motif.verse!.flat().map((n) => n.pitch);
      expect(Math.max(...written) - Math.min(...written), `${id} ${seed}: within an octave`).toBeLessThanOrEqual(12);
      // Its own mode, on the chorus's home note; the chorus in the piece's key, as it always was.
      const own = sketch.verseMode ? new Scale(sketch.scale.tonic, sketch.verseMode) : sketch.scale;
      if (sketch.verseMode) {
        expect(sketch.verseMode).not.toBe(sketch.scale.mode);
        for (const s of verses) expect(s.harmony).toBe('verse');
      }
      expect(v.filter((e) => own.contains(pc(e.pitch))).length / v.length, `${id} ${seed}: in its mode`).toBeGreaterThanOrEqual(0.97);
      // On the chords: its notes on the beat are chord tones.
      const onBeat = v.filter((e) => (e.tick % BAR) % 960 === 0);
      expect(onBeat.filter((e) => isChordTone(chordAt(sketch, Math.floor(e.tick / BAR)), e.pitch)).length / Math.max(1, onBeat.length), `${id} ${seed}: on the chords`).toBe(1);
      // Open at its end: the written verse's last note on the chorus's V (its root or fifth), not home.
      const last = c.motif.verse!.at(-1)!.at(-1)!;
      expect(pc(last.pitch), `${id} ${seed}: open`).not.toBe(pc(sketch.scale.tonic));
      if (sketch.verseMode) expect([pc(sketch.scale.tonic + 7), pc(sketch.scale.tonic + 2)], `${id} ${seed}: on the V`).toContain(pc(last.pitch));
    }
    // Sometimes so and sometimes not (the author: one way every time is "a hidden watermark"): its own tune in most pieces, the
    // other view in fewer, where the style's modes have one.
    expect(tuned, id).toBeGreaterThanOrEqual(6);
    expect(tuned, id).toBeLessThanOrEqual(15);
    expect(viewed, id).toBeLessThanOrEqual(12);
  });

  it('comes back under the last chorus, sung by the group, never rubbing against the hook', () => {
    let reprised = 0;
    for (const id of STYLES) {
      for (const seed of SEEDS) {
        const c = compose(FAMILIES[id]!, seed);
        const choruses = c.sketch.sections.filter((s) => fullHook(s) && s.kind !== 'break');
        if (choruses.length < 2) continue;
        const last = choruses.at(-1)!;
        const all = c.all();
        const inLast = (e: { tick: number }) => e.tick >= last.startBar * BAR && e.tick < (last.startBar + last.bars) * BAR;
        const under = all.filter((e) => inLast(e) && e.role === 'backing' && e.voice === 'reprise');
        const hook = all.filter((e) => inLast(e) && e.role === 'hook');
        if (under.length) reprised++;
        for (const e of under) {
          expect(e.front, 'behind the hook').toBeUndefined();
          for (const t of hook.filter((t) => t.tick < e.tick + e.length && t.tick + t.length > e.tick)) expect([1, 2, 10, 11, 0], `${id} ${seed}`).not.toContain(((e.pitch - t.pitch) % 12 + 12) % 12);
        }
      }
    }
    // (In some of the last choruses, not all.)
    expect(reprised).toBeGreaterThanOrEqual(60);
    expect(reprised).toBeLessThan(STYLES.length * SEEDS.length * 0.7);
  });

  it('only in the styles that have it; a saved piece keeps its verse', async () => {
    for (const f of Object.values(FAMILIES)) if (!f.ownVerse) expect(compose(f, 1).motif.verse, f.id).toBeUndefined();
    const id = 'motown';
    const seed = SEEDS.find((s) => compose(FAMILIES[id]!, s).sketch.verseMode && compose(FAMILIES[id]!, s).motif.verse)!;
    const c = compose(FAMILIES[id]!, seed);
    const t = thaw(JSON.parse(JSON.stringify(await freeze(c))), () => compose(FAMILIES[id]!, 99));
    expect(t.sketch.verseMode).toBe(c.sketch.verseMode);
    expect(t.all().length).toBe(c.all().length);
  });
});
