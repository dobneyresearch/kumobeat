// The arrangement (19 Nov, the author): what a band does around the tune, so the top line stands out.
//
// - Backing singers: a harmony a third (or sixth) under the tune, singing its syllables with it; soft "oohs" held on
//   the chord; an echo of the tune's last notes in the gap after it (a "pseudo-echo", shading the lead).
// - A counter-melody: a second line that moves while the tune holds and holds while it moves, above it (a descant)
//   or below, never a second or a seventh from it.
// - Accents: an instrument of the style's (horns in ska, strings in disco, a guitar in a guitar band) punching the
//   ends of phrases with the drums, and answering the tune with a short fill where it rests.
//
// None of it in an intro, a build or the first statement of the tune (it is learned plain first); more of it the
// richer the music, and in stretches, by the noise map (the lean), so a chorus gets its backing singers for a while
// and then lets them go.

import { makeRng } from '../core/rng.ts';
import { shareAt } from '../families/verse.ts';
import { PPQ } from '../core/time.ts';
import type { Inflection, Vowel } from '../core/inflection.ts';
import { avoidNotes, isChordTone } from '../theory/chords.ts';
import { pc } from '../theory/pitch.ts';
import { brightness } from '../theory/scales.ts';
import { choir } from './choir.ts';
import { firstStatement, fullHook, refit, type BarContext, type Motif } from './players.ts';
import type { NoteEvent } from './types.ts';

const STEP = PPQ / 4;
const BAR = 4 * PPQ;
const at = (ctx: BarContext, step: number) => ctx.bar * BAR + Math.round(step * STEP);
const stepOf = (ctx: BarContext, tick: number) => (tick - ctx.bar * BAR) / STEP;
const interval = (a: number, b: number) => Math.abs(a - b) % 12;
/** Seconds and sevenths (and the semitone either way) rub between two lines sung together. */
const rubs = (a: number, b: number) => [1, 2, 10, 11].includes(interval(a, b));

/** What the backing parts do in a two-bar phrase: chosen once for both bars, so they come and go by phrases. */
export interface Plan {
  harmony: boolean;
  counter: boolean;
  oohs: boolean;
  echo: boolean;
  punches: boolean;
  answers: boolean;
}

export function planFor(ctx: BarContext): Plan {
  const none = { harmony: false, counter: false, oohs: false, echo: false, punches: false, answers: false };
  if (!ctx.section.roles.includes('hook') || ctx.section.kind === 'intro' || ctx.section.kind === 'build') return none;
  // Call and response is part of the song itself, so it answers even the first time; the rest waits.
  if (firstStatement(ctx)) return ctx.family.respond ? { ...none, echo: true, answers: true, oohs: ctx.family.oohs === 'chorus' && fullHook(ctx.section) } : none;
  const phrase = Math.floor(ctx.inSection / 2);
  const rng = makeRng(ctx.pattern, `${ctx.section.id}/${ctx.sketch.chapter ?? 0}/arrange/${phrase}`);
  const r = ctx.intent.richness;
  // The style's appetite for arrangement (a piano alone in furniture music; layers of voices in a Celtic air).
  const lean = (1 + 0.6 * ctx.lean('arrange')) * (ctx.family.arrange ?? 1);
  const full = fullHook(ctx.section);
  // A section heard before (the second chorus, a later chapter) may take a counter-melody.
  const heard = (ctx.sketch.chapter ?? 0) > 0 || ctx.sketch.sections.some((s) => s.startBar < ctx.section.startBar && s.template === ctx.section.template);
  // Twin guitars (metal) harmonise most of the time.
  // A guitar band's singers harmonise in the chorus, all through it, and leave the verse to the lead (24 Nov, the
  // author: "some harmonising in the guitar bands would add a bit of interest"): placed by the song, not by chance.
  const band = ctx.family.group === 'Guitar bands' && !ctx.family.palette.twin;
  const harmony = band ? full && ctx.section.kind === 'drop' : full && rng.chance((ctx.family.palette.twin || ctx.family.palette.stacked ? 0.7 : 0.25 + 0.35 * r) * lean);
  const counter = full && heard && !harmony && rng.chance((0.2 + 0.3 * r) * lean);
  return {
    harmony,
    counter,
    // A harmony group (Motown) sings under every chorus; elsewhere, now and then.
    oohs: (ctx.family.oohs === 'chorus' && full) || (!counter && rng.chance((0.15 + 0.3 * r) * lean)),
    echo: ctx.family.respond || rng.chance((0.3 + 0.3 * r) * lean),
    punches: full && rng.chance(0.45 + 0.35 * ctx.intent.energy),
    answers: ctx.family.respond || rng.chance((0.3 + 0.3 * r) * lean),
  };
}

