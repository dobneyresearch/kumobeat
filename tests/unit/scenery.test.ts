// Scenery: a piece as a journey, the motorway with detours that change its colour, timing and pattern.

import { describe, expect, it, test } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { DETOURS, SCENE_ORDER, SCENES, contrastWith, nextScene, type Scene } from '../../src/compose/scenery.ts';
import { PPQ } from '../../src/core/time.ts';
import { chapterOf, pieceBarOf, type Segment } from '../../src/engine/live.ts';
import { FAMILIES } from '../../src/families/index.ts';
import { describeRound } from '../../src/ui/rounds.ts';
import { fullHook } from '../../src/compose/players.ts';

const BAR = 4 * PPQ;
const STEP = PPQ / 4;
const house = FAMILIES['euro-house']!;
const at = (scene: Scene, seed = 3, family = house) => compose(family, seed, { chapter: 1, evolve: 0.5, scene });

/** Drum hits of a voice on a step, over the full-hook bars of a piece. */
function hits(scene: Scene, voice: (v?: string) => boolean, step?: number, family = house) {
  const c = at(scene, 3, family);
  const start = c.sketch.sections[1]!.startBar;
  let n = 0;
  for (let b = start; b < c.sketch.totalBars; b++) {
    for (const e of c.bar(b)) if (e.role === 'drums' && voice(e.voice) && (step === undefined || Math.round((e.tick - b * BAR) / STEP) === step)) n++;
  }
  return n / (c.sketch.totalBars - start);
}

