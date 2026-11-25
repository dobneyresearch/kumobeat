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

export type Scene = 'motorway' | 'backroad' | 'hills' | 'lake' | 'castle' | 'clouds' | 'quarry' | 'forge';

export const SCENE_ORDER: Scene[] = ['motorway', 'backroad', 'hills', 'lake', 'castle', 'clouds', 'quarry', 'forge'];
export const DETOURS: Scene[] = ['backroad', 'hills', 'lake', 'castle', 'clouds', 'quarry', 'forge'];
/** The detours the journey takes by itself: the quarry only when asked for (it jarred as the music wandered, 20 Nov). */
export const WANDERS: Scene[] = DETOURS.filter((s) => s !== 'quarry');

export interface SceneInfo {
  name: string;
  /** What it does, in words, for the button and the line under the timeline. */
  words: string;
  /**
   * Tempo, as a share of the piece's own. All 1 since 19 Nov: within a piece the tempo holds ("the switch from 117
   * BPM motorway to 112 BPM lake is strangely disconcerting"); tempo changes between pieces and styles.
   */
  tempo: number;
  /** Added to the piece's energy and density. */
  energy: number;
  density: number;
  /** Added to the mood (dark 0 – bright 1): the sound's brightness, never the key (24 Nov). */
  mood: number;
  /**
   * Where the place sits in the rest of the colour space: added to the piece's richness (stripped ↔ rich) and warmth,
   * and the feel of the pattern (0 straight, 0.5 broken, 1 half time).
   */
  richness: number;
  feel: number;
  warmth: number;
  /** The elements: added to the space (air: wide, long echoes) and the grit (earth: driven, crunchy). */
  space: number;
  grit: number;
  /** How many bars it takes to get there (or back): gentle places are slip roads, dramatic ones quick. */
  slide: number;
  /** What else happens to the drums: down to a whisper, or busier. (Broken and half time are the feel.) */
  drums: 'own' | 'light' | 'busy';
  /** What happens to the hook. */
  hook: 'own' | 'developed' | 'soft' | 'doubled';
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
    tempo: 1, energy: 0, density: 0, mood: 0, richness: 0, feel: 0, warmth: 0, space: 0, grit: 0, slide: 4, drums: 'own', hook: 'own', colour: '#868e96',
  },
  backroad: {
    name: 'Backroad', words: 'a backroad, with other chords, a broken beat and the tune taking a new turn',
    tempo: 1, energy: -0.05, density: -0.15, mood: 0, richness: 0.15, feel: 0.5, warmth: 0.1, space: 0, grit: 0.04, slide: 6, drums: 'own', hook: 'developed', otherChords: true, colour: '#b08968',
  },
  hills: {
    name: 'Hills', words: 'into the hills, busier and climbing',
    tempo: 1, energy: 0.2, density: 0.2, mood: 0.1, richness: 0.1, feel: 0, warmth: -0.1, space: 0.05, grit: 0, slide: 4, drums: 'busy', hook: 'own', colour: '#40c057',
  },
  lake: {
    name: 'Lake', words: 'by a lake, still, open and brighter, the drums down to a whisper, the tune softer',
    tempo: 1, energy: -0.3, density: -0.35, mood: 0.25, richness: 0.25, feel: 0, warmth: 0.25, space: 0.2, grit: 0, slide: 8, drums: 'light', hook: 'soft', slowChords: true, pad: true, colour: '#339af0',
  },
  castle: {
    // (Darker and grander without the drive, 25 Nov: "some fuzz when we seemed to be moving towards the castle".)
    name: 'Castle', words: 'a castle, darker and grander, with a half-time stomp',
    tempo: 1, energy: 0.1, density: 0, mood: -0.25, richness: 0.2, feel: 1, warmth: -0.05, space: 0.15, grit: 0.03, slide: 4, drums: 'own', hook: 'doubled', otherChords: true, colour: '#7048e8',
  },
  // The elements (19 Nov): air and earth, the two ends of the palette.
  clouds: {
    name: 'Clouds', words: 'up in the clouds: airy, wide and floating, long echoes, the beat broken and light',
    tempo: 1, energy: -0.15, density: -0.25, mood: 0.15, richness: 0.2, feel: 0.5, warmth: 0, space: 0.45, grit: -0.3, slide: 8, drums: 'light', hook: 'own', pad: true, colour: '#a5d8ff',
  },
  quarry: {
    name: 'Quarry', words: 'down in the quarry: earthy and gritty, driven and close, stripped to the riff',
    // Much gentler (20 Nov: "overdriving unpleasantly… really jars"): a little grit and closeness, slid into slowly.
    tempo: 1, energy: 0.05, density: 0.05, mood: -0.08, richness: -0.12, feel: 0, warmth: 0.15, space: -0.12, grit: 0.28, slide: 8, drums: 'own', hook: 'own', colour: '#a0785a',
  },
  // Fire, the fourth element (20 Nov): at the top of the map.
  forge: {
    // Intense, not grungy (23 Nov, the author): the heat from energy, density and busier drums, not from drive (it had
    // the quarry's grit). (No key change: banned, 20 Nov.)
    name: 'Forge', words: 'into the forge: hot and driving, the drums busier and everything pushing',
    tempo: 1, energy: 0.35, density: 0.25, mood: 0.05, richness: 0, feel: 0, warmth: 0, space: -0.05, grit: 0, slide: 4, drums: 'busy', hook: 'own', colour: '#e8590c',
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
/**
 * How welcome each scene is (1 by default). The app sets it from the listener's rejections (a scene skipped just
 * after it arrived comes round less often); compositions and tests leave it alone.
 */
let sceneWelcome: (s: Scene) => number = () => 1;
export function setSceneWelcome(f: (s: Scene) => number): void {
  sceneWelcome = f;
}

/** One of the options, by a number 0–1, each weighted by how welcome it is. */
function pickScene(options: Scene[], r: number): Scene {
  const w = options.map((s) => sceneWelcome(s));
  let x = r * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < options.length; i++) if ((x -= w[i]!) < 0) return options[i]!;
  return options[options.length - 1]!;
}