/** The vowel the backing singers sing on: darker music ooh, brighter aah. */
function backingVowel(ctx: BarContext): Vowel {
  return 0.7 * brightness(ctx.sketch.scale.mode) + 0.3 * ctx.intent.mood < 0.45 ? 'oo' : 'ah';
}

/** Scale notes from `low` to `high`. */
function scaleNotes(ctx: BarContext, low: number, high: number): number[] {
  const out: number[] = [];
  for (let p = low; p <= high; p++) if (ctx.sketch.scale.contains(p)) out.push(p);
  return out;
}

/** A note fits under the chord: a chord tone on a beat; never an avoid note. */
function fits(ctx: BarContext, pitch: number, step: number): boolean {
  if (avoidNotes(ctx.chord).has(pc(pitch))) return false;
  return step % 4 === 0 ? isChordTone(ctx.chord, pitch) : true;
}

/** A harmony: a third under each note of the tune (a sixth if the third doesn't fit), singing its syllables. */
function harmony(ctx: BarContext, tune: NoteEvent[]): NoteEvent[] {
  const out: NoteEvent[] = [];
  const notes = scaleNotes(ctx, 40, 96);
  for (const n of tune) {
    const i = notes.indexOf(n.pitch);
    if (i < 0) continue;
    const step = stepOf(ctx, n.tick);
    const fitting = [notes[i - 2], notes[i - 5]].filter((p): p is number => p !== undefined && p >= 50 && fits(ctx, p, Math.round(step)));
    const choice = fitting[0];
    if (choice === undefined) continue;
    // Stacked (70s pop, a Celtic air): both, a third and a sixth under, three voices in all.
    if (ctx.family.palette.stacked && fitting[1] !== undefined && !rubs(fitting[0]!, fitting[1])) {
      out.push({ tick: n.tick, length: n.length, pitch: fitting[1], velocity: n.velocity * 0.62, role: 'backing', voice: 'harmony', sing: { ...(n.sing ?? {}), scoop: undefined, fall: undefined, ghost: undefined } });
    }
    const sing: Inflection = { ...(n.sing ?? {}), scoop: undefined, fall: undefined, ghost: undefined };
    // On the twin guitar (metal) or with the backing singers.
    const twin = !!ctx.family.palette.twin;
    out.push({ tick: n.tick, length: n.length, pitch: choice, velocity: n.velocity * (twin ? 0.85 : 0.72), role: twin ? 'accents' : 'backing', voice: 'harmony', sing });
  }
  return out;
}

/** The last of a piece's choruses (of two or more). */
function lastChorus(ctx: BarContext): boolean {
  const choruses = ctx.sketch.sections.filter((s) => fullHook(s) && s.kind !== 'break');
  return choruses.length > 1 && choruses[choruses.length - 1]!.id === ctx.section.id && !ctx.sketch.chapter;
}

/**
 * The verse's tune under the last chorus, sung by the backing group: moved onto the chorus's chords (keeping its shape), an
 * octave down if it would sit on the hook, and a note left out wherever it would rub against the hook sounding with it.
 */