describe('scenery', () => {
  it('a detour is a short stretch through the hook, at the piece’s own tempo', () => {
    const motorway = compose(house, 3, { chapter: 1, evolve: 0.5 });
    for (const scene of DETOURS) {
      const c = at(scene);
      const afterIntro = c.sketch.totalBars - c.sketch.sections[0]!.bars;
      expect(afterIntro, scene).toBeGreaterThanOrEqual(16);
      expect(afterIntro, scene).toBeLessThanOrEqual(32);
      expect(c.sketch.scene).toBe(scene);
      expect(c.sketch.sections.slice(1).some(fullHook), scene).toBe(true);
      expect(c.sketch.bpm, scene).toBe(motorway.sketch.bpm);
    }
    expect(motorway.sketch.scene).toBeUndefined();
  });

  it('each detour changes the colour its own way', () => {
    const own = compose(house, 3, { chapter: 1, evolve: 0 });
    // (No lift in key in the hills any more: the cheap key change was banned, 20 Nov.)
    expect(at('hills').sketch.scale.tonic).toBe(own.sketch.scale.tonic);
    expect(at('lake').sketch.progression.barsPerChord).toBeGreaterThan(own.sketch.progression.barsPerChord);
    expect(at('backroad').sketch.motifVariant).toBe(1);
    // The lake is brighter and the castle darker, in the sound; never in the key.
    const mood = (c: typeof own) => c.intent.at((c.sketch.totalBars - 1) * 4 * PPQ, 'mood');
    expect(mood(at('lake', 3))).toBeGreaterThan(mood(own));
    expect(mood(at('castle', 3))).toBeLessThan(mood(own));
  });

  it('reshapes the pattern: half time at the castle, a whisper at the lake, busier in the hills', () => {
    const backbeat = (v?: string) => v === 'clap' || v === 'snare';
    expect(hits('motorway', backbeat, 4)).toBeGreaterThan(0.5);
    expect(hits('castle', backbeat, 4)).toBe(0);
    expect(hits('castle', backbeat, 8)).toBeGreaterThan(0.5);
    expect(hits('lake', backbeat)).toBe(0);
    expect(hits('lake', (v) => v === 'kick')).toBeLessThanOrEqual(0.5);
    expect(hits('hills', (v) => v === 'hat')).toBeGreaterThan(hits('motorway', (v) => v === 'hat'));
    expect(hits('backroad', (v) => v === 'kick', 4)).toBeLessThan(hits('motorway', (v) => v === 'kick', 4));
  });

  it('the lake softens the tune and lays a pad under it; the castle doubles the tune an octave down', () => {
    const notes = (scene: Scene, role: string) => {
      const c = at(scene);
      return c.all().filter((e) => e.role === role).length / c.sketch.totalBars;
    };
    const loud = (scene: Scene) => {
      const h = at(scene).all().filter((e) => e.role === 'hook');
      return h.reduce((t, e) => t + e.velocity, 0) / h.length;
    };
    expect(loud('lake')).toBeLessThan(loud('motorway'));
    expect(notes('lake', 'hook')).toBeGreaterThan(notes('motorway', 'hook') * 0.7);
    expect(notes('lake', 'texture')).toBeGreaterThan(0);
    expect(notes('castle', 'hook')).toBeGreaterThan(notes('motorway', 'hook') * 0.9);
  });

  it('the lake lays a pad under the mellow styles too, which have none otherwise', () => {
    // (Lo-fi: bossa nova now has a soft bed under everything.)
    const bossa = FAMILIES['lo-fi']!;
    const pads = (scene: Scene) => compose(bossa, 3, { chapter: 1, evolve: 0.5, scene }).all().filter((e) => e.role === 'texture' && e.voice === 'pad').length;
    expect(pads('lake')).toBeGreaterThan(0);
    expect(pads('motorway')).toBe(0);
  });

  it('wanders as much as it is told: at 0 it stays on the motorway, at 1 it is mostly detours, and comes back', () => {
    const journey = (wander: number, seed: number) => {
      const scenes: Scene[] = ['motorway'];
      for (let k = 1; k <= 80; k++) scenes.push(nextScene(seed, k, scenes[k - 1]!, wander));
      return scenes;
    };
    for (let seed = 1; seed <= 5; seed++) {
      expect(journey(0, seed).every((s) => s === 'motorway')).toBe(true);
      const restless = journey(1, seed);
      const detours = restless.filter((s) => s !== 'motorway').length;
      expect(detours).toBeGreaterThan(15);
      // It always comes back to the motorway now and then.
      expect(restless.slice(1).filter((s) => s === 'motorway').length).toBeGreaterThan(5);
      // Every kind of scenery turns up.
      // (The quarry only when asked for.)
      expect(new Set(restless).size).toBe(SCENE_ORDER.length - 1);
    }
  });

  it('“this feels off” goes somewhere of another colour', () => {
    for (const scene of Object.keys(SCENES) as Scene[]) for (const r of [0, 0.5, 0.99]) expect(contrastWith(scene, r)).not.toBe(scene);
  });

  it('the live player follows a journey into its detours and back', () => {
    const c = compose(house, 1);
    const seg = {
      fromBar: 0, pieceBarAtStart: 0, chapterAtStart: 0, chapters: new Map(), composition: c,
      piece: { family: house, seed: 1 }, steering: { energy: null, mood: 0.35, variation: 0.7 },
      journey: { wander: 0, scenes: new Map<number, Scene>([[1, 'lake']]) },
    } as unknown as Segment;
    expect(chapterOf(seg, 1).sketch.scene).toBe('lake');
    expect(chapterOf(seg, 2).sketch.scene).toBeUndefined();
    const far = pieceBarOf(seg, 200);
    expect(far.chapter).toBeGreaterThan(2);
  });

  it('says where it has gone, and when it is back', () => {
    const own = compose(house, 3, { chapter: 1, evolve: 0.5 }).sketch;
    expect(describeRound(own, at('lake').sketch)).toMatch(/^A change of scenery: by a lake/);
    expect(describeRound(at('lake').sketch, own)).toMatch(/^Back on the motorway/);
  });

  // Every scene in every style keeps the harmony guards: no rubs against the bass, and under one a bar (or no more
  // than the motorway has: a detour is mostly its payoff, where the hook is busiest).
  const rubRate = (id: string, scene: Scene) => {
    let bars = 0;
    let all = 0;
    let againstBass = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const c = compose(FAMILIES[id]!, seed, { chapter: 1, evolve: 0.5, scene });
      bars += c.sketch.totalBars;
      const ev = c.all().filter((e) => e.role !== 'drums');
      for (const a of ev) {
        for (const b of ev) {
          if (a === b || b.pitch <= a.pitch) continue;
          const overlap = Math.min(a.tick + a.length, b.tick + b.length) - Math.max(a.tick, b.tick);
          if (overlap < STEP || (b.pitch - a.pitch) % 12 !== 1) continue;
          all++;
          if (a.role === 'bass') againstBass++;
        }
      }
    }
    return { perBar: all / bars, againstBass };
  };
  for (const id of Object.keys(FAMILIES)) {
    test(`${id}: every detour keeps the harmony clean`, () => {
      const motorway = rubRate(id, 'motorway').perBar;
      for (const scene of DETOURS) {
        const r = rubRate(id, scene);
        expect(r.againstBass, scene).toBe(0);
        expect(r.perBar, scene).toBeLessThan(Math.max(1, 1.25 * motorway));
      }
    });
  }
});

