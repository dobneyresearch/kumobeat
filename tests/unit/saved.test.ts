import { beforeAll, describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { freeze } from '../../src/compose/frozen.ts';
import { checkSaved, fileName, FORMAT, fromFile, SavedError, SAVED_VERSION, toFile, type SavedPiece } from '../../src/app/saved.ts';
import { FAMILIES } from '../../src/families/index.ts';

let piece: SavedPiece;
beforeAll(async () => {
  piece = {
    format: FORMAT, version: 1, id: 'a', name: 'Night bus', savedAt: '2026-11-25T12:00:00.000Z', familyId: 'motown', seed: 41,
    steering: { energy: null, mood: 0.6, variation: 0.7, hook: 'voice', evolve: 0.5, richness: 0.5, element: 0.5, words: 'plain', singer: 'low', tonic: 2, mode: 'ionian' as never, tune: [55, 72], parts: { keys: 'upright' }, tweaks: { drums: 2 } },
    place: { chapter: 0, pieceBar: 8, section: 'chorus' },
    desk: { tempo: 1.06, trims: { lead: 3 }, paused: ['drums'] },
    frozen: { key: '{}', chapters: { 0: await freeze(compose(FAMILIES.motown!, 41)) }, scenes: [[0, 'motorway'], [1, 'lake']], wander: 0.3, instruments: { hook: 'voice', bass: 'electric' } },
  };
  // (Whatever the major mode is called here.)
  piece.steering.mode = compose(FAMILIES.motown!, 41).sketch.scale.mode;
});
const bad = (change: (p: Record<string, unknown> & { frozen: any }) => void): (() => SavedPiece) => {
  const p = JSON.parse(toFile(piece));
  change(p);
  return () => fromFile(JSON.stringify(p));
};

describe('a saved piece as a file', () => {
  it('comes back as it went', () => {
    expect(fromFile(toFile(piece))).toEqual(JSON.parse(JSON.stringify(piece)));
  });
  it('says why it can’t be opened', () => {
    expect(() => fromFile('hello')).toThrow(/isn’t a Kumobeat piece/);
    expect(() => fromFile('null')).toThrow(/isn’t a Kumobeat piece/);
    expect(() => fromFile('[]')).toThrow(/isn’t a Kumobeat piece/);
    expect(bad((p) => (p.version = SAVED_VERSION + 1))).toThrow(/newer Kumobeat/);
    expect(bad((p) => delete p.version)).toThrow(/no version/);
    expect(bad((p) => (p.familyId = 'skiffle'))).toThrow(/style isn’t in this/);
    expect(bad((p) => (p.familyId = 'constructor'))).toThrow(/style isn’t in this/);
    expect(bad((p) => (p.seed = 'x'))).toThrow(/no seed/);
    expect(bad((p) => delete p.steering)).toThrow(SavedError);
  });
  it.each<[string, (c: any) => void]>([
    ['a note missing', (c) => (c.bars[3][0] = null)],
    ['a note not a number', (c) => (c.bars[3][0][2] = 'C')],
    ['a role that isn’t', (c) => (c.bars[3][0][4] = 99)],
    ['a voice that isn’t', (c) => (c.bars[3][0][5] = 9999)],
    ['a bar missing', (c) => c.bars.pop()],
    ['sections that don’t fit', (c) => (c.sketch.sections[1].bars += 1)],
    ['no sections', (c) => (c.sketch.sections = [])],
    ['no chords', (c) => (c.sketch.progression = { chords: [], barsPerChord: 1 })],
    ['a mode that isn’t', (c) => (c.sketch.scale.mode = 'toString')],
    ['a tempo that isn’t', (c) => (c.sketch.bpm = 0)],
    ['no tune', (c) => delete c.motif],
    ['an intent that isn’t', (c) => (c.intent = [null])],
    ['another style’s notes', (c) => (c.sketch.familyId = 'ska')],
  ])('damaged notes are refused: %s', (_, change) => {
    expect(bad((p) => change(p.frozen.chapters[0]))).toThrow(/damaged/);
  });
  it('settings that aren’t are put right, and what isn’t known is dropped', () => {
    const p = bad((x) => {
      x.steering = { energy: 99, mood: 'x', variation: -1, hook: 'x'.repeat(500), tune: [90, 20], mode: '__proto__', evil: 1 };
      x.desk = { tempo: 40, trims: { lead: 999, evil: 1 }, paused: ['x'] };
      x.name = '   ';
      x.place = { chapter: -1 };
    })();
    expect(p.steering).toEqual({ energy: 0.5, mood: 0.5, variation: 0.7 });
    expect(p.desk).toEqual({ tempo: 1, trims: {}, paused: [] });
    expect(p.name).toBe('Motown #41');
    expect(p.place).toBeUndefined();
  });
  it('a recipe alone (kept before notes were) opens too', () => {
    expect(bad((p) => delete p.frozen)().frozen).toBeUndefined();
  });
  it('has a safe file name', () => {
    expect(fileName({ ...piece, name: '../../Café: "Night" <bus>' })).toBe('cafe-night-bus.kumobeat');
    expect(fileName({ ...piece, name: '★' })).toBe('piece.kumobeat');
  });
  it('checks its own reading again', () => {
    expect(checkSaved(fromFile(toFile(piece)))).toEqual(fromFile(toFile(piece)));
  });
});

describe('a piece that starts straight in (26 Nov)', () => {
  it('is saved and opened again, its intro of no bars and all', async () => {
    const id = 'motown';
    const seed = Array.from({ length: 60 }, (_, i) => i + 1).find((x) => compose(FAMILIES[id]!, x).sketch.sections[0]!.bars === 0)!;
    expect(seed).toBeDefined();
    const c = compose(FAMILIES[id]!, seed);
    const cold: SavedPiece = { ...piece, familyId: id, seed, frozen: { ...piece.frozen!, chapters: { 0: await freeze(c) } } };
    const back = fromFile(toFile(cold));
    expect(back.frozen!.chapters[0]!.sketch.sections[0]!.bars).toBe(0);
    // (Any other section of no bars is still damage.)
    const broken = JSON.parse(toFile(cold));
    broken.frozen.chapters[0].sketch.sections[1].bars = 0;
    expect(() => fromFile(JSON.stringify(broken))).toThrow(SavedError);
  });
});

describe('a piece whose hook was written first (26 Nov)', () => {
  it('is saved and opened again with its line and the chords found for it', async () => {
    const id = 'motown';
    const seed = Array.from({ length: 60 }, (_, i) => i + 1).find((x) => compose(FAMILIES[id]!, x).sketch.hookFirst)!;
    const c = compose(FAMILIES[id]!, seed);
    const kept: SavedPiece = { ...piece, familyId: id, seed, frozen: { ...piece.frozen!, chapters: { 0: await freeze(c) } } };
    const back = fromFile(toFile(kept)).frozen!.chapters[0]!;
    expect(back.sketch.hookLine).toEqual(c.sketch.hookLine);
    expect(back.sketch.progression.chords.map((x) => x.symbol)).toEqual(c.sketch.progression.chords.map((x) => x.symbol));
  });
});