function reprise(ctx: BarContext, verse: { step: number; length: number; pitch: number }[][], tune: NoteEvent[]): NoteEvent[] {
  const k = ctx.inSection % (verse.length * 2);
  const phrase = verse[Math.floor(k / 2)]!;
  const half = k % 2;
  const notes = refit(ctx, phrase.filter((n) => Math.floor(n.step / 16) === half).map((n) => ({ ...n, step: n.step - half * 16 })));
  const tuneLow = tune.length ? Math.min(...tune.map((n) => n.pitch)) : 127;
  const down = notes.some((n) => n.pitch > tuneLow - 3) ? -12 : 0;
  const out: NoteEvent[] = [];
  for (const n of notes) {
    const tick = at(ctx, n.step);
    const length = Math.max(STEP, Math.round(n.length * STEP * 0.9));
    const pitch = n.pitch + down;
    if (pitch < 48) continue;
    const over = tune.filter((t) => t.tick < tick + length && t.tick + t.length > tick);
    if (over.some((t) => rubs(pitch, t.pitch) || pc(pitch) === pc(t.pitch))) continue;
    out.push({ tick, length, pitch, velocity: 0.55, role: 'backing', voice: 'reprise', sing: { vowel: backingVowel(ctx), vibrato: 0.4 } });
  }
  return out;
}

/**
 * A counter-melody: a note on each beat where the tune isn't starting one (it moves while the tune holds), going
 * the other way from the tune, on chord tones, never a second or seventh from the tune note sounding with it.
 */
function counter(ctx: BarContext, inBar: NoteEvent[], motif: Motif, carried: NoteEvent[]): NoteEvent[] {
  // (A tune note held over from the bar before is the tune too.)
  const tune = [...carried, ...inBar];
  const all = motif.segments.flat().map((n) => n.pitch);
  const top = Math.max(...all);
  const bottom = Math.min(...all);
  // Above the tune (a descant) when there's room up there; otherwise below it.
  const [low, high] = top <= 76 ? [top + 3, Math.min(86, top + 12)] : [Math.max(48, bottom - 12), bottom - 3];
  const tones = scaleNotes(ctx, low, high).filter((p) => isChordTone(ctx.chord, p));
  if (!tones.length) return [];
  const rng = ctx.rng('arrange/counter');
  const out: NoteEvent[] = [];
  let last = tones[Math.floor(tones.length / 2)]!;
  let lastTune = tune[0]?.pitch ?? last;
  for (let beat = 0; beat < 4; beat++) {
    const tick = at(ctx, beat * 4);
    const starts = tune.some((n) => Math.abs(n.tick - tick) < STEP);
    if (starts && beat > 0) continue;
    // (Every tune note sounding there: one held over from the bar before and the next starting, 16 Dec.)
    const soundingAll = tune.filter((n) => n.tick <= tick + STEP && n.tick + n.length > tick);
    const sounding = soundingAll[soundingAll.length - 1];
    const way = sounding ? Math.sign(sounding.pitch - lastTune) : 0;
    if (sounding) lastTune = sounding.pitch;
    // Contrary motion: the counter goes the other way from the tune, by the nearest chord tone.
    const options = tones.filter((p) => p !== last && soundingAll.every((t) => !rubs(p, t.pitch) && p !== t.pitch));
    if (!options.length) continue;
    const wanted = way > 0 ? options.filter((p) => p < last) : way < 0 ? options.filter((p) => p > last) : options;
    const pool = wanted.length ? wanted : options;
    const pitch = pool.reduce((a, p) => (Math.abs(p - last) < Math.abs(a - last) ? p : a), pool[0]!);
    last = pitch;
    out.push({ tick, length: 0, pitch, velocity: 0.5 + 0.08 * rng.next(), role: 'backing', voice: 'counter', sing: { vowel: backingVowel(ctx), vibrato: 0.6 } });
  }
  // Each note holds until the next, or to the end of the bar.
  out.forEach((n, i) => (n.length = (out[i + 1]?.tick ?? (ctx.bar + 1) * BAR) - n.tick - STEP / 4));
  // A counter note the tune lands on with a rub, later in the note, is cut short where the tune arrives.
  return out.filter((n) => n.length >= STEP * 2).map((n) => {
    const clash = tune.find((t) => t.tick > n.tick && t.tick < n.tick + n.length && rubs(t.pitch, n.pitch));
    return clash ? { ...n, length: clash.tick - n.tick - STEP / 4 } : n;
  }).filter((n) => n.length >= STEP);
}

