// The players: one per role, each composing a bar at a time from the sketch, the intent and its own seeded stream.
// They listen to each other where it matters: the bass reads the kick.

import { buildKeeps, buildStep } from '../engine/build-drop.ts';
import { stopsDead, type Consonant, type Inflection, type Manner, type Vowel } from '../core/inflection.ts';
import type { Dimension } from '../core/intent.ts';
import { phraseLean } from '../core/order.ts';
import { CHARLESTON, FEELS, mainNotes, PUSHED, SUNG_TRIPLETS, TRIPLETS } from './feels.ts';
import { HOOK_GAMES, shareAt } from '../families/verse.ts';
import { makeRng, type Rng } from '../core/rng.ts';
import { PPQ } from '../core/time.ts';
import type { ChordPlaying, Family } from '../families/types.ts';
import { avoidNotes, isChordTone, type Chord } from '../theory/chords.ts';
import { pc } from '../theory/pitch.ts';
import { GRAMMARS, type Pattern } from '../theory/rhythm.ts';
import { brightness, Scale } from '../theory/scales.ts';
import { guitarVoicing, powerChord, ukeVoicing } from '../theory/guitar.ts';
import { rhythmFor } from '../families/rhythm.ts';
import { voiceLead } from '../theory/voicing.ts';
import { chordAt, sectionAt } from './plan.ts';
import { handFor, playHand } from './hand.ts';
import { tuneBounds } from './range.ts';
import { grooveDrums, grooveKick } from './grooves.ts';
import { SCENES } from './scenery.ts';
import { lyricFor, rhymeFor, rhymes, type Syllable } from './words.ts';
import { breathed, landsEarly, picksUp, pushLine, runInto, runs, verseLines, wordsFirst } from './lines.ts';
import { FAMILIES } from '../families/index.ts';
import type { NoteEvent, PlannedSection, Sketch } from './types.ts';

const STEP = PPQ / 4;
const BAR = 4 * PPQ;

export interface BarContext {
  sketch: Sketch;
  family: Family;
  bar: number;
  section: PlannedSection;
  /** Bar number within the section, from 0. */
  inSection: number;
  chord: Chord;
  intent: Record<Dimension, number>;
  /** The seed this player's patterns are drawn from (the piece's, or another take's: see take in compose.ts). */
  pattern: number;
  /** A random stream for this bar and purpose, independent of every other. */
  rng(purpose: string): Rng;
  /**
   * The noise map for choices: a smooth lean in [−1, 1] for a purpose, drifting over phrases, so the bar's coin
   * tosses are weighted the same way for several bars together (bolder for a while, then plainer).
   */
  lean(purpose: string): number;
}

export function barContext(
  sketch: Sketch,
  family: Family,
  bar: number,
  intent: Record<Dimension, number>,
  /** Play the bar as part of this section instead of the sketch's own (a live build). */
  sectionOverride?: PlannedSection,
): BarContext {
  const section = sectionOverride ?? sectionAt(sketch, bar);
  // A verse in its other view plays in its own mode, on the same home note: every player's scale is the verse's there.
  const viewed = section.harmony === 'verse' && sketch.verseMode ? { ...sketch, scale: new Scale(sketch.scale.tonic, sketch.verseMode) } : sketch;
  return {
    sketch: viewed,
    family,
    bar,
    section,
    inSection: bar - section.startBar,
    chord: chordAt(sketch, bar),
    intent,
    pattern: sketch.seed,
    rng: (purpose) => makeRng(sketch.seed, `${section.id}/${bar}/${purpose}`),
    lean: (purpose) => phraseLean(sketch.seed + 7919 * (sketch.chapter ?? 0), bar * BAR, purpose),
  };
}

const at = (ctx: BarContext, step: number) => ctx.bar * BAR + Math.round(step * STEP);
const isHouse = (f: Family) => f.grammar.kick === 'houseKick';

// ---- Builds ------------------------------------------------------------------------------------------------

/**
 * What a build is made of. Rolls speed up through the build (quarters, 8ths, 16ths, 32nds); stabs and rises are the
 * melodic kinds. Each build picks a main layer and often a second, so builds differ from piece to piece.
 */
export type BuildKind = 'clap' | 'snare' | 'kick' | 'hats' | 'perc' | 'stabs' | 'rise' | 'toms' | 'stomp' | 'sweep';

// The clap roll made rare (20 Nov, the author: "the build and drop (with the clapping build up) gets a bit cheesy
// because it crops up in a number of styles and happens too often as you're running through a set of songs"): in dance
// styles one of the least likely, elsewhere never. Bands build their own way: a tom roll round the kit, a stomp (kick
// and snare together on every beat, growing), a rising sweep, the band's stabs.
const BUILD_WEIGHTS: Record<'house' | 'afro' | 'hiphop' | 'band', [BuildKind, number][]> = {
  house: [['clap', 0.6], ['snare', 3], ['kick', 2], ['hats', 2], ['stabs', 2], ['rise', 2], ['sweep', 2]],
  afro: [['perc', 4], ['kick', 2], ['snare', 1], ['rise', 2], ['stabs', 1], ['sweep', 1]],
  hiphop: [['snare', 4], ['hats', 2], ['stabs', 2], ['rise', 1], ['sweep', 1]],
  band: [['toms', 3], ['stomp', 3], ['sweep', 2], ['stabs', 2], ['snare', 1]],
};

const MELODIC: BuildKind[] = ['stabs', 'rise', 'sweep'];

/**
 * The share of pieces whose builds roll into the drop (19 Dec, the author: "Euro house clap-climb to drop becomes cliched over time", and
 * in Metal "(and clap-climb drop)"): before, every build had a roll speeding up (40 of 40 Euro house pieces). Now a piece rolls by this
 * share (shareAt); in the rest its builds carry the groove under the rising layers and the drums drop out for the last bar, the drop
 * coming in on the silence. `buildTrial.always` for the old way (?builds=old).
 */
export const BUILD_ROLL = 0.35;
export const buildTrial = { always: false };

export interface BuildPlan {
  layers: BuildKind[];
  /** A roll speeding up into the drop (the piece's choice, BUILD_ROLL); without one the groove carries and stops for the last bar. */
  roll: boolean;
  /** Half a beat of silence before the drop: a breath. */
  breath: boolean;
}

/** The plan for a build section: chosen from the style's kinds, deterministically per piece and section. */
export function buildPlan(sketch: Sketch, family: Family, sectionId: string): BuildPlan {
  const rng = makeRng(sketch.seed, `build/${sectionId}`);
  const kind =
    family.playing.perc === 'afro' || family.groove === 'amapiano'
      ? 'afro'
      : family.playing.bass === 'locked' || family.groove === 'trap' || family.groove === 'jazz' || family.groove === 'bossa' || family.groove === 'ska'
        ? 'hiphop'
        : family.group === 'Dance'
          ? 'house'
          : 'band';
  // (By the piece, not the section: a piece's builds are alike.)
  const roll = buildTrial.always || makeRng(sketch.seed, `build/roll/${family.id}`).chance(shareAt(BUILD_ROLL, sketch.adventure));
  const weights = roll ? BUILD_WEIGHTS[kind] : BUILD_WEIGHTS[kind].filter(([k]) => !ROLL_VOICE[k] && k !== 'stomp');
  const pick = (from: [BuildKind, number][]) => {
    const total = from.reduce((a, [, w]) => a + w, 0);
    let x = rng.next() * total;
    for (const [k, w] of from) if ((x -= w) < 0) return k;
    return from[from.length - 1]![0];
  };
  const first = pick(weights);
  const layers: BuildKind[] = [first];
  // Often a second layer of the other sort: a roll under a rise, or stabs over a roll.
  if (rng.chance(0.6)) {
    const others = weights.filter(([k]) => MELODIC.includes(k) !== MELODIC.includes(first));
    if (others.length) layers.push(pick(others));
  }
  return { layers, roll, breath: rng.chance(0.5) };
}

/** The roll's hits in one bar of a build, from the shared timing (doubling each quarter of the build). */
function rollHits(ctx: BarContext): { tick: number; velocity: number }[] {
  const s = ctx.section;
  const start = s.startBar * BAR;
  const hits: { tick: number; velocity: number }[] = [];
  for (let step = 0; step < 16; step++) {
    for (const h of buildStep(at(ctx, step) - start, 0, s.bars)) hits.push({ tick: start + h.tick, velocity: h.velocity });
  }
  return hits;
}

const ROLL_VOICE: Partial<Record<BuildKind, { voice: string; pitch: number | number[]; scale: number }>> = {
  clap: { voice: 'clap', pitch: 39, scale: 1 },
  snare: { voice: 'snare', pitch: 38, scale: 0.95 },
  kick: { voice: 'kick', pitch: 36, scale: 0.9 },
  hats: { voice: 'hat', pitch: 42, scale: 0.8 },
  perc: { voice: 'perc', pitch: [63, 64, 62, 63, 60, 61], scale: 0.85 },
  // Round the kit, high to low.
  toms: { voice: 'tom', pitch: [50, 48, 47, 45, 43, 41], scale: 0.85 },
};

// ---- Drums -------------------------------------------------------------------------------------------------

function hitsFrom(ctx: BarContext, p: Pattern, voice: string, pitch: number, scale = 1): NoteEvent[] {
  const out: NoteEvent[] = [];
  p.forEach((v, step) => {
    if (v > 0) out.push({ tick: at(ctx, step), length: STEP, pitch, velocity: Math.min(1, v * scale), role: 'drums', voice });
  });
  return out;
}

/** The kick pattern for a bar (the bass reads this). */
export function kickPattern(ctx: BarContext): Pattern {
  if (ctx.section.kind === 'build') {
    const progress = ctx.inSection / ctx.section.bars;
    return buildKeeps(progress).has('kick') ? GRAMMARS.houseKick(ctx.rng('kick'), 0.5) : new Array(16).fill(0);
  }
  if (ctx.section.kind === 'break') return new Array(16).fill(0);
  if (ctx.family.groove) return grooveKick(ctx);
  const pair = ctx.rng(`kick/pair/${Math.floor(ctx.inSection / 2)}`);
  const grammar = GRAMMARS[ctx.family.grammar.kick as 'houseKick' | 'boombapKick'];
  return grammar(pair, ctx.intent.density);
}

/**
 * An Afro percussion section on the recorded kit: claves on the 3-2 son clave across two bars, congas in a
 * tumbao-like pattern with muted slaps, a shaker on 16ths, bongos and agogo bells joining as energy rises. Each bar
 * varies a little. Voices are General MIDI drum numbers in the percussion set.
 */
function afroPerc(ctx: BarContext): NoteEvent[] {
  const out: NoteEvent[] = [];
  const vary = ctx.rng('perc');
  const hit = (step: number, pitch: number, velocity: number, voice = 'perc') =>
    out.push({ tick: at(ctx, step), length: STEP, pitch, velocity: Math.min(1, velocity * (0.9 + 0.2 * vary.next())), role: 'drums', voice });
  const threeSide = ctx.inSection % 2 === 0;
  for (const step of threeSide ? [0, 6, 12] : [4, 8]) hit(step, 75, 0.75);
  for (let step = 0; step < 16; step++) hit(step, 70, step % 4 === 2 ? 0.6 : step % 2 ? 0.45 : 0.35, 'shaker');
  for (const [step, pitch, v] of [[3, 63, 0.6], [4, 62, 0.45], [6, 64, 0.8], [7, 64, 0.5], [10, 63, 0.6], [12, 62, 0.45], [14, 64, 0.75], [15, 85, 0.65]] as const) {
    if (vary.chance(0.92)) hit(step, pitch, v);
  }
  if (vary.chance(0.3)) hit(vary.pick([1, 9, 11]), 63, 0.4);
  if (ctx.intent.energy > 0.55) for (const step of [0, 2, 4, 8, 10, 12]) hit(step, step % 8 === 4 ? 61 : 60, step % 4 === 0 ? 0.5 : 0.35);
  if (ctx.intent.energy > 0.7) for (const [step, pitch] of [[0, 67], [3, 68], [6, 67], [8, 68], [11, 67], [14, 68]] as const) hit(step, pitch, 0.45);
  return out;
}

/** Shaker and congas as energy rises, the house way. */
function housePerc(ctx: BarContext): NoteEvent[] {
  const out: NoteEvent[] = [];
  if (ctx.intent.energy > 0.5) {
    for (let step = 0; step < 16; step++) {
      out.push({ tick: at(ctx, step), length: STEP, pitch: 70, velocity: step % 4 === 0 ? 0.35 : step % 2 ? 0.55 : 0.45, role: 'drums', voice: 'shaker' });
    }
  }
  if (ctx.section.kind === 'drop') {
    for (const [step, pitch, v] of [[3, 63, 0.7], [6, 64, 0.8], [10, 63, 0.6], [11, 63, 0.5], [14, 64, 0.75]] as const) {
      out.push({ tick: at(ctx, step), length: STEP, pitch, velocity: v, role: 'drums', voice: 'conga' });
    }
  }
  return out;
}

export function drums(ctx: BarContext): NoteEvent[] {
  const { section, intent } = ctx;
  if (!section.roles.includes('drums')) return [];
  if (ctx.family.groove && section.kind !== 'build') return grooveDrums(ctx, ctx.family.groove);
  // An Afro intro is the percussion alone: the kick arrives with the groove.
  if (section.kind === 'intro' && ctx.family.playing.perc === 'afro') return afroPerc(ctx);
  const out: NoteEvent[] = [];
  const lastBar = ctx.inSection === section.bars - 1;

  if (section.kind === 'build') {
    // The build's rolls speed up through the section while the groove thins out under them.
    const plan = buildPlan(ctx.sketch, ctx.family, section.id);
    const keeps = buildKeeps(ctx.inSection / section.bars);
    const rolls = plan.layers.filter((k) => ROLL_VOICE[k]);
    if (!plan.roll) {
      // No roll (BUILD_ROLL): the groove carries on under the rising layers, its kick and hats, and stops for the last bar.
      if (plan.layers.includes('sweep') && ctx.inSection === 0) out.push({ tick: at(ctx, 0), length: section.bars * BAR, pitch: 117, velocity: 0.75, role: 'drums', voice: 'perc' });
      if (lastBar) return out;
      // (Four on the floor in dance; a band's kick on one and three, and the and of three; metal's on every eighth.)
      const kicks: Pattern = ctx.family.group === 'Dance' ? GRAMMARS.houseKick(ctx.rng('kick'), 0.5) : new Array(16).fill(0).map((_, st) => (ctx.family.groove === 'metal' ? (st % 2 ? 0 : 0.8) : st === 0 || st === 8 ? 0.9 : st === 10 ? 0.6 : 0));
      out.push(...hitsFrom(ctx, kicks, 'kick', 36));
      out.push(...hitsFrom(ctx, GRAMMARS.houseHats(ctx.rng('hats'), 0.45), 'hat', 42, 0.8));
      return out;
    }
    // A build always has something driving it: a melodic build gets a quiet roll underneath (the hats in dance, the
    // toms in a band; no longer the clap).
    const band = ctx.family.group !== 'Dance';
    if (rolls.length === 0 && !plan.layers.includes('stomp')) rolls.push(band ? 'toms' : 'hats');
    // The stomp: kick and snare together on every beat, louder bar by bar.
    if (plan.layers.includes('stomp')) {
      const grow = 0.55 + 0.4 * ((ctx.inSection + 1) / section.bars);
      for (const st of [0, 4, 8, 12]) {
        out.push({ tick: at(ctx, st), length: STEP, pitch: 36, velocity: Math.min(1, grow), role: 'drums', voice: 'kick' });
        out.push({ tick: at(ctx, st), length: STEP, pitch: 38, velocity: Math.min(1, grow * 0.9), role: 'drums', voice: 'snare' });
      }
      // The last bar rolls into the drop: the snare on every 16th, rising.
      if (ctx.inSection === section.bars - 1) for (let st = 0; st < 16; st++) if (st % 4) out.push({ tick: at(ctx, st), length: STEP / 2, pitch: 38, velocity: Math.min(1, 0.55 + 0.03 * st), role: 'drums', voice: 'snare' });
    }
    // The sweep: a rising noise over the whole build, from its first bar.
    if (plan.layers.includes('sweep') && ctx.inSection === 0) out.push({ tick: at(ctx, 0), length: section.bars * BAR, pitch: 117, velocity: 0.75, role: 'drums', voice: 'perc' });
    const hits = rollHits(ctx);
    for (const kind of rolls) {
      const r = ROLL_VOICE[kind]!;
      const quiet = plan.layers.includes(kind) ? 1 : 0.5;
      hits.forEach((h, i) => {
        // A kick roll stops at 16ths: 32nd-note kicks are a blur.
        if (kind === 'kick' && h.tick % STEP !== 0) return;
        const pitch = Array.isArray(r.pitch) ? r.pitch[i % r.pitch.length]! : r.pitch;
        out.push({ tick: h.tick, length: STEP / 2, pitch, velocity: Math.min(1, h.velocity * r.scale * quiet), role: 'drums', voice: r.voice });
      });
    }
    if (!rolls.includes('kick') && !plan.layers.includes('stomp')) out.push(...hitsFrom(ctx, kickPattern(ctx), 'kick', 36));
    if (keeps.has('hat') && !rolls.includes('hats')) out.push(...hitsFrom(ctx, GRAMMARS.houseHats(ctx.rng('hats'), 0.4), 'hat', 42, 0.8));
    return out;
  }

  const phraseEnd = ctx.inSection % 4 === 3 && !lastBar;
  const vary = ctx.rng('variation');
  const kicks = kickPattern(ctx);
  // Before every eighth bar, the kick sometimes drops out for the last beat: a breath before the new phrase.
  if (ctx.inSection % 8 === 7 && !lastBar && vary.chance(0.5)) kicks[12] = 0;
  out.push(...hitsFrom(ctx, kicks, 'kick', 36));
  if (isHouse(ctx.family)) {
    if (intent.energy > 0.45) out.push(...hitsFrom(ctx, GRAMMARS.backbeat(), 'clap', 39));
    const hats = GRAMMARS.houseHats(ctx.rng('hats'), intent.density);
    // Hats vary from bar to bar: an extra ghost here, a missing hit there.
    if (vary.chance(0.4)) hats[vary.pick([1, 5, 9, 13, 15])] = 0.3;
    if (vary.chance(0.2)) hats[vary.pick([2, 6, 10])] = 0;
    const drop = section.kind === 'drop';
    hats.forEach((v, step) => {
      if (!v) return;
      const open = drop && step % 4 === 2;
      out.push({ tick: at(ctx, step), length: STEP, pitch: open ? 46 : 42, velocity: v * (0.7 + 0.3 * intent.energy), role: 'drums', voice: open ? 'openhat' : 'hat' });
    });
    if (ctx.family.playing.perc === 'afro') out.push(...afroPerc(ctx));
    else if (ctx.family.playing.perc === 'house') out.push(...housePerc(ctx));
    if (drop && ctx.inSection === 0) out.push({ tick: at(ctx, 0), length: 8 * BAR, pitch: 49, velocity: 1, role: 'drums', voice: 'crash' });
  } else {
    // Ghost notes change every bar; the backbeat never does.
    out.push(...hitsFrom(ctx, GRAMMARS.boombapSnare(ctx.rng('snare'), intent.density), 'snare', 38));
    const second = ctx.inSection % 2 === 1;
    const openAt = vary.chance(0.7) ? 14 : 6;
    for (let step = 0; step < 16; step += 2) {
      const open = second && step === openAt;
      out.push({ tick: at(ctx, step), length: STEP, pitch: open ? 46 : 42, velocity: step % 4 === 2 ? 0.75 : 0.5, role: 'drums', voice: open ? 'openhat' : 'hat' });
      // Now and then a quick double on the hat.
      if (!open && vary.chance(0.12)) out.push({ tick: at(ctx, step + 1), length: STEP, pitch: 42, velocity: 0.3, role: 'drums', voice: 'hat' });
    }
  }
  // A small fill at the end of every four-bar phrase: something different to lead the ear on.
  if (phraseEnd) {
    const voice = isHouse(ctx.family) ? 'clap' : 'snare';
    const pitch = isHouse(ctx.family) ? 39 : 38;
    const fill = vary.pick([[14, 15], [13, 15], [12, 14, 15], [15]]);
    for (const step of fill) out.push({ tick: at(ctx, step), length: STEP, pitch, velocity: 0.35 + 0.1 * (step - 12), role: 'drums', voice });
  }

  // A fill on the last beat of a section that leads somewhere new.
  const next = ctx.sketch.sections.find((s) => s.startBar === section.startBar + section.bars);
  if (lastBar && next && next.template !== section.template && next.kind !== 'build') {
    const voice = isHouse(ctx.family) ? 'clap' : 'snare';
    const pitch = isHouse(ctx.family) ? 39 : 38;
    for (const step of [12, 13, 14, 15]) out.push({ tick: at(ctx, step), length: STEP, pitch, velocity: 0.45 + 0.12 * (step - 12), role: 'drums', voice });
  }
  return out;
}

// ---- Bass --------------------------------------------------------------------------------------------------

/**
 * The bass note: the chord's root in the low register. House sits from E1 (28) to D♯2; hip-hop a little higher, from
 * G♯1 (32) to G2, clear of its deep sampled kick (they collided at 43 and 49 Hz).
 */
export function bassRoot(chord: Chord, lowest = 28): number {
  const r = pc(chord.root);
  return lowest + ((r - pc(lowest) + 12) % 12);
}
export const bassLowest = (f: Family) =>
  f.playing.bass === 'log' ? 33 : f.playing.bass === 'locked' ? 32 : f.grammar.kick === 'houseKick' || f.groove ? 28 : 32;

/** Two-bar riffs for the newer bass styles: [step, length in 16ths, interval above the root]. */
const RIFFS: Partial<Record<Family['playing']['bass'], [number, number, number][][]>> = {
  garage: [
    [[0, 2, 0], [3, 2, 0], [6, 2, 12], [10, 3, 0], [13, 2, 7]],
    [[0, 3, 0], [6, 2, 0], [10, 2, 0], [14, 2, 12]],
    [[0, 2, 0], [3, 3, 0], [8, 2, 7], [11, 2, 0], [14, 2, 0]],
  ],
  log: [
    // The log drum's tune: syncopated, leaping between root, octave and fifth, a pattern a piece.
    [[0, 2, 0], [3, 2, 0], [6, 2, 12], [8, 2, 0], [11, 2, 7], [14, 2, 0]],
    [[2, 2, 0], [5, 2, 0], [8, 3, 12], [12, 2, 7], [14, 2, 0]],
    [[0, 3, 0], [3, 2, 7], [7, 2, 0], [10, 2, 12], [13, 3, 0]],
  ],
  bossa: [
    // Root on each 2/4 beat and the fifth answering, or the fifth anticipating beat 2: the classic bossa bass.
    [[0, 3, 0], [3, 5, 7], [8, 3, 0], [11, 5, 7]],
    [[0, 4, 0], [4, 4, 7], [8, 4, 0], [12, 4, 7]],
    // More movement (the author, 19 Nov): the fifth below, the octave, a pickup back to the root.
    [[0, 3, 0], [3, 5, -5], [8, 3, 0], [11, 3, 7], [14, 2, 12]],
    [[0, 3, 0], [3, 3, 7], [6, 2, 12], [8, 3, 0], [11, 5, -5]],
  ],
  tresillo: [
    [[0, 3, 0], [3, 3, 0], [6, 2, 0], [8, 3, 0], [11, 3, 0], [14, 2, 7]],
    [[0, 3, 0], [3, 3, 0], [6, 2, 12], [8, 3, 0], [11, 3, 7], [14, 2, 0]],
  ],
};

/**
 * A walking bass: four quarter notes a bar. The root on 1, chord tones on 2 and 3, and on 4 a note a step from the
 * next chord's root (a semitone below or above, or the scale's own step), so each bar walks into the next.
 */
/**
 * Country's two-beat bass (16 Dec, the author: country "very plodding and dull - lacks country's sort of sense of fun. It's all in the
 * rhythm section"): the root on one and the fifth on three, short and bouncing, the guitar's "chicka" between; and at the end of a
 * phrase, where the chord changes, a run of three scale notes up or down into the next chord's root (the walk-up of a country bass
 * player). Which bars run is the song's, not the bar's: kept for each place in a section, so a verse runs where it ran before, and
 * always into a chorus.
 */