export function detourFrom(rng: Rng | (() => number), current: Scene): Scene {
  const options = WANDERS.filter((s) => s !== current);
  const r = typeof rng === 'function' ? rng() : rng.next();
  return pickScene(options, r);
}

/** For "this feels off": a detour with a contrasting colour, away from the one you're in. */
export function contrastWith(current: Scene, r: number): Scene {
  const contrast: Record<Scene, Scene[]> = {
    // (Never into the quarry unasked: it jarred, 20 Nov.)
    motorway: ['lake', 'castle', 'backroad', 'clouds'],
    backroad: ['lake', 'hills', 'clouds'],
    hills: ['lake', 'backroad', 'forge'],
    lake: ['castle', 'hills', 'motorway'],
    castle: ['lake', 'motorway', 'clouds'],
    clouds: ['castle', 'motorway', 'forge'],
    quarry: ['clouds', 'lake', 'motorway'],
    forge: ['lake', 'clouds', 'motorway'],
  };
  return pickScene(contrast[current], r);
}

const STEP = PPQ / 4;
const BAR = 4 * PPQ;

/** How many bars a change of scenery takes, between two places: the longer of the two (a lake is a slip road). */
export function slideBars(from: Scene | undefined, to: Scene | undefined): number {
  return Math.max(SCENES[from ?? 'motorway'].slide, SCENES[to ?? 'motorway'].slide);
}

/**
 * A bar's events as the scene plays them, sliding from the scene before over the first bars of the chapter (from
 * `start`): hit by hit, a hit only the new scene plays comes in with rising probability, one only the old scene plays
 * drops out, and a hit both play changes its strength gradually. So a pattern changes like a drummer easing into a
 * new feel, not at a stroke.
 */
export function playScene(events: NoteEvent[], scene: Scene | undefined, bar: number, seed: number, slide?: { from?: Scene; start: number }): NoteEvent[] {
  const to = sceneEvents(events, scene, bar, seed);
  if (!slide?.from || slide.from === (scene ?? 'motorway') || bar < slide.start) return to;
  const k = (bar - slide.start + 1) / slideBars(slide.from, scene);
  if (k >= 1) return to;
  const from = sceneEvents(events, slide.from, bar, seed);
  const out = crossfade(from, to, k, makeRng(seed, `scene/slide/${bar}`));
  return out.sort((a, b) => a.tick - b.tick);
}
const isKick = (e: NoteEvent) => e.voice === 'kick';
// The backbeat: claps and snares, and bossa's side stick.
const isBackbeat = (e: NoteEvent) => e.voice === 'clap' || e.voice === 'snare' || (e.voice === 'perc' && e.pitch === 37);
const stepOf = (e: NoteEvent, bar: number) => Math.round((e.tick - bar * BAR) / STEP);