/** Backing "oohs": the chord, soft, in the singers' middle register, held through the bar. */
function oohs(ctx: BarContext): NoteEvent[] {
  const tones = [...new Set(ctx.chord.tones.slice(0, 4).map((t) => pc(t)))];
  const notes = scaleNotes(ctx, 55, 71).filter((p) => tones.includes(pc(p)));
  // Three voices, spread: the lowest, the middle, the highest of what's there.
  const pick = notes.length <= 3 ? notes : [notes[0]!, notes[Math.floor(notes.length / 2)]!, notes[notes.length - 1]!];
  return pick.map((pitch) => ({ tick: at(ctx, 0), length: 15.5 * STEP, pitch, velocity: 0.42, role: 'backing' as const, voice: 'ooh', sing: { vowel: backingVowel(ctx), swell: 0.4 } }));
}

/**
 * The echo: where the tune rests, the backing singers repeat the end of its call, softer, on the chord (from beat
 * two of a resting bar, or just after the tune's held note ends).
 */
function echo(ctx: BarContext, motif: Motif, from = 4): NoteEvent[] {
  const call = motif.a.filter((n) => n.step < 16);
  const tail = call.slice(-3);
  if (tail.length < 2) return [];
  const shift = from - tail[0]!.step;
  const out: NoteEvent[] = [];
  tail.forEach((n, i) => {
    const step = Math.min(14, n.step + shift);
    // Moved onto the chord beneath, keeping its place in the tune.
    const options = scaleNotes(ctx, n.pitch - 4, n.pitch + 4).filter((p) => fits(ctx, p, step) && (step % 4 !== 0 || isChordTone(ctx.chord, p)));
    if (!options.length) return;
    const pitch = options.reduce((a, p) => (Math.abs(p - n.pitch) < Math.abs(a - n.pitch) ? p : a), options[0]!);
    const length = Math.min(n.length, 4) * STEP;
    out.push({ tick: at(ctx, step), length: Math.min(length, (ctx.bar + 1) * BAR - at(ctx, step) - STEP / 4), pitch, velocity: 0.52 - 0.04 * i, role: 'backing', voice: 'echo', sing: { vowel: backingVowel(ctx) } });
  });
  return out;
}

/** The accent instrument's chord: three notes, close, high in the middle. */
function stab(ctx: BarContext): number[] {
  const tones = [...new Set(ctx.chord.tones.slice(0, 3).map((t) => pc(t)))];
  return scaleNotes(ctx, 62, 77).filter((p) => tones.includes(pc(p))).slice(0, 3);
}

/** Punches: the accent instrument hits the end of a phrase with the drums, and the downbeat of a new section. */
function punches(ctx: BarContext): NoteEvent[] {
  const chord = stab(ctx);
  if (!chord.length) return [];
  const rng = ctx.rng('arrange/punch');
  const figures: [number, number][][] = [
    [[12, 1.5], [14, 1.5]],
    [[14, 1], [15, 1.5]],
    [[10, 1], [11, 1], [14, 2]],
    [[6, 1.5], [14, 1.5]],
  ];
  const out: NoteEvent[] = [];
  const hit = (step: number, length: number, v: number) =>
    chord.forEach((pitch) => out.push({ tick: at(ctx, step), length: length * STEP, pitch, velocity: v, role: 'accents', voice: 'punch', sing: { consonant: 't', stop: 't' } }));
  if (ctx.inSection === 0) hit(0, 2, 0.85);
  if (ctx.inSection % 4 === 3) for (const [step, length] of rng.pick(figures)) hit(step, length, 0.8);
  return out;
}

/**
 * An answer: where the tune rests (from beat three, or a whole bar), the accent instrument plays a short run that
 * lands on a chord tone: up or down the scale in 8ths, as a horn section or a guitarist fills the gap.
 */
