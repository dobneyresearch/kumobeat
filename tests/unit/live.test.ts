import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { chapterOf, loopBar, pieceBarOf, type Segment } from '../../src/engine/live.ts';
import { FAMILIES } from '../../src/families/index.ts';

const c = compose(FAMILIES['euro-house']!, 1);
const { sections, totalBars } = c.sketch;
const seg = (over: Partial<Segment> = {}): Segment =>
  ({ fromBar: 0, pieceBarAtStart: 0, chapterAtStart: 0, chapters: new Map(), composition: c, piece: { family: FAMILIES['euro-house']!, seed: 1 }, steering: { energy: null, mood: 0.35, variation: 0.7 }, journey: { wander: 0, scenes: new Map() }, ...over }) as Segment;

describe('live bar mapping', () => {
  it('plays the piece through, then loops from the first section after the intro, skipping the outro', () => {
    const last = sections[sections.length - 1]!;
    const end = last.template === 'outro' ? last.startBar : totalBars;
    expect(loopBar(c, 0)).toBe(0);
    expect(loopBar(c, end - 1)).toBe(end - 1);
    expect(loopBar(c, end)).toBe(sections[1]!.startBar);
    expect(loopBar(c, end + 1)).toBe(sections[1]!.startBar + 1);
  });

  it('with evolve at 0, a piece loops as it was composed', () => {
    const fixed = seg({ steering: { energy: null, mood: 0.35, variation: 0.7, evolve: 0 } });
    const end = loopBar(c, totalBars) === sections[1]!.startBar ? totalBars : sections[sections.length - 1]!.startBar;
    expect(pieceBarOf(fixed, end)).toEqual({ pieceBar: sections[1]!.startBar, building: false, chapter: 0 });
  });

  it('an evolving piece goes on into its next chapter, after that chapter\'s intro, and keeps going', () => {
    const evolving = seg();
    const last = sections[sections.length - 1]!;
    const end = last.template === 'outro' ? last.startBar : totalBars;
    const next = pieceBarOf(evolving, end);
    expect(next.chapter).toBe(1);
    expect(next.pieceBar).toBe(chapterOf(evolving, 1).sketch.sections[1]!.startBar);
    // Far ahead, many chapters on; each composed once and kept.
    const far = pieceBarOf(evolving, 400);
    expect(far.chapter).toBeGreaterThan(3);
    expect(chapterOf(evolving, 2)).toBe(chapterOf(evolving, 2));
  });

  it('chapters keep the tempo and the hook\'s rhythm, and change something', () => {
    const evolving = seg({ steering: { energy: null, mood: 0.35, variation: 0.7, evolve: 1 } });
    const rhythm = (k: number) => chapterOf(evolving, k).motif.a.map((n) => n.step).join();
    let changed = 0;
    for (let k = 1; k <= 8; k++) {
      const ch = chapterOf(evolving, k);
      expect(ch.sketch.bpm).toBe(c.sketch.bpm);
      expect(rhythm(k)).toBe(rhythm(0));
      const same =
        ch.sketch.scale.tonic === c.sketch.scale.tonic &&
        ch.sketch.progression.note === c.sketch.progression.note &&
        ch.sketch.totalBars === c.sketch.totalBars &&
        ch.motif.a.map((n) => n.pitch).join() === c.motif.a.map((n) => n.pitch).join();
      if (!same) changed++;
    }
    expect(changed).toBeGreaterThanOrEqual(6);
  });

  it('follows a segment that starts mid-piece', () => {
    expect(pieceBarOf(seg({ fromBar: 10, pieceBarAtStart: 3 }), 12).pieceBar).toBe(5);
  });

  it('stay here loops the section, from where it is, until released', () => {
    const s = sections[2]!;
    // Pressed two bars into the section: it carries on to the section's end, then goes round again.
    const hold = seg({ fromBar: 30, pieceBarAtStart: s.startBar + 2, hold: { start: s.startBar, bars: s.bars, chapter: 0 } });
    const played = Array.from({ length: s.bars + 2 }, (_, i) => pieceBarOf(hold, 30 + i).pieceBar);
    expect(played[0]).toBe(s.startBar + 2);
    expect(played[s.bars - 3]).toBe(s.startBar + s.bars - 1);
    expect(played[s.bars - 2]).toBe(s.startBar);
    expect(played.every((b) => b >= s.startBar && b < s.startBar + s.bars)).toBe(true);
  });

  it('a live build plays its bars as a build, then jumps to the drop', () => {
    const drop = sections.find((s) => s.kind === 'drop')!;
    const build = seg({ fromBar: 6, pieceBarAtStart: 6, build: { from: 6, bars: 2, then: drop.startBar, chapter: 0 } });
    expect(pieceBarOf(build, 6)).toEqual({ pieceBar: 6, building: true, chapter: 0 });
    expect(pieceBarOf(build, 7)).toEqual({ pieceBar: 7, building: true, chapter: 0 });
    expect(pieceBarOf(build, 8)).toEqual({ pieceBar: drop.startBar, building: false, chapter: 0 });
    expect(pieceBarOf(build, 9).pieceBar).toBe(drop.startBar + 1);
  });

  it('composes a live build bar with the roll', () => {
    const section = { id: 'live', template: 'build', kind: 'build' as const, startBar: 6, bars: 2, roles: ['drums', 'chords'] as ('drums' | 'chords')[] };
    const bar = c.barAs(7, section);
    const rolls = ['clap', 'snare', 'kick', 'hat', 'perc'].map((v) => bar.filter((e) => e.voice === v).length);
    expect(Math.max(...rolls)).toBeGreaterThanOrEqual(8);
    expect(bar.some((e) => e.role === 'bass')).toBe(false);
  });
});
