// Scenery: a piece as a journey. Most of the time it is on the motorway (its own groove, a mindless drive, which is
// good for a while); every so often it takes a detour that changes the feel: a meandering backroad, up into the
// hills, past a still lake, by a castle. Then it comes back to the motorway. The author's picture (19 Nov): "what you
// sort of want is a change of scenery every now and then... then occasionally you want to get back to the motorway
// and get lost in the mindless drive again."
//
// A scene is a chapter of the piece. It changes the colour (mood, harmony), the timing a little (tempo) and,
// sometimes, the basic pattern itself (half-time, broken, near silent drums), keeping the piece's own sound and hook.

import type { Rng } from '../core/rng.ts';
import { makeRng } from '../core/rng.ts';
import { PPQ } from '../core/time.ts';
import type { NoteEvent } from './types.ts';

export type Scene = 'motorway' | 'backroad' | 'hills' | 'lake' | 'castle';

export const SCENE_ORDER: Scene[] = ['motorway', 'backroad', 'hills', 'lake', 'castle'];
export const DETOURS: Scene[] = ['backroad', 'hills', 'lake', 'castle'];

export interface SceneInfo {
  name: string;
  /** What it does, in words, for the button and the line under the timeline. */
  words: string;
  /** Tempo, as a share of the piece's own. */
  tempo: number;
  /** Added to the piece's energy and density. */
  energy: number;
  density: number;
  /** Added to the mood (dark 0 – bright 1), which picks the mode. */
  mood: number;
  /** Semitones up. */
  lift: number;
  /** What happens to the drum pattern. */
  drums: 'own' | 'half' | 'broken' | 'light' | 'busy';
  /** What happens to the hook. */
  hook: 'own' | 'developed' | 'sparse' | 'doubled';
  /** Another of the style's progressions. */
  otherChords?: boolean;
  /** Each chord lasts twice as long. */
  slowChords?: boolean;
  /** A soft pad under everything. */
  pad?: boolean;
  /** For the timeline. */
  colour: string;
}

export const SCENES: Record<Scene, SceneInfo> = {
  motorway: {
    name: 'Motorway', words: 'back on the motorway, the piece’s own groove',
    tempo: 1, energy: 0, density: 0, mood: 0, lift: 0, drums: 'own', hook: 'own', colour: '#868e96',
  },
  backroad: {
    name: 'Backroad', words: 'a backroad, with other chords, a broken beat and the tune wandering',
    tempo: 0.97, energy: -0.05, density: -0.15, mood: 0, lift: 0, drums: 'broken', hook: 'developed', otherChords: true, colour: '#b08968',
  },
  hills: {
    name: 'Hills', words: 'into the hills, up a key, busier and climbing',
    tempo: 1.03, energy: 0.2, density: 0.2, mood: 0.1, lift: 2, drums: 'busy', hook: 'own', colour: '#40c057',
  },
  lake: {
    name: 'Lake', words: 'by a lake, still, open and brighter, the drums down to a whisper',
    tempo: 0.95, energy: -0.3, density: -0.35, mood: 0.25, lift: 0, drums: 'light', hook: 'sparse', slowChords: true, pad: true, colour: '#339af0',
  },
  castle: {
    name: 'Castle', words: 'a castle, darker and grander, with a half-time stomp',
    tempo: 1, energy: 0.1, density: 0, mood: -0.25, lift: 0, drums: 'half', hook: 'doubled', otherChords: true, colour: '#7048e8',
  },
};

/**
 * The scene of the next chapter, when nobody has asked for one. `wander` 0–1 is how restless the journey is: at 0
 * it stays on the motorway, at 1 it is mostly detours. After a detour it usually comes back to the motorway.
 */
export function nextScene(seed: number, chapter: number, previous: Scene, wander: number): Scene {
  if (chapter === 0) return 'motorway';
  const rng = makeRng(seed, `scene/${chapter}`);
  const w = Math.max(0, Math.min(1, wander));
  if (previous !== 'motorway') return rng.chance(0.85 - 0.45 * w) ? 'motorway' : detourFrom(rng, previous);
  return rng.chance(0.85 * w) ? detourFrom(rng, previous) : 'motorway';
}

