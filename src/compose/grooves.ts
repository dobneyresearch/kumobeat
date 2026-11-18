// The drummers for the styles added on 18 November: UK garage, drum and bass breakbeats, trap, amapiano and
// dembow. Each takes the style's grammars (kick, snare, hats) and adds what makes the groove its own: garage's
// rimshots and shuffle, a breakbeat's ghost notes and ride, trap's hi-hat rolls, amapiano's shaker and woodblocks,
// dembow's 3+3+2. House and boom-bap drummers stay in players.ts.
//
// Recorded percussion is played on the 'perc' voice with General MIDI numbers from the percussion set: 37 side
// stick, 39 claps, 54 tambourine, 56 cowbell, 70 shaker, 75 claves, 76 and 77 woodblocks.

import { makeRng } from '../core/rng.ts';
import { PPQ } from '../core/time.ts';
import type { Family } from '../families/types.ts';
import { GRAMMARS, type Pattern } from '../theory/rhythm.ts';
import type { BarContext } from './players.ts';
import type { NoteEvent } from './types.ts';

const STEP = PPQ / 4;
const BAR = 4 * PPQ;
const at = (ctx: BarContext, step: number) => ctx.bar * BAR + Math.round(step * STEP);

type Groove = NonNullable<Family['groove']>;

const grammar = (name: string) => GRAMMARS[name as keyof typeof GRAMMARS] as (rng: ReturnType<BarContext['rng']>, density: number) => Pattern;

/** The kick for a groove's bar, before the drummer's own touches (the bass reads this too). */
export function grooveKick(ctx: BarContext): Pattern {
  const pair = ctx.rng(`kick/pair/${Math.floor(ctx.inSection / 2)}`);
  return grammar(ctx.family.grammar.kick)(pair, ctx.intent.density);
}

function hits(out: NoteEvent[], ctx: BarContext, p: Pattern, voice: string, pitch: number, scale = 1): void {
  p.forEach((v, step) => {
    if (v > 0) out.push({ tick: at(ctx, step), length: STEP, pitch, velocity: Math.min(1, v * scale), role: 'drums', voice });
  });
}

const perc = (out: NoteEvent[], ctx: BarContext, step: number, pitch: number, velocity: number) =>
  out.push({ tick: at(ctx, step), length: STEP, pitch, velocity: Math.min(1, velocity), role: 'drums', voice: 'perc' });

/** Which voice and pitch the backbeat is played on in each groove. */
const BACKBEAT: Record<Groove, { voice: string; pitch: number }> = {
  garage: { voice: 'snare', pitch: 38 },
  breakbeat: { voice: 'snare', pitch: 38 },
  trap: { voice: 'clap', pitch: 39 },
  amapiano: { voice: 'clap', pitch: 39 },
  dembow: { voice: 'snare', pitch: 38 },
  bossa: { voice: 'perc', pitch: 37 },
  jazz: { voice: 'snare', pitch: 38 },
  ska: { voice: 'snare', pitch: 38 },
};

export const backbeatOf = (g: Groove) => BACKBEAT[g];

/**
 * Trap hi-hat rolls: a beat of the 8th-note hats replaced by 16ths, 16th triplets or 32nds, more often as energy
 * rises and always somewhere near the end of a four-bar phrase.
 */
function trapRolls(ctx: BarContext, hats: Pattern): NoteEvent[] {
  const out: NoteEvent[] = [];
  const rng = ctx.rng('hats/rolls');
  const beats: number[] = [];
  if (ctx.inSection % 4 === 3) beats.push(3);
  if (rng.chance(0.25 + 0.5 * ctx.intent.energy)) beats.push(rng.pick([1, 2, 3]));
  const rolled = new Set(beats);
  hats.forEach((v, step) => {
    if (v > 0 && !rolled.has(Math.floor(step / 4))) out.push({ tick: at(ctx, step), length: STEP, pitch: 42, velocity: v, role: 'drums', voice: 'hat' });
  });
  for (const beat of rolled) {
    const per = rng.pick([4, 6, 6, 8]);
    const start = at(ctx, beat * 4);
    for (let i = 0; i < per; i++) {
      // Rolls swell towards the next beat.
      out.push({ tick: start + Math.round((i * PPQ) / per), length: Math.round(PPQ / per), pitch: 42, velocity: 0.35 + (0.3 * i) / per, role: 'drums', voice: 'hat' });
    }
  }
  return out;
}

