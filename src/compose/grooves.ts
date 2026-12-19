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
  rock: { voice: 'snare', pitch: 38 },
  motown: { voice: 'snare', pitch: 38 },
  funk: { voice: 'snare', pitch: 38 },
  metal: { voice: 'snare', pitch: 38 },
  disco: { voice: 'clap', pitch: 39 },
  folk: { voice: 'snare', pitch: 38 },
  country: { voice: 'snare', pitch: 38 },
  ballad: { voice: 'snare', pitch: 38 },
  stomp: { voice: 'perc', pitch: 39 },
};

/**
 * Hands and feet (19 Dec, Voices and hands): no kit. The stomp on the cajón's bass (96), on one and three with a pickup now and then;
 * a single clap (89) on two and four in a verse, the group's claps (39) in a chorus, doubled on the off-beats as it lifts; nothing where
 * the voices sing alone (a section without drums). Its carries are claps and stomps too: a run of claps into a new section, a double
 * clap at the end of eight bars.
 */
function stompDrums(ctx: BarContext): NoteEvent[] {
  const { section, intent } = ctx;
  const out: NoteEvent[] = [];
  const drop = section.kind === 'drop';
  const lastBar = ctx.inSection === section.bars - 1;
  const pair = ctx.rng(`stomp/pair/${Math.floor(ctx.inSection / 2)}`);
  const pickup = section.kind !== 'break' && pair.chance(0.3 + 0.4 * intent.energy);
  for (const st of [0, 8]) perc(out, ctx, st, 96, st === 0 ? 0.9 : 0.8);
  if (pickup) perc(out, ctx, pair.pick([6, 14]), 96, 0.6);
  const clap = drop ? 39 : 89;
  for (const st of [4, 12]) perc(out, ctx, st, clap, drop ? 0.85 : 0.7);
  if (drop && intent.energy > 0.8) for (const st of [6, 14]) perc(out, ctx, st, 89, 0.45);
  const rng = ctx.rng('drums/carry');
  const next = ctx.sketch.sections.find((s) => s.startBar === section.startBar + section.bars);
  if (lastBar && next && next.template !== section.template) {
    for (const [i, st] of [12, 13, 14, 15].entries()) perc(out, ctx, st, 39, 0.5 + 0.1 * i);
  } else if (ctx.inSection % 8 === 7 && rng.chance(0.6)) {
    perc(out, ctx, 14.5, 89, 0.5);
    perc(out, ctx, 15, 89, 0.6);
  }
  return out;
}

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

/**
 * Country's drummer (16 Dec, the author: "very plodding and dull - lacks country's sort of sense of fun"): each piece one of two, kept
 * for it. The train beat ("boom-chicka"): brushes on the snare, the off-beat 8ths leaning (the "chicka") under the kick's "boom" on one and
 * three, the backbeat on two and four. The two-step: a cross-stick on two and four in the verse, the snare in the chorus, and nothing
 * else on the snare.
 */
export function countryFeel(ctx: BarContext): 'train' | 'twostep' {
  return makeRng(ctx.sketch.seed, 'country/feel').chance(0.5) ? 'train' : 'twostep';
}

function countrySnare(ctx: BarContext, drop: boolean): Pattern {
  if (countryFeel(ctx) === 'train') {
    const rng = ctx.rng('snare');
    return Array.from({ length: 16 }, (_, i) => (i % 8 === 4 ? 0.8 : i % 4 === 2 ? 0.55 + 0.06 * rng.next() : i % 4 === 0 ? 0.22 : ctx.intent.density > 0.6 && i % 2 ? 0.12 : 0));
  }
  return Array.from({ length: 16 }, (_, i) => (i % 8 === 4 ? (drop ? 0.85 : 0) : 0));
}