function twoBeat(ctx: BarContext, root: number): NoteEvent[] {
  const out: NoteEvent[] = [];
  const fifth = ctx.chord.tones.some((t) => pc(t - ctx.chord.root) === 7);
  const low = root - 5 >= bassLowest(ctx.family) ? root - 5 : root + 7;
  const next = chordAt(ctx.sketch, ctx.bar + 1);
  const at0 = ctx.sketch.sections.findIndex((s) => s.id === ctx.section.id);
  const following = ctx.sketch.sections[at0 + 1];
  const lastBar = ctx.inSection === ctx.section.bars - 1;
  const intoChorus = lastBar && following?.kind === 'drop';
  const changes = pc(next.root) !== pc(ctx.chord.root);
  const often = 0.35 + 0.4 * makeRng(ctx.sketch.seed, 'country/walks').next();
  const runs = changes && ctx.section.kind !== 'break' && (intoChorus || (ctx.inSection % 2 === 1 && makeRng(ctx.sketch.seed, `country/walk/${ctx.section.template}/${ctx.inSection % 8}`).chance(often)));
  out.push({ tick: at(ctx, 0), length: STEP * 2.4, pitch: root, velocity: 0.95, role: 'bass' });
  if (runs) {
    let target = bassRoot(next, bassLowest(ctx.family));
    while (target - root > 6) target -= 12;
    while (root - target > 6) target += 12;
    if (target < bassLowest(ctx.family)) target += 12;
    const up = target > root || (target === root && makeRng(ctx.sketch.seed, 'country/walk/way').chance(0.5));
    const chordPcs = ctx.chord.tones.map((t) => pc(t));
    const rub = (p: number) => chordPcs.some((t) => (t - pc(p) + 12) % 12 === 1 || (pc(p) - t + 12) % 12 === 1);
    const walk: number[] = [];
    for (let p = target + (up ? -1 : 1); walk.length < 3 && Math.abs(p - target) <= 7; p += up ? -1 : 1) if (ctx.sketch.scale.contains(p)) walk.unshift(p);
    if (walk.length === 3 && !walk.some(rub)) {
      walk.forEach((p, k) => out.push({ tick: at(ctx, 4 + 4 * k), length: STEP * 2.6, pitch: p, velocity: k === 1 ? 0.84 : 0.8, role: 'bass' }));
      return out;
    }
  }
  out.push({ tick: at(ctx, 8), length: STEP * 2.4, pitch: fifth ? low : root, velocity: 0.84, role: 'bass' });
  return out;
}

function walking(ctx: BarContext, root: number): NoteEvent[] {
  const rng = ctx.rng('bass/walk');
  const tones = ctx.chord.tones.map((t) => root + ((t - ctx.chord.root + 12) % 12));
  const third = tones[1] ?? root + 4;
  const fifth = tones[2] ?? root + 7;
  const nextRoot = bassRoot(chordAt(ctx.sketch, ctx.bar + 1), bassLowest(ctx.family));
  // A step from the next root, leading into it: a semitone below or above if that doesn't sit a semitone under one of
  // this chord's notes (a rub the chords and hook would make with it), else a whole step, else a chord tone.
  const chordPcs = ctx.chord.tones.map((t) => pc(t));
  // The bass listens to the tune on beat 4 too, so the approach never sits a semitone under a held hook note.
  const beat4 = at(ctx, 12);
  const tune = ctx.section.roles.includes('hook')
    ? hook(ctx, motifOf(ctx.sketch)).filter((n) => n.tick < beat4 + 3.6 * STEP && n.tick + n.length > beat4).map((n) => pc(n.pitch))
    : [];
  // If the chords push into the next chord on the last 8th, the approach must sit with that chord too.
  const pushed = anticipates(ctx)?.tones.map((t) => pc(t)) ?? [];
  const safe = (p: number) => ![...chordPcs, ...tune, ...pushed].some((t) => (t - pc(p) + 12) % 12 === 1 || (pc(p) - t + 12) % 12 === 1);
  const steps = rng.chance(0.6) ? [-1, 1, -2, 2] : [1, -1, 2, -2];
  const approach = steps.map((d) => nextRoot + d).find(safe) ?? fifth;
  // A vocabulary of walks, as a jazz bassist varies them bar to bar (the author, 19 Nov: café jazz "could benefit
  // from a more creative bass line"): up the chord, up the scale, down from the octave, an enclosure round the next
  // root, and in the quieter bars a two-feel (half notes). Beats one and three on the chord; two and four free, but
  // never a semitone from what sounds with them.
  const scaleUp = (from: number, n: number) => {
    const out: number[] = [];
    let p = from;
    while (out.length < n) {
      p++;
      if (ctx.sketch.scale.contains(p) && safe(p)) out.push(p);
      if (p > from + 12) break;
    }
    return out;
  };
  const scaleDown = (from: number, n: number) => {
    const out: number[] = [];
    let p = from;
    while (out.length < n) {
      p--;
      if (ctx.sketch.scale.contains(p) && safe(p)) out.push(p);
      if (p < from - 12) break;
    }
    return out;
  };
  const lean = 1 + 0.5 * ctx.lean('bass');
  const kinds = ['chord', 'scale', 'down', 'enclose'] as const;
  const kind = ctx.intent.energy < 0.45 && rng.chance(0.5) ? 'two' : rng.chance(Math.min(0.9, 0.35 * lean + 0.4 * ctx.intent.richness)) ? kinds[rng.int(1, 3)]! : 'chord';
  let line: number[];
  if (kind === 'two') line = [root, fifth];
  else if (kind === 'scale') line = [root, ...scaleUp(root, 1), third, approach];
  else if (kind === 'down') line = [root + 12, ...scaleDown(root + 12, 1), fifth, approach];
  else if (kind === 'enclose') {
    // Round the next root: a step above it, then the approach below (or the other way), after the fifth.
    const above = [nextRoot + 2, nextRoot + 1].find(safe);
    line = above !== undefined ? [root, fifth, above, approach === above ? nextRoot - 1 : approach] : [root, third, fifth, approach];
  } else line = [root, ...(rng.chance(0.5) ? [third, fifth] : [fifth, rng.chance(0.5) ? third : root + 12]), approach];
  const beats = kind === 'two' ? 2 : 4;
  // Each beat listens to the tune sounding on it: a note that would rub there gives way to a chord tone that doesn't.
  const tuneNotes = ctx.section.roles.includes('hook') ? hook(ctx, motifOf(ctx.sketch)) : [];
  const clearOn = (p: number, step: number, length: number) =>
    !tuneNotes.some((n) => n.tick < at(ctx, step) + length && at(ctx, step) < n.tick + n.length && [1, 11].includes(Math.abs(n.pitch - p) % 12)) &&
    !chordPcs.some((t) => [1, 11].includes((pc(p) - t + 12) % 12));
  const out: NoteEvent[] = line.slice(0, beats).map((pitch, beat) => {
    let p = pitch > 52 ? pitch - 12 : pitch < 28 ? pitch + 12 : pitch;
    const step = beat * (16 / beats);
    if (beat > 0 && !clearOn(p, step, STEP * (16 / beats - 0.4))) p = [third, fifth, root, root + 12].map((x) => (x > 52 ? x - 12 : x)).find((x) => clearOn(x, step, STEP * (16 / beats - 0.4))) ?? p;
    return { tick: at(ctx, step), length: STEP * (16 / beats - 0.4), pitch: p, velocity: beat % 2 === 0 ? 0.8 : 0.7, role: 'bass' as const };
  });
  // The skip: now and then a ghosted triplet pickup into beat three or four, the same note again ("da-dum").
  if (kind !== 'two' && rng.chance(0.2 * lean)) {
    const into = rng.pick([2, 3]);
    const prev = out[into - 1]!;
    const tick = at(ctx, into * 4) - Math.round(PPQ / 3);
    prev.length = Math.min(prev.length, tick - prev.tick - STEP / 8);
    out.push({ tick, length: Math.round(PPQ / 3) - STEP / 8, pitch: prev.pitch, velocity: 0.42, role: 'bass' });
  }
  return out.sort((x, y) => x.tick - y.tick);
}

/** The piece's motif, planned once per sketch. */
const motifs = new WeakMap<Sketch, Motif>();
/** The tune a sketch is played with, where it isn't its own (another take of it). */
export function setMotif(sketch: Sketch, motif: Motif): void {
  motifs.set(sketch, motif);
}
function motifOf(sketch: Sketch): Motif {
  let m = motifs.get(sketch);
  if (!m) motifs.set(sketch, (m = planMotif(sketch)));
  return m;
}

/** The chord in the bar after this one, if it changes (into the next section too). */
function nextChange(ctx: BarContext): Chord | null {
  if (ctx.bar + 1 >= ctx.sketch.totalBars) return null;
  const next = chordAt(ctx.sketch, ctx.bar + 1);
  return next.root !== ctx.chord.root || next.symbol !== ctx.chord.symbol ? next : null;
}

/**
 * The chords push into the next bar: on comping styles, the last stroke of a bar before a chord change sometimes
 * plays the next chord (an anticipation, as a guitarist or pianist leans into the change). Decided here so the bass
 * and the tune can know. Never against a tune note it would rub with.
 */
export function anticipates(ctx: BarContext): Chord | null {
  const style = ctx.family.playing.chords;
  if (!(style === 'bossa' || style === 'tresillo' || style === 'offbeat' || style === 'comp') || ctx.section.kind === 'build' || ctx.section.kind === 'break') return null;
  if (!ctx.section.roles.includes('chords')) return null;
  const next = nextChange(ctx);
  if (!next || !makeRng(ctx.sketch.seed, `chords/push/${ctx.bar}`).chance(ctx.inSection % 4 === 3 ? 0.6 : 0.3)) return null;
  const from = at(ctx, 14);
  const tune = ctx.section.roles.includes('hook') ? hook(ctx, motifOf(ctx.sketch)).filter((n) => n.tick + n.length > from).map((n) => pc(n.pitch)) : [];
  const nextPcs = next.tones.map((t) => pc(t));
  const rubs = tune.some((t) => nextPcs.some((c) => (c - t + 12) % 12 === 1 || (t - c + 12) % 12 === 1));
  return rubs ? null : next;
}

/**
 * A note leading into the next chord's root, played at `step`: a step below or above it (or the fifth), never a
 * semitone under anything sounding with it (this chord, a pushed next chord, the tune). Null if nothing is safe.
 */
function approachNote(ctx: BarContext, step: number, next: Chord): number | null {
  const nextRoot = bassRoot(next, bassLowest(ctx.family));
  const from = at(ctx, step);
  const pushed = anticipates(ctx);
  const sounding = [
    ...ctx.chord.tones.map((t) => pc(t)),
    ...(pushed ? pushed.tones.map((t) => pc(t)) : []),
    ...(ctx.section.roles.includes('hook') ? hook(ctx, motifOf(ctx.sketch)).filter((n) => n.tick < from + 2 * STEP && n.tick + n.length > from).map((n) => pc(n.pitch)) : []),
  ];
  const safe = (p: number) => !sounding.some((t) => (t - pc(p) + 12) % 12 === 1 || (pc(p) - t + 12) % 12 === 1);
  const rng = ctx.rng(`bass/approach/${step}`);
  const steps = rng.chance(0.5) ? [-1, 1, -2, 2, 7, -5] : [-2, 2, -1, 1, 7, -5];
  const found = steps.map((d) => nextRoot + d).find(safe);
  if (found === undefined) return null;
  return found > 52 ? found - 12 : found < 28 ? found + 12 : found;
}

/**
 * Carries in the bass: into a chord change, the last note of the bar leads into the next root. More often at the end
 * of a phrase. Replaces a note already there, or adds one on the last 16th.
 */
function leadIn(ctx: BarContext, notes: NoteEvent[], chance = 0.55): NoteEvent[] {
  const next = nextChange(ctx);
  const phraseEnd = ctx.inSection % 4 === 3;
  const rich = 0.6 + 0.8 * ctx.intent.richness;
  if (!next || !ctx.rng('bass/lead-in').chance(Math.min(0.95, (phraseEnd ? Math.min(0.9, chance + 0.3) : chance) * rich))) return notes;
  const last = notes[notes.length - 1];
  const step = last && last.tick >= at(ctx, 12) ? Math.round((last.tick - ctx.bar * BAR) / STEP) : 15;
  const pitch = approachNote(ctx, step, next);
  if (pitch === null) return notes;
  // A lead-in stops at the bar line: it leads into the new chord, it doesn't ring over it.
  if (last && step !== 15) return [...notes.slice(0, -1), { ...last, pitch, velocity: last.velocity * 0.9, length: Math.min(last.length, (ctx.bar + 1) * BAR - last.tick - STEP / 8) }];
  // Shorten anything still ringing into the last 16th, then add the lead-in.
  const cut = at(ctx, 15);
  const trimmed = notes.map((n) => (n.tick < cut && n.tick + n.length > cut ? { ...n, length: Math.max(STEP / 2, cut - n.tick) } : n));
  return [...trimmed, { tick: cut, length: STEP * 0.9, pitch, velocity: 0.72, role: 'bass' as const }];
}

/** The riff for a bar: the piece's own, with the answer bar of each pair lightly changed. */
function riff(ctx: BarContext, root: number): NoteEvent[] {
  const riffs = RIFFS[ctx.family.playing.bass]!;
  const main = makeRng(ctx.pattern, 'bass/riff').int(0, riffs.length - 1);
  const answer = ctx.inSection % 2 === 1;
  const vary = ctx.rng('bass/riff');
  // The end of a phrase turns to another of the style's riffs, and in a bold stretch (the noise map) any bar may.
  const other = (main + 1 + vary.int(0, Math.max(0, riffs.length - 2))) % riffs.length;
  const which = riffs.length > 1 && (ctx.inSection % 4 === 3 || vary.chance(0.15 * (1 + ctx.lean('bass')))) ? other : main;
  return riffs[which]!.map(([step, length, interval], i, all) => {
    // The answer bar sometimes lifts its last note to the octave or fifth, a question answered.
    const last = i === all.length - 1;
    const lift = answer && last && vary.chance(0.5) ? vary.pick([7, 12]) : interval;
    // Leaps that would climb out of the bass range fold down an octave.
    const pitch = root + lift > 52 ? root + lift - 12 : root + lift < 28 ? root + lift + 12 : root + lift;
    return { tick: at(ctx, step), length: STEP * length, pitch, velocity: step % 4 === 0 ? 0.92 : 0.82, role: 'bass' as const };
  });
}

export function bass(ctx: BarContext): NoteEvent[] {
  if (!ctx.section.roles.includes('bass')) return [];
  return stripBass(ctx, pushWith(ctx, bassLine(ctx)));
}

/**
 * Stripped back (low richness), the bass keeps to the main beats: the notes on the one and the three, on the root,
 * the rest left out more often the further it is stripped (James Brown's one).
 */
function stripBass(ctx: BarContext, notes: NoteEvent[]): NoteEvent[] {
  const s = (0.35 - ctx.intent.richness) / 0.35;
  if (s <= 0 || notes.length === 0) return notes;
  const rng = ctx.rng('bass/strip');
  const root = bassRoot(ctx.chord, bassLowest(ctx.family));
  const kept = notes.filter((n) => {
    const st = Math.round((n.tick - ctx.bar * BAR) / STEP);
    return st === 0 || st === 8 || !rng.chance(s * 0.8);
  });
  return kept.map((n) => (Math.round((n.tick - ctx.bar * BAR) / STEP) === 0 && rng.chance(s) ? { ...n, pitch: root } : n));
}

/**
 * When the chords push into the next chord an 8th early, the bass goes with them: what it plays from there is the
 * next root, and a note held across the push is cut short unless it fits the new chord.
 */
function pushWith(ctx: BarContext, notes: NoteEvent[]): NoteEvent[] {
  const pushed = anticipates(ctx);
  if (!pushed) return notes;
  const cut = at(ctx, 14);
  const nextRoot = bassRoot(pushed, bassLowest(ctx.family));
  const pcs = pushed.tones.map((t) => pc(t));
  const fits = (p: number) => !pcs.some((t) => (t - pc(p) + 12) % 12 === 1 || (pc(p) - t + 12) % 12 === 1);
  return notes.map((n) => {
    if (n.tick >= cut) return { ...n, pitch: nextRoot + (n.pitch - nextRoot >= 6 ? 12 : 0) > 52 ? nextRoot : nextRoot + (n.pitch - nextRoot >= 6 ? 12 : 0) };
    if (n.tick + n.length > cut && !fits(n.pitch)) return { ...n, length: cut - n.tick };
    return n;
  });
}

/**
 * A melodic bass, as the 60s bassists (Motown's above all, and the British players who learned from them) played
 * it: the root on the one, chord tones on the beats, passing notes from the scale between them, octave leaps and
 * now and then a ghost note, in a rhythm of 8ths and 16ths that changes from bar to bar within the piece's own
 * feel. The chord's notes on the beats keep it from ever rubbing; the notes between walk to the next one.
 */
/** Euro-disco's bass as it was before 19 Dec (three rhythms): ?discobass=old. */
export const discoBassTrial = { old: false };

function melodicBass(ctx: BarContext, root: number, kind: 'beat' | 'motown'): NoteEvent[] {
  const rng = ctx.rng('bass/melodic');
  // (Euro-disco's, the only style with this bass, 19 Dec, the author: its "bass line ends up sounding very familiar on repeated playings";
  // measured: three rhythms, each in 17-21 of 30 pieces. Now nine, from straight pumping eighths to the syncopated three, the verse's
  // and the chorus's each the piece's own, so pieces and their choruses differ. `discoBassTrial.old` for the three: ?discobass=old.)
  const rhythms: number[][] =
    kind === 'motown'
      ? [
          [0, 3, 4, 6, 7, 8, 10, 11, 12, 14],
          [0, 2, 3, 4, 6, 8, 9, 10, 12, 14, 15],
          [0, 3, 4, 5, 6, 8, 11, 12, 14],
          ...(discoBassTrial.old
            ? []
            : [
                [0, 2, 4, 6, 8, 10, 12, 14],
                [0, 4, 6, 8, 12, 14],
                [0, 3, 6, 8, 11, 14],
                [0, 2, 3, 4, 6, 8, 10, 11, 12, 14],
                [0, 4, 7, 8, 12, 14, 15],
                [0, 2, 4, 6, 8, 10, 12, 13, 14, 15],
              ]),
        ]
      : [
          [0, 3, 4, 6, 8, 10, 12, 14],
          [0, 4, 6, 7, 8, 12, 14],
          [0, 2, 4, 6, 8, 11, 12, 14],
        ];
  // The piece's own rhythm; another on the last bar of a phrase, and a note dropped or added now and then.
  const main = discoBassTrial.old || kind !== 'motown' ? makeRng(ctx.pattern, `bass/melodic/${kind}`).int(0, rhythms.length - 1) : makeRng(ctx.sketch.seed, `bass/melodic/${kind}/${ctx.section.kind === 'drop' ? 'chorus' : 'verse'}`).int(0, rhythms.length - 1);
  let steps = rhythms[ctx.inSection % 4 === 3 ? (main + 1) % rhythms.length : main]!.filter((s, i) => i === 0 || !rng.chance(0.08 + 0.1 * (0.5 - ctx.intent.richness)));
  if (rng.chance(0.25 + 0.3 * ctx.intent.richness)) steps = [...new Set([...steps, rng.pick([5, 9, 13])])].sort((a, b) => a - b);
  const scale = ctx.sketch.scale;
  const tones = ctx.chord.tones.slice(0, 4).map((t) => pc(t));
  const avoid = avoidNotes(ctx.chord);
  // Never below the low E string (E1).
  const inRange = (p: number) => p >= Math.max(28, root - 5) && p <= Math.min(52, root + 14);
  // On the beats: root, third and fifth (a seventh in the bass sits a semitone under the chord's root above it).
  const triad = tones.slice(0, 3);
  const chordNotes = Array.from({ length: 24 }, (_, i) => root - 5 + i).filter((p) => inRange(p) && triad.includes(pc(p)));
  // Passing notes from the scale, but none a semitone from a chord tone (it would rub against the chords above).
  const nearTone = (p: number) => tones.some((t) => [1, 11].includes((pc(p) - t + 12) % 12));
  const scaleNotes = Array.from({ length: 24 }, (_, i) => root - 5 + i).filter((p) => inRange(p) && scale.contains(p) && !avoid.has(pc(p)) && !nearTone(p));
  const out: NoteEvent[] = [];
  let last = root;
  // The tune in this bar: no note of the line a semitone from a tune note sounding with it.
  const tune = ctx.section.roles.includes('hook') ? hook(ctx, motifOf(ctx.sketch)) : [];
  const clear = (p: number, step: number, length: number) =>
    !tune.some((t) => t.tick < at(ctx, step) + length && at(ctx, step) < t.tick + t.length && [1, 11].includes(Math.abs(t.pitch - p) % 12));
  steps.forEach((step, i) => {
    const next = steps[i + 1] ?? 16;
    const length = STEP * Math.max(0.6, Math.min(next - step, 3) - 0.35);
    let pitch: number;
    if (step === 0) pitch = root;
    else if (step % 4 === 0) {
      // On a beat: a chord tone, by a leap now and then (the octave, the fifth), otherwise the nearest new one.
      const leap = rng.chance(0.3);
      const options = chordNotes.filter((p) => p !== last);
      pitch = leap ? rng.pick(options.length ? options : chordNotes) : options.reduce((a, p) => (Math.abs(p - last) < Math.abs(a - last) ? p : a), options[0] ?? root);
    } else {
      // Between: a step towards where the line is heading (the next beat's likely chord tone), or the octave.
      const target = chordNotes[rng.int(0, chordNotes.length - 1)] ?? root;
      const dir = Math.sign(target - last) || (rng.chance(0.5) ? 1 : -1);
      const stepTo = scaleNotes.filter((p) => Math.sign(p - last) === dir).sort((a, b) => Math.abs(a - last) - Math.abs(b - last))[0];
      pitch = rng.chance(0.15) && inRange(last + 12 * (last < root + 5 ? 1 : -1)) ? last + 12 * (last < root + 5 ? 1 : -1) : stepTo ?? last;
    }
    if (!clear(pitch, step, length)) pitch = [root, root + 12, root + 7].find((p) => inRange(p) && triad.includes(pc(p)) && clear(p, step, length)) ?? root;
    // A ghost note: a quick, muted 16th on the same note, felt more than heard.
    const ghost = step % 2 === 1 && rng.chance(0.3);
    out.push({ tick: at(ctx, step), length: ghost ? STEP / 2 : length, pitch: ghost ? last : pitch, velocity: ghost ? 0.45 : step % 4 === 0 ? 0.88 : 0.74, role: 'bass' });
    if (!ghost) last = pitch;
  });
  return out;
}

/**
 * The Motown bass (in the spirit of the Detroit session players): busy and syncopated, round the root, the fifth,
 * the octave and the major sixth, with ghost notes and pickups, and a chromatic step into each new chord. A figure a
 * piece, another now and then (more in a bold stretch) and at the end of a phrase; every note clear of the tune.
 */