describe('sliding between scenes', () => {
  it('a detour eases in: the old pattern fades hit by hit over four bars, and energy ramps', () => {
    const c = compose(house, 3, { chapter: 1, evolve: 0.5, scene: 'castle', from: 'motorway' });
    const start = c.sketch.sections[1]!.startBar;
    const onTwoAndFour = (b: number) => c.bar(b).filter((e) => (e.voice === 'clap' || e.voice === 'snare') && [4, 12].includes(Math.round((e.tick - b * BAR) / STEP))).length;
    const early = onTwoAndFour(start) + onTwoAndFour(start + 1);
    const late = onTwoAndFour(start + 4) + onTwoAndFour(start + 5);
    expect(early).toBeGreaterThan(0);
    expect(late).toBe(0);
    const lake = compose(house, 3, { chapter: 1, evolve: 0.5, scene: 'lake', from: 'motorway' });
    const ls = lake.sketch.sections[1]!.startBar * BAR;
    const e = (t: number) => lake.intent.at(t, 'energy');
    expect(e(ls)).toBeGreaterThan(e(ls + 4 * BAR) + 0.1);
  });

  it('coming back to the motorway eases out of the detour the same way', () => {
    const c = compose(house, 3, { chapter: 2, evolve: 0.5, from: 'castle' });
    const start = c.sketch.sections[1]!.startBar;
    const onThree = (b: number) => c.bar(b).filter((e) => (e.voice === 'clap' || e.voice === 'snare') && Math.round((e.tick - b * BAR) / STEP) === 8).length;
    expect(onThree(start) + onThree(start + 1)).toBeGreaterThan(0);
    expect(onThree(start + 5)).toBe(0);
  });
});

describe('blending keys', () => {
  it('a new piece takes the key of its style that shares the most notes with the one playing', async () => {
    const { blendTonic } = await import('../../src/compose/plan.ts');
    const { Scale } = await import('../../src/theory/scales.ts');
    let close = 0;
    let total = 0;
    for (const a of Object.values(FAMILIES)) {
      const from = compose(a, 1).sketch.scale;
      const notes = new Set(from.steps.map((s) => (from.tonic + s) % 12));
      for (const b of Object.values(FAMILIES)) {
        const tonic = blendTonic(b, b.intent.mood ?? 0.5, from);
        const to = compose(b, 2, { tonic }).sketch.scale;
        expect(to.tonic).toBe(tonic);
        const shared = to.steps.filter((s) => notes.has((to.tonic + s) % 12)).length;
        total++;
        if (shared >= 6) close++;
      }
    }
    expect(close / total).toBeGreaterThan(0.9);
    expect(new Scale(0, 'ionian').steps.length).toBe(7);
  });

  it('every style plays in range in any key it may be given', () => {
    for (const f of Object.values(FAMILIES)) {
      for (let tonic = 0; tonic < 12; tonic++) {
        const ev = compose(f, 1, { tonic }).all();
        for (const e of ev) {
          if (e.role === 'bass') expect(e.pitch, `${f.id} in ${tonic}`).toBeLessThanOrEqual(52);
          if (e.role === 'hook') expect(e.pitch, `${f.id} in ${tonic}`).toBeGreaterThanOrEqual(55);
          if (e.role === 'hook') expect(e.pitch, `${f.id} in ${tonic}`).toBeLessThanOrEqual(88);
        }
      }
    }
  });
});

describe('the same car: the theme carries through', () => {
  it('every scene carries the theme: the same rhythm, and a contour that moves the same way', () => {
    const shape = (ps: number[]) => ps.slice(1).map((p, i) => Math.sign(p - ps[i]!));
    const kept: number[] = [];
    // (Over three pieces a style, 23 Nov: one piece's carried tune sits near the line by chance, and with the hooks'
    // many rhythms which one crosses it moved with every change.)
    for (const f of Object.values(FAMILIES)) {
      for (const seed of [3, 5, 7]) {
        const own = compose(f, seed).motif.a;
        for (const scene of ['motorway', 'backroad', 'hills', 'lake', 'castle'] as const) {
          const c = compose(f, seed, { chapter: 1, evolve: 0.5, scene });
          expect(c.motif.a.map((n) => n.step), `${f.id} ${scene}`).toEqual(own.map((n) => n.step));
          const a = shape(own.map((n) => n.pitch));
          const b = shape(c.motif.a.map((n) => n.pitch));
          kept.push(a.filter((d, i) => d === b[i]).length / a.length);
        }
      }
    }
    // Hardly ever less than half the steps the same way; on average more than four in five.
    // (3%: a hook's last step now moves into its catch, not on a repeated note, and a carried theme may step the other way, 30 Nov.)
    expect(kept.filter((x) => x < 0.5).length / kept.length).toBeLessThanOrEqual(0.03);
    expect(kept.reduce((x, y) => x + y, 0) / kept.length).toBeGreaterThan(0.85);
  });
});