function answer(ctx: BarContext, tune: NoteEvent[]): NoteEvent[] {
  const end = tune.length ? Math.max(...tune.map((n) => stepOf(ctx, n.tick + n.length))) : 0;
  if (end > 9) return [];
  const rng = ctx.rng('arrange/answer');
  const start = Math.max(8, Math.ceil(end / 2) * 2);
  const count = Math.min(4, Math.floor((16 - start) / 2));
  if (count < 2) return [];
  const notes = scaleNotes(ctx, 57, 79);
  const from = tune.length ? tune[tune.length - 1]!.pitch : notes[Math.floor(notes.length / 2)]!;
  const up = rng.chance(0.5);
  // The target: a chord tone near where the run will end.
  let i = notes.reduce((best, p, k) => (Math.abs(p - from) < Math.abs(notes[best]! - from) ? k : best), 0);
  const out: NoteEvent[] = [];
  for (let k = 0; k < count; k++) {
    const step = start + 2 * k;
    let pitch = notes[Math.max(0, Math.min(notes.length - 1, i))]!;
    const lastOne = k === count - 1;
    if (lastOne || step % 4 === 0) {
      // On a beat, and at the end, a chord tone: the nearest one.
      const options = notes.filter((p) => isChordTone(ctx.chord, p) && !avoidNotes(ctx.chord).has(pc(p)));
      pitch = options.reduce((a, p) => (Math.abs(p - pitch) < Math.abs(a - pitch) ? p : a), options[0] ?? pitch);
    }
    if (avoidNotes(ctx.chord).has(pc(pitch))) continue;
    out.push({ tick: at(ctx, step), length: (lastOne ? Math.min(3, 16 - step) : 1.6) * STEP, pitch, velocity: 0.7 + (lastOne ? 0.08 : 0), role: 'accents', voice: 'answer', sing: { consonant: k === 0 ? 't' : 'd' } });
    i += up ? 1 : -1;
  }
  return out;
}

/**
 * The arrangement for a bar, from the tune as it is played there. Each part only where its plan says, and only
 * notes that don't rub with the tune.
 */