function jamersonBass(ctx: BarContext, root: number): NoteEvent[] {
  // [step, length in 16ths, what]: r root, o octave, 5 fifth, 6 sixth, 3 third, g a ghost on the note before, a the
  // approach into the next chord.
  const figures: [number, number, string][][] = [
    [[0, 2, 'r'], [3, 1, 'g'], [4, 2, '5'], [6, 1, 'o'], [7, 1, '6'], [8, 2, 'r'], [10, 1, '3'], [11, 1, '5'], [12, 2, 'o'], [14, 1, '6'], [15, 1, 'a']],
    [[0, 3, 'r'], [3, 1, 'r'], [6, 2, '5'], [8, 1, 'o'], [10, 2, 'r'], [11, 1, 'g'], [12, 1, '3'], [13, 1, '5'], [14, 2, 'a']],
    [[0, 2, 'r'], [2, 1, 'g'], [3, 2, '5'], [6, 1, '6'], [7, 1, 'o'], [8, 2, 'r'], [11, 1, '5'], [12, 2, '6'], [14, 1, '5'], [15, 1, 'a']],
  ];
  const rng = ctx.rng('bass/jamerson');
  const main = makeRng(ctx.pattern, 'bass/jamerson/figure').int(0, figures.length - 1);
  const other = rng.chance(0.25 * (1 + ctx.lean('bass'))) || ctx.inSection % 4 === 3;
  const fig = figures[other ? (main + 1 + rng.int(0, 1)) % figures.length : main]!;
  const tones = ctx.chord.tones.slice(0, 4).map((t) => pc(t - ctx.chord.root));
  const third = tones[1] ?? 4;
  const fifth = tones.includes(7) ? 7 : 0;
  const sixth = third === 4 && !avoidNotes(ctx.chord).has(pc(ctx.chord.root + 9)) ? 9 : fifth;
  const tune = ctx.section.roles.includes('hook') ? hook(ctx, motifOf(ctx.sketch)) : [];
  const clear = (p: number, step: number, length: number) =>
    !tune.some((t) => t.tick < at(ctx, step) + length && at(ctx, step) < t.tick + t.length && [1, 11].includes(Math.abs(t.pitch - p) % 12));
  const next = nextChange(ctx);
  const out: NoteEvent[] = [];
  let last = root;
  for (const [step, len, what] of fig) {
    const length = STEP * (len - 0.25);
    let pitch: number;
    let velocity = step % 4 === 0 ? 0.9 : 0.78;
    if (what === 'g') {
      pitch = last;
      velocity = 0.42;
    } else if (what === 'a') {
      const into = next ? approachNote(ctx, step, next) : null;
      pitch = into ?? root + fifth;
    } else {
      const d = what === 'r' ? 0 : what === 'o' ? 12 : what === '5' ? fifth : what === '6' ? sixth : third;
      pitch = root + d > 52 ? root + d - 12 : root + d;
    }
    if (!clear(pitch, step, length)) pitch = [root, root + 12, root + fifth].find((p) => p <= 52 && clear(p, step, length)) ?? root;
    out.push({ tick: at(ctx, step), length: what === 'g' ? STEP / 2 : length, pitch, velocity, role: 'bass' });
    last = pitch;
  }
  return out;
}

/**
 * The funk bass: the one hit hard ("on the one"), then syncopated 16ths with rests between, octave pops, the minor
 * seventh, and ghost notes: space as much as notes. A two-bar figure a piece, the second bar answering.
 */
function funkBass(ctx: BarContext, root: number): NoteEvent[] {
  const rng = ctx.rng('bass/funk');
  const figures: [number, number, number][][] = [
    // [step, length in 16ths, interval above the root; -1 a ghost on the root]
    [[0, 2, 0], [3, 1, 0], [6, 1, 12], [7, 1, -1], [10, 1, 0], [11, 1, 10], [14, 1, 7]],
    [[0, 3, 0], [4, 1, -1], [6, 1, 12], [9, 1, 0], [10, 1, -1], [12, 2, 7], [15, 1, 10]],
    [[0, 2, 0], [2, 1, -1], [3, 1, 12], [8, 1, 0], [10, 1, 12], [11, 1, 0], [13, 1, 7], [14, 1, 10]],
  ];
  const main = makeRng(ctx.pattern, 'bass/funk/figure').int(0, figures.length - 1);
  const fig = figures[ctx.inSection % 2 === 1 ? (main + 1) % figures.length : main]!;
  const tones = ctx.chord.tones.slice(0, 4).map((t) => pc(t - ctx.chord.root));
  const out: NoteEvent[] = [];
  for (const [step, length, d] of fig) {
    if (step > 0 && rng.chance(0.08)) continue;
    // The seventh and the fifth only where the chord has them; else the root or octave.
    const interval = d === 10 && !tones.includes(10) ? 12 : d === 7 && !tones.includes(7) ? 0 : d;
    const ghost = d === -1;
    out.push({ tick: at(ctx, step), length: ghost ? STEP / 2 : STEP * (length - 0.25), pitch: root + (ghost ? 0 : interval), velocity: step === 0 ? 1 : ghost ? 0.4 : 0.8, role: 'bass' });
  }
  return out;
}

/**
 * Reggae's riddim (23 Nov, the author: "Reggae relies on the bass a lot"): a two-bar riff, deep and round, that is the
 * tune of the groove, repeated bar after bar on each chord's root, with its gaps as much a part of it as its notes.
 * One of three for a piece: a one-drop line walking down to the next bar, a steppers bubble, a heavy line full of
 * space. Each note is a degree of the chord: R the root, 5 its fifth (5- the fifth below), 8 the octave, 3 its third,
 * 7 its seventh (or the fifth where it has none), p a passing note a step under the note after.
 */
const RIDDIMS: [step: number, length: number, degree: 'R' | '5' | '5-' | '8' | '3' | '7' | 'p'][][][] = [
  [
    [[0, 4, 'R'], [6, 2, 'R'], [8, 3, '5'], [11, 1, '3'], [12, 4, 'R']],
    [[0, 4, 'R'], [6, 2, '8'], [8, 2, '7'], [10, 2, '5'], [12, 2, '3'], [14, 2, 'p']],
  ],
  [
    [[0, 2, 'R'], [3, 1, 'R'], [4, 2, '5-'], [8, 5, 'R'], [14, 2, '3']],
    [[0, 2, '5'], [2, 2, 'R'], [6, 2, '5-'], [8, 4, 'R'], [12, 2, '3'], [14, 2, '5']],
  ],
  [
    [[0, 6, 'R'], [8, 2, '5'], [10, 2, '8'], [12, 4, 'R']],
    [[2, 2, 'R'], [4, 4, '5'], [10, 2, '3'], [12, 2, 'R'], [14, 2, 'p']],
  ],
];

function riddimBass(ctx: BarContext, root: number): NoteEvent[] {
  const riff = RIDDIMS[makeRng(ctx.pattern, 'bass/riddim').int(0, RIDDIMS.length - 1)]!;
  const bar = riff[ctx.inSection % 2]!;
  const tones = ctx.chord.tones.map((t) => pc(t - ctx.chord.root));
  const third = tones.includes(3) ? 3 : 4;
  const seventh = tones.includes(10) ? 10 : tones.includes(11) ? 11 : 7;
  const scale = ctx.sketch.scale;
  const pitchOf = (d: string): number =>
    d === 'R' ? root : d === '5' ? root + 7 : d === '5-' ? (root - 5 >= 26 ? root - 5 : root + 7) : d === '8' ? (root + 12 <= 50 ? root + 12 : root) : d === '3' ? root + third : d === '7' ? root + seventh : root;
  const out: NoteEvent[] = [];
  bar.forEach(([step, length, d], i) => {
    let pitch = pitchOf(d);
    if (d === 'p') {
      // A step of the scale under where the line goes next (the next bar's root, if this is the last note).
      const next = bar[i + 1] ? pitchOf(bar[i + 1]![2]) : root;
      // (Never a semitone from a note of the chord: a whole step, or the fifth if both rub.)
      const pcs = ctx.chord.tones.map((t) => pc(t));
      const rubs = (p: number) => pcs.some((t) => [1, 11].includes((pc(p) - t + 12) % 12));
      pitch = [next - 1, next - 2].find((p) => scale.contains(p) && !rubs(p)) ?? root + 7;
    }
    out.push({ tick: at(ctx, step), length: STEP * (length - 0.25), pitch, velocity: step % 4 === 0 ? 0.95 : 0.84, role: 'bass' });
  });
  return out;
}

function bassLine(ctx: BarContext): NoteEvent[] {
  const root = bassRoot(ctx.chord, bassLowest(ctx.family));
  const kick = kickPattern(ctx);
  const out: NoteEvent[] = [];
  const style = ctx.family.playing.bass;
  if (style === 'garage' || style === 'log' || style === 'tresillo' || style === 'bossa') return leadIn(ctx, riff(ctx, root));
  if (style === 'walking') return walking(ctx, root);
  if (style === 'eighths') {
    // Rock: driving 8ths on the root, the beats leaning in; the fifth now and then on the last beat of a phrase.
    const rng = ctx.rng('bass/eighths');
    const fifth = ctx.chord.tones.some((t) => pc(t - ctx.chord.root) === 7);
    for (let step = 0; step < 16; step += 2) {
      const up = ctx.inSection % 4 === 3 && step >= 12 && fifth && rng.chance(0.5);
      out.push({ tick: at(ctx, step), length: STEP * 1.7, pitch: root + (up ? 7 : 0), velocity: step % 4 === 0 ? 0.92 : 0.78, role: 'bass' });
    }
    return leadIn(ctx, out, 0.3);
  }
  if (style === 'beat' || style === 'motown') return leadIn(ctx, melodicBass(ctx, root, style), 0.7);
  if (style === 'funk') return funkBass(ctx, root);
  if (style === 'riddim') return leadIn(ctx, riddimBass(ctx, root), 0.35);
  if (style === 'jamerson') return jamersonBass(ctx, root);
  if (style === 'twobeat') return twoBeat(ctx, root);
  if (style === 'oompah') {
    // The oom of the oom-pah: root and fifth on the beats (the fifth below where it fits), the guitars on the "pah".
    const fifth = ctx.chord.tones.some((t) => pc(t - ctx.chord.root) === 7);
    const low = root - 5 >= 28 ? root - 5 : root + 7;
    for (let beat = 0; beat < 4; beat++) out.push({ tick: at(ctx, beat * 4), length: STEP * 1.6, pitch: beat % 2 && fifth ? low : root, velocity: beat % 2 ? 0.8 : 0.92, role: 'bass' });
    return leadIn(ctx, out, 0.45);
  }
  if (style === 'drone') {
    // A drone: the home note and its fifth held through every bar, whatever the chord, as pipes or a harmonium hold
    // them. A drone note a semitone from the chord gives way (the progressions are chosen so it rarely must).
    const tonic = bassRoot({ root: ctx.sketch.scale.tonic, tones: [], intervals: [], symbol: '' }, bassLowest(ctx.family));
    const tones = ctx.chord.tones.map((t) => pc(t));
    const clash = (p: number) => tones.some((t) => [1, 11].includes((pc(p) - t + 12) % 12));
    return [tonic, tonic + 7].filter((p) => !clash(p)).map((pitch, i) => ({ tick: at(ctx, 0), length: 15.8 * STEP, pitch, velocity: i ? 0.42 : 0.55, role: 'bass' as const }));
  }
  if (style === 'sub') {
    // Under a breakbeat: long held notes on the kicks, the low end a slow pulse beneath the busy drums.
    const steps = kick.map((v, s) => (v > 0.55 ? s : -1)).filter((s) => s >= 0);
    if (!steps.includes(0)) steps.unshift(0);
    steps.forEach((step, i) => {
      const end = steps[i + 1] ?? 16;
      out.push({ tick: at(ctx, step), length: STEP * (end - step - 0.3), pitch: root, velocity: 0.9, role: 'bass' });
    });
    return leadIn(ctx, out, 0.4);
  }
  if (style === '808') {
    // The 808: on the kick, ringing until the next one; the last note of a phrase sometimes jumps an octave.
    const steps = kick.map((v, s) => (v ? s : -1)).filter((s) => s >= 0);
    const vary = ctx.rng('bass/808');
    steps.forEach((step, i) => {
      const end = steps[i + 1] ?? 16;
      // The jump lands on a note of the chord: the minor seventh only where the chord has one (not under a maj7).
      const jumps = [12, 7, 10].filter((d) => d !== 10 || ctx.chord.tones.some((t) => pc(t - ctx.chord.root) === 10));
      const jump = i === steps.length - 1 && ctx.inSection % 2 === 1 && vary.chance(0.5) ? vary.pick(jumps) : 0;
      out.push({ tick: at(ctx, step), length: STEP * Math.min(8, end - step - 0.2), pitch: root + jump, velocity: i === 0 ? 0.95 : 0.85, role: 'bass' });
    });
    return leadIn(ctx, out, 0.35);
  }
  if (style === 'octave') {
    // Disco: root and octave on alternate 8ths, the upper notes a little lighter.
    for (let step = 0; step < 16; step += 2) {
      const up = step % 4 === 2;
      out.push({ tick: at(ctx, step), length: STEP * 1.6, pitch: root + (up ? 12 : 0), velocity: up ? 0.8 : 0.92, role: 'bass' });
    }
    return leadIn(ctx, out, 0.4);
  }
  if (style === 'afro') {
    // Afro: syncopated round the kick, root and fifth, landing before beat 3 and pushing into the next bar.
    const fifth = root + 7;
    for (const [step, pitch, len, v] of [[3, root, 2, 0.9], [6, fifth, 2, 0.75], [10, root, 2, 0.9], [14, root + 12, 1.5, 0.7]] as const) {
      out.push({ tick: at(ctx, step), length: STEP * len, pitch, velocity: v, role: 'bass' });
    }
    if (ctx.rng('bass/afro').chance(0.35)) out.push({ tick: at(ctx, 11), length: STEP, pitch: fifth, velocity: 0.6, role: 'bass' });
    return leadIn(ctx, out.sort((a, b) => a.tick - b.tick), 0.4);
  }
  if (style === 'offbeat') {
    // House: off the kick. Candidates are scored for syncopation and against clashes with the kick.
    const rng = ctx.rng('bass/plan');
    let best: number[] = [2, 6, 10, 14];
    let bestScore = -Infinity;
    for (let c = 0; c < 12; c++) {
      const steps = [2, 6, 10, 14].filter(() => rng.chance(0.9));
      for (const extra of [3, 7, 11, 15]) if (rng.chance(0.2 * ctx.intent.density)) steps.push(extra);
      steps.sort((a, b) => a - b);
      const clash = steps.filter((s) => kick[s]).length;
      const score = steps.length * 1.2 - clash * 3 - Math.abs(steps.length - 4.5) + (steps.includes(2) ? 1 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = steps;
      }
    }
    best.forEach((step, i) => {
      const octave = i === 2 && ctx.intent.energy > 0.5 ? 12 : 0;
      out.push({ tick: at(ctx, step), length: STEP * 1.6, pitch: root + octave, velocity: ctx.section.template === 'intro' ? 0.7 : 0.92, role: 'bass' });
    });
    // Into a chord change, sometimes an approach note into the next root (one that rubs with nothing).
    const nextBar = ctx.bar + 1;
    const next = nextBar < ctx.section.startBar + ctx.section.bars ? chordAt(ctx.sketch, nextBar) : null;
    if (next && next.root !== ctx.chord.root && !best.includes(15) && ctx.rng('bass/approach').chance(0.5)) {
      const pitch = approachNote(ctx, 15, next);
      if (pitch !== null) out.push({ tick: at(ctx, 15), length: STEP * 0.9, pitch, velocity: 0.7, role: 'bass' });
    }
  } else {
    // Boom-bap: locked to the kick, each note short (at most three 16ths), so the low end breathes between hits
    // instead of ringing on (author, 17 Nov: "a boom ring on that bass").
    const steps = kick.map((v, s) => (v ? s : -1)).filter((s) => s >= 0);
    steps.forEach((step, i) => {
      const next = steps[i + 1] ?? 16;
      const length = Math.min(3, Math.max(1, next - step - 0.5));
      out.push({ tick: at(ctx, step), length: STEP * length, pitch: root, velocity: i === 0 ? 0.95 : 0.8, role: 'bass' });
    });
  }
  return out;
}

// ---- Chords ------------------------------------------------------------------------------------------------

const STAB_RHYTHMS: [number, number][][] = [
  [[0, 3], [3, 3], [6, 4], [12, 2], [14, 2]], // the proof loop's stabs
  [[0, 2], [3, 1], [6, 2], [10, 2], [14, 2]],
  [[2, 2], [6, 2], [10, 2], [14, 2]], // off-beat stabs
];

/** The voicing in a bar, voice-led from the section's first bar, so chords always move smoothly. */
export function voicingAt(ctx: BarContext): number[] {
  let previous: number[] | null = null;
  for (let b = ctx.section.startBar; b <= ctx.bar; b++) previous = voiceLead(chordAt(ctx.sketch, b), previous);
  return previous!;
}

/**
 * Strumming patterns, a bar of 16ths, as a guitarist thinks of them: D a down stroke through every string, U an up
 * stroke catching the top strings, x a dead stroke (the fretting hand muting: a "chk", the guitar's t and k, which is
 * where rhythm guitar gets its drive), p palm-muted (damped at the bridge: a thud), - let ring, . damp.
 */
type Strummed = 'strum' | 'power' | 'chug' | 'chop' | 'scratch' | 'polka' | 'reel' | 'motown' | 'pompe' | 'skank' | 'tight' | 'uke';
const STRUMMED: ChordPlaying[] = ['strum', 'power', 'chug', 'chop', 'scratch', 'polka', 'reel', 'motown', 'pompe', 'skank', 'tight', 'uke'];

export const STRUMS: Record<Strummed, { quiet: string[]; loud: string[] }> = {
  // The reggae skank: a short, hard chop on two and four, on the top strings, damped at once; when it's loud, a
  // second chop an 8th after (the "bubble"'s "chk-a").
  skank: { quiet: ['....D.......D...'], loud: ['....D.U.....D.U.', '....D.......D.U.', '....D.x.....D.x.'] },
  // Metal's tight rhythm in the other bands: palm-muted 8ths on a power chord, an accent ringing on the push.
  tight: { quiet: ['p.p.p.p.p.p.p.p.', 'p.p.p.p.p.p.D-p.'], loud: ['p.p.D-p.p.p.D-p.', 'D-p.p.p.D-p.p.D-', 'p.ppD-p.p.ppD---'] },
  // The ukulele: the island strum, down, down-up, up-down-up, the chk on the backbeat when it drives.
  uke: { quiet: ['D---D-U---U-D-U-', 'D---D-U-D---D-U-'], loud: ['D-D-xUDUD-D-xUDU', 'D---DUxUD-DUxUDU'] },
  // La pompe (French chanson, 20 Nov): a short chop on every beat, the backbeat snapped hardest, an up-stroke ghost
  // into it when it's loud: the swing guitar's engine.
  pompe: { quiet: ['D-..D-..D-..D-..'], loud: ['D-..D-.UD-..D-.U', 'D-..D-.UD-.UD-..'] },
  // Motown's guitar: the chop on two and four with dead scratches around it, a different one at a phrase's end.
  motown: { quiet: ['....D.x.....D.x.', '..x.D...x.x.D...'], loud: ['x.x.D.x.x.x.D.x.', '..x.D.xUx.x.D.x.', 'x...D.x.x.x.DUx.'] },
  // The reel: a banjo or guitar driving 16ths, the backbeat chopped (a dead stroke on two and four), ups never
  // stopping; another pattern turns the phrase round.
  reel: { quiet: ['D.U.D.U.x.U.D.U.', 'D.U.DUD.x.U.DUD.'], loud: ['DUDUDUDUxUDUDUDU', 'DUDUDUDUxUDUDUxU', 'DUDUxUDUDUDUxUDU'] },
  // The polka and the reel: the oom-pah's "pah" on every off-beat, hard (the same attack as ska's skank, in a folk
  // band), with ups driving between when it's loud.
  polka: { quiet: ['..D...D...D...D.', '..D...D...D.x.D.'], loud: ['..D.U.D...D.U.D.', 'x.D.U.D.x.D.U.DU'] },
  // Motown: short chops on two and four, with the snare and tambourine.
  chop: { quiet: ['....D-......D-..'], loud: ['....D-......D-..', '....D-.U....D-..'] },
  // The chicken scratch: 16ths of dead strokes, the chord cutting through on its accents (soul and funk), on the
  // top strings.
  scratch: { quiet: ['x.x.D.x.x.x.D.x.', 'x.D.x.x.x.D.x.x.'], loud: ['xxDxxxUxxDxxxUxx', 'xDxxxxDUxxDxxxUx', 'DxxxxUxDxxDxxUxx'] },
  // The beat-group strum: the chk on 2 and 4, ups between.
  strum: { quiet: ['D---xU-UD---xU-U', 'D-D-xU-UD-D-xU-U'], loud: ['D-D-xUDUD-DUxUDU', 'D-DUxUDUD-DUxU-U'] },
  // Power chords: palm-muted and tense in the verse, ringing open in the chorus (grunge's quiet, then loud).
  power: { quiet: ['p.p.p.p.p.p.p.D-', 'p.p.p.p.p.p.D---'], loud: ['D-------D-------', 'D---D---D---D-UD', 'D-D-D-D-D-D-D-D-'] },
  // Metal: 16th chugs, accents ringing out.
  chug: { quiet: ['p.ppp.ppp.ppp.pp', 'p.p.p.p.ppppD-p.'], loud: ['pppppppD-pppppD-', 'p.ppD-p.ppp.D-p.', 'ppppD---ppppD-pp'] },
};

/** A bar strummed on the guitar: each stroke a sweep of the strings (the live player spreads them in time). */
function strummed(ctx: BarContext, style: Strummed): NoteEvent[] {
  // Chops and scratches on the top strings (three or four), as soul guitarists play them; power chords low.
  const full = guitarVoicing(ctx.chord);
  const voicing =
    style === 'uke' ? ukeVoicing(ctx.chord)
    : style === 'strum' ? full
    : style === 'chop' || style === 'polka' || style === 'reel' || style === 'pompe' ? full.slice(-4)
    : style === 'scratch' || style === 'motown' || style === 'skank' ? full.slice(-3)
    : powerChord(ctx.chord);
  const loud = ctx.intent.energy >= 0.62 || ctx.section.kind === 'drop';
  // (The style's own patterns belong to its own playing, not to another rhythm guitarist's.)
  const own = style === ctx.family.playing.chords ? ctx.family.strums : undefined;
  const set = own ?? (loud ? STRUMS[style].loud : STRUMS[style].quiet);
  const main = makeRng(ctx.pattern, `chords/strum/${loud}`).int(0, set.length - 1);
  // The fourth bar of a phrase: another pattern, so it turns round.
  const which = ctx.inSection % 4 === 3 && set.length > 1 ? (main + 1) % set.length : main;
  let pattern = ctx.section.kind === 'break' ? 'D---------------' : set[which]!;
  // Richness (20 Nov: strums ignored it): stripped back, the main strokes only (no ups, no dead strokes); rich, an up
  // stroke on every empty off-beat 8th. The middle is the pattern as written.
  const richness = ctx.intent.richness ?? 0.5;
  // (The dead strokes are the scratch's, the chug's and Motown's character: stripped back, those lose only their ups.)
  if (richness < 0.35) pattern = pattern.replace(style === 'scratch' || style === 'chug' || style === 'motown' ? /U/g : /[Ux]/g, '.');
  else if (richness > 0.65) pattern = [...pattern].map((c, i) => (c === '.' && i % 4 === 2 ? 'U' : c)).join('');
  const rng = ctx.rng('chords/strum');
  const out: NoteEvent[] = [];
  // (The tight 8ths are three damped strings where a strum is six: dug in harder, to sit at the strum's level.)
  const level = 0.55 + 0.3 * ctx.intent.energy + (style === 'tight' ? 0.2 : 0);
  for (let step = 0; step < 16; step++) {
    const c = pattern[step]!;
    if (c === '-' || c === '.') continue;
    let next = step + 1;
    while (next < 16 && pattern[next] === '-') next++;
    // (The skank is damped as soon as it's struck: its chop is all there is.)
    const length = style === 'skank' ? STEP * 0.6 : (next - step) * STEP - STEP / 8;
    const accent = step % 4 === 0 ? 0.08 : step % 2 === 0 ? 0.02 : -0.05;
    const v = Math.max(0.25, Math.min(1, level + accent + 0.06 * (rng.next() - 0.5)));
    if (c === 'D' || c === 'x') {
      voicing.forEach((pitch, order) =>
        out.push({ tick: at(ctx, step), length: c === 'x' ? STEP : length, pitch, velocity: c === 'x' ? v * 0.75 : v, role: 'chords', voice: 'guitar', stroke: { dir: 'down', order, ...(c === 'x' ? { mute: 'dead' as const } : {}) } }),
      );
    } else if (c === 'U') {
      // An up stroke catches the top three or four strings, high first.
      const top = style === 'uke' ? [...voicing].reverse() : voicing.slice(-Math.min(voicing.length, style === 'strum' ? 4 : 2)).reverse();
      top.forEach((pitch, order) => out.push({ tick: at(ctx, step), length, pitch, velocity: v * 0.85, role: 'chords', voice: 'guitar', stroke: { dir: 'up', order } }));
    } else if (c === 'p') {
      // Palm muted: the low strings only, damped.
      voicing.slice(0, style === 'tight' ? 3 : 2).forEach((pitch, order) => out.push({ tick: at(ctx, step), length: Math.min(length, 2 * STEP), pitch, velocity: style === 'tight' ? Math.min(1, v * 1.1) : v * 0.9, role: 'chords', voice: 'guitar', stroke: { dir: 'down', order, mute: 'palm' } }));
    }
  }
  return out;
}