/** A detour unlike the scene you're in. */
export function detourFrom(rng: Rng | (() => number), current: Scene): Scene {
  const options = DETOURS.filter((s) => s !== current);
  const r = typeof rng === 'function' ? rng() : rng.next();
  return options[Math.floor(r * options.length)]!;
}

/** For "this feels off": a detour with a contrasting colour, away from the one you're in. */
export function contrastWith(current: Scene, r: number): Scene {
  const contrast: Record<Scene, Scene[]> = {
    motorway: ['lake', 'castle', 'backroad'],
    backroad: ['lake', 'hills'],
    hills: ['lake', 'backroad'],
    lake: ['castle', 'hills', 'motorway'],
    castle: ['lake', 'motorway'],
  };
  const options = contrast[current];
  return options[Math.floor(r * options.length)]!;
}

const STEP = PPQ / 4;
const BAR = 4 * PPQ;

/** How many bars a change of scenery takes to slide in (and out again). */
export const SLIDE_BARS = 4;

/**
 * A bar's events as the scene plays them, sliding from the scene before over the first bars of the chapter (from
 * `start`): hit by hit, a hit only the new scene plays comes in with rising probability, one only the old scene plays
 * drops out, and a hit both play changes its strength gradually. So a pattern changes like a drummer easing into a
 * new feel, not at a stroke.
 */
export function playScene(events: NoteEvent[], scene: Scene | undefined, bar: number, seed: number, slide?: { from?: Scene; start: number }): NoteEvent[] {
  const to = sceneEvents(events, scene, bar, seed);
  if (!slide?.from || slide.from === (scene ?? 'motorway') || bar < slide.start) return to;
  const k = (bar - slide.start + 1) / SLIDE_BARS;
  if (k >= 1) return to;
  const from = sceneEvents(events, slide.from, bar, seed);
  const key = (e: NoteEvent) => `${e.tick}/${e.role}/${e.voice ?? ''}/${e.pitch}`;
  const before = new Map(from.map((e) => [key(e), e]));
  const after = new Set(to.map(key));
  const rng = makeRng(seed, `scene/slide/${bar}`);
  const out: NoteEvent[] = [];
  for (const e of to) {
    const old = before.get(key(e));
    if (old) out.push({ ...e, velocity: old.velocity + (e.velocity - old.velocity) * k });
    else if (rng.chance(k)) out.push(e);
  }
  for (const e of from) if (!after.has(key(e)) && rng.chance(1 - k)) out.push(e);
  return out.sort((a, b) => a.tick - b.tick);
}
const isKick = (e: NoteEvent) => e.voice === 'kick';
// The backbeat: claps and snares, and bossa's side stick.
const isBackbeat = (e: NoteEvent) => e.voice === 'clap' || e.voice === 'snare' || (e.voice === 'perc' && e.pitch === 37);
const stepOf = (e: NoteEvent, bar: number) => Math.round((e.tick - bar * BAR) / STEP);

/**
 * A bar's events as the scene plays them: the drum pattern reshaped and the hook thinned or doubled. Pure: the
 * same bar always comes out the same.
 */