export function grooveDrums(ctx: BarContext, groove: Groove): NoteEvent[] {
  if (groove === 'stomp') return stompDrums(ctx);
  const { section, intent, family } = ctx;
  const out: NoteEvent[] = [];
  const vary = ctx.rng('variation');
  const lastBar = ctx.inSection === section.bars - 1;
  const drop = section.kind === 'drop';
  const kicks = section.kind === 'break' ? new Array(16).fill(0) : grooveKick(ctx);
  if (ctx.inSection % 8 === 7 && !lastBar && vary.chance(0.5)) kicks.fill(0, 12);
  hits(out, ctx, kicks, 'kick', 36);

  const back = BACKBEAT[groove];
  const snare = groove === 'country' ? countrySnare(ctx, drop) : grammar(family.grammar.snare)(ctx.rng('snare'), intent.density);
  if (groove !== 'amapiano' || intent.energy > 0.45) hits(out, ctx, snare, back.voice, back.pitch);
  if (groove === 'country' && !drop && countryFeel(ctx) === 'twostep') for (const s2 of [4, 12]) perc(out, ctx, s2, 37, 0.62);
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
      const pattern = makeRng(ctx.pattern, 'amapiano/perc').int(0, 1);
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
      // Maracas on the beats as it warms (the large shaker, 20 Nov).
      if (intent.energy > 0.5 && family.palette.perc === 'recorded') for (const st of [0, 4, 8, 12]) perc(out, ctx, st + 2, 93, 0.35);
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
    case 'rock': {
      // Hats in the verses; the ride (and a crash at each phrase) when it opens up; an open hat lifts every other bar.
      if (drop && intent.energy > 0.7) {
        hits(out, ctx, hats, 'ride', 51, level);
        if (ctx.inSection % 4 === 0 && ctx.inSection > 0) out.push({ tick: at(ctx, 0), length: 4 * BAR, pitch: 49, velocity: 0.85, role: 'drums', voice: 'crash' });
      } else hits(out, ctx, hats, 'hat', 42, level);
      if (ctx.inSection % 2 === 1 && !drop) out.push({ tick: at(ctx, 14), length: STEP * 2, pitch: 46, velocity: 0.5, role: 'drums', voice: 'openhat' });
      // The Burundi beat (24 Nov, the author: Adam and the Ants): the floor and mid toms in one rolling tribal figure,
      // the same every bar, where the crowd chants (the intro and the chant), under the stomp.
      if (family.palette.toms && (section.kind === 'intro' || section.kind === 'break')) {
        for (const [s, p, v] of [[0, 43, 0.95], [3, 43, 0.6], [6, 45, 0.75], [8, 43, 0.9], [10, 45, 0.6], [11, 45, 0.55], [12, 43, 0.85], [14, 45, 0.7]] as const) {
          out.push({ tick: at(ctx, s), length: STEP, pitch: p, velocity: v, role: 'drums', voice: 'tom' });
        }
      }
      break;
    }
    case 'metal': {
      // The ride's bell driving the beats, a crash on every bar's one when it's at full tilt.
      hits(out, ctx, hats, drop ? 'ride' : 'hat', drop ? 51 : 42, level);
      if (drop && intent.energy > 0.8 && ctx.inSection > 0) out.push({ tick: at(ctx, 0), length: BAR, pitch: 49, velocity: 0.8, role: 'drums', voice: 'crash' });
      break;
    }
    case 'motown':
      // 16th hats with a little swing, the tambourine on two and four (in 8ths when it lifts), an open hat lifting into
      // the next bar now and then: the Motown dance floor.
      hits(out, ctx, hats, 'hat', 42, level * 0.85);
      if (ctx.inSection % 2 === 1 && vary.chance(0.6)) out.push({ tick: at(ctx, 14), length: STEP * 2, pitch: 46, velocity: 0.5, role: 'drums', voice: 'openhat' });
      for (let s = 0; s < 16; s += 2) if (s % 8 === 4 || intent.energy > 0.72) perc(out, ctx, s, 54, s % 8 === 4 ? 0.55 : 0.32);
      // Handclaps with it on two and four as it lifts.
      if (intent.energy > 0.6 && !family.palette.castanets) for (const s of [4, 12]) perc(out, ctx, s, 39, 0.42);
      // The castanets (Wall of Sound): the off-beats, and a flourish of 16ths into the backbeat, one figure every bar
      // (a part arranged, not improvised), only once the chorus opens out.
      if (family.palette.castanets && drop) for (const [s, v] of [[2, 0.45], [6, 0.45], [10, 0.45], [11, 0.35], [12, 0.6], [14, 0.45]] as const) perc(out, ctx, s, 75, v);
      break;
    case 'funk':
      // 16th hats, an open hat on the "and" of four to lift into the next bar.
      hits(out, ctx, hats, 'hat', 42, level);
      if (!family.palette.tight && (ctx.inSection % 2 === 1 || vary.chance(0.4))) out.push({ tick: at(ctx, 14), length: STEP * 2, pitch: 46, velocity: 0.55, role: 'drums', voice: 'openhat' });
      break;
    case 'disco': {
      // The open hat on every off-beat, closed 16ths under it as it lifts, the tambourine in 8ths where there is one.
      for (const s of [2, 6, 10, 14]) out.push({ tick: at(ctx, s), length: STEP * 2, pitch: 46, velocity: 0.55 + 0.1 * intent.energy, role: 'drums', voice: 'openhat' });
      if (intent.energy > 0.6) for (let s = 0; s < 16; s++) if (s % 4 !== 2) out.push({ tick: at(ctx, s), length: STEP, pitch: 42, velocity: s % 2 ? 0.3 : 0.45, role: 'drums', voice: 'hat' });
      if (family.palette.perc === 'recorded' && intent.energy > 0.7) for (let s = 0; s < 16; s += 2) perc(out, ctx, s, 54, s % 4 === 0 ? 0.35 : 0.5);
      // The snare doubles the clap on two and four when it's up.
      if (intent.energy > 0.75) hits(out, ctx, snare.map((v) => (v > 0.5 ? 0.6 : 0)), 'snare', 38);
      // A ghost snare or a dropped open hat now and then: no two bars quite alike.
      if (vary.chance(0.45)) out.push({ tick: at(ctx, vary.pick([7, 11, 15])), length: STEP, pitch: 38, velocity: 0.25, role: 'drums', voice: 'snare' });
      const dropped = vary.chance(0.25) ? out.findIndex((e) => e.voice === 'openhat' && e.tick === at(ctx, 6)) : -1;
      if (dropped >= 0) out.splice(dropped, 1);
      break;
    }
    case 'country':
      // The train beat has no hats (the brushes keep the time); the two-step a light closed hat in 8ths, the ride when the chorus opens,
      // a tambourine on two and four in a chorus, and the kick's pickup into every other bar.
      if (countryFeel(ctx) === 'twostep') {
        const t = hats.map((v, s2) => (v > 0 ? (s2 % 4 === 0 ? 0.42 : 0.3) : 0));
        hits(out, ctx, t, drop && intent.energy > 0.7 ? 'ride' : 'hat', drop && intent.energy > 0.7 ? 51 : 42, level);
        if (ctx.inSection % 2 === 1 && !lastBar) out.push({ tick: at(ctx, 14), length: STEP, pitch: 36, velocity: 0.6, role: 'drums', voice: 'kick' });
      }
      if (drop && family.palette.perc === 'recorded') for (const s2 of [4, 12]) perc(out, ctx, s2, 54, 0.45);
      break;
    case 'folk':
      // A pub band's drummer: driving 8ths on the hats, the backbeat hard (the snare grammar), the tambourine in 8ths
      // as it lifts, an open hat pushing into every other bar.
      hits(out, ctx, hats, 'hat', 42, level);
      if (family.palette.perc === 'recorded' && intent.energy > 0.6) for (let s = 0; s < 16; s += 2) perc(out, ctx, s, 54, s % 4 === 0 ? 0.4 : 0.55);
      if (ctx.inSection % 2 === 1) out.push({ tick: at(ctx, 14), length: STEP * 2, pitch: 46, velocity: 0.5, role: 'drums', voice: 'openhat' });
      break;
    case 'dembow':
      hits(out, ctx, hats, 'hat', 42, level);
      if (intent.energy > 0.6) for (const s of [3, 11]) perc(out, ctx, s, 76, 0.45);
      if (intent.energy > 0.75) hits(out, ctx, snare.map((v) => (v ? 0.55 : 0)), 'clap', 39);
      break;
  }

  // The vibraslap, now and then, to end a phrase (funk, funky soul, ska, reggaeton; 20 Nov).
  if (family.palette.vibraslap && ctx.inSection % 8 === 7 && vary.chance(0.4)) perc(out, ctx, 12, 58, 0.75);
  // The tambourine shaken through a pub band's chorus.
  if (groove === 'folk' && drop && family.palette.perc === 'recorded' && vary.chance(0.5)) perc(out, ctx, 0, 95, 0.5);
  if (drop && ctx.inSection === 0 && groove !== 'jazz' && groove !== 'bossa') out.push({ tick: at(ctx, 0), length: 8 * BAR, pitch: 49, velocity: 1, role: 'drums', voice: 'crash' });

  out.push(...carries(ctx, groove, lastBar));
  return out;
}