/**
 * A bar picked, not strummed (the guitar plan, step 2): each string a note of its own, as the hand plays them.
 *  - boomchick: country's bass note on one and three (the root, then another bass string), the chord brushed on two
 *    and four, with an up-stroke after it when it's loud ("boom-chicka").
 *  - travis: the thumb alternating two bass strings on every beat, the fingers pinching the top strings on the
 *    off-beats between (Merle Travis, and every folk fingerpicker since).
 *  - arpeggio: the chord picked out in 8ths, up and back down, each string left ringing (the chanson's guitar, the
 *    beat groups' quieter verses).
 *  - roll: the banjo's forward roll, thumb, index, middle round three strings and the high drone, a 16th each, the
 *    thumb's notes falling 3 + 3 + 2.
 * Stripped back (low richness), the fingers' off-beat notes thin out; the bass and the beats stay.
 */
function picked(ctx: BarContext, style: 'boomchick' | 'travis' | 'arpeggio' | 'roll'): NoteEvent[] {
  if (ctx.section.kind === 'break') return strummed(ctx, 'strum');
  const v = guitarVoicing(ctx.chord);
  const loud = ctx.intent.energy >= 0.62 || ctx.section.kind === 'drop';
  // (One string at a time against a strum's six: picked harder, so the part sits at the strum's level; the banjo's
  // roll, every 16th ringing on, less so.)
  const level = (style === 'roll' ? 0.5 : 0.72) + 0.3 * ctx.intent.energy;
  const sparse = (ctx.intent.richness ?? 0.5) < 0.35;
  const rng = ctx.rng('chords/picked');
  const out: NoteEvent[] = [];
  const note = (step: number, pitch: number, steps: number, vel: number, stroke?: NoteEvent['stroke']) =>
    out.push({ tick: at(ctx, step), length: Math.min(steps, 16 - step) * STEP - STEP / 8, pitch, velocity: Math.max(0.25, Math.min(1, vel + 0.05 * (rng.next() - 0.5))), role: 'chords', voice: 'guitar', ...(stroke ? { stroke } : {}) });
  const top = v.slice(-4);
  const bass2 = v[Math.min(v.length - 1, 2)]!;
  if (style === 'boomchick') {
    // The other bass note: the fifth below the root where the low string has it, else the next string up.
    const fifth = v[0]! - 5 >= 40 && ctx.chord.tones.some((t) => pc(t - ctx.chord.root) === 7) ? v[0]! - 5 : v[1]!;
    note(0, v[0]!, 4, level + 0.05);
    note(8, fifth, 4, level);
    for (const step of [4, 12]) top.forEach((p, order) => note(step, p, 1.5, level - 0.05, { dir: 'down', order }));
    if (loud) for (const step of [6, 14]) [...top].slice(-3).reverse().forEach((p, order) => note(step, p, 1.5, level - 0.15, { dir: 'up', order }));
  } else if (style === 'travis') {
    // Thumb: root, the third string down, the second, the third again; each rings until it is next played.
    [v[0]!, bass2, v[1]!, bass2].forEach((p, i) => note(i * 4, p, 4, level + (i % 2 ? -0.05 : 0.03)));
    // Fingers: the top note pinched with the root on one, then the top two strings between the beats.
    const hi = v[v.length - 1]!;
    const mid = v[v.length - 2]!;
    note(0, hi, 6, level);
    const fingers: [number, number][] = loud ? [[2, mid], [6, hi], [10, mid], [14, hi]] : [[6, mid], [10, hi], [14, mid]];
    for (const [step, p] of fingers) if (!sparse || step === 10) note(step, p, 4, level - 0.08);
  } else if (style === 'arpeggio') {
    // Up the strings and back: bass, then the next ones up, a peak, and down again (never the bass twice).
    const order = [0, 2, 3, 4, 5, 4, 3, 2].map((i) => Math.min(i, v.length - 1));
    order.forEach((i, k) => {
      if (sparse && k % 2 === 1) return;
      // (Loud, a 16th pick-up into the top: the hand quickens.)
      note(k * 2, v[i]!, k === 0 ? 16 : 6, level + (k === 0 ? 0.05 : k === 4 ? 0.02 : -0.06));
    });
    if (loud && v.length > 4) note(7, v[v.length - 2]!, 2, level - 0.12);
  } else {
    // The banjo: its three top strings and the high drone (the chord's root up in the drone's place).
    const [a, b, c] = v.slice(-3) as [number, number, number];
    const root = pc(ctx.chord.root);
    const drone = 62 + ((root - 62 + 120) % 12);
    const roll = [a, b, c, drone, b, c, a, c];
    for (let step = 0; step < 16; step++) {
      const k = step % 8;
      const thumb = k === 0 || k === 3 || k === 6;
      if (!loud && !thumb && step % 2 === 1) continue;
      if (sparse && !thumb) continue;
      note(step, roll[k]!, 2, level + (thumb ? 0.04 : -0.08));
    }
  }
  return out.sort((x, y) => x.tick - y.tick);
}

/** A chord player's bar: step, length, weight. */
type Figure = [number, number, number][];
/**
 * The ways of playing each kind of chord part (25 Nov: they had only the one each, so a new take of the rhythm changed
 * nothing in 17 styles): a piece has one, the first (the style's plainest) oftenest.
 */
const FIGURES: Record<'held' | 'offbeat' | 'tresillo' | 'pulse' | 'pad', Figure[]> = {
  held: [
    [[0, 6, 0.75], [6, 3, 0.6]], // on the one, and the and-of-two
    [[0, 3, 0.75], [3, 5, 0.6]], // a dotted answer
    [[0, 10, 0.72], [10, 4, 0.58]], // held, then the and-of-three
    [[0, 4, 0.74], [7, 3, 0.58], [11, 4, 0.55]], // dragging
    [[0, 3, 0.74], [6, 2, 0.58], [11, 4, 0.58]], // three, three-ish, and late
  ],
  offbeat: [
    [[2, 2, 0.7], [6, 2, 0.7], [10, 2, 0.7], [14, 2, 0.7]],
    [[2, 1, 0.7], [3, 1, 0.55], [6, 2, 0.7], [10, 1, 0.7], [11, 1, 0.55], [14, 2, 0.7]],
    [[2, 2, 0.7], [5, 1, 0.55], [6, 2, 0.7], [10, 2, 0.7], [13, 1, 0.55], [14, 2, 0.7]],
    [[2, 2, 0.7], [6, 1, 0.7], [7, 2, 0.6], [10, 2, 0.7], [14, 2, 0.7]],
  ],
  tresillo: [
    [[0, 3, 0.72], [3, 3, 0.6], [6, 2, 0.64], [8, 3, 0.7], [11, 3, 0.6], [14, 2, 0.64]],
    [[0, 3, 0.72], [3, 1, 0.5], [4, 2, 0.62], [6, 2, 0.66], [8, 3, 0.7], [11, 1, 0.5], [12, 2, 0.62], [14, 2, 0.66]], // habanera
    [[0, 2, 0.72], [2, 1, 0.56], [3, 2, 0.64], [5, 1, 0.52], [6, 2, 0.64], [8, 2, 0.7], [10, 1, 0.56], [11, 2, 0.64], [13, 1, 0.52], [14, 2, 0.64]], // cinquillo
    [[3, 3, 0.66], [6, 2, 0.66], [11, 3, 0.66], [14, 2, 0.66]], // with the snare
  ],
  pulse: [
    [0, 2, 4, 6, 8, 10, 12, 14].map((s) => [s, 1.6, s % 4 === 0 ? 0.64 : 0.54]),
    [[0, 2.9, 0.66], [4, 2.9, 0.58], [8, 2.9, 0.64], [12, 1.8, 0.58], [14, 1.8, 0.56]], // fours, with a push
    [[0, 1.9, 0.66], [3, 0.9, 0.5], [4, 2.9, 0.6], [8, 1.9, 0.64], [11, 0.9, 0.5], [12, 2.9, 0.6]], // dum, da-dum
    [[0, 1.9, 0.66], [3, 1.9, 0.58], [6, 1.6, 0.58], [8, 1.6, 0.62], [10, 1.6, 0.54], [12, 1.6, 0.6], [14, 1.6, 0.54]], // three-three-two, then 8ths
  ],
  pad: [
    [[0, 16, 0.62]],
    [[0, 10, 0.62], [10, 6, 0.56]],
    [[0, 6, 0.62], [6, 10, 0.58]],
    [[0, 3, 0.6], [3, 3, 0.54], [6, 10, 0.58]],
  ],
};
/** The piece's way (or another take's): the plainest twice as likely as any other. */
function figure(ctx: BarContext, of: Figure[]): Figure {
  return of[Math.max(0, makeRng(ctx.pattern, 'chords/figure').int(-1, of.length - 1))]!;
}

export function chords(ctx: BarContext): NoteEvent[] {
  if (!ctx.section.roles.includes('chords')) return [];
  // The piece's rhythm guitarist, where its style has more than one (families/rhythm.ts).
  const playing = rhythmFor(ctx.family, ctx.sketch.seed).playing;
  const hand = handFor(ctx.family.id, playing);
  const ornate = hand && playHand(ctx, hand, 16);
  if (ornate) return ornate;
  if (playing === 'three') return picked(ctx, 'travis');
  if (STRUMMED.includes(playing)) return strummed(ctx, playing as Strummed);
  if (playing === 'boomchick' || playing === 'travis' || playing === 'arpeggio' || playing === 'roll') return picked(ctx, playing);
  const voicing = voicingAt(ctx);
  const out: NoteEvent[] = [];
  const add = (step: number, length: number, velocity: number, notes = voicing) => {
    for (const pitch of notes) out.push({ tick: at(ctx, step), length: length * STEP, pitch, velocity, role: 'chords' });
  };
  const style = ctx.family.playing.chords;
  if (style === 'ripple' || style === 'nocturne') {
    // The chord's root low, its third and fifth above (a seventh where it has one).
    const root = bassRoot(ctx.chord, style === 'nocturne' ? 36 : 45);
    const [, third = 4, fifth = 7] = ctx.chord.intervals;
    const level = 0.4 + 0.25 * ctx.intent.energy;
    if (style === 'ripple') {
      // One figure for the whole piece (a minimalist's cell, chosen once, never by the bar): up and back, the root
      // and fifth rocking, or up through the chord.
      const cells = [[0, 2, 3, 2], [0, 1, 2, 3], [0, 2, 1, 2], [0, 3, 2, 1]];
      const cell = cells[makeRng(ctx.pattern, 'ripple').int(0, cells.length - 1)]!;
      const tones = [root, root + fifth, root + 12, root + 12 + third];
      for (let k = 0; k < 8; k++) {
        const pitch = tones[cell[k % 4]!]!;
        out.push({ tick: at(ctx, 2 * k), length: Math.min(2.4, 16 - 2 * k) * STEP, pitch, velocity: level + (k % 4 === 0 ? 0.08 : 0), role: 'chords' });
      }
    } else {
      // The sweep: root, fifth, octave, tenth (the third an octave up), the twelfth or seventh at the top, and down;
      // the root held half the bar under the pedal, the rest ringing on a while (to the bar's end they rubbed
      // against the tune and the turnaround's next chord).
      // (The fifth at the top, not the seventh: a major seventh rubbed a semitone against the tune on the tonic.)
      const top = root + 19;
      const sweep = [root, root + fifth, root + 12, root + 12 + third, top, root + 12 + third, root + 12, root + fifth];
      sweep.forEach((pitch, k) => out.push({ tick: at(ctx, 2 * k), length: Math.min(k === 0 ? 8 : 6, 16 - 2 * k) * STEP, pitch, velocity: level + (k === 0 ? 0.1 : k === 4 ? 0.03 : -0.05), role: 'chords' }));
    }
    return out;
  }
  if (ctx.section.kind === 'build' && buildPlan(ctx.sketch, ctx.family, ctx.section.id).layers.includes('stabs')) {
    // Stabs that speed up with the build: 8ths, then 16ths for the last half, short and rising in strength.
    const p = ctx.inSection / ctx.section.bars;
    const every = p < 0.5 ? 2 : 1;
    for (let step = 0; step < 16; step += every) {
      const v = 0.45 + 0.45 * Math.min(1, (ctx.inSection * 16 + step) / (ctx.section.bars * 16));
      add(step, every * 0.6, v);
    }
    return out;
  }
  if (ctx.section.kind === 'break' || style === 'pad') {
    // Held through the bar: breaks everywhere, and every bar in pad styles.
    // (A dance or hip-hop pad moves in the bar too, struck again off the beat, in some pieces.)
    if (style === 'pad' && ctx.section.kind !== 'break' && (ctx.family.group === 'Dance' || ctx.family.group === 'Hip-hop')) for (const [step, length, v] of figure(ctx, FIGURES.pad)) add(step, length, v);
    else add(0, 16, style === 'pad' ? 0.62 : 0.6);
  } else if (style === 'bossa') {
    // Bossa comping, as a guitarist's fingers would: short, soft chords off the beat. The piece has its pattern; the
    // end of each phrase plays another, and now and then a stroke is left out or added, so it breathes.
    const shapes: [number, number][][] = [
      [[0, 2], [3, 2], [6, 3], [10, 2], [13, 3]],
      [[0, 2], [2, 2], [5, 2], [8, 2], [10, 2], [13, 2]],
      [[0, 3], [3, 2], [7, 2], [10, 3], [14, 2]],
      [[0, 2], [4, 2], [6, 2], [10, 2], [12, 2], [14, 2]],
    ];
    const main = makeRng(ctx.pattern, 'chords/bossa').int(0, 1);
    const vary = ctx.rng('chords/bossa/bar');
    const shape = ctx.inSection % 4 === 3 ? shapes[vary.int(2, 3)]! : shapes[main]!.filter((_, i) => i === 0 || !vary.chance(0.12));
    shape.forEach(([step, length], i) => add(step, length, (i === 0 ? 0.6 : 0.52) + 0.06 * (vary.next() - 0.5)));
  } else if (style === 'tresillo') {
    // The Latin strum: 3+3+2, twice a bar, the first of each group leaning in.
    for (const [step, length, v] of figure(ctx, FIGURES.tresillo)) add(step, length, v);
  } else if (style === 'offbeat') {
    // Disco: stabs on every off-beat, plain or with a second one skipping after; on the fourth bar of a phrase, an extra
    // push before the last.
    const own = figure(ctx, FIGURES.offbeat);
    const rhythm: Figure = ctx.inSection % 4 === 3 ? [...own.filter(([st]) => st < 10), [10, 1, 0.7], [11, 2, 0.7], [14, 2, 0.7]] : own;
    rhythm.forEach(([step, length, v]) => add(step, length, v));
  } else if (style === 'pulse') {
    // The pumping piano: chords on every 8th, the beats a little stronger (the 70s pop piano).
    for (const [step, length, v] of figure(ctx, FIGURES.pulse)) add(step, length, v);
  } else if (style === 'sway') {
    // Furniture music: the chord comes on beat two, soft, and is held, over the bass's low note on one.
    add(4, 11.5, 0.4 + 0.08 * ctx.intent.energy);
  } else if (style === 'comp') {
    // Jazz comping: a pianist's left hand, a different rhythm each bar from a small vocabulary (the Charleston, its
    // reverse, on the and of one, pushes), short and light, with a rest bar now and then.
    const vocabulary: [number, number, number][][] = [
      [[0, 3, 0.62], [6, 2, 0.5]], // the Charleston
      [[2, 2, 0.55], [8, 3, 0.58]], // reverse
      [[2, 2, 0.55], [10, 2, 0.5]],
      [[0, 4, 0.6], [11, 2, 0.48]],
      [[6, 2, 0.52], [12, 3, 0.56]],
      [[0, 2, 0.58], [3, 2, 0.48], [10, 3, 0.52]],
    ];
    const rng = ctx.rng('chords/comp');
    const shape = rng.chance(0.08) ? [] : vocabulary[rng.int(0, vocabulary.length - 1)]!;
    for (const [step, length, v] of shape) add(step, length, v + 0.06 * (rng.next() - 0.5));
  } else if (style === 'stabs') {
    // One rhythm for the piece; on the fourth bar of each phrase, a different one, so the loop never quite repeats.
    const main = makeRng(ctx.pattern, 'chords/rhythm').int(0, STAB_RHYTHMS.length - 1);
    const which = ctx.inSection % 4 === 3 ? (main + 1 + ctx.rng('chords/variant').int(0, STAB_RHYTHMS.length - 2)) % STAB_RHYTHMS.length : main;
    STAB_RHYTHMS[which]!.forEach(([step, length], i) => add(step, length, i === 0 ? 0.8 : 0.68));
  } else {
    // Hip-hop: a left-hand root, a held chord on 1 and a lazy stab on the and-of-2.
    out.push({ tick: at(ctx, 0), length: 8 * STEP, pitch: bassRoot(ctx.chord, bassLowest(ctx.family)) + 12, velocity: 0.65, role: 'chords' });
    for (const [step, length, v] of ctx.family.group === 'Classical' ? FIGURES.held[0]! : figure(ctx, FIGURES.held)) add(step, length, v);
  }
  return richen(ctx, pushInto(ctx, out, voicing));
}

/**
 * Richness in the chords. Stripped back: the sevenths and ninths fall away (to the triad) and the comping thins to
 * its first stroke and a few others. Rich: a ninth joins the chord where it rubs with nothing, and a soft extra stroke
 * fills a gap now and then.
 */
function richen(ctx: BarContext, out: NoteEvent[]): NoteEvent[] {
  const r = ctx.intent.richness;
  if (out.length === 0 || (r >= 0.35 && r <= 0.65)) return out;
  const rng = ctx.rng('chords/richness');
  const ticks = [...new Set(out.map((e) => e.tick))].sort((a, b) => a - b);
  const rootPc = pc(ctx.chord.root);
  if (r < 0.35) {
    const s = (0.35 - r) / 0.35;
    const keepTicks = new Set(ticks.filter((t, i) => i === 0 || !rng.chance(s * 0.6)));
    const triad = rng.chance(s);
    return out.filter((e) => {
      if (!keepTicks.has(e.tick)) return false;
      if (!triad) return true;
      const iv = (pc(e.pitch) - rootPc + 12) % 12;
      const extension = iv === 10 || iv === 11 || iv === 1 || iv === 2;
      return !extension || out.filter((x) => x.tick === e.tick).length <= 3;
    });
  }
  const t = (r - 0.65) / 0.35;
  const tune = ctx.section.roles.includes('hook') ? hook(ctx, motifOf(ctx.sketch)).map((n) => pc(n.pitch)) : [];
  const ninth = (rootPc + 2) % 12;
  const tones = ctx.chord.tones.map((x) => pc(x));
  const clashes = (p: number, others: number[]) => [...others, ...tune].some((o) => Math.abs(p - o) % 12 === 1 || Math.abs(o - p) % 12 === 11);
  const extra: NoteEvent[] = [];
  if (!tones.includes(ninth) && !tones.some((x) => (x - ninth + 12) % 12 === 1 || (ninth - x + 12) % 12 === 1) && rng.chance(t)) {
    for (const tick of ticks) {
      const stroke = out.filter((e) => e.tick === tick);
      const top = Math.max(...stroke.map((e) => e.pitch));
      const options = [top - 12, top - 24, top + 12].map((p) => p - (pc(p) - ninth + 12) % 12).filter((p) => p >= 55 && p <= 84);
      const p = options.find((q) => !clashes(q, stroke.map((e) => e.pitch)));
      if (p !== undefined) extra.push({ ...stroke[0]!, pitch: p, velocity: stroke[0]!.velocity * 0.85 });
    }
  }
  // A soft extra stroke in a gap (comping styles only), a little of the time.
  const style = ctx.family.playing.chords;
  if ((style === 'bossa' || style === 'comp' || style === 'stabs' || style === 'offbeat' || style === 'tresillo') && rng.chance(0.5 * t)) {
    const first = out.filter((e) => e.tick === ticks[0]);
    const gaps = [2, 6, 10].map((st) => at(ctx, st)).filter((tk) => !out.some((e) => e.tick <= tk && e.tick + e.length > tk));
    if (gaps.length && first.length) {
      const tk = gaps[rng.int(0, gaps.length - 1)]!;
      for (const e of first) extra.push({ ...e, tick: tk, length: STEP * 1.5, velocity: e.velocity * 0.7 });
    }
  }
  return [...out, ...extra].sort((a, b) => a.tick - b.tick);
}

/** Pushing into the change: the last stroke before a new chord plays the new chord, an 8th early. */
function pushInto(ctx: BarContext, out: NoteEvent[], voicing: number[]): NoteEvent[] {
  const pushed = anticipates(ctx);
  if (pushed) {
    const cut = at(ctx, 14);
    const kept = out.filter((e) => e.tick < cut).map((e) => (e.tick + e.length > cut ? { ...e, length: cut - e.tick } : e));
    const next = voiceLead(pushed, voicing);
    const v = Math.max(0.5, ...out.map((e) => e.velocity)) * 0.95;
    return [...kept, ...next.map((pitch) => ({ tick: cut, length: 2 * STEP, pitch, velocity: v, role: 'chords' as const }))];
  }
  return out;
}

// ---- Hook --------------------------------------------------------------------------------------------------

/** Hook rhythms over two bars: [32nd-of-a-2-bar-phrase position in 16ths, length]. */
const HOOK_RHYTHMS: [number, number][][] = [
  [[0, 3], [3, 2], [5, 3], [8, 4], [12, 2], [14, 2], [16, 3], [19, 3], [22, 2], [24, 8]], // the proof hook
  [[0, 2], [2, 2], [4, 4], [10, 2], [12, 4], [16, 2], [18, 2], [20, 4], [26, 6]],
  [[2, 2], [4, 2], [6, 4], [12, 2], [14, 2], [18, 2], [20, 2], [22, 4], [28, 4]],
];

/**
 * Tune rhythms with room in them (the crooner's, a harmony group's lead): a line, a long held note, then space where
 * the band or the group answers (the author, 20 Nov: "the lead holds the note… followed by the rhythm… a sort of
 * call-and-response").
 */
const OPEN_RHYTHMS: [number, number][][] = [
  [[0, 3], [3, 1], [4, 4], [8, 12]],
  [[2, 2], [4, 2], [6, 2], [8, 2], [10, 12]],
  [[0, 4], [4, 2], [6, 2], [8, 14]],
  [[0, 2], [2, 2], [4, 2], [6, 2], [8, 3], [11, 11]],
];

/**
 * The hook's rhythm, built from a bar-long cell (23 Nov, the author: "the hook root itself becomes over-familiar";
 * every style had drawn on the same three rhythms). The first bar is a cell; the second either says it again with its
 * last note held, or answers it with a closing figure ending on a long note. Busy cells for the sharp-beat styles,
 * spacious ones for the rest; the three classic rhythms still come round now and then.
 */