function sceneEvents(events: NoteEvent[], scene: Scene | undefined, bar: number, seed: number): NoteEvent[] {
  if (!scene || scene === 'motorway') return events;
  const info = SCENES[scene];
  const rng = makeRng(seed, `scene/${scene}/${bar}`);
  let out = events;
  const drums = out.filter((e) => e.role === 'drums');
  const rest = out.filter((e) => e.role !== 'drums');
  let reshaped = drums;
  const strongest = (list: NoteEvent[]) => list.reduce((a, b) => (b.velocity > a.velocity ? b : a));
  switch (info.drums) {
    case 'half': {
      // Half time: the backbeat moves from 2 and 4 to 3, and the kick keeps only the one and its syncopations.
      const back = drums.filter(isBackbeat);
      const kicks = drums.filter(isKick);
      const keptKicks = kicks.filter((e) => {
        const s = stepOf(e, bar);
        return s === 0 || (s % 4 !== 0 && s !== 8);
      });
      if (!keptKicks.some((e) => stepOf(e, bar) > 8) && kicks.length) keptKicks.push({ ...kicks[0]!, tick: bar * BAR + 10 * STEP, velocity: kicks[0]!.velocity * 0.85 });
      const backbeat = back.length ? [{ ...strongest(back), tick: bar * BAR + 8 * STEP }] : [];
      reshaped = [...drums.filter((e) => !isKick(e) && !isBackbeat(e)), ...keptKicks, ...backbeat];
      break;
    }
    case 'broken': {
      // A broken beat: kicks on the quarters after the one move to the off-beat before or after; some ghost snares.
      reshaped = drums.map((e) => {
        if (!isKick(e)) return e;
        const s = stepOf(e, bar);
        if (s === 0 || s % 4 !== 0) return e;
        const to = s === 8 ? 10 : s - 2 < 0 ? s : s + (rng.chance(0.5) ? 2 : -2);
        return { ...e, tick: bar * BAR + to * STEP, velocity: e.velocity * 0.9 };
      });
      const back = drums.filter(isBackbeat);
      if (back.length && rng.chance(0.6)) {
        const ghost = strongest(back);
        reshaped.push({ ...ghost, tick: bar * BAR + (rng.chance(0.5) ? 7 : 15) * STEP, velocity: ghost.velocity * 0.4 });
      }
      break;
    }
    case 'light': {
      // Down to a whisper: no backbeat, a kick only on the first beat of every other bar, everything else soft.
      reshaped = drums
        .filter((e) => !isBackbeat(e) && e.voice !== 'crash')
        .filter((e) => !isKick(e) || (stepOf(e, bar) === 0 && bar % 2 === 0))
        .map((e) => (isKick(e) ? { ...e, velocity: e.velocity * 0.7 } : { ...e, velocity: e.velocity * 0.6 }));
      break;
    }
    case 'busy': {
      // Busier: ghost 16ths on the hats where there are none, and a pickup kick into some bars.
      const hats = drums.filter((e) => e.voice === 'hat');
      const taken = new Set(hats.map((e) => stepOf(e, bar)));
      const extra: NoteEvent[] = [];
      if (hats.length) {
        for (let s = 1; s < 16; s += 2) {
          if (!taken.has(s) && rng.chance(0.55)) extra.push({ ...hats[0]!, tick: bar * BAR + s * STEP, length: STEP / 2, velocity: 0.3 + 0.1 * rng.next() });
        }
      }
      const kicks = drums.filter(isKick);
      if (kicks.length && rng.chance(0.4) && !kicks.some((e) => stepOf(e, bar) === 14)) extra.push({ ...kicks[0]!, tick: bar * BAR + 14 * STEP, velocity: kicks[0]!.velocity * 0.7 });
      reshaped = [...drums, ...extra];
      break;
    }
    default:
      break;
  }
  let music = rest;
  if (info.hook === 'sparse') {
    // The tune rests every other pair of bars, and plays softly when it comes.
    music = music.filter((e) => e.role !== 'hook' || Math.floor(bar / 2) % 2 === 0).map((e) => (e.role === 'hook' ? { ...e, velocity: e.velocity * 0.85 } : e));
  } else if (info.hook === 'doubled') {
    // The tune doubled an octave below: weightier, grander. A doubled note that would sit a semitone under a chord
    // or bass note sounding with it is left out (an octave down can turn a seventh into a rub).
    const hook = music.filter((e) => e.role === 'hook');
    const rubs = (p: number, e: NoteEvent) =>
      music.some((x) => x.role !== 'hook' && x.tick < e.tick + e.length && e.tick < x.tick + x.length && Math.abs(x.pitch - p) % 12 === 1);
    const doubled = hook.map((e) => ({ ...e, pitch: e.pitch - 12, velocity: e.velocity * 0.7 })).filter((e) => !rubs(e.pitch, e));
    music = [...music, ...doubled];
  }
  out = [...reshaped, ...music];
  return out.sort((a, b) => a.tick - b.tick);
}