export function arrange(ctx: BarContext, motif: Motif, events: NoteEvent[], accents: boolean, carried: NoteEvent[] = []): NoteEvent[] {
  const plan = planFor(ctx);
  const tune = events.filter((e) => e.role === 'hook' && !e.sing?.ghost);
  const out: NoteEvent[] = [];
  // (What is sung under the hook on purpose: the verse's tune in the last chorus. Never brought to the front.)
  const underneath = new Set<NoteEvent>();
  // The choir, where the style has one and the song has come to it: in place of the oohs and the counter-melody (one
  // set of singers at a time), under the harmony.
  const singing = choir(ctx);
  out.push(...singing);
  if (singing.length) plan.oohs = plan.counter = false;
  // Call and response (crooners, harmony groups): where the tune's line ends early in a bar (its held note done), the
  // answer comes, from the group or the band, by turns.
  const end = tune.length ? Math.max(...tune.map((n) => (n.tick + n.length - ctx.bar * BAR) / STEP)) : 0;
  const responding = !!ctx.family.respond && (!tune.length || end <= 9);
  const groupTurn = !accents || Math.floor(ctx.inSection / 2) % 2 === 0;
  // Gang vocals (pub folk): in the choruses everyone sings the tune, in unison and an octave down, roughly together.
  // A harmony group under every chorus keeps singing under the lead's held notes and pauses too.
  if (!tune.length && plan.oohs && ctx.family.oohs === 'chorus') out.push(...oohs(ctx));
  if (tune.length && ctx.family.palette.gang && fullHook(ctx.section) && !firstStatement(ctx)) {
    const rough = ctx.rng('arrange/gang');
    for (const n of tune) {
      for (const shift of [0, -12]) {
        const pitch = n.pitch + shift;
        if (pitch < 48) continue;
        // Ragged: each shouts in a little early or late (a pub, not a choir).
        out.push({ tick: Math.max(ctx.bar * BAR, n.tick + Math.round((rough.next() - 0.5) * STEP * 0.8)), length: n.length, pitch, velocity: Math.min(1, n.velocity * 0.85), role: 'backing', voice: 'harmony', sing: { ...(n.sing ?? {}), vibrato: 0 } });
      }
    }
  } else if (tune.length || (motif.verse && lastChorus(ctx))) {
    // The last chorus brings the verse's tune back under the hook, the song's two ideas together (26 Nov), in place of the
    // counter-melody.
    const reprised = motif.verse && lastChorus(ctx) && makeRng(ctx.sketch.seed, 'verse/reprise').chance(shareAt(0.6, ctx.sketch.adventure)) ? reprise(ctx, motif.verse, [...carried, ...tune]) : null;
    if (plan.harmony && tune.length) out.push(...harmony(ctx, tune));
    if (reprised) {
      out.push(...reprised);
      for (const e of reprised) underneath.add(e);
    }
    else if (plan.counter) out.push(...counter(ctx, tune, motif, carried));
    if (plan.oohs) out.push(...oohs(ctx));
  }
  // (After any of the tune held over from the bar before: a note sung ahead of the bar line sounds into it, 16 Dec.)
  const heldOver = Math.max(0, ...carried.filter((e) => e.role === 'hook').map((e) => Math.ceil((e.tick + e.length - ctx.bar * BAR) / STEP)));
  if (responding ? groupTurn && plan.echo : !tune.length && plan.echo) {
    const from = Math.max(heldOver % 2 ? heldOver + 1 : heldOver, responding && tune.length ? Math.min(10, Math.ceil(end / 2) * 2 + 1) : 4);
    if (from <= 10) out.push(...echo(ctx, motif, from));
  }
  if (accents) {
    if (plan.punches) out.push(...punches(ctx));
    if (responding ? !groupTurn && plan.answers : plan.answers) out.push(...answer(ctx, tune));
  }
  // Answering, they come to the front (25 Nov, the author: the chorus "quite set back most of the time… the
  // call-and-response… can get lost"): where nobody is singing over them, louder, more in a chorus, most in the last;
  // under the tune they stay behind it, but for the last chorus, where they stand beside it.
  const lead = [...carried, ...tune];
  const last = [...ctx.sketch.sections].reverse().find((s) => fullHook(s) && s.kind !== 'break');
  const home = last?.id === ctx.section.id && ctx.sketch.sections.filter((s) => fullHook(s)).length > 1;
  for (const e of out) {
    if (((e.role !== 'backing' || e.voice === 'double') && e.voice !== 'answer') || underneath.has(e)) continue;
    const under = lead.reduce((n, t) => n + Math.max(0, Math.min(t.tick + t.length, e.tick + e.length) - Math.max(t.tick, e.tick)), 0);
    const alone = under < 0.3 * e.length;
    const by = alone ? (home ? 1.75 : fullHook(ctx.section) ? 1.6 : 1.35) : home ? 1.15 : 1;
    if (e.role === 'backing') e.velocity = Math.max(e.velocity, Math.min(alone ? 0.84 : 0.9, e.velocity * by));
    // (And the singers' or the horns' own fader up for it, about level with the lead: "in call and response they should have
    // similar volume levels", the author, later.)
    if (alone) e.front = e.role === 'backing' ? 6 : 8;
  }
  // Everything ends in its bar: the next may be on another chord.
  for (const e of out) e.length = Math.min(e.length, (ctx.bar + 1) * BAR - e.tick - STEP / 8);
  // Nothing a semitone or tone from a tune note sounding with it, except the harmony and counter, already chosen.
  const sounding = (e: NoteEvent) => tune.filter((t) => t.tick < e.tick + e.length && e.tick < t.tick + t.length);
  // (The choir keeps clear of the harmony and the accents too, which follow the tune.)
  const choirNotes = new Set(singing);
  const others = out.filter((e) => !choirNotes.has(e));
  const clear = (e: NoteEvent) => !choirNotes.has(e) || !others.some((x) => Math.min(x.tick + x.length, e.tick + e.length) - Math.max(x.tick, e.tick) >= STEP / 2 && [1, 11].includes(Math.abs(x.pitch - e.pitch) % 12));
  return out.filter((e) => clear(e) && (e.voice === 'harmony' || e.voice === 'counter' || e.voice === 'reprise' || !sounding(e).some((t) => interval(t.pitch, e.pitch) === 1 || interval(t.pitch, e.pitch) === 11)));
}