type Feel = 'busy' | 'even' | 'space';
const CELLS: { feel: Feel; notes: [number, number][] }[] = [
  { feel: 'even', notes: [[0, 4], [4, 4], [8, 4], [12, 4]] },
  { feel: 'even', notes: [[0, 3], [3, 3], [6, 2], [8, 4], [12, 4]] }, // 3+3+2
  { feel: 'even', notes: [[0, 2], [2, 2], [4, 4], [10, 2], [12, 4]] },
  { feel: 'space', notes: [[2, 2], [4, 2], [6, 4], [12, 4]] }, // in after the one
  { feel: 'space', notes: [[0, 6], [6, 2], [8, 4], [12, 4]] }, // long, short
  { feel: 'busy', notes: [[0, 2], [2, 2], [4, 2], [6, 2], [8, 8]] }, // a run into a held note
  { feel: 'even', notes: [[0, 3], [3, 1], [4, 4], [8, 3], [11, 1], [12, 4]] }, // dotted
  { feel: 'even', notes: [[0, 4], [6, 2], [8, 2], [10, 6]] }, // pushed
  { feel: 'busy', notes: [[2, 2], [6, 2], [8, 2], [10, 2], [12, 4]] }, // off the beat
  { feel: 'busy', notes: [[0, 1], [1, 1], [2, 2], [4, 4], [8, 1], [9, 1], [10, 2], [12, 4]] }, // a riff
  { feel: 'space', notes: [[0, 8], [8, 4], [12, 4]] },
  { feel: 'busy', notes: [[0, 2], [3, 2], [6, 2], [8, 2], [11, 5]] }, // across the beat
  { feel: 'space', notes: [[4, 4], [8, 2], [10, 2], [12, 4]] }, // resting on the one
  { feel: 'even', notes: [[0, 2], [2, 6], [8, 2], [10, 6]] }, // short-long, twice
];
const CLOSERS: [number, number][][] = [
  [[0, 4], [4, 12]],
  [[0, 2], [2, 2], [4, 12]],
  [[0, 3], [3, 3], [6, 10]],
  [[0, 4], [4, 4], [8, 8]],
  [[2, 2], [4, 2], [6, 10]],
  [[0, 2], [2, 2], [4, 2], [6, 2], [8, 8]],
  [[0, 6], [6, 10]],
];

/**
 * Hook games, for a hook written first (26 Nov, the author: hook-first pieces "very much on the beat… the hook can do a bit more…
 * borrow for something more classical or with triplets or other hook games"). Two bars each.
 */
const GAMES: [number, number][][] = [
  // Dotted, as a classical theme is: long-short, long-short, then held.
  [[0, 3], [3, 1], [4, 3], [7, 1], [8, 8], [16, 3], [19, 1], [20, 3], [23, 1], [24, 8]],
  // The Scotch snap: short on the beat, long after it.
  [[0, 1], [1, 3], [4, 1], [5, 3], [8, 8], [16, 1], [17, 3], [20, 4], [24, 8]],
  // Over the bar line: the line arrives early, held into the next bar.
  [[0, 4], [4, 2], [6, 4], [10, 4], [14, 6], [20, 2], [22, 10]],
  // After the one: a breath on the downbeat, then in.
  [[2, 2], [4, 2], [6, 6], [12, 2], [14, 2], [18, 2], [20, 2], [22, 10]],
  // Three against two (a hemiola): dotted quarters across the bar.
  [[0, 6], [6, 6], [12, 4], [16, 6], [22, 6], [28, 4]],
  // A turn round the note, then a leap and a fall (classical ornament as the hook).
  [[0, 2], [2, 1], [3, 1], [4, 4], [8, 6], [14, 2], [16, 2], [18, 1], [19, 1], [20, 12]],
  // Across the beat in 8ths, three and three and two.
  [[0, 3], [3, 3], [6, 2], [8, 3], [11, 3], [14, 2], [16, 3], [19, 3], [22, 10]],
  // On the 'and' each time: every note off the beat.
  [[2, 2], [6, 2], [10, 4], [18, 2], [22, 2], [26, 6]],
  // A push into each bar: the last 8th of the bar before, held.
  [[0, 2], [2, 2], [4, 2], [6, 8], [14, 2], [16, 2], [18, 2], [20, 2], [22, 10]],
];

/**
 * A hook's game (26 Nov): off the beat mostly, triplets now and then (they had been over half the games: a new watermark in the
 * making), and the style's own rhythms where it has them, so a style keeps its accent.
 */
function hookGame(sketch: Sketch, rng: Rng): [number, number][] {
  const own = FEELS[sketch.familyId]?.cells ?? [];
  const triplets = sketch.familyId !== 'anthem' && rng.chance(0.3);
  const pool = triplets ? [...TRIPLETS, ...SUNG_TRIPLETS] : [...GAMES, ...PUSHED, ...CHARLESTON, ...own];
  const cell = pool[rng.int(0, pool.length - 1)]!;
  // Where the style answers its tune (crooners, harmony groups): the line done by the third beat of each bar, so there is room for
  // the answer.
  if (FAMILIES[sketch.familyId]?.rhythms !== 'open') return cell;
  return cell.filter(([st]) => st % 16 < 9).map(([st, len]): [number, number] => [st, Math.max(1, Math.min(len, 9 - (st % 16)))]);
}

/** Whether a hook over chords chosen first plays a game with its rhythm (its own stream). */
const gamed = (sketch: Sketch): boolean => !sketch.meter && !AS_WRITTEN.has(sketch.familyId) && makeRng(sketch.seed, 'hook/game').chance(shareAt(HOOK_GAMES, sketch.adventure));

export function hookRhythm(sketch: Sketch, rng: Rng): [number, number][] {
  const f = FAMILIES[sketch.familyId];
  // A hook written first plays a game with its rhythm, most of the time: triplets, dots, snaps, over the bar, after the one, three
  // against two.
  if (sketch.hookFirst && rng.chance(shareAt(0.75, sketch.adventure))) return hookGame(sketch, rng);
  // A hook over chords chosen first plays one now and then too (its own stream: the rest of the style's hooks stay as they were).
  // Not where the tune is a crowd's or a machine's.
  if (gamed(sketch)) {
    const games = makeRng(sketch.seed, 'hook/game');
    games.next();
    return hookGame(sketch, games);
  }
  // The style's own rhythms, most of the time where it has them (feels.ts).
  const own = FEELS[sketch.familyId];
  if (own && rng.chance(own.share)) return own.cells[rng.int(0, own.cells.length - 1)]!;
  if (f?.hookCells?.length && rng.chance(f.hookCellsShare ?? 0.75)) return f.hookCells[rng.int(0, f.hookCells.length - 1)]!;
  if (f?.rhythms === 'open' || (f?.rhythms === 'mixed' && rng.chance(0.4))) return OPEN_RHYTHMS[rng.int(0, OPEN_RHYTHMS.length - 1)]!;
  if (rng.chance(0.15)) return HOOK_RHYTHMS[rng.int(0, HOOK_RHYTHMS.length - 1)]!;
  const busy = !!f && rhythmic(f);
  const cells = CELLS.filter((c) => (busy ? c.feel !== 'space' : c.feel !== 'busy'));
  const cell = cells[rng.int(0, cells.length - 1)]!.notes;
  const again = rng.chance(0.4);
  const second = again ? cell.map(([st, len], i, a): [number, number] => (i === a.length - 1 ? [st, 16 - st] : [st, len])) : CLOSERS[rng.int(0, CLOSERS.length - 1)]!;
  return [...cell, ...second.map(([st, len]): [number, number] => [st + 16, len])];
}

/**
 * The shapes a hook's line can take (23 Nov): rising to a peak and back, falling from the top, climbing, dipping and
 * coming back, swinging between two places. A candidate follows one, a little loosely; or wanders by step, as before.
 */
const CONTOURS: ((x: number) => number)[] = [
  (x) => Math.sin(Math.PI * x),
  (x) => 1 - x,
  (x) => x,
  (x) => 1 - Math.sin(Math.PI * x),
  (x) => (Math.round(x * 6) % 2 ? 1 : 0.3),
];

/**
 * The hook's pitches for a rhythm: 64 candidates (shaped or wandering), scored for the chords on the beats, steps,
 * range and a peak inside; one of the best three, so the scoring doesn't make every hook the same arch.
 */
function writeTune(rhythm: [number, number][], inRange: number[], rng: Rng, plaintive: boolean, chordAt: (k: number) => Chord): number[] {
  // (On the beat, or held a beat or more wherever it starts: a long note off the beat is heard as much as one on it.)
  const strong = mainNotes(rhythm);
  const scored: { pitches: number[]; score: number }[] = [];
  for (let c = 0; c < 64; c++) {
    let raw: number[];
    if (rng.chance(0.5)) {
      let i = rng.int(2, inRange.length - 3);
      raw = rhythm.map(() => {
        i = Math.max(0, Math.min(inRange.length - 1, i + rng.pick([-2, -1, -1, 0, 1, 1, 2])));
        return inRange[i]!;
      });
    } else {
      const shape = CONTOURS[rng.int(0, CONTOURS.length - 1)]!;
      const span = rng.int(3, 7);
      const low = rng.int(0, Math.max(0, inRange.length - 1 - span));
      raw = rhythm.map((_, k) => {
        const x = rhythm.length > 1 ? k / (rhythm.length - 1) : 0;
        const j = Math.round(low + span * shape(x)) + rng.pick([-1, 0, 0, 0, 1]);
        return inRange[Math.max(0, Math.min(inRange.length - 1, j))]!;
      });
    }
    const pitches = cry(raw, rhythm, inRange, plaintive, rng);
    scored.push({ pitches, score: scoreMotif(pitches, strong, chordAt) + (plaintive ? cryScore(pitches, rhythm) : 0) + (OPEN_RHYTHMS.includes(rhythm) ? openScore(pitches) : 0) });
  }
  scored.sort((a, b) => b.score - a.score);
  // One of the best three, while it is nearly as good as the best.
  const near = scored.slice(0, 3).filter((x) => x.score >= scored[0]!.score - 2);
  return near[rng.int(0, near.length - 1)]!.pitches;
}

/** The tune rhythms a style chooses from. */
function rhythmsFor(sketch: Sketch): [number, number][][] {
  const r = FAMILIES[sketch.familyId]?.rhythms;
  // 'mixed': some pieces busy, some with room (Euro-disco pop's held chorus notes).
  return r === 'open' ? OPEN_RHYTHMS : r === 'mixed' ? [...HOOK_RHYTHMS, ...OPEN_RHYTHMS] : HOOK_RHYTHMS;
}

/**
 * The plaintive line (Motown, the crooners; the author, 20 Nov: "a plaintive crying out for help or offering support"):
 * the longest note is the cry, reached by a leap up to the top of the line, and the notes after it sigh down by
 * step. Applied to a candidate before it is scored.
 */
export function cry(pitches: number[], rhythm: [number, number][], inRange: number[], plaintive: boolean, rng: Rng): number[] {
  if (!plaintive) return pitches;
  const longest = rhythm.reduce((best, [, len], k) => (len >= rhythm[best]![1] ? k : best), 0);
  if (longest === 0) return pitches;
  const out = [...pitches];
  const from = inRange.indexOf(out[longest - 1]!);
  const top = Math.min(inRange.length - 1, Math.max(from, 0) + rng.int(3, 4));
  out[longest] = inRange[top]!;
  for (let k = longest + 1, j = top - 1; k < out.length && j >= 0; k++, j--) out[k] = inRange[j]!;
  return out;
}

/** An open line has few notes, so each must move: a note repeated (stuck on one pitch) counts against it. */
function openScore(pitches: number[]): number {
  return -1.5 * pitches.slice(1).filter((p, i) => p === pitches[i]).length;
}

/** How well a candidate cries out: its longest note the highest, leapt up to, sighing down after. */
export function cryScore(pitches: number[], rhythm: [number, number][]): number {
  const longest = rhythm.reduce((best, [, len], k) => (len >= rhythm[best]![1] ? k : best), 0);
  const p = pitches[longest]!;
  let score = 0;
  if (p === Math.max(...pitches)) score += 4;
  if (longest > 0 && p - pitches[longest - 1]! >= 4) score += 3;
  if (longest + 1 < pitches.length && pitches[longest]! - pitches[longest + 1]! <= 2 && pitches[longest]! > pitches[longest + 1]!) score += 2;
  return score;
}

type HookNote = { step: number; length: number; pitch: number };

export interface Motif {
  /** The verse's own tune, where the style has one (26 Nov): its phrases over the verse's chords. */
  verse?: HookNote[][];
  /**
   * Two-bar phrases covering the whole chord cycle: the same rhythm and contour each time (repetition), fitted to
   * the chords beneath, with the last one resolving (the changed ending). A four-bar cycle has a call and an answer.
   */
  segments: HookNote[][];
  /** The first phrase (the call). */
  a: HookNote[];
  /** The last phrase (the answer). */
  b: HookNote[];
}

function scoreMotif(pitches: number[], strong: boolean[], chordsAt: (i: number) => Chord): number {
  let score = 0;
  for (let i = 0; i < pitches.length; i++) {
    if (strong[i]) score += isChordTone(chordsAt(i), pitches[i]!) ? 3 : -2;
    if (i > 0) {
      const d = Math.abs(pitches[i]! - pitches[i - 1]!);
      score += d <= 2 ? 1.5 : d <= 4 ? 0.5 : d > 7 ? -3 : -0.5;
    }
  }
  const span = Math.max(...pitches) - Math.min(...pitches);
  const peak = pitches.indexOf(Math.max(...pitches));
  if (span >= 5 && span <= 12) score += 4;
  if (peak > 0 && peak < pitches.length - 1) score += 3;
  return score;
}

/** The hook's motif for the whole sketch: chosen once, from many candidates, so the hook is the same every time. */
/** The scale's notes the tune may use: G4 down to D4 at the bottom, up to A5, out of the tinkly top register. */
export function tuneTones(sketch: Sketch): number[] {
  const scale = sketch.scale;
  const [lo, hi] = tuneBounds(sketch);
  // (Every scale note in the range, where a range is given: from three steps under the tonic, as written, a piece in B
  // had nothing under F sharp and sat high whatever its range.)
  if (sketch.tune) return Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).filter((n) => scale.contains(n));
  const tones = Array.from({ length: 15 }, (_, i) => scale.degreeMidi(i - 3, 60 + ((scale.tonic + 12 - 0) % 12)));
  return tones.filter((n) => n >= lo && n <= hi);
}

/**
 * Whether a piece's tune cries out (a leap up to its long top note and a sigh back down): every piece in a plaintive style (Motown, the
 * soul ballad), some in a style that cries now and then (country, "normally playing on heartstrings": 16 Dec).
 */
export function cries(sketch: Sketch): boolean {
  const f = FAMILIES[sketch.familyId];
  if (f?.melody === 'plaintive') return true;
  return !!f?.cries && makeRng(sketch.seed, 'hook/cries').chance(shareAt(f.cries, sketch.adventure));
}

/**
 * The piece's theme: its tune's rhythm and contour, as steps of the scale counted from the tonic (0 is the tonic, 7
 * the octave above), before it is fitted to any chords. Later chapters and changes of scenery carry the theme into
 * their own key, mode and chords instead of writing a new tune, so the piece stays itself (the author, 19 Nov:
 * "I want to feel like I haven't changed cars").
 */
export function themeOf(sketch: Sketch): number[] {
  const base = makeRng(sketch.seed, 'hook/motif');
  const rhythm = hookRhythm(sketch, base);
  const plaintive = cries(sketch);
  const inRange = tuneTones(sketch);
  const { chords: cs, barsPerChord } = sketch.progression;
  const chordFor = (step: number) => cs[Math.floor(Math.floor(step / 16) / barsPerChord) % cs.length]!;
  // (As planMotif writes the first chapter's tune: the same rhythm and the same pitches; a hook written first, its own line.)
  if (sketch.hookLine?.seed === sketch.seed) return sketch.hookLine.pitches.map((p) => degreeFromTonic(sketch, p));
  return writeTune(rhythm, inRange, base, plaintive, (k) => chordFor(rhythm[k]![0])).map((p) => degreeFromTonic(sketch, p));
}

/** A tune note as steps of the scale from the tonic below middle C's octave (0 the tonic, 7 its octave). */
function degreeFromTonic(sketch: Sketch, pitch: number): number {
  const s = sketch.scale;
  const root = 60 + (s.tonic % 12);
  for (let d = -14; d <= 21; d++) if (s.degreeMidi(d, root) === pitch) return d;
  return 0;
}

/**
 * Developments of a theme for a later chapter: recognisably the same tune, moved somewhere new, in an order, as a
 * composer develops a motif (24 Nov, the author's classical idea: Beethoven), not chosen by chance:
 *   1. a sequence: its second half a step higher (the tune climbing);
 *   2. fragmentation: its opening cell said again and again, a step higher each time, back to its own ending;
 *   3. an inversion: its last notes turned the other way;
 *   4. the theme itself again (the recapitulation: coming home), and the arc begins once more, a step further each
 *      time round (the sequence the other way, the cell falling).
 */
function develop(theme: number[], variant: number, seed: number): number[] {
  const round = Math.floor((variant - 1) / 4);
  const way = round % 2 === 0 ? 1 : -1;
  const half = Math.floor(theme.length / 2);
  const tail = theme.length >= 8 ? 4 : 2;
  const last = theme.length - 1;
  switch ((variant - 1) % 4) {
    case 0:
      // (The whole second half, its last note too, so a short tune's shape holds: the fitting resolves it.)
      return theme.map((d, i) => (i >= half ? d + way : d));
    case 1: {
      // The cell: the first quarter of the tune (two notes at least), climbing a step each time it's said.
      const cell = Math.max(2, Math.round(theme.length / 4));
      if (theme.length < 2 * cell + 1) return theme.map((d, i) => (i >= half && i < last ? d + way : d));
      return theme.map((d, i) => (i >= last - 1 ? d : theme[i % cell]! + way * Math.floor(i / cell)));
    }
    case 2: {
      const pivot = theme[theme.length - tail] ?? 0;
      return theme.map((d, i) => (i >= theme.length - tail && i < last ? 2 * pivot - d : d));
    }
    default:
      void seed;
      return theme;
  }
}

export function planMotif(sketch: Sketch): Motif {
  const base = makeRng(sketch.seed, 'hook/motif');
  const rhythm = hookRhythm(sketch, base);
  const plaintive = cries(sketch);
  // A developed hook keeps the rhythm (what makes it recognisable) and draws a new contour.
  const rng = sketch.motifVariant ? makeRng(sketch.seed, `hook/motif/${sketch.motifVariant}`) : base;
  const scale = sketch.scale;
  const inRange = tuneTones(sketch);
  /** The chord under a step of the phrase that starts `offsetBars` into the four-bar cycle. */
  const chordFor = (step: number, offsetBars = 0) => {
    const bar = Math.floor(step / 16) + offsetBars;
    const { chords: cs, barsPerChord } = sketch.progression;
    return cs[Math.floor(bar / barsPerChord) % cs.length]!;
  };
  const strong = mainNotes(rhythm);
  let best: number[] = [];
  if (sketch.theme) {
    // A later chapter carries the piece's theme into its own key, mode and chords (developed, if this chapter
    // develops the tune), and the fitting below bends it onto the chords.
    const theme = sketch.motifVariant ? develop(sketch.theme, sketch.motifVariant, sketch.seed) : sketch.theme;
    // Into the new key by the nearest step (up a tone into the hills, not down a seventh), the whole phrase together:
    // folding notes into range one by one put single notes an octave away from their neighbours (the author heard "a
    // sudden note that seems to be out of the octave" in the hills).
    const from = sketch.themeTonic ?? scale.tonic;
    const delta = ((scale.tonic - from + 18) % 12) - 6;
    const root = 60 + (from % 12) + delta;
    const mapped = theme.map((d: number) => scale.degreeMidi(d, root));
    const [lo, hi] = tuneBounds(sketch);
    const outside = (shift: number) => mapped.filter((p) => p + shift < lo || p + shift > hi).length;
    const shift = [0, -12, 12].reduce((best, x) => (outside(x) < outside(best) ? x : best), 0);
    best = mapped.map((p) => inRange.reduce((x, n) => (Math.abs(n - (p + shift)) < Math.abs(x - (p + shift)) ? n : x), inRange[0]!));
  } else if (sketch.hookLine?.seed === sketch.seed && sketch.hookLine.pitches.length === rhythm.length && !sketch.motifVariant) {
    // Written first, before the chords were found for it (hookfirst.ts).
    best = [...sketch.hookLine.pitches];
  } else {
    best = writeTune(rhythm, inRange, rng, plaintive, (k) => chordFor(rhythm[k]![0]));
  }
  const nearestTone = (pitch: number, chord: Chord) => {
    const options = inRange.filter((n) => isChordTone(chord, n));
    return options.reduce((x, n) => (Math.abs(n - pitch) < Math.abs(x - pitch) ? n : x), options[0] ?? pitch);
  };
  // Strong beats sit on the chord tones of the chords they play over (the call over bars 1–2 of the cycle, the
  // answer over bars 3–4); any that don't move to the nearest one, keeping the contour.
  // Between the strong beats, any avoid note (a semitone above a chord tone, like phrygian's flat second over the
  // home chord) moves to the nearest scale note that isn't one.
  // Over a drone (the home note and its fifth, held whatever the chord), the semitones above them grate too.
  const drone = droneAvoid(sketch);
  const clear = (pitch: number, chord: Chord) => {
    const avoid = new Set([...avoidNotes(chord), ...drone]);
    if (!avoid.has(pc(pitch))) return pitch;
    const options = inRange.filter((n) => !avoid.has(pc(n)));
    return options.reduce((x, n) => (Math.abs(n - pitch) < Math.abs(x - pitch) || (Math.abs(n - pitch) === Math.abs(x - pitch) && n < x) ? n : x), options[0] ?? pitch);
  };
  // A carried theme keeps its contour: a strong-beat note moving onto a chord tone prefers one that still goes the
  // same way from the note before as the theme did.
  const keepsWay = (n: number, k: number, out: number[], pitches: number[]) =>
    k === 0 ? true : Math.sign(n - out[k - 1]!) === Math.sign(pitches[k]! - pitches[k - 1]!);
  const fit = (pitches: number[], offsetBars: number) => {
    const out: number[] = [];
    pitches.forEach((pitch, k) => {
      const chord = chordFor(rhythm[k]![0], offsetBars);
      if (!(strong[k] && !isChordTone(chord, pitch))) {
        // A carried theme's passing note moved off an avoid note onto the note before, where the theme moved, keeps the
        // way the theme went instead (a tune swinging between two neighbours had collapsed onto one of them).
        const cleared = clear(pitch, chord);
        const collapsed = k > 0 && cleared === out[k - 1] && pitches[k] !== pitches[k - 1];
        // (In every chapter alike, so a theme carried onto the same chords plays as the first chapter did.)
        if (cleared === pitch || !collapsed) out.push(cleared);
        else {
          const avoid = new Set([...avoidNotes(chord), ...drone]);
          const options = inRange.filter((n) => !avoid.has(pc(n)) && keepsWay(n, k, out, pitches) && Math.abs(n - pitch) <= 4);
          out.push(options.length ? options.reduce((x, n) => (Math.abs(n - pitch) < Math.abs(x - pitch) ? n : x), options[0]!) : cleared);
        }
      }
      else if (!sketch.theme) out.push(nearestTone(pitch, chord));
      else {
        // (Never an octave's leap the theme didn't have, where another chord tone will do, 30 Nov.)
        const tones = inRange.filter((n) => isChordTone(chord, n));
        const near = tones.filter((n) => (k === 0 ? pitches[1] === undefined || Math.abs(n - pitches[1]) < 12 || Math.abs(pitch - pitches[1]) >= 12 : Math.abs(n - out[k - 1]!) < 12 || Math.abs(pitch - pitches[k - 1]!) >= 12));
        const options = near.length ? near : tones;
        // (Its direction kept as firmly in a long theme as a short one: more notes are moved onto chords now, the held
        // ones off the beat too, 23 Nov.) And never an octave's leap from the note before that the theme didn't have.
        const cost = (n: number) => Math.abs(n - pitch) + (keepsWay(n, k, out, pitches) ? 0 : 7) + (k > 0 && Math.abs(n - out[k - 1]!) >= 12 && Math.abs(pitch - pitches[k - 1]!) < 12 ? 12 : 0);
        out.push(options.reduce((x, n) => (cost(n) < cost(x) ? n : x), options[0] ?? pitch));
      }
    });
    return out;
  };
  const { chords: cs, barsPerChord } = sketch.progression;
  // Eight bars where the piece's hook is long: A A B A, its third phrase the contrast, the same rhythm a third higher, so it is
  // still the same tune (26 Nov: a four-bar call and answer in 92% of pieces was a watermark).
  const long = sketch.hookShape === 'long';
  const cycleBars = Math.max(long ? 8 : 4, Math.ceil((cs.length * barsPerChord) / 2) * 2);
  const higher = best.map((p) => {
    const i = inRange.indexOf(p);
    return i < 0 ? p : inRange[Math.min(inRange.length - 1, i + 2)]!;
  });
  const phrases = Array.from({ length: cycleBars / 2 }, (_, k) => fit(long && k === 2 ? higher : best, 2 * k));
  // (The raised third phrase stays at its own height where raising it would leap an octave or more from the phrase before, 30 Nov.)
  if (long && phrases[2] && phrases[1] && Math.abs(phrases[2][0]! - phrases[1][phrases[1].length - 1]!) >= 12) phrases[2] = fit(best, 4);
  // A phrase never starts an octave or more from where the one before ended (24 Nov, reggae into the hills: 62 then 76):
  // its first note an octave nearer, if that's in range.
  for (let k = 1; k < phrases.length; k++) {
    const end = phrases[k - 1]![phrases[k - 1]!.length - 1]!;
    const first = phrases[k]![0]!;
    if (Math.abs(first - end) < 12) continue;
    // (The whole phrase an octave nearer, keeping its shape, where it all fits the range, 30 Nov; otherwise its first note.)
    const whole = phrases[k]!.map((p) => p + (first > end ? -12 : 12));
    if (whole.every((p) => inRange.includes(p))) {
      phrases[k] = whole;
      continue;
    }
    const nearer = first + (first > end ? -12 : 12);
    // (Not if that makes an octave's leap to the phrase's next note instead, 30 Nov.)
    const next = phrases[k]![1];
    if (inRange.includes(nearer) && (next === undefined || Math.abs(next - nearer) < 12)) phrases[k]![0] = nearer;
  }
  const answerPitches = phrases[phrases.length - 1]!;
  const answerOffset = cycleBars - 2;
  // The answer resolves: its last note goes home to the tonic if that belongs to the chord beneath, otherwise to
  // the nearest chord tone; the note before steps down onto it.
  const lastIndex = rhythm.length - 1;
  const finalChord = chordFor(rhythm[lastIndex]![0], answerOffset);
  const lastPitch = answerPitches[lastIndex]!;
  const tonicNotes = inRange.filter((n) => pc(n) === pc(scale.tonic));
  const home = isChordTone(finalChord, scale.tonic)
    ? tonicNotes.reduce((x, n) => (Math.abs(n - lastPitch) < Math.abs(x - lastPitch) ? n : x), tonicNotes[0] ?? lastPitch)
    : nearestTone(lastPitch, finalChord);
  // Never an octave's leap into the last note: the home note nearest the note before it, if the tune would leap.
  const before = answerPitches[lastIndex - 1];
  if (before !== undefined && Math.abs(home - before) >= 12) {
    const closer = [home - 12, home + 12].filter((h) => inRange.includes(h)).sort((x, y) => Math.abs(x - before) - Math.abs(y - before))[0];
    answerPitches[lastIndex] = closer !== undefined && Math.abs(closer - before) < Math.abs(home - before) ? closer : home;
  } else answerPitches[lastIndex] = home;
  if (!strong[lastIndex - 1]) {
    const above = inRange.find((x) => x > answerPitches[lastIndex]!) ?? answerPitches[lastIndex - 1]!;
    answerPitches[lastIndex - 1] = clear(above, chordFor(rhythm[lastIndex - 1]![0], answerOffset));
  }
  // The ending never leaps an octave from the line before it: if it does, the last two notes move an octave nearer.
  const third = answerPitches[lastIndex - 2];
  if (third !== undefined && Math.abs(answerPitches[lastIndex - 1]! - third) >= 12) {
    const by = answerPitches[lastIndex - 1]! > third ? -12 : 12;
    if ([lastIndex - 1, lastIndex].every((k) => inRange.includes(answerPitches[k]! + by))) for (const k of [lastIndex - 1, lastIndex]) answerPitches[k]! += by;
  }
  // The catch not on a repeated note (30 Nov, the author: the hook's "da-da-da-di-DA often repeats the end note for the DA, so the
  // 'catch' of the hook firstly sounds similar, but second starts to grate through repetition"; measured, a phrase ended so in 42-73% of
  // pieces): the note before steps into the last, from above where it can, a chord tone if it falls on the beat. One piece in ten keeps it.
  if (!makeRng(sketch.seed, 'hook/ending').chance(0.1)) {
    phrases.forEach((p, k) => {
      const L = p.length - 1;
      if (L < 1 || p[L] !== p[L - 1]) return;
      const chord = chordFor(rhythm[L - 1]![0], 2 * k);
      const avoid = new Set([...avoidNotes(chord), ...drone]);
      const fits = (n: number) => n !== p[L] && Math.abs(n - p[L]!) <= 4 && (strong[L - 1] ? isChordTone(chord, n) : !avoid.has(pc(n))) && (L < 2 || n !== p[L - 2] || Math.abs(n - p[L]!) <= 2) && (L < 2 || Math.abs(n - p[L - 2]!) < 12);
      const above = inRange.filter((n) => n > p[L]! && fits(n));
      const below = inRange.filter((n) => n < p[L]! && fits(n));
      const pick = above[0] ?? below[below.length - 1];
      if (pick !== undefined) p[L - 1] = pick;
    });
  }
  const segments = phrases.map((pitches) => rhythm.map(([step, length], k) => ({ step, length, pitch: pitches[k]! })));
  const a = segments[0]!;
  const b = segments[segments.length - 1]!;
  const verse = sketch.ownVerse && !sketch.meter ? planVerse(sketch, segments) : undefined;
  return { segments, a, b, ...(verse ? { verse } : {}) };
}