export function grooveDrums(ctx: BarContext, groove: Groove): NoteEvent[] {
  const { section, intent, family } = ctx;
  const out: NoteEvent[] = [];
  const vary = ctx.rng('variation');
  const lastBar = ctx.inSection === section.bars - 1;
  const drop = section.kind === 'drop';
  const kicks = section.kind === 'break' ? new Array(16).fill(0) : grooveKick(ctx);
  if (ctx.inSection % 8 === 7 && !lastBar && vary.chance(0.5)) kicks.fill(0, 12);
  hits(out, ctx, kicks, 'kick', 36);

  const back = BACKBEAT[groove];
  const snare = grammar(family.grammar.snare)(ctx.rng('snare'), intent.density);
  if (groove !== 'amapiano' || intent.energy > 0.45) hits(out, ctx, snare, back.voice, back.pitch);
  const hats = grammar(family.grammar.hats)(ctx.rng('hats'), intent.density);
  const level = 0.7 + 0.3 * intent.energy;

  switch (groove) {
    case 'garage': {
      hits(out, ctx, hats, 'hat', 42, level);
      // The clap doubles the snare when it lifts, and an open hat breathes at the end of every other bar.
      if (intent.energy > 0.65) hits(out, ctx, snare.map((v) => (v > 0.5 ? 0.7 : 0)), 'clap', 39);
      if (ctx.inSection % 2 === 1) out.push({ tick: at(ctx, 14), length: STEP * 2, pitch: 46, velocity: 0.55, role: 'drums', voice: 'openhat' });
      // Rimshots that skip round the kick: the garage shuffle.
      const rims = vary.pick([[3, 11], [6, 14], [3, 9, 14]]);
      for (const s of rims) perc(out, ctx, s, 37, 0.45 + 0.1 * vary.next());
      if (intent.energy > 0.6) for (let s = 0; s < 16; s++) perc(out, ctx, s, 70, s % 4 === 2 ? 0.45 : 0.28);
      break;
    }
    case 'breakbeat': {
      // Drops ride the cymbal; elsewhere the hats.
      if (drop && intent.energy > 0.75) hits(out, ctx, hats.map((v, i) => (i % 2 === 0 ? v : 0)), 'ride', 51, 0.8);
      else hits(out, ctx, hats, 'hat', 42, level);
      if (intent.energy > 0.55) for (let s = 0; s < 16; s += 2) perc(out, ctx, s + 1, 70, 0.3);
      if (ctx.inSection % 4 === 3) out.push({ tick: at(ctx, 6), length: STEP * 2, pitch: 46, velocity: 0.5, role: 'drums', voice: 'openhat' });
      break;
    }
    case 'trap':
      out.push(...trapRolls(ctx, hats.map((v) => v * level)));
      if (ctx.inSection % 4 === 1 && vary.chance(0.6)) out.push({ tick: at(ctx, 14), length: STEP * 2, pitch: 46, velocity: 0.5, role: 'drums', voice: 'openhat' });
      // A rimshot answering the clap, now and then.
      if (vary.chance(0.35)) perc(out, ctx, vary.pick([5, 11, 13]), 37, 0.4);
      break;
    case 'amapiano': {
      hits(out, ctx, hats, 'hat', 42, level * 0.8);
      // The shaker runs through everything: the amapiano heartbeat.
      for (let s = 0; s < 16; s++) perc(out, ctx, s, 70, s % 4 === 2 ? 0.55 : s % 2 ? 0.4 : 0.3);
      // Woodblocks and side stick in a syncopated conversation, one pattern a piece, answered on the second bar.
      const pattern = makeRng(ctx.sketch.seed, 'amapiano/perc').int(0, 1);
      const call = pattern === 0 ? [3, 6, 10] : [2, 7, 11, 14];
      const answer = pattern === 0 ? [3, 6, 11, 14] : [2, 7, 10];
      for (const s of ctx.inSection % 2 ? answer : call) perc(out, ctx, s, s % 2 ? 76 : 77, 0.5);
      if (intent.energy > 0.55) for (const s of [6, 14]) perc(out, ctx, s, 37, 0.45);
      if (intent.energy > 0.75) for (const s of [0, 8]) perc(out, ctx, s + 4, 54, 0.4);
      break;
    }
    case 'bossa':
      // Closed hats in 8ths, a shaker joining as it lifts; the clave carries the tune of the rhythm.
      hits(out, ctx, hats, 'hat', 42, level);
      if (intent.energy > 0.6) for (let st = 0; st < 16; st++) perc(out, ctx, st, 70, st % 2 ? 0.22 : 0.3);
      break;
    case 'jazz': {
      // The ride and the hi-hat foot on 2 and 4; brushes (the snare grammar) comp underneath. Drops open up the ride.
      hits(out, ctx, hats, 'ride', 51, drop ? 1 : 0.92);
      hits(out, ctx, [0, 0, 0, 0, 0.5, 0, 0, 0, 0, 0, 0, 0, 0.5, 0, 0, 0], 'pedalhat', 44);
      break;
    }
    case 'ska':
      hits(out, ctx, hats, 'hat', 42, level);
      if (ctx.inSection % 2 === 1) out.push({ tick: at(ctx, 14), length: STEP * 2, pitch: 46, velocity: 0.5, role: 'drums', voice: 'openhat' });
      break;
    case 'dembow':
      hits(out, ctx, hats, 'hat', 42, level);
      if (intent.energy > 0.6) for (const s of [3, 11]) perc(out, ctx, s, 76, 0.45);
      if (intent.energy > 0.75) hits(out, ctx, snare.map((v) => (v ? 0.55 : 0)), 'clap', 39);
      break;
  }

  if (drop && ctx.inSection === 0 && groove !== 'jazz' && groove !== 'bossa') out.push({ tick: at(ctx, 0), length: 8 * BAR, pitch: 49, velocity: 1, role: 'drums', voice: 'crash' });

  // A fill into a new section, on the backbeat's voice.
  const next = ctx.sketch.sections.find((s) => s.startBar === section.startBar + section.bars);
  if (lastBar && next && next.template !== section.template && next.kind !== 'build') {
    // Jazz and bossa fills are soft: a few brush or rim strokes, not a roll.
    const soft = groove === 'jazz' || groove === 'bossa';
    const fill = soft ? [10, 14, 15] : groove === 'trap' ? [12, 13, 14, 15] : vary.pick([[12, 13, 14, 15], [10, 12, 14, 15], [13, 14, 15]]);
    for (const step of fill) out.push({ tick: at(ctx, step), length: STEP, pitch: back.pitch, velocity: soft ? 0.3 : 0.45 + 0.12 * (step - 12), role: 'drums', voice: back.voice });
  }
  return out;
}