/**
 * Carries (19 Nov): what joins one phrase to the next, so a groove never just stops and restarts at a phrase line.
 * A pickup at the end of most four-bar phrases (a ghost or two, a kick, an open hat), a fill of a beat or two at the
 * end of eight bars, and a bigger fill on toms (hand drums standing in where the kit has none) into a new section.
 * Each groove has its own vocabulary; jazz and bossa stay soft (brushes and rim, never a roll).
 */
export function carries(ctx: BarContext, groove: Groove, lastBar: boolean): NoteEvent[] {
  const { section } = ctx;
  const out: NoteEvent[] = [];
  const rng = ctx.rng('drums/carry');
  // Richer, the drummer fills and picks up more; stripped back, less.
  const more = 0.5 + ctx.intent.richness;
  const back = BACKBEAT[groove];
  const soft = groove === 'jazz' || groove === 'bossa';
  const next = ctx.sketch.sections.find((s) => s.startBar === section.startBar + section.bars);
  const intoNew = lastBar && !!next && next.template !== section.template && next.kind !== 'build';
  const phrase8 = ctx.inSection % 8 === 7 && !lastBar;
  const phrase4 = ctx.inSection % 4 === 3 && !lastBar && !phrase8;
  const note = (step: number, voice: string, pitch: number, velocity: number) =>
    out.push({ tick: at(ctx, step), length: STEP, pitch, velocity: Math.min(1, velocity), role: 'drums', voice });
  // Toms: the kit's own where the style has recorded hand drums (congas and tumba), a tuned drum otherwise.
  // A kit without hand drums (ska and the guitar bands) has its own toms.
  const kitToms = ctx.family.palette.drums === 'recorded' && ctx.family.playing.perc === 'none';
  const toms = kitToms ? [50, 45, 43] : ctx.family.palette.perc === 'recorded' ? [63, 64, 85] : [50, 45, 41];
  const tom = (step: number, which: number, v: number) => note(step, kitToms ? 'tom' : 'perc', toms[which]!, v);

  if (intoNew) {
    if (soft) {
      // A brush swirl and a rim answer: a few soft strokes, the last leaning into the new section.
      const shape = rng.pick([[10, 12, 14, 15], [9, 11, 13, 14, 15], [12, 13, 14, 15]]);
      shape.forEach((st, i) => note(st, back.voice, back.pitch, 0.22 + 0.04 * i));
      if (groove === 'jazz' && rng.chance(0.6)) note(15, 'kick', 36, 0.45);
      return out;
    }
    const kind = rng.pick(['toms', 'snare', 'mixed'] as const);
    if (groove === 'trap') {
      // Trap: a snare roll in 16ths then 32nds, rising.
      for (let st = 12; st < 16; st += 0.5) note(st, back.voice, back.pitch, 0.35 + 0.08 * (st - 12));
    } else if (kind === 'toms') {
      // Down the toms: high, middle, low, two strokes each.
      [12, 13, 14, 15].forEach((st, i) => tom(st, Math.min(2, Math.floor(i * 0.75)), 0.6 + 0.05 * i));
      if (rng.chance(0.5)) tom(11, 0, 0.45);
    } else if (kind === 'snare') {
      [12, 13, 14, 14.5, 15, 15.5].forEach((st, i) => note(st, back.voice, back.pitch, 0.42 + 0.07 * i));
    } else {
      note(12, back.voice, back.pitch, 0.6);
      tom(13, 0, 0.6);
      tom(14, 1, 0.65);
      note(14.5, back.voice, back.pitch, 0.45);
      tom(15, 2, 0.75);
    }
    return out;
  }
  if (phrase8 && rng.chance(Math.min(1, 0.75 * more))) {
    // A short fill on the last beat, different every time.
    const shape = soft ? rng.pick([[13, 15], [14, 15], [12, 14.5, 15]]) : rng.pick([[13, 14, 15], [14, 14.5, 15, 15.5], [12, 14, 15], [13, 15]]);
    shape.forEach((st, i) => note(st, back.voice, back.pitch, (soft ? 0.24 : 0.38) + 0.06 * i));
    if (!soft && rng.chance(0.4)) tom(15, rng.int(0, 2), 0.55);
    return out;
  }
  if (phrase4 && rng.chance(Math.min(1, 0.6 * more))) {
    // A pickup: a ghost note or two before the new phrase, sometimes a kick or an open hat to lift into it.
    const ghost = rng.pick([[15], [14.5, 15.5], [13, 15]]);
    for (const st of ghost) note(st, back.voice, back.pitch, soft ? 0.18 : 0.26);
    if (!soft && rng.chance(0.35)) note(14, 'kick', 36, 0.6);
    else if (!soft && rng.chance(0.4)) out.push({ tick: at(ctx, 14), length: STEP * 2, pitch: 46, velocity: 0.45, role: 'drums', voice: 'openhat' });
  }
  return out;
}
