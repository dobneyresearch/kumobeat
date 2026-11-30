import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { FAMILIES } from '../../src/families/index.ts';
import { hookFirstShare } from '../../src/compose/plan.ts';
import { isChordTone } from '../../src/theory/chords.ts';
import { pc } from '../../src/theory/pitch.ts';

// The hook first, the chords found for it (26 Nov, the author: "keep it as a variation option").
const STYLES = Object.values(FAMILIES).filter((f) => hookFirstShare(f) > 0).map((f) => f.id);
const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1);

describe('the hook first, then its chords', () => {
  it.each(STYLES)('%s: in some pieces; chords from the style’s own, a chord a bar, fitting the hook as written', (id) => {
    const f = FAMILIES[id]!;
    let first = 0, kept = 0, notes = 0, home = 0, strongFit = 0, strong = 0;
    const found = new Set<string>();
    for (const seed of SEEDS) {
      const c = compose(f, seed);
      const s = c.sketch;
      if (!s.hookFirst) {
        expect(s.hookLine, `${id} ${seed}`).toBeUndefined();
        continue;
      }
      first++;
      expect(s.progression.note).toBe('found for the hook');
      expect(s.progression.barsPerChord).toBe(1);
      expect(s.progression.chords.length).toBe(s.hookShape === 'long' ? 8 : 4);
      found.add(s.progression.chords.map((x) => x.symbol).join(' '));
      if (pc(s.progression.chords[0]!.root) === pc(s.scale.tonic)) home++;
      // The tune as composed is the line as written: the chords were found for it, so little needs moving.
      const line = s.hookLine!.pitches;
      c.motif.a.forEach((n, i) => {
        notes++;
        if (n.pitch === line[i]) kept++;
        // (The main beats, one and three, and notes held a beat or more: where a tune's chord tones go.)
        if (n.step % 8 === 0 || n.length >= 4) {
          strong++;
          if (isChordTone(s.progression.chords[Math.floor(n.step / 16)]!, line[i]!)) strongFit++;
        }
      });
      // The same every time.
      expect(JSON.stringify(compose(f, seed).all())).toBe(JSON.stringify(c.all()));
    }
    console.log(`HOOKFIRST ${id}: ${first} of ${SEEDS.length} pieces; ${found.size} different progressions found; first chord home in ${home}; the line kept as written ${Math.round((100 * kept) / notes)}%; its main notes already chord tones ${Math.round((100 * strongFit) / strong)}%`);
    expect(first).toBeGreaterThanOrEqual(16);
    // (About 65% since 30 Nov.)
    expect(first).toBeLessThanOrEqual(34);
    expect(found.size).toBeGreaterThanOrEqual(Math.min(5, first));
    // (Not always home first: a watermark, 88% of pieces.)
    expect(home / first).toBeGreaterThanOrEqual(0.25);
    // (Lower where the style's chorus must open on the home chord: Euro-disco, Britpop.)
    expect(kept / notes).toBeGreaterThanOrEqual(0.6);
    expect(strongFit / strong).toBeGreaterThanOrEqual(0.65);
  });

  it('only where a style has it', () => {
    for (const f of Object.values(FAMILIES)) if (!hookFirstShare(f)) for (const seed of [1, 2, 3]) expect(compose(f, seed).sketch.hookFirst, f.id).toBeUndefined();
  });
});