// ---- The verse's own tune (26 Nov) ---------------------------------------------------------------------------------

/**
 * The verse's rhythms, two bars each: nearer to speech than a hook (more short notes, many on one pitch, coming in after
 * the one) or, under a busy hook, sparer and longer. Each ends on a held note.
 */
const VERSE_TALK: [number, number][][] = [
  [[2, 2], [4, 2], [6, 2], [8, 2], [10, 2], [12, 4], [18, 2], [20, 2], [22, 2], [24, 8]],
  [[0, 2], [2, 2], [4, 2], [6, 2], [8, 4], [16, 2], [18, 2], [20, 2], [22, 2], [24, 8]],
  [[2, 1], [3, 1], [4, 2], [6, 2], [8, 2], [10, 6], [18, 2], [20, 2], [22, 2], [24, 2], [26, 6]],
  [[4, 2], [6, 2], [8, 2], [10, 2], [12, 4], [20, 2], [22, 2], [24, 8]],
];
/**
 * A storyteller's verse (19 Dec, the author on Country: "Country vocal lead though isn't very 'country music' ish - country is more
 * Rawhide or Stand by your man story telling"): a line coming in just before the beat, running on in eighths and a dotted push, landing
 * on a held note; or ending with the pickup into the next line. Many syllables on few notes (`Family.tells`), in the spirit of the
 * storytelling ballads and the trail songs, no song's tune.
 */
const VERSE_STORY: [number, number][][] = [
  [[3, 1], [4, 2], [6, 1], [7, 1], [8, 2], [10, 2], [12, 4], [19, 1], [20, 2], [22, 2], [24, 8]],
  [[2, 2], [4, 1], [5, 1], [6, 2], [8, 2], [10, 2], [12, 2], [14, 2], [16, 8], [28, 2], [30, 2]],
  [[4, 2], [6, 2], [8, 1], [9, 1], [10, 2], [12, 2], [14, 2], [16, 10], [27, 1], [28, 2], [30, 2]],
  [[0, 3], [3, 1], [4, 2], [6, 2], [8, 4], [14, 2], [16, 3], [19, 1], [20, 2], [22, 2], [24, 8]],
];
const VERSE_SPARE: [number, number][][] = [
  [[0, 6], [6, 2], [8, 8], [20, 4], [24, 8]],
  [[2, 2], [4, 8], [16, 4], [20, 4], [24, 8]],
  [[0, 4], [4, 4], [8, 8], [18, 2], [20, 12]],
];

/**
 * The verse's tune: written after the hook, as its opposite (lower, narrower, more notes on one pitch, contrasting in how
 * busy it is), over the verse's own chords and mode, its last phrase ending open on the chorus's V so it leans into it.
 */
function planVerse(sketch: Sketch, hookPhrases: HookNote[][]): HookNote[][] {
  const rng = makeRng(sketch.seed, 'verse/tune');
  const scale = sketch.verseMode ? new Scale(sketch.scale.tonic, sketch.verseMode) : sketch.scale;
  const { chords, barsPerChord } = sketch.verse ?? sketch.progression;
  const chordFor = (step: number, offsetBars: number) => chords[Math.floor((Math.floor(step / 16) + offsetBars) / barsPerChord) % chords.length]!;
  const hookNotes = hookPhrases.flat();
  const hookMean = hookNotes.reduce((a, n) => a + n.pitch, 0) / hookNotes.length;
  const perPhrase = hookNotes.length / hookPhrases.length;
  // (A storyteller's verse is never spare: the story is told in it.)
  const tells = !!FAMILIES[sketch.familyId]?.tells;
  const pool = tells ? [...VERSE_STORY, ...VERSE_STORY, ...VERSE_TALK] : perPhrase <= 7 ? VERSE_TALK : perPhrase >= 10 ? VERSE_SPARE : [...VERSE_TALK, ...VERSE_SPARE];
  const rhythm = pool[rng.int(0, pool.length - 1)]!;
  // Words first (16 Dec, lines.ts): in most pieces the verse's two lines scanned from a hidden stress pattern instead, a pair on one
  // metre; under a busy hook, sparer (fewer unstressed syllables).
  const pair = wordsFirst(sketch) && !tells ? verseLines(sketch, perPhrase >= 10) : null;
  // The lower part of where the tune is sung, up to just under the hook's middle; within the tune's range (the listener's,
  // and the singer's), so under a hook already sung at the bottom of it the verse sits level with it.
  const all = tuneTones({ ...sketch, scale });
  // (About a sixth at most: the six notes of the scale under the hook's middle; under a hook sung low, the lowest five.)
  const under = all.filter((p) => p <= hookMean - 1);
  const tones = under.length >= 6 ? under.slice(-6) : all.slice(0, 5);
  const bestFor = (rhythm: [number, number][]): number[] => {
    const strong = mainNotes(rhythm);
    let best: number[] = [];
    let bestScore = -Infinity;
    for (let c = 0; c < 48; c++) {
      let i = rng.int(1, Math.max(1, tones.length - 3));
      const raw = rhythm.map((_, k) => {
        if (k > 0) i = Math.max(0, Math.min(tones.length - 1, i + rng.pick([0, 0, 0, 1, -1, 1, -1, 2, -2])));
        return tones[i]!;
      });
      let score = 0;
      raw.forEach((p, k) => {
        if (strong[k]) score += isChordTone(chordFor(rhythm[k]![0], 0), p) ? 3 : -2;
        // (A storyteller recites: more of the line on one note.)
        if (k > 0) score += p === raw[k - 1] ? (tells ? 2.5 : 1) : Math.abs(p - raw[k - 1]!) <= 2 ? 1 : Math.abs(p - raw[k - 1]!) > 4 ? -3 : 0;
      });
      const span = Math.max(...raw) - Math.min(...raw);
      score += span <= 7 ? 3 : -(span - 7);
      // (Low: under a hook sung at the bottom of the range, as near the bottom as the verse can sit.)
      score -= (0.6 * raw.reduce((a, p) => a + p - tones[0]!, 0)) / raw.length;
      if (score > bestScore) [best, bestScore] = [raw, score];
    }
    return best;
  };
  const rhythms = pair ?? [rhythm];
  const bests = rhythms.map(bestFor);
  const cycleBars = Math.max(4, Math.ceil((chords.length * barsPerChord) / 2) * 2);
  const phrases = Array.from({ length: cycleBars / 2 }, (_, k) => {
    const r = rhythms[k % rhythms.length]!;
    const best = bests[k % rhythms.length]!;
    const strong = mainNotes(r);
    return r.map(([step, length], j) => {
      const chord = chordFor(step, 2 * k);
      const want = best[j]!;
      const avoid = avoidNotes(chord);
      const options = strong[j] ? tones.filter((p) => isChordTone(chord, p)) : tones.filter((p) => !avoid.has(pc(p)));
      const pitch = options.length ? options.reduce((x, p) => (Math.abs(p - want) < Math.abs(x - want) ? p : x), options[0]!) : want;
      return { step, length, pitch };
    });
  });
  // Open at the end, never on its home note: on the turn home (the chorus's V) its root or fifth; over another chord, the
  // chorus's fifth or second where the chord has them, otherwise any of its notes but home.
  const last = phrases[phrases.length - 1]!;
  const end = last[last.length - 1]!;
  const turn = chordFor(end.step, cycleBars - 2);
  const home = pc(sketch.scale.tonic);
  const leaning = [pc(home + 7), pc(home + 2)].filter((x) => turn.tones.some((t) => pc(t) === x));
  const fits = (p: number) => (leaning.length ? leaning.includes(pc(p)) : isChordTone(turn, p) && pc(p) !== home);
  const near = all.filter((p) => p >= tones[0]! - 2 && p <= tones[tones.length - 1]! + 2 && fits(p));
  // (Near where the verse is sung; failing that, anywhere in the range, so it is never left on the home note.)
  const open = near.length ? near : all.filter(fits);
  if (open.length) end.pitch = open.reduce((x, p) => (Math.abs(p - end.pitch) < Math.abs(x - end.pitch) ? p : x), open[0]!);
  return phrases;
}

/** Is the tune phrased with the beat (a sharp-beat style) rather than across it? */
export function rhythmic(family: Family): boolean {
  if (family.phrasing) return family.phrasing === 'rhythmic';
  return ['ska', 'funk', 'motown', 'disco', 'rock', 'metal', 'folk', 'country'].includes(family.groove ?? '');
}

/** The first time the full hook comes in a piece (and the intro's taste of it): played plain, so it can be learned. */
export function firstStatement(ctx: BarContext): boolean {
  const firstFull = ctx.sketch.sections.find(fullHook);
  return !ctx.sketch.chapter && (!firstFull || ctx.section.id === firstFull.id || ctx.section.kind === 'intro');
}

/**
 * The tune moved onto other chords (a verse in its own colour): each note on a beat to the nearest chord tone that
 * keeps the direction the tune moved in, each note between clear of the avoid notes.
 */
/** The notes a semitone above a drone's (the tonic and its fifth), for the styles whose bass is a drone. */
function droneAvoid(sketch: Sketch): number[] {
  if (FAMILIES[sketch.familyId]?.playing.bass !== 'drone') return [];
  const t = sketch.scale.tonic;
  return [pc(t + 1), pc(t + 8)];
}

export function refit<N extends { step: number; length: number; pitch: number }>(ctx: BarContext, notes: N[]): N[] {
  const range = tuneTones(ctx.sketch);
  const avoid = new Set([...avoidNotes(ctx.chord), ...droneAvoid(ctx.sketch)]);
  const out: N[] = [];
  notes.forEach((n, i) => {
    const prev = out[i - 1];
    const way = i > 0 ? Math.sign(n.pitch - notes[i - 1]!.pitch) : 0;
    const options = range.filter((p) => (n.step % 4 === 0 ? isChordTone(ctx.chord, p) : !avoid.has(pc(p))));
    const cost = (p: number) => Math.abs(p - n.pitch) + (prev && Math.sign(p - prev.pitch) !== way ? 4 : 0);
    const pitch = options.length ? options.reduce((x, p) => (cost(p) < cost(x) ? p : x), options[0]!) : n.pitch;
    out.push({ ...n, pitch });
  });
  return out;
}

/** Whether a section plays the hook in full (drops and hook sections) or a lighter version of it. */
export const fullHook = (s: PlannedSection) => s.kind === 'drop' || s.template === 'hook' || s.template === 'strip';

/** Whether any of a tune's notes is written over a bar line (an anticipation, a held note). */
export const crossesBars = (motif: Motif, steps: number): boolean => motif.segments.some((p) => p.some((n) => (n.step % steps) + n.length > steps + 1e-6));

/**
 * How each of a section's two-bar phrases comes in (25 Nov, the author: "the phrase always has the same start point -
 * Bom-da-di-da-da-da… I wonder if occasionally in real singing they do the first phrase, then hold off the Bom-da(-di) to
 * pick up the phrase slightly later"; measured, 98% began where the one before had). Singers do: they hold off the opening
 * and come in late, or lead in early from the bar before. Placed by the song: the first time it is sung as it is, so it can
 * be learned; after that by the piece's own plan, the same each time round, every section opening plainly, and the last
 * chorus home as it began. Not where the tune is a crowd's or a machine's.
 */
export type Entry = 'plain' | 'held' | 'early';
const ENTRIES: Entry[][] = [
  ['plain', 'held', 'plain', 'plain'],
  ['plain', 'plain', 'held', 'plain'],
  ['plain', 'early', 'held', 'plain'],
  ['plain', 'held', 'early', 'held'],
  ['plain', 'early', 'plain', 'held'],
];
export const AS_WRITTEN = new Set(['anthem', 'dance-anthem', 'minimal', 'furniture', 'crescendo']);
export function entryOf(ctx: BarContext, phrase = Math.floor(ctx.inSection / 2)): Entry {
  if (AS_WRITTEN.has(ctx.family.id) || ctx.sketch.meter || firstStatement(ctx) || ctx.section.kind === 'intro') return 'plain';
  const choruses = ctx.sketch.sections.filter((s) => fullHook(s) && s.kind !== 'break');
  if (choruses.length > 1 && choruses[choruses.length - 1]!.id === ctx.section.id) return 'plain';
  const rng = makeRng(ctx.sketch.seed, 'hook/entries');
  // (One piece in five sings it as written all through.)
  if (rng.chance(1 - shareAt(0.8, ctx.sketch.adventure))) return 'plain';
  return ENTRIES[rng.int(0, ENTRIES.length - 1)]![phrase % 4]!;
}

/** The opening held off: the notes of the first beat left out (a long first note alone, if it is one), so the line is picked up at what follows. */
function heldOff<N extends { step: number; length: number }>(notes: N[]): N[] {
  const cut = notes[0] && notes[0].length >= 4 ? 1 : notes.filter((n) => n.step < 4 - 1e-6).length;
  return cut > 0 && notes.length - cut >= 2 ? notes.slice(cut) : notes;
}

/** The notes that lead into a phrase from the bar before it, where there is room: up or down the scale to its first note. */
function leadInto(ctx: BarContext, notes: { step: number; length: number; pitch: number }[], first: { step: number; pitch: number }, most = 2): { step: number; length: number; pitch: number }[] {
  if (first.step > 1e-6) return [];
  const last = notes[notes.length - 1];
  // (At least a beat and a half after the line's last note begins, which is cut short for it; at most `most` notes.)
  const from = Math.max(16 - 2 * most, !last ? 12 : last.step <= 8 ? 12 : last.step <= 10 ? 14 : 16);
  if (from >= 16) return [];
  const toward = last ?? first;
  const scale = tuneTones(ctx.sketch);
  const at0 = scale.reduce((best, p, i) => (Math.abs(p - first.pitch) < Math.abs(scale[best]! - first.pitch) ? i : best), 0);
  // (With no line before it, from above when the line starts low in the tune, otherwise from below.)
  const dir = last ? (toward.pitch > first.pitch ? 1 : -1) : first.pitch <= scale[Math.floor(scale.length / 3)]! ? 1 : -1;
  const count = (16 - from) / 2;
  const avoid = avoidNotes(ctx.chord);
  const out: { step: number; length: number; pitch: number }[] = [];
  for (let k = 0; k < count; k++) {
    const p = scale[at0 + dir * (count - k)];
    if (p === undefined) return [];
    const step = from + 2 * k;
    const fits = scale.filter((q) => (step % 4 === 0 ? isChordTone(ctx.chord, q) && !avoid.has(pc(q)) : !avoid.has(pc(q))));
    if (!fits.length) return [];
    const near = fits.reduce((x, q) => (Math.abs(q - p) < Math.abs(x - p) ? q : x));
    out.push({ step, length: 2, pitch: near });
  }
  return out;
}

/** The chorus's rhyme, where the piece's words rhyme (words.ts). */
const chorusRhyme = (sketch: Sketch) => (rhymes(sketch.seed, sketch.adventure) ? rhymeFor(sketch.seed, 'chorus') : null);

