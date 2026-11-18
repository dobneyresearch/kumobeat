import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { loopBar, pieceBarOf, type Segment } from '../../src/engine/live.ts';
import { FAMILIES } from '../../src/families/index.ts';

const c = compose(FAMILIES['euro-house']!, 1);
const { sections, totalBars } = c.sketch;
const seg = (over: Partial<Segment> = {}): Segment =>
  ({ fromBar: 0, pieceBarAtStart: 0, composition: c, piece: { family: FAMILIES['euro-house']!, seed: 1 }, steering: { energy: null, mood: 0.35, variation: 0.7 }, ...over }) as Segment;

describe('live bar mapping', () => {
  it('plays the piece through, then loops from the first section after the intro, skipping the outro', () => {
    const last = sections[sections.length - 1]!;
    const end = last.template === 'outro' ? last.startBar : totalBars;
    expect(loopBar(c, 0)).toBe(0);
    expect(loopBar(c, end - 1)).toBe(end - 1);
    expect(loopBar(c, end)).toBe(sections[1]!.startBar);
    expect(loopBar(c, end + 1)).toBe(sections[1]!.startBar + 1);
  });

  it('follows a segment that starts mid-piece', () => {
    expect(pieceBarOf(seg({ fromBar: 10, pieceBarAtStart: 3 }), 12).pieceBar).toBe(5);
  });

  it('stay here loops the section, from where it is, until released', () => {
    const s = sections[2]!;
    // Pressed two bars into the section: it carries on to the section's end, then goes round again.
    const hold = seg({ fromBar: 30, pieceBarAtStart: s.startBar + 2, hold: { start: s.startBar, bars: s.bars } });
    const played = Array.from({ length: s.bars + 2 }, (_, i) => pieceBarOf(hold, 30 + i).pieceBar);
    expect(played[0]).toBe(s.startBar + 2);
    expect(played[s.bars - 3]).toBe(s.startBar + s.bars - 1);
    expect(played[s.bars - 2]).toBe(s.startBar);
    expect(played.every((b) => b >= s.startBar && b < s.startBar + s.bars)).toBe(true);
  });

  it('a live build plays its bars as a build, then jumps to the drop', () => {
    const drop = sections.find((s) => s.kind === 'drop')!;
    const build = seg({ fromBar: 6, pieceBarAtStart: 6, build: { from: 6, bars: 2, then: drop.startBar } });
    expect(pieceBarOf(build, 6)).toEqual({ pieceBar: 6, building: true });
    expect(pieceBarOf(build, 7)).toEqual({ pieceBar: 7, building: true });
    expect(pieceBarOf(build, 8)).toEqual({ pieceBar: drop.startBar, building: false });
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