describe('changing scenery without a jolt', () => {
  it('in every style, the bars either side of a change of scenery have no rubs (the turnaround included)', async () => {
    const { bridgeInto } = await import('../../src/compose/bridge.ts');
    const { chordAt } = await import('../../src/compose/plan.ts');
    for (const f of Object.values(FAMILIES)) {
      let rubs = 0;
      for (let seed = 1; seed <= 4; seed++) {
        for (const scene of DETOURS) {
          const a = compose(f, seed, { chapter: 1, evolve: 0.5 });
          const b = compose(f, seed, { chapter: 2, evolve: 0.5, scene, from: 'motorway' });
          const outro = a.sketch.sections.at(-1)!;
          const last = a.sketch.totalBars - (outro.template === 'outro' ? outro.bars : 0) - 1;
          const start = b.sketch.sections[1]!.startBar;
          const ev = [
            ...bridgeInto(a.bar(last), last, chordAt(a.sketch, last), chordAt(b.sketch, start), f).map((e) => ({ ...e, tick: e.tick - last * BAR })),
            ...[0, 1, 2].flatMap((k) => b.bar(start + k).map((e) => ({ ...e, tick: e.tick - start * BAR + (k + 1) * BAR }))),
          ].filter((e) => e.role !== 'drums');
          for (const x of ev) {
            for (const y of ev) {
              if (x === y || y.pitch <= x.pitch) continue;
              const overlap = Math.min(x.tick + x.length, y.tick + y.length) - Math.max(x.tick, y.tick);
              if (overlap >= STEP && (y.pitch - x.pitch) % 12 === 1) rubs++;
            }
          }
        }
      }
      // (0.2: French chanson's guitar holds single notes under a hook written first, 30 Nov; most styles none. 0.25 for it since its middle
      // went, 19 Dec: other bars meet at the change, 15 of 64 with the guitar a semitone from the tune, none from the accordion added.)
      expect(rubs / (4 * 4 * 4), f.id).toBeLessThan(f.id === 'french-chanson' ? 0.25 : 0.2);
    }
  });

  it('into the hills (up a key) the theme moves as a whole: no leap it didn’t have', () => {
    for (const f of Object.values(FAMILIES)) {
      for (let seed = 1; seed <= 8; seed++) {
        const leap = (ps: number[]) => Math.max(...ps.slice(1).map((p, i) => Math.abs(p - ps[i]!)));
        const own = compose(f, seed).motif.segments.flat().map((n) => n.pitch);
        const hills = compose(f, seed, { chapter: 1, evolve: 0, scene: 'hills', from: 'motorway' }).motif.segments.flat().map((n) => n.pitch);
        // The author heard a note jump out of the octave: nothing leaps an octave or more unless the theme did.
        expect(leap(hills) < 12 || leap(hills) <= leap(own), `${f.id} ${seed}: ${leap(own)} → ${leap(hills)}`).toBe(true);
      }
    }
  });

  it('keeps the piece’s tempo in every scene', () => {
    for (const scene of DETOURS) expect(at(scene).sketch.bpm, scene).toBe(compose(house, 3, { chapter: 1, evolve: 0.5 }).sketch.bpm);
  });
});

describe('the elements: air and earth', () => {
  const house = FAMILIES['euro-house']!;
  const at = (c: ReturnType<typeof compose>, dim: 'space' | 'grit') => c.intent.at((c.sketch.sections[1]!.startBar + 10) * BAR, dim);

  it('the clouds open the space and the quarry adds grit and closes it in, sliding there', () => {
    const road = compose(house, 2, { chapter: 1 });
    const clouds = compose(house, 2, { chapter: 1, scene: 'clouds', from: 'motorway' });
    const quarry = compose(house, 2, { chapter: 1, scene: 'quarry', from: 'motorway' });
    expect(at(clouds, 'space')).toBeGreaterThan(at(road, 'space') + 0.3);
    // (Gentler since 20 Nov: it overdrove.)
    expect(at(quarry, 'grit')).toBeGreaterThan(at(road, 'grit') + 0.2);
    expect(at(quarry, 'space')).toBeLessThan(at(road, 'space'));
    // Sliding: the clouds' space grows over the first bars rather than jumping.
    const start = clouds.sketch.sections[1]!.startBar * BAR;
    expect(clouds.intent.at(start, 'space')).toBeLessThan(clouds.intent.at(start + 8 * BAR, 'space'));
  });

  it('the clouds have a pad and a light beat; the quarry keeps the drums', () => {
    expect(SCENES.clouds.pad).toBe(true);
    const quarry = compose(house, 2, { chapter: 1, scene: 'quarry', from: 'motorway' });
    const kicks = quarry.all().filter((e) => e.voice === 'kick').length;
    expect(kicks).toBeGreaterThan(quarry.sketch.totalBars * 2);
  });
});