export function hook(ctx: BarContext, motif: Motif): NoteEvent[] {
  if (!ctx.section.roles.includes('hook')) return [];
  // Each pair of bars plays its phrase of the cycle: the call first, the answer last.
  const cycle = motif.segments.length * 2;
  const inCycle = ctx.inSection % cycle;
  const segment = Math.floor(inCycle / 2);
  const full = fullHook(ctx.section);
  // The pre-chorus (30 Nov): the call's opening figure, a step higher each bar, climbing into the chorus.
  if (ctx.section.harmony === 'pre') {
    const tones = tuneTones(ctx.sketch);
    const k = ctx.inSection;
    const climbed = motif.a.filter((n) => n.step < 16).map((n) => {
      const i = tones.indexOf(n.pitch);
      return { step: n.step, length: n.length, pitch: i < 0 ? n.pitch : tones[Math.min(tones.length - 1, i + k)]! };
    });
    return phrased(ctx, refit(ctx, climbed), Math.min(0.8, 0.66 + 0.04 * k), climbed);
  }
  // A verse with a tune of its own sings that, every phrase of it, low and close (26 Nov).
  if (motif.verse && ctx.section.template === 'verse' && !full) {
    const vCycle = motif.verse.length * 2;
    const vIn = ctx.inSection % vCycle;
    const k = Math.floor(vIn / 2);
    // Sung as a singer would, some beat notes pushed ahead of the beat (lines.ts; the same each time the line comes round).
    const vPhrase = pushLine(ctx.sketch, ctx.family, motif.verse[k]!, `verse/${k}`, true);
    const vHalf = vIn % 2;
    // (Onto the chord that is really playing: a cycle of three chords runs across the verse's four-bar phrases, and a borrowed
    // chord may stand in for one. A pushed note keeps its pitch: it belongs to the beat it is sung ahead of.)
    const inBar = vPhrase.filter((n) => Math.floor(n.step / 16) === vHalf).map((n) => ({ step: n.step - vHalf * 16, length: n.length, pitch: n.pitch, from: vPhrase.indexOf(n), ...(n.pushed ? { pushed: true } : {}) }));
    const fitted = refit(ctx, inBar);
    let vNotes: Written[] = inBar.map((n, i) => (n.pushed ? n : fitted[i]!));
    // Led into the next line from the end of this one, where the singer does (lines.ts).
    let pickup: Written[] = [];
    const nextK = (k + 1) % motif.verse.length;
    if (vHalf === 1 && ctx.inSection + 1 < ctx.section.bars && picksUp(ctx.sketch, ctx.family, `verse/${nextK}`)) {
      const most = makeRng(ctx.sketch.seed, `lines/pickup/${nextK}/notes`).chance(0.5) ? 1 : 2;
      pickup = leadInto(ctx, vNotes, motif.verse[nextK]![0]!, most);
      const cut = pickup[0]?.step;
      if (cut !== undefined) vNotes = vNotes.map((n) => (n.step + n.length > cut ? { ...n, length: Math.max(1, cut - n.step) } : n));
    }
    // The verse's words (16 Dec): each verse its own, on the same tune, its lines rhyming in pairs.
    let words: Syllable[] | null = null;
    if (ctx.sketch.words) {
      const at = ctx.sketch.sections.findIndex((s) => s.id === ctx.section.id);
      const nth = ctx.sketch.sections.slice(0, Math.max(0, at)).filter((s) => s.template === 'verse').length + (ctx.sketch.chapter ?? 0);
      const lineNo = Math.floor(ctx.inSection / 2);
      const rhyme = rhymes(ctx.sketch.seed, ctx.sketch.adventure) ? rhymeFor(ctx.sketch.seed, `verse/${nth}/${Math.floor(lineNo / 2)}`) : null;
      words = lyricFor(ctx.sketch.seed, `verse/${nth}/${lineNo}`, vPhrase.map((n) => ({ step: n.step, length: n.length })), rhyme);
    }
    // (In the darker verse sung closer and softer, where it goes half time, 30 Nov.)
    return phrased(ctx, [...vNotes, ...pickup], ctx.sketch.verseHalf && ctx.section.harmony === 'verse' ? 0.58 : 0.66, vPhrase, words);
  }
  // The vamp (16 Dec, lines.ts): in a piece whose singer runs, the outro sings the chorus's last line again and again, two bars at a time,
  // with its words, a breath between, and the run on every second time round and at the very end, as the band plays out.
  if (ctx.section.template === 'outro' && motif.segments.length > 1 && runs(ctx.sketch, ctx.family)) {
    const line = breathed(motif.segments[motif.segments.length - 1]!, true, false);
    const vHalf = ctx.inSection % 2;
    let vamp: Written[] = line.filter((n) => Math.floor(n.step / 16) === vHalf).map((n) => ({ step: n.step - vHalf * 16, length: n.length, pitch: n.pitch, from: line.indexOf(n) }));
    const again = Math.floor(ctx.inSection / 2);
    if (vHalf === 1 && vamp.length && (again % 2 === 1 || ctx.inSection === ctx.section.bars - 1)) {
      const end = vamp[vamp.length - 1]!;
      if (end.length >= 4 && end.step % 1 === 0) vamp = [...vamp.slice(0, -1), { ...end, run: true }];
    }
    // (Onto the outro's own chords.)
    const fitted = refit(ctx, vamp);
    vamp = vamp.map((n, i) => ({ ...n, pitch: fitted[i]!.pitch }));
    const words = ctx.sketch.words ? lyricFor(ctx.sketch.seed, 1, line.map((n) => ({ step: n.step, length: n.length })), chorusRhyme(ctx.sketch)) : null;
    return phrased(ctx, vamp, 0.7, line, words);
  }
  // Intros give a taste: the call, softly. Grooves and verses play only the call of each cycle, leaving space; in a verse the
  // call is sometimes led into from the bar before (lines.ts).
  const sung = !full && ctx.section.kind !== 'intro';
  if (!full && segment !== 0) {
    if (!sung || inCycle !== cycle - 1 || ctx.inSection + 1 >= ctx.section.bars || !picksUp(ctx.sketch, ctx.family, 'call')) return [];
    const most = makeRng(ctx.sketch.seed, 'lines/pickup/call/notes').chance(0.5) ? 1 : 2;
    const into = leadInto(ctx, [], motif.segments[0]![0]!, most);
    return into.length ? phrased(ctx, into, 0.66, motif.segments[0]!) : [];
  }
  const velocity = ctx.section.kind === 'intro' ? 0.62 : full ? 0.8 : 0.68;
  // The theme developed, as a classical theme is (30 Nov, the author: "the classical styles can be really good… bringing more of that
  // theme complexity into some of the more basic styles"), placed by the song: in a middle chorus the answer upside down; at the end of
  // the last chorus, its last phrase in long notes; a leaning note (an appoggiatura) into each cadence after the first statement.
  const dev = full ? ctx.sketch.develop : undefined;
  const choruses = ctx.sketch.sections.filter((s) => fullHook(s) && s.kind !== 'break');
  const nth = choruses.findIndex((s) => s.id === ctx.section.id);
  const lastPhrase = segment === motif.segments.length - 1;
  // Out of the chorus, the call sung as a singer would, some beat notes pushed ahead of the beat (lines.ts).
  let phrase: Written[] = sung ? pushLine(ctx.sketch, ctx.family, motif.segments[segment]!, `call/${segment}`) : motif.segments[segment]!;
  let refitted = false;
  if (dev?.invert && lastPhrase && nth > 0 && nth < choruses.length - 1 && !ctx.sketch.chapter) {
    const tones = tuneTones(ctx.sketch);
    const i0 = tones.indexOf(phrase[0]!.pitch);
    if (i0 >= 0) {
      phrase = phrase.map((n) => {
        const i = tones.indexOf(n.pitch);
        return i < 0 ? n : { ...n, pitch: tones[Math.max(0, Math.min(tones.length - 1, 2 * i0 - i))]! };
      });
      refitted = true;
    }
  }
  if (dev?.augment && lastPhrase && choruses.length > 1 && nth === choruses.length - 1 && ctx.inSection >= ctx.section.bars - 2) {
    const first = phrase.filter((n) => n.step < 16);
    if (first.length >= 2) {
      const end = phrase[phrase.length - 1]!.pitch;
      // (Within the phrase: held past its end, it hung into the next section.)
      phrase = first.map((n, i) => ({ step: n.step * 2, length: Math.min(n.length * 2, 32 - n.step * 2), pitch: i === first.length - 1 ? end : n.pitch }));
      refitted = true;
    }
  }
  // Sung with a breath at the end of each line, and the answer sometimes home early (lines.ts). Not where the tune is a crowd's or a
  // machine's, nor a hook whose rhythm is its game (it keeps the rhythm, and only breathes).
  if (full && !ctx.sketch.meter && !ctx.sketch.plainLines && !AS_WRITTEN.has(ctx.family.id)) {
    const game = !!ctx.sketch.hookFirst || gamed(ctx.sketch) || phrase.some((n) => n.step % 1 !== 0);
    phrase = breathed(phrase, lastPhrase && motif.segments.length > 1, !game && landsEarly(ctx.sketch));
  }
  const half = inCycle % 2;
  let notes: Written[] = phrase.filter((n) => Math.floor(n.step / 16) === half);
  if (refitted) notes = refit(ctx, notes);
  // A fast lead sung: the same tune without its quick notes between the 8ths (25 Nov).
  if (ctx.sketch.sung && ctx.family.shred) notes = notes.filter((n, i) => i === 0 || n.length >= 2 || n.step % 4 === 0 || n.step - notes[i - 1]!.step >= 2);
  if (half === 0 && entryOf(ctx) === 'held') notes = heldOff(notes);
  const froms = notes.map((n) => phrase.indexOf(n));
  // A verse in its own colour: the tune moved onto its chords, keeping its shape.
  if (ctx.section.harmony === 'verse') notes = refit(ctx, notes);
  // Into the next phrase early, from the end of this one (within the section).
  let early: { step: number; length: number; pitch: number }[] = [];
  if (full && half === 1 && ctx.inSection + 1 < ctx.section.bars && entryOf(ctx, Math.floor(ctx.inSection / 2) + 1) === 'early') {
    const next = motif.segments[(segment + 1) % motif.segments.length]!;
    early = leadInto(ctx, notes.map((n) => ({ ...n, step: n.step - 16 })), next[0]!);
    const cut = early[0]?.step;
    if (cut !== undefined) notes = notes.map((n) => (n.step - 16 + n.length > cut ? { ...n, length: Math.max(1, cut - (n.step - 16)) } : n));
  }
  // The leaning note: the cadence's long last note reached through the note a step above it, on the beat, falling onto it.
  if (dev?.lean && lastPhrase && half === 1 && !firstStatement(ctx) && notes.length) {
    const end = notes[notes.length - 1]!;
    const tones = tuneTones(ctx.sketch);
    const above = tones.find((p) => p > end.pitch);
    if (end.length >= 4 && above !== undefined && above - end.pitch <= 2) {
      const half2 = Math.floor(end.length / 2);
      notes = [...notes.slice(0, -1), { ...end, length: half2, pitch: above, lean: true }, { ...end, step: end.step + half2, length: end.length - half2 }];
    }
  }
  // A gospel run on the chorus's last held word, at the end of every chorus after the first, in the pieces that have it (lines.ts).
  if (full && lastPhrase && half === 1 && ctx.inSection === ctx.section.bars - 1 && !firstStatement(ctx) && notes.length && runs(ctx.sketch, ctx.family)) {
    const end = notes[notes.length - 1]!;
    // (The run takes the breath's place at the chorus's very end: held to a 16th before the bar line.)
    const room = 31 - end.step;
    if (room >= 6 && !end.lean && end.step % 1 === 0) notes = [...notes.slice(0, -1), { ...end, length: Math.max(end.length, room), run: true }];
  }
  // The chorus has words: each note keeps its place in the phrase, so it sings the same syllable every time round.
  const line = full && motif.segments.length > 1 && segment === motif.segments.length - 1 ? 1 : 0;
  // Fitted to the phrase's rhythm, so the words' stresses fall on its beats.
  // (The call and the answer rhyme, 16 Dec.)
  const words = full && ctx.sketch.words ? lyricFor(ctx.sketch.seed, line, phrase.map((n) => ({ step: n.step, length: n.length })), chorusRhyme(ctx.sketch)) : null;
  return phrased(ctx, [...notes.map((n, i) => ({ step: n.step - half * 16, length: n.length, pitch: n.pitch, from: froms[i], ...(n.lean ? { lean: true } : {}), ...(n.run ? { run: true } : {}) })), ...early], velocity, phrase, words);
}

/**
 * The tune played as a player plays it, never quite the same twice (the author, 19 Nov: the beat had the order
 * map's variation and the tune didn't). Accents follow the beat and the line's high points; each time round a note
 * may be pushed a 16th early, ornamented with a grace note from the scale, played shorter or longer, or left out.
 * All of it is seeded per bar, so a bar always plays the same way.
 */
type Written = { step: number; length: number; pitch: number; from?: number; again?: boolean; lean?: boolean; pushed?: boolean; run?: boolean };

function phrased(ctx: BarContext, written: Written[], velocity: number, phrase: readonly { pitch: number }[], words: Syllable[] | null = null): NoteEvent[] {
  if (written.length === 0) return [];
  let notes = written;
  const rng = ctx.rng('hook/feel');
  // The first time the full hook comes in a piece it is played straight, so it can be learned; after that, freely.
  const firstFull = ctx.sketch.sections.find(fullHook);
  const straight = !ctx.sketch.chapter && (!firstFull || ctx.section.id === firstFull.id || ctx.section.kind === 'intro');
  // Richer, the tune is ornamented more; stripped back, it is played plainly.
  const free = (p: number) => !straight && rng.chance(p * (0.4 + 1.2 * ctx.intent.richness) * (1 + 0.5 * ctx.lean('sing')));
  const high = Math.max(...phrase.map((n) => n.pitch));
  const low = Math.min(...phrase.map((n) => n.pitch));
  // How this bar is played: a little shorter and crisper, or longer and smoother. With a sharp beat, detached: the
  // notes clipped as the skank and the hats are, so the tune joins the rhythm instead of floating over it (the
  // author, 19 Nov: ska's tune "sounds like an orchestral player playing notes, but not joining the rhythm").
  const beat = rhythmic(ctx.family);
  // A crooner holds every note its full length (and the band answers in the space after).
  const croon = ctx.family.phrasing === 'crooner';
  const legato = beat ? 0.5 + 0.2 * rng.next() : croon ? 1 : 0.75 + 0.3 * rng.next();
  const out: NoteEvent[] = [];
  const manner = mannerOf(ctx, straight);
  // (Not a line already in triplets: chopped into 16ths, it lost its triplets and doubled its notes; nor a hook written first,
  // whose rhythm is its game: a hemiola chopped into repeats was no longer three against two, 26 Nov.)
  // (A hook whose rhythm is a game, or in triplets, keeps it; but scat asked for by the listener re-rhythms whatever it sings.)
  const triplets = written.some((n) => n.step % 1 !== 0 || n.length % 1 !== 0);
  const game = triplets || !!ctx.sketch.hookFirst || gamed(ctx.sketch);
  if (!straight && manner !== 'held' && (!game || (manner === 'scat' && ctx.sketch.scatted))) notes = chopped(ctx, notes, manner);
  // The chorus's words, in place of the section's syllables (scat keeps its own): each note its syllable, a note
  // sung again (scat-style re-rhythming) carrying on its vowel.
  const lyric = words && manner !== 'scat' ? notes.map((n) => (n.from !== undefined ? words[n.from] : undefined)) : null;
  const singing = inflections(ctx, notes, straight, lyric, notes.map((n) => !!n.again));
  let graced = false;
  notes.forEach((n, i) => {
    const last = i === notes.length - 1;
    const strong = n.step % 4 === 0;
    // Left out now and then: a short, weak note in the middle of the bar. (The note after it then can't slide from it.)
    // (Not in a hook whose rhythm is a game: its short notes are the game.)
    if (!game && !strong && !last && i > 0 && n.length <= 1 && free(0.07)) {
      if (singing[i + 1]?.slideFrom !== undefined) singing[i + 1] = { ...singing[i + 1]!, slideFrom: undefined };
      return;
    }
    // Accents with the beat; with a sharp beat, harder, and the off-beat 8ths (where the skank and the open hats are)
    // leaning in too.
    // (A note sung ahead of its beat carries the beat's accent: it is the beat's word, early.)
    const accent = n.pushed
      ? beat ? 0.1 : 0.05
      : beat
      ? strong ? (n.step % 8 === 0 ? 0.12 : 0.08) : n.step % 2 === 0 ? 0.05 : -0.08
      : strong ? (n.step % 8 === 0 ? 0.06 : 0.03) : n.step % 2 === 0 ? 0 : -0.05;
    const lift = high > low ? 0.06 * ((n.pitch - low) / (high - low) - 0.5) : 0;
    const v = Math.max(0.3, Math.min(1, velocity + accent + lift + (last ? -0.04 : 0) + 0.08 * (rng.next() - 0.5)));
    // Pushed: a strong-beat note (not the bar's first) arrives a 16th early, as singers do.
    const push = strong && n.step >= 4 && i > 0 && notes[i - 1]!.step + notes[i - 1]!.length < n.step - 1e-6 && n.step - notes[i - 1]!.step >= 2 && free(0.12) ? 1 : 0;
    // Detached even the first time round with a sharp beat (a held note keeps most of its length).
    const clip = beat ? (n.length >= 6 ? 0.8 : legato) : legato;
    const length = straight && !beat ? n.length : Math.max(1, Math.round(n.length * (n.length > 1 ? clip : 1)));
    const tick = at(ctx, n.step - push);
    // (A leaning note is played as itself, on its beat: no run or grace note into it.)
    if (n.lean) return void out.push({ tick: at(ctx, n.step), length: Math.max(1, n.length) * STEP, pitch: n.pitch, velocity: v, role: 'hook', sing: { ...singing[i], slideFrom: undefined, scoop: undefined }, voice: 'lean' });
    // Shredding (metal): a long note on the beat is reached by a fast run along the scale, in 16ths or 32nds, slurred
    // (hammer-ons and pull-offs), played into it so it lands on its beat; or a pedal-point lick, the line walking down
    // the scale against the note itself, flicked back to between each. The run takes the time before the note: the
    // note before is cut where it starts (after sounding at least a 16th).
    // (Drawn only where a style shreds, so the others' tunes keep their own chances.)
    // (25 Nov, the author: the lead "should be faster than the underlying beat": 16ths seldom, mostly sextuplets and
    // 32nds, 32nds only where a hand could.)
    const speed = ctx.family.shred ? rng.next() : 0;
    const each = !ctx.family.shred || speed < 0.2 ? STEP : speed < 0.65 || ctx.sketch.bpm > 132 ? (2 * STEP) / 3 : STEP / 2;
    const before = out[out.length - 1];
    const room = tick - (before ? before.tick + STEP : ctx.bar * BAR);
    const count = ctx.sketch.sung ? 0 : Math.min(12, Math.floor(room / each));
    if (ctx.family.shred && n.length >= 2 && !push && !straight && count >= 3 && rng.chance(ctx.family.shred * (0.6 + 0.8 * ctx.intent.richness))) {
      const scale = ctx.sketch.scale;
      const from = tick - count * each;
      const walk = (from: number, steps: number, dir: 1 | -1) => {
        let p = from;
        for (let k = 0; k < steps; k++) {
          p += dir;
          while (!scale.contains(p)) p += dir;
        }
        return p;
      };
      const pedal = rng.chance(0.35);
      const dir: 1 | -1 = n.pitch > 76 ? 1 : n.pitch < 64 ? -1 : rng.chance(0.5) ? 1 : -1;
      const line: number[] = [];
      for (let k = 0; k < count; k++) {
        if (pedal) line.push(k % 2 === 0 ? n.pitch : walk(n.pitch, Math.floor(k / 2) + 1, -1));
        // (From below, climbing: it starts `count` scale steps under and rises into the note; from above, falling.)
        else line.push(walk(n.pitch, count - k, dir === 1 ? -1 : 1));
      }
      // On the beats a chord tone (the band's chord under it), between them never an avoid note: fast, but in the
      // harmony (the first runs rubbed five times as often as the tune).
      // (Within the tune's range, C4-A5; the chord the band plays in that bar, varied on repeats or not.)
      const [lo, hi] = [tuneBounds(ctx.sketch)[0] - 2, tuneBounds(ctx.sketch)[1]];
      for (let k = 0; k < line.length; k++) {
        const at16 = from + k * each;
        const chord = chordAt(ctx.sketch, Math.floor(at16 / BAR));
        const avoid = avoidNotes(chord);
        let p = Math.max(lo, Math.min(hi, line[k]!));
        if ((at16 % BAR) % PPQ === 0) {
          for (let d = 0; d <= 6; d++) {
            const q = [p - d, p + d].find((x) => x >= lo && x <= hi && isChordTone(chord, x));
            if (q !== undefined) {
              p = q;
              break;
            }
          }
        } else if (avoid.has(pc(p))) {
          const q = walk(p, 1, p >= hi ? -1 : p <= lo ? 1 : dir);
          if (q >= lo && q <= hi && !avoid.has(pc(q))) p = q;
          else p = walk(p, 1, q > p ? -1 : 1);
        }
        line[k] = p;
      }
      for (const e of out) if (e.tick + e.length > from) e.length = Math.max(STEP / 2, from - e.tick);
      line.forEach((p, k) => {
        const fit = p;
        out.push({ tick: from + k * each, length: each, pitch: fit, velocity: v * (k === 0 ? 1 : 0.85), role: 'hook', voice: 'run', sing: k === 0 ? { vowel: singing[i]!.vowel } : { vowel: singing[i]!.vowel, slideFrom: line[k - 1]! - p } });
      });
      out.push({ tick, length: length * STEP, pitch: n.pitch, velocity: v, role: 'hook', sing: { ...singing[i], scoop: undefined, consonant: undefined, slideFrom: line[line.length - 1]! - n.pitch } });
      return;
    }
    // A gospel run on the chorus's last word (lines.ts): the word landed on its beat and held a beat, then a quick turn down the five-note
    // scale and up into it again ("yeah-eh-eh-eh-yeah"), the one syllable carried through; 16ths, or 16th triplets in a slow song; on a
    // beat, a note of the chord; each step of it a slide of a fourth at most.
    if (n.run && !push) {
      const slow = ctx.sketch.bpm < 90;
      const each = slow ? (2 * STEP) / 3 : STEP;
      const count = slow ? 5 : 4;
      // (Held a beat first where the word is long enough; otherwise the run starts on the word itself.)
      const hold = length * STEP >= PPQ + count * each + 2 * STEP ? PPQ : 0;
      const tonic = pc(ctx.sketch.scale.tonic);
      const fivefold = (ctx.sketch.scale.contains(ctx.sketch.scale.tonic + 4) ? [0, 2, 4, 7, 9] : [0, 3, 5, 7, 10]).map((x) => (tonic + x) % 12);
      const total = length * STEP;
      const line = total >= hold + count * each + 1.5 * STEP ? runInto(n.pitch, tuneTones(ctx.sketch), fivefold, count) : [];
      const chord = chordAt(ctx.sketch, ctx.bar);
      const from = tick + hold;
      // (Off the beat, never a note the chord avoids nor a semitone above its root.)
      const avoid = avoidNotes(chord);
      const root = pc(chord.tones[0]!);
      const rubs = (p: number) => avoid.has(pc(p)) || (pc(p) - root + 12) % 12 === 1;
      const fitted = line.map((p, k) => {
        if (((from + k * each) % BAR) % PPQ !== 0 && !rubs(p)) return p;
        if (isChordTone(chord, p)) return p;
        const near = tuneTones(ctx.sketch).filter((q) => isChordTone(chord, q));
        return near.length ? near.reduce((a, q) => (Math.abs(q - p) < Math.abs(a - p) ? q : a)) : p;
      });
      const path = hold ? [n.pitch, ...fitted, n.pitch] : [...fitted, n.pitch];
      const smooth = path.every((p, k) => k === 0 || (p !== path[k - 1] && Math.abs(p - path[k - 1]!) <= 5));
      if (line.length === count && smooth && from + count * each < (ctx.bar + 1) * BAR) {
        if (hold) out.push({ tick, length: hold, pitch: n.pitch, velocity: v, role: 'hook', sing: singing[i] });
        fitted.forEach((p, k) => out.push({ tick: from + k * each, length: each, pitch: p, velocity: v * (hold || k ? 0.82 : 1), role: 'hook', voice: 'run', sing: hold || k ? { vowel: singing[i]!.vowel, slideFrom: (k ? fitted[k - 1]! : n.pitch) - p } : { ...singing[i]!, vibrato: undefined, swell: undefined } }));
        const into = from + count * each;
        out.push({ tick: into, length: Math.max(STEP, tick + total - into), pitch: n.pitch, velocity: v * 0.95, role: 'hook', voice: 'run', sing: { vowel: singing[i]!.vowel, slideFrom: fitted[count - 1]! - n.pitch, vibrato: tick + total - into >= 2 * STEP ? 0.6 : undefined } });
        return;
      }
    }
    // A gospel melisma (soul, Motown): a long note reached by a quick run down from two steps above, the voice
    // turning through them into it.
    if (ctx.family.melisma && n.length >= 4 && n.step >= 2 && n.pitch <= tuneBounds(ctx.sketch)[1] - 2 && !push && !graced && !straight && rng.chance(ctx.family.melisma * (0.6 + 0.8 * ctx.intent.richness))) {
      graced = true;
      const above = [n.pitch + 1, n.pitch + 2, n.pitch + 3, n.pitch + 4].filter((p) => ctx.sketch.scale.contains(p) && p <= tuneBounds(ctx.sketch)[1]).slice(0, 2).reverse();
      above.forEach((p, k) => out.push({ tick: tick - (above.length - k) * (STEP / 2), length: STEP / 2, pitch: p, velocity: v * 0.62, role: 'hook', voice: 'run', sing: { vowel: singing[i]!.vowel, ...(k > 0 ? { slideFrom: above[k - 1]! - p } : {}) } }));
      out.push({ tick, length: (length + push) * STEP, pitch: n.pitch, velocity: v, role: 'hook', sing: { ...singing[i], scoop: undefined, consonant: undefined, slideFrom: above[above.length - 1]! - n.pitch } });
      return;
    }
    // A grace note: a quick neighbour from the scale just before a long note.
    // Never before the bar's first 16th (it would fall in the bar before), and never outside the tune's range.
    if (n.length >= 2 && !push && n.step >= 1 && !graced && free(0.1)) {
      // One a bar at most: more turns the tune fussy.
      graced = true;
      const up = n.pitch <= tuneBounds(ctx.sketch)[1] - 3 && (n.pitch <= tuneBounds(ctx.sketch)[0] || rng.chance(0.6));
      let g = n.pitch + (up ? 1 : -1);
      while (!ctx.sketch.scale.contains(g)) g += up ? 1 : -1;
      const { consonant, ...sung } = singing[i]!;
      out.push({ tick: tick - STEP / 2, length: STEP / 2, pitch: g, velocity: v * 0.6, role: 'hook', sing: { vowel: sung.vowel, ...(consonant ? { consonant } : {}) } });
      // A voice turns through a grace note into the note, without a new attack.
      out.push({ tick, length: (length + push) * STEP, pitch: n.pitch, velocity: v, role: 'hook', sing: { ...sung, scoop: undefined, slideFrom: g - n.pitch } });
      return;
    }
    out.push({ tick, length: (length + push) * STEP, pitch: n.pitch, velocity: v, role: 'hook', sing: singing[i], ...(n.lean ? { voice: 'lean' } : {}) });
  });
  // A note held over the bar line (a crooner's long note) carries on into the next chord only if it belongs there;
  // otherwise it ends at the bar line, where the band answers.
  const barEnd = (ctx.bar + 1) * BAR;
  if (out.some((e) => e.tick + e.length > barEnd)) {
    const next = chordAt(ctx.sketch, ctx.bar + 1);
    const avoid = avoidNotes(next);
    const tones = next.tones.slice(0, 4).map((t) => pc(t));
    for (const e of out) {
      if (e.tick + e.length <= barEnd) continue;
      const rubs = avoid.has(pc(e.pitch)) || tones.some((t) => [1, 11].includes((pc(e.pitch) - t + 12) % 12));
      if (rubs) e.length = Math.max(STEP / 2, barEnd - e.tick - STEP / 8);
    }
  }
  // Plain words: no bends at all on the worded notes, the grace notes' and runs' slides included.
  if (ctx.sketch.words === 'plain') {
    for (const e of out) {
      if (!e.sing?.text) continue;
      const { slideFrom: _a, scoop: _b, fall: _c, swell: _d, vibrato: _e, ...rest } = e.sing;
      e.sing = rest;
    }
  }
  closures(out);
  // (A note its next consonant has cut short has no time to shake.)
  for (const e of out) if (e.sing?.vibrato && e.length < 1.75 * STEP) e.sing = { ...e.sing, vibrato: undefined };
  // Each note's chord tone below (a third or a sixth first, then a fourth or a fifth): for the instruments that play
  // two notes at once where a real player would (a harmonica's neighbouring hole, a guitar's double stop).
  const tones = ctx.chord.tones.map((t) => pc(t));
  for (const e of out) {
    const d = [3, 4, 8, 9, 5, 7].find((k) => tones.includes(pc(e.pitch - k)));
    if (d && e.sing) e.sing = { ...e.sing, below: d };
  }
  return manner === 'scat' ? [...out, ...ghosts(ctx, out)].sort((a, b) => a.tick - b.tick) : out;
}