/** Half time: the backbeat moves from 2 and 4 to 3, and the kick keeps only the one and its syncopations. */
export function halfTime(drums: NoteEvent[], bar: number): NoteEvent[] {
  const back = drums.filter(isBackbeat);
  const kicks = drums.filter(isKick);
  const keptKicks = kicks.filter((e) => {
    const s = stepOf(e, bar);
    return s === 0 || (s % 4 !== 0 && s !== 8);
  });
  if (!keptKicks.some((e) => stepOf(e, bar) > 8) && kicks.length) keptKicks.push({ ...kicks[0]!, tick: bar * BAR + 10 * STEP, velocity: kicks[0]!.velocity * 0.85 });
  const strongest = back.length ? back.reduce((a, b) => (b.velocity > a.velocity ? b : a)) : null;
  const backbeat = strongest ? [{ ...strongest, tick: bar * BAR + 8 * STEP }] : [];
  return [...drums.filter((e) => !isKick(e) && !isBackbeat(e)), ...keptKicks, ...backbeat];
}

/** A broken beat: kicks on the quarters after the one move to the off-beat before or after; a ghost snare. */
function brokenBeat(drums: NoteEvent[], bar: number, seed: number): NoteEvent[] {
  const rng = makeRng(seed, `feel/broken/${bar}`);
  const out = drums.map((e) => {
    if (!isKick(e)) return e;
    const s = stepOf(e, bar);
    if (s === 0 || s % 4 !== 0) return e;
    const to = s === 8 ? 10 : s + (rng.chance(0.5) ? 2 : -2);
    return { ...e, tick: bar * BAR + to * STEP, velocity: e.velocity * 0.9 };
  });
  const back = drums.filter(isBackbeat);
  if (back.length && rng.chance(0.6)) {
    const ghost = back.reduce((a, b) => (b.velocity > a.velocity ? b : a));
    out.push({ ...ghost, tick: bar * BAR + (rng.chance(0.5) ? 7 : 15) * STEP, velocity: ghost.velocity * 0.4 });
  }
  return out;
}

/** Hit by hit from one version of a bar to another: shared hits blend their strength, the rest come and go by chance. */
function crossfade(a: NoteEvent[], b: NoteEvent[], k: number, rng: { chance(p: number): boolean }): NoteEvent[] {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const key = (e: NoteEvent) => `${e.tick}/${e.role}/${e.voice ?? ''}/${e.pitch}`;
  const before = new Map(a.map((e) => [key(e), e]));
  const after = new Set(b.map(key));
  const out: NoteEvent[] = [];
  for (const e of b) {
    const old = before.get(key(e));
    if (old) out.push({ ...e, velocity: old.velocity + (e.velocity - old.velocity) * k });
    else if (rng.chance(k)) out.push(e);
  }
  for (const e of a) if (!after.has(key(e)) && rng.chance(1 - k)) out.push(e);
  return out;
}

/**
 * The feel of the pattern, a dimension of the colour space: 0 straight, 0.5 a broken beat, 1 half time, and every
 * point between, hit by hit. As the feel moves (a place's coordinates sliding in), the drums ease from one to the
 * next like a drummer changing feel, never at a stroke.
 */
export function playFeel(events: NoteEvent[], feel: number, bar: number, seed: number): NoteEvent[] {
  if (feel <= 0.01) return events;
  const drums = events.filter((e) => e.role === 'drums');
  const rest = events.filter((e) => e.role !== 'drums');
  const rng = makeRng(seed, `feel/${bar}`);
  const broken = brokenBeat(drums, bar, seed);
  let out = crossfade(drums, broken, Math.min(1, feel * 2), rng);
  if (feel > 0.5) out = crossfade(out, halfTime(drums, bar), (feel - 0.5) * 2, rng);
  return [...out, ...rest].sort((a, b) => a.tick - b.tick);
}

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
  switch (info.drums) {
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
  if (info.hook === 'soft') {
    // The tune carries on, softer (it used to rest every other pair of bars, which lost the thread).
    music = music.map((e) => (e.role === 'hook' ? { ...e, velocity: e.velocity * 0.82 } : e));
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