/**
 * The silence before a stop (the author, 22 Nov: "Yes-Ter-Day"): to say a "t", "k" or "p" the mouth shuts and the
 * sound stops for a moment, then bursts open on the beat; a "d", "b" or "g" shuts for less, and an "s" in front
 * ("stel-la") needs time to hiss. So the note before ends a little early, and the words get their spacing and
 * rhythm instead of melting one vowel into the next. Winds and horns tongue the same way.
 */
function closures(out: NoteEvent[]): void {
  for (let i = 1; i < out.length; i++) {
    const e = out[i]!;
    const prev = out[i - 1]!;
    const c = e.sing?.consonant;
    if (!c || prev.tick >= e.tick) continue;
    // How long the mouth is shut (or hissing) before the consonant, measured from the author's own syllables (22 Nov:
    // 110-130 ms before p, t, k and a hiss, 80-100 before b and g, 35 before a flicked d; nasals and l, r hum or glide
    // straight through). Ours had shut for a third of that, and the vowel ran on: a click over a "wah". Never more
    // than half the note before.
    const hiss = e.sing?.lead || c === 's' || c === 'sh' || c === 'f';
    const gap = hiss ? STEP * 0.9 : c === 't' || c === 'k' || c === 'p' ? STEP * 0.9 : c === 'b' || c === 'g' ? STEP * 0.7 : c === 'd' ? STEP * 0.3 : 0;
    if (gap && prev.tick + prev.length > e.tick - gap) prev.length = Math.max(STEP / 2, Math.round(Math.max(e.tick - gap - prev.tick, (e.tick - prev.tick) / 2)));
  }
}

/**
 * The tune re-rhythmed as a scat singer (or a singer on syllables) does it, keeping its notes: a long note split into
 * a quick one and the rest on the same pitch ("da-daa", "da-da-daa"), a short note clipped so it stops before the next
 * ("dat"). The last note of the bar keeps its length, so the phrase still ends where it did.
 */
function chopped(ctx: BarContext, notes: Written[], manner: Manner): Written[] {
  const rng = ctx.rng('hook/chop');
  const p = (manner === 'scat' ? 0.45 + 0.2 * ctx.intent.energy : (rhythmic(ctx.family) ? 0.25 : 0.08) + 0.25 * ctx.intent.energy) * (1 + 0.6 * ctx.lean('scat')) * (manner !== 'scat' && FEELS[ctx.family.id] ? 0.3 : 1);
  const out: Written[] = [];
  notes.forEach((n, i) => {
    const next = notes[i + 1];
    // (A leaning note is left whole: chopped, it was an off-chord note on the beat, 30 Nov.)
    if (!next || n.lean) return void out.push(n);
    if (n.length >= 4 && rng.chance(p)) {
      const parts = n.length >= 5 && rng.chance(0.5) ? [1, 1, n.length - 2] : [2, n.length - 2];
      // A note sung again on a beat must belong to the chord there, as every tune note on a beat does.
      const onBeat = parts.slice(0, -1).some((_, k) => (n.step + parts.slice(0, k + 1).reduce((a, b) => a + b, 0)) % 4 === 0);
      if (onBeat && !isChordTone(ctx.chord, n.pitch)) return void out.push(n);
      let step = n.step;
      parts.forEach((length, k) => {
        out.push({ step, length, pitch: n.pitch, ...(n.from !== undefined ? { from: n.from } : {}), ...(k > 0 ? { again: true } : {}) });
        step += length;
      });
    } else if (n.length >= 2 && n.length <= 3 && next.step <= n.step + n.length && rng.chance(0.6 * p)) {
      out.push({ ...n, length: 1 });
    } else out.push(n);
  });
  return out;
}

/**
 * Scat's ghost notes: in a gap after a short note, a quick half-said syllable on the next 8th ("doo-bee-dn-dat"), on
 * the same note again or a chord tone just under it. Soft, for the rhythm more than the tune; at most two a bar.
 */
function ghosts(ctx: BarContext, tune: NoteEvent[]): NoteEvent[] {
  const rng = ctx.rng('hook/ghost');
  const start = ctx.bar * BAR;
  const out: NoteEvent[] = [];
  tune.forEach((e, i) => {
    if (out.length >= 2 || e.length > 3 * STEP) return;
    const nextTick = tune[i + 1]?.tick ?? start + BAR;
    const g = start + Math.ceil((e.tick + e.length + STEP - start) / (2 * STEP)) * 2 * STEP;
    if (g + 2 * STEP > nextTick || g + STEP > start + BAR) return;
    if (!rng.chance((0.35 + 0.25 * ctx.intent.energy) * (1 + 0.6 * ctx.lean('scat')))) return;
    // (Never under the tune's floor, C4: a hook lying low had its ghosts below it.)
    const below = [1, 2, 3, 4].map((d) => e.pitch - d).find((p) => p >= tuneBounds(ctx.sketch)[0] - 2 && isChordTone(ctx.chord, p) && ctx.sketch.scale.contains(p));
    const pitch = (below !== undefined && rng.chance(0.45)) || ((g - start) % PPQ === 0 && !isChordTone(ctx.chord, e.pitch)) ? below : e.pitch;
    if (pitch === undefined) return;
    out.push({
      tick: g, length: STEP, pitch, velocity: Math.max(0.25, e.velocity * 0.5), role: 'hook',
      sing: { vowel: rng.pick(['ah', 'ee', 'oo'] as const), consonant: rng.pick(['d', 'b', 't'] as const), ...(rng.chance(0.5) ? { stop: 't' as const } : {}), ghost: true },
    });
  });
  return out;
}

/**
 * How a section sings its tune (chosen once per section, read against the music now): held vowels with a consonant
 * only where a phrase starts; a syllable on every note ("la la", "doo doo"), more often the livelier the music; or
 * scat ("doo-bee-dat"), in the styles that lean that way and more often the richer the music. The first statement is
 * never scatted.
 */
export function mannerOf(ctx: BarContext, straight: boolean): Manner {
  const r = makeRng(ctx.sketch.seed, `${ctx.section.id}/manner`).next();
  // Weighted by the noise map at the section's start, so scat comes in stretches.
  const lean = phraseLean(ctx.sketch.seed + 7919 * (ctx.sketch.chapter ?? 0), ctx.section.startBar * BAR, 'scat');
  const scat = straight ? 0 : ctx.sketch.scatted ? 1 : Math.min(0.9, (ctx.family.scat ?? 0.2) * (0.6 + 0.8 * ctx.intent.richness) * (1 + 0.6 * lean));
  if (r < scat) return 'scat';
  // With a sharp beat, a syllable on every note: the consonants are the rhythm. A crooner sings words too.
  if (rhythmic(ctx.family) || ctx.family.phrasing === 'crooner') return 'syllables';
  const syllables = 0.25 + 0.4 * ctx.intent.energy;
  return r < scat + syllables * (1 - scat) ? 'syllables' : 'held';
}

/** The section's vowel and the consonant its syllables start with, leaning with the mood. */
function sectionSyllable(ctx: BarContext): { vowel: Vowel; consonant: Consonant } {
  const pick = makeRng(ctx.sketch.seed, `${ctx.section.id}/vowel`);
  // The mood as heard: the piece's mode (where steering the mood shows), leaning on the style's own.
  const mood = 0.7 * brightness(ctx.sketch.scale.mode) + 0.3 * ctx.intent.mood;
  // Darker music sings ooh, mm and oh, on "doo", "noo", "boo"; brighter sings aah and eh, on "la", "da", "na".
  const vowels: Vowel[] = mood < 0.4 ? ['oo', 'oo', 'mm', 'oh'] : mood > 0.6 ? ['ah', 'ah', 'eh', 'oh'] : ['oh', 'oo', 'ah', 'ah', 'oo'];
  const consonants: Consonant[] = mood < 0.4 ? ['d', 'd', 'n', 'b'] : mood > 0.6 ? ['l', 'l', 'd', 'n'] : ['d', 'l', 'n', 'd'];
  return { vowel: pick.pick(vowels), consonant: pick.pick(consonants) };
}

/**
 * How each note of the tune in this bar is sung (DIRECTIONS 6b): the order map heard as a singer's phrasing. Notes
 * joined to the one before slide from it; a leap up is reached for with a scoop; a held note gets a vibrato that
 * grows, and the longest swell; a phrase's last held note sometimes falls away. The consonants are the rhythm: in
 * scat the hard ones (t, k, p) click on the beat, soft ones (d, b, l) fill between, quick repeated notes are
 * double-tongued ("ta-ka"), and a short note before a rest stops dead ("dat", "bop"). Played straight (the first time
 * the tune is heard), only the vibrato and the syllables are kept. Instruments that can't bend a note (struck,
 * plucked) ignore all of it; winds, bowed strings and synths borrow the consonants as tonguing, bite and click.
 */
export function inflections(ctx: BarContext, notes: { step: number; length: number; pitch: number }[], straight: boolean, lyric: (Syllable | undefined)[] | null = null, again: boolean[] = []): Inflection[] {
  const rng = ctx.rng('hook/sing');
  const say = ctx.rng('hook/scat');
  const free = (p: number) => !straight && rng.chance(p * (0.5 + ctx.intent.richness) * (1 + 0.5 * ctx.lean('sing')));
  // With a sharp beat, the singer's bends are rarer: few slides, scoops or swells, vibrato only on the longest notes.
  const beat = rhythmic(ctx.family);
  // A crooner bends more: reaching up into leaps, swelling the long notes, a fall at the end of a line.
  const croon = ctx.family.phrasing === 'crooner';
  const bend = beat ? 0.3 : croon ? 1.4 : 1;
  const manner = mannerOf(ctx, straight);
  const own = sectionSyllable(ctx);
  // A hummed section keeps its mouth closed, so it has no consonants; scat opens a hum to ooh.
  const vowel: Vowel = own.vowel === 'mm' && manner === 'scat' ? 'oo' : own.vowel;
  const energy = ctx.intent.energy;
  return notes.map((n, i) => {
    const prev = i > 0 ? notes[i - 1]! : null;
    const next = i + 1 < notes.length ? notes[i + 1]! : null;
    const joined = !!prev && prev.step + prev.length >= n.step && prev.pitch !== n.pitch;
    const leap = prev ? n.pitch - prev.pitch : 0;
    const sixteenths = n.length;
    const sung: Inflection = { vowel };
    // Joined notes a step or two apart slide; wider ones are re-sung.
    if (joined && Math.abs(leap) <= 5 && (straight ? rng.chance(0.3 * bend) : free(0.55 * bend))) sung.slideFrom = -leap;
    else if (leap >= 3 && free(0.45 * bend)) sung.scoop = 60 + 80 * rng.next();
    else if (!prev && sixteenths >= 3 && free(0.25 * bend)) sung.scoop = 40 + 50 * rng.next();
    if (sixteenths >= (beat ? 6 : 3)) sung.vibrato = (straight ? 0.5 : 0.45 + 0.55 * rng.next()) * (beat ? 0.7 : 1);
    if (sixteenths >= 6 && free(0.5 * bend)) sung.swell = 0.35 + 0.4 * rng.next();
    const last = i === notes.length - 1 && n.step + n.length <= 16;
    if (last && sixteenths >= 2 && free(croon ? 0.3 : 0.18)) sung.fall = 120 + 180 * rng.next();
    // The crooner's held note: a swell and a vibrato that comes late and slow.
    if (croon && sixteenths >= 6) {
      sung.vibrato = 0.75 + 0.25 * rng.next();
      if (!straight || rng.chance(0.5)) sung.swell = Math.max(sung.swell ?? 0, 0.4 + 0.3 * rng.next());
    }
    // The consonants. A slurred note has none: it carries on the vowel.
    const rest = (next ? next.step : 16) - (n.step + n.length);
    if (sung.slideFrom === undefined && vowel !== 'mm') {
      if (manner === 'held') {
        if (!prev || prev.step + prev.length < n.step - 1) sung.consonant = own.consonant;
      } else if (manner === 'syllables') {
        // "Da da TA": a short note on the beat is sung harder, the more so the livelier the music.
        const firm = !croon && sixteenths <= 2 && n.step % 4 === 0 && say.chance(0.1 + 0.4 * energy);
        sung.consonant = firm ? (own.consonant === 'b' ? 'p' : 't') : own.consonant;
        // A note stopped dead only with a sharp beat (elsewhere it clipped the tune, 20 Nov).
        if (beat && sixteenths <= 2 && rest >= 1 && say.chance(0.5 + 0.4 * energy)) sung.stop = 't';
      } else {
        const repeated = !!prev && prev.pitch === n.pitch && prev.step + prev.length >= n.step && n.length <= 1;
        if (repeated) {
          // Quick repeated notes are double-tongued: "ta-ka", "da-ga".
          const hard = energy > 0.5;
          sung.consonant = i % 2 ? (hard ? 'k' : 'g') : hard ? 't' : 'd';
          sung.vowel = 'ah';
        } else if (sixteenths >= 4) {
          // Long notes open on a soft or voiced consonant: "doo", "bah", "wah".
          // (No "wah": it turned the voice into a wah-wah pedal, 22 Nov.)
          sung.consonant = say.pick<Consonant>(['d', 'd', 'b', 'n', energy > 0.6 ? 'sh' : 'l']);
        } else if (n.step % 4 === 0) {
          // On the beat: a firmer consonant, harder the more intense the music.
          sung.consonant = say.chance(0.25 + 0.5 * energy) ? say.pick<Consonant>(['t', 'k', 'p']) : say.pick<Consonant>(['b', 'd']);
        } else {
          // Between the beats: "bee", "dee", "ba", "la".
          sung.consonant = say.pick<Consonant>(['b', 'd', 'd', 'l']);
          if (sixteenths <= 1) sung.vowel = say.chance(0.6) ? 'ee' : 'ah';
        }
        if (sixteenths <= 2 && rest >= 1 && say.chance(0.75)) sung.stop = say.pick(['t', 't', 'p', 'k'] as const);
        else if (last && sixteenths >= 4 && (vowel === 'oo' || vowel === 'oh') && say.chance(0.25)) sung.stop = 'm';
      }
    }
    // The words, where the chorus has them: their consonants, vowels and endings in place of the syllables above (a
    // slur, or a note sung again, carries on the vowel).
    const w = lyric?.[i];
    if (w) {
      sung.vowel = w.vowel;
      sung.text = w.text;
      // (English's own vowel, and where it moves to: 19 Dec, words.ts.)
      if (w.shade) sung.shade = w.shade;
      else delete sung.shade;
      if (w.glide && !again[i]) sung.glide = w.glide;
      else delete sung.glide;
      if (!again[i] && (sung.slideFrom === undefined || w.consonant)) {
        // A word's consonant is said even where the pitch slides into it: "lo-rem" slurred still says its r (the
        // Latin had turned to wah-wah with the consonants slurred away, 22 Nov). A word starting on its vowel is
        // sung with a light breath in front where the beat is sharp, so it still lands.
        if (w.consonant) sung.consonant = w.consonant;
        else if (beat && sung.slideFrom === undefined) sung.consonant = 'h';
        else delete sung.consonant;
        if (w.lead) sung.lead = w.lead;
        // A word's closing consonant: a hum or a hiss ("rem", "dunt", "tas") always, sung into the note's end; a
        // dead stop ("sit", "et") where a rest follows, or anywhere with a sharp beat (joined to the next word, the
        // next consonant's own closure does it; stopping every note clipped the smoother styles' tune, 20 Nov).
        const gapAfter = next ? next.step - (n.step + n.length) >= 1 : true;
        if (w.stop && (!stopsDead(w.stop) || gapAfter)) sung.stop = w.stop;
        else delete sung.stop;
      } else {
        delete sung.consonant;
        delete sung.stop;
      }
    }
    return sung;
  });
}

// ---- Catches ---------------------------------------------------------------------------------------------------

/**
 * Catches: small things to notice that keep you listening (DESIGN_PLAN section 5a). In a bar where the tune rests,
 * the keys sometimes answer it: a soft echo of the end of its call, an octave above the chords, each note moved onto
 * the chord beneath. Seeded per bar, and more often the richer the music.
 */
export function catches(ctx: BarContext, motif: Motif): NoteEvent[] {
  if (!ctx.section.roles.includes('hook') || !ctx.section.roles.includes('chords') || ctx.section.kind === 'build' || ctx.section.kind === 'intro') return [];
  if (hook(ctx, motif).length > 0) return [];
  const rng = ctx.rng('catch');
  if (!rng.chance(0.15 + 0.3 * ctx.intent.richness)) return [];
  const call = motif.a.filter((n) => n.step < 16);
  const tail = call.slice(-3);
  if (tail.length < 2) return [];
  const tones = ctx.chord.tones.map((t) => pc(t));
  // Never a semitone from the bass sounding with it (a walking bass passes through notes off the chord).
  const low = bass(ctx);
  const shift = 8 - tail[0]!.step;
  const out: NoteEvent[] = [];
  tail.forEach((n, i) => {
    const tick = at(ctx, Math.min(15, n.step + shift));
    // Within the bar: the next bar may be on another chord.
    const length = Math.min(Math.min(n.length, 3) * STEP, (ctx.bar + 1) * BAR - tick - STEP / 4);
    const under = low.filter((b) => b.tick < tick + length && tick < b.tick + b.length).map((b) => pc(b.pitch));
    // On the keys an octave above; a guitar answers in its own register (23 Nov: the French chanson's echoes up at
    // G5-Bb5 plinked like beeps over the pompe), at the tune's pitch or an octave under, never above E5.
    const guitar = ctx.family.palette.chords === 'guitar';
    const target = guitar ? (n.pitch > 76 ? n.pitch - 12 : n.pitch) : n.pitch + 12 > 86 ? n.pitch : n.pitch + 12;
    let pitch: number | null = null;
    for (let d = 0; d <= 6 && pitch === null; d++) {
      for (const q of [target - d, target + d]) {
        if (tones.includes(pc(q)) && !under.some((u) => Math.abs(pc(q) - u) % 12 === 1 || Math.abs(pc(q) - u) % 12 === 11)) {
          pitch = q;
          break;
        }
      }
    }
    if (pitch !== null) out.push({ tick, length, pitch, velocity: 0.42 - 0.04 * i, role: 'chords', voice: 'answer' });
  });
  return out;
}

// ---- Texture -----------------------------------------------------------------------------------------------

export function texture(ctx: BarContext): NoteEvent[] {
  if (ctx.section.kind === 'build') {
    if (!ctx.section.roles.includes('texture') || !buildPlan(ctx.sketch, ctx.family, ctx.section.id).layers.includes('rise')) return [];
    // A rising arpeggio through the chord, climbing over the whole build and speeding up: 8ths, then 16ths.
    const tones = [...new Set(ctx.chord.tones.slice(0, 4))];
    const start = ctx.section.startBar * 16;
    const total = ctx.section.bars * 16;
    const out: NoteEvent[] = [];
    for (let step = 0; step < 16; step++) {
      const at16 = ctx.inSection * 16 + step;
      const p = at16 / total;
      if (p < 0.5 ? step % 2 : false) continue;
      // Two octaves through the chord's own notes (23 Nov, the author on drum and bass: "a rogue note… squeaky and
      // out of line"; it had climbed past three octaves and been clamped to E6, whatever the key: a semitone under F).
      const climb = Math.min(2 * tones.length - 1, Math.floor(p * 2 * tones.length));
      const tone = tones[climb % tones.length]!;
      const pitch = 60 + ((tone - 60 + 1200) % 12) + 12 * Math.floor(climb / tones.length);
      out.push({ tick: (start + at16) * STEP, length: STEP, pitch, velocity: 0.5 + 0.4 * p, role: 'texture', voice: 'rise' });
    }
    return out;
  }
  // By a lake or in the clouds (a place with a pad), a pad lies under everything.
  const padded = !!ctx.sketch.scene && !!SCENES[ctx.sketch.scene].pad;
  if (!ctx.section.roles.includes('texture') && !padded && !(ctx.family.palette.padUnder && ctx.section.roles.includes('chords') && (ctx.family.palette.padUnder !== 'drops' || ctx.section.kind === 'drop'))) return [];
  // The hip-hop mix's styles have no pad otherwise (it was silent there).
  const lake = padded && ctx.section.kind !== 'intro';
  const hipHopMix = (ctx.family.palette.mix ?? (ctx.family.palette.pump ? 'house' : 'boombap')) === 'boombap';
  // A style with a pad under everything (Motown's gospel organ) plays it wherever the chords are.
  const under = !!ctx.family.palette.padUnder && ctx.section.roles.includes('chords') && (ctx.family.palette.padUnder !== 'drops' || ctx.section.kind === 'drop');
  if (hipHopMix && !lake && !under) return [];
  if (!(ctx.section.kind === 'drop' || ctx.section.kind === 'break' || lake || under)) return [];
  // A soft pad on the chord, low root and upper tones, held through the bar.
  // The root goes beneath the upper tones, never in among them where it could rub a semitone against a seventh.
  const v = voicingAt(ctx).slice(1);
  let root = bassRoot(ctx.chord, bassLowest(ctx.family)) + 24;
  while (root > v[0]! - 3) root -= 12;
  // The pad leaves out any note a semitone from the tune in this bar, as a keyboard player would under a melody.
  const tune = ctx.section.roles.includes('hook') ? hook(ctx, motifOf(ctx.sketch)).map((n) => pc(n.pitch)) : [];
  // And any a semitone from what the chords are playing (a guitar's shape holds other notes of the chord than the
  // pad's voicing: a major seventh under the pad's root).
  // (And the bass: a busy one moves through notes a held pad would rub with.)
  const held = [...(ctx.section.roles.includes('chords') ? chords(ctx).map((n) => pc(n.pitch)) : []), ...(ctx.section.roles.includes('bass') ? bass(ctx).map((n) => pc(n.pitch)) : [])];
  const rubsAny = (p: number, list: number[]) => list.some((t) => (t - pc(p) + 12) % 12 === 1 || (pc(p) - t + 12) % 12 === 1);
  const notes = [root, ...v].filter((p, i) => (i === 0 ? !rubsAny(p, held) || held.length === 0 : !rubsAny(p, tune) && !rubsAny(p, held)));
  // When the chords push into the next chord, the pad lets go as they do.
  const length = anticipates(ctx) ? 14 * STEP : 16 * STEP;
  return notes.map((pitch) => ({ tick: at(ctx, 0), length, pitch, velocity: 0.6, role: 'texture' as const, voice: 'pad' }));
}
