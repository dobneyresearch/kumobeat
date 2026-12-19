// The composer: plan a sketch, then compose it bar by bar with the five players.

import { candyBar, dressBar, planStory } from './story.ts';
import { makeRng } from '../core/rng.ts';
import { shareAt } from '../families/verse.ts';
import { PPQ } from '../core/time.ts';
import type { Family } from '../families/types.ts';
import { planSketch, sketchIntent, type PlanOptions, takeOf } from './plan.ts';
import { arrange } from './arrange.ts';
import { hookFirst } from './hookfirst.ts';
import { composeTriple } from './triple.ts';
import { applySilence, planSilence } from './silence.ts';
import { rhythmFor } from '../families/rhythm.ts';
import { clearHand, handFor, onceEach } from './hand.ts';
import { bassUnderSurprises, varyHarmony } from './harmony.ts';
import { bass, bassLowest, barContext, buildPlan, catches, chords, drums, fullHook, hook, planMotif, texture, themeOf, type Motif, setMotif, crossesBars } from './players.ts';
import { chordAt, sectionAt } from './plan.ts';
import { guestWrites } from './guest.ts';
import { playFeel, playScene } from './scenery.ts';
import type { NoteEvent, Sketch } from './types.ts';
import { Scale } from '../theory/scales.ts';
import { isChordTone } from '../theory/chords.ts';
import { pc } from '../theory/pitch.ts';
import { pushHabit } from './lines.ts';

export interface Composition {
  sketch: Sketch;
  motif: Motif;
  intent: ReturnType<typeof sketchIntent>;
  /** All events of one bar, in time order. Pure: the same bar always gives the same events. */
  bar(bar: number): NoteEvent[];
  /**
   * A bar composed as if it belonged to another section, e.g. a build the user asked for. The chords are still
   * the sketch's own for that bar.
   */
  barAs(bar: number, section: import('./types.ts').PlannedSection): NoteEvent[];
  /** Every event of the sketch. */
  all(): NoteEvent[];
}

/**
 * The accompaniment gives way to the tune, as a pianist or guitarist does under a singer: a chord or pad note a
 * semitone from a tune note sounding with it is left out, so long as its chord keeps two notes. (Richer chords and a
 * theme carried onto new chords made such rubs likelier: the author heard dissonance in bossa nova's scene changes.)
 */
function yieldToTune(events: NoteEvent[], carried: NoteEvent[]): NoteEvent[] {
  const tune = [...carried, ...events.filter((e) => e.role === 'hook')];
  if (!tune.length) return events;
  const STEP = PPQ / 4;
  const rubs = (e: NoteEvent) =>
    tune.some((h) => Math.min(e.tick + e.length, h.tick + h.length) - Math.max(e.tick, h.tick) >= STEP && (Math.abs(e.pitch - h.pitch) % 12 === 1 || Math.abs(e.pitch - h.pitch) % 12 === 11));
  const out: NoteEvent[] = [];
  const stroke = (e: NoteEvent) => events.filter((x) => x.role === e.role && x.tick === e.tick && x.voice === e.voice);
  for (const e of events) {
    if ((e.role === 'chords' || (e.role === 'texture' && e.voice === 'pad')) && rubs(e)) {
      const others = stroke(e).filter((x) => x !== e && !rubs(x));
      if (others.length >= 2) continue;
      // A single held note (a guitar's pompe, 30 Nov) ends where the tune's note it would rub against begins, if it has sounded a 16th.
      const first = tune.filter((h) => Math.min(e.tick + e.length, h.tick + h.length) - Math.max(e.tick, h.tick) >= STEP && [1, 11].includes(Math.abs(e.pitch - h.pitch) % 12)).reduce((t, h) => Math.min(t, h.tick), Infinity);
      if (others.length < 2 && first - e.tick >= STEP) {
        out.push({ ...e, length: first - e.tick });
        continue;
      }
    }
    out.push(e);
  }
  return out;
}

/**
 * The arrangement gives way to everything: a backing or accent note a semitone from the bass, a chord note or the
 * pad sounding with it is left out (they were placed on the chord, but the bass walks and the chords push).
 */
function clearArrangement(events: NoteEvent[], carried: NoteEvent[]): NoteEvent[] {
  const band = [...carried, ...events].filter((e) => e.role === 'bass' || e.role === 'chords' || e.role === 'texture' || e.role === 'hook');
  const STEP = PPQ / 4;
  const rub = (e: NoteEvent) =>
    band.some((x) => Math.min(e.tick + e.length, x.tick + x.length) - Math.max(e.tick, x.tick) >= STEP / 2 && [1, 11].includes(Math.abs(e.pitch - x.pitch) % 12));
  // (The keys' little answers too: a guitar's chord shape holds other notes than the keys' voicing.)
  const others = events.filter((e) => e.role === 'chords' && e.voice !== 'answer');
  const rubsChords = (e: NoteEvent) => others.some((x) => Math.min(e.tick + e.length, x.tick + x.length) - Math.max(e.tick, x.tick) >= STEP / 2 && [1, 11].includes(Math.abs(e.pitch - x.pitch) % 12));
  return events.filter((e) => (e.role === 'chords' && e.voice === 'answer' ? !rub(e) && !rubsChords(e) : (e.role !== 'backing' && e.role !== 'accents') || !rub(e)));
}

/**
 * The verse's own tune gives way to the bass (26 Nov): nearer to speech, it has more notes between the beats than a hook, and a
 * walking bass passes under them. A note a semitone from a bass note sounding with it moves to the nearest note of the
 * section's scale that is clear of the bass (within a third), or is left out. And the verse sung under the last chorus keeps
 * clear of the hook as it finally stands (a unison, a second or a seventh with it: left out).
 */
/**
 * The bass on another note of the chord now and then (30 Nov, a watermark: the bass on the root on the one in nearly every bar): in a
 * piece that does it, on some chord changes the bass's first note is the chord's third or fifth (whichever is nearer the root it would
 * have played, within its range), as a bass player walks a line through inversions. Placed by the bar, the same every time.
 */
function bassMoves(events: NoteEvent[], sketch: Sketch, b: number, family: Family): NoteEvent[] {
  if (!sketch.bassMoves || b === 0) return events;
  const chord = chordAt(sketch, b);
  if (chord.symbol === chordAt(sketch, b - 1).symbol || !makeRng(sketch.seed, `bass-moves/${b}`).chance(0.45)) return events;
  const BAR = 4 * PPQ;
  const low = bassLowest(family);
  // (Clear of everything sounding with it: on the chord's third, a tune note a semitone off it rubbed, where the root hadn't.)
  const clear = (e: NoteEvent, p: number) => !events.some((x) => x !== e && x.role !== 'drums' && x.role !== 'bass' && Math.min(x.tick + x.length, e.tick + e.length) - Math.max(x.tick, e.tick) >= PPQ / 8 && [1, 11].includes(Math.abs(x.pitch - p) % 12));
  return events.map((e) => {
    // (Not a note held into the next bar: its chord may not have that note.)
    if (e.role !== 'bass' || e.tick !== b * BAR || e.tick + e.length > (b + 1) * BAR) return e;
    const others = chord.tones.slice(1, 3).map((t) => pc(t));
    const options = [-7, -6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7].map((d) => e.pitch + d).filter((p) => p >= low && p <= Math.max(52, e.pitch) && others.includes(pc(p)) && clear(e, p));
    if (!options.length) return e;
    return { ...e, pitch: options.reduce((x, p) => (Math.abs(p - e.pitch) < Math.abs(x - e.pitch) ? p : x)) };
  });
}

/**
 * The bass gives way to a leaning note (a minor ninth over the bass is harsh, not tender; and the tune is the piece's own, whatever
 * take the bass is): a bass note sounding from before it stops where it begins; one starting with it moves to another note of the
 * chord, clear of it.
 */
function leanGivesWay(events: NoteEvent[], sketch: Sketch, family: Family): NoteEvent[] {
  const leans = events.filter((e) => e.voice === 'lean');
  if (!leans.length) return events;
  const STEP = PPQ / 4;
  const BAR = 4 * PPQ;
  const rub = (b: NoteEvent, p: number) => leans.find((l) => Math.min(b.tick + b.length, l.tick + l.length) - Math.max(b.tick, l.tick) >= STEP / 2 && [1, 11].includes(Math.abs(l.pitch - p) % 12));
  return events.flatMap((b) => {
    if (b.role !== 'bass') return [b];
    const l = rub(b, b.pitch);
    if (!l) return [b];
    if (l.tick - b.tick >= STEP) return [{ ...b, length: l.tick - b.tick }];
    const chord = chordAt(sketch, Math.floor(b.tick / BAR));
    const p = [-5, -4, -3, 3, 4, 5, 7, -7].map((d) => b.pitch + d).find((q) => q >= bassLowest(family) && chord.tones.slice(0, 3).some((t) => pc(t) === pc(q)) && !rub(b, q));
    return p === undefined ? [] : [{ ...b, pitch: p }];
  });
}

function verseGivesWay(events: NoteEvent[], sketch: Sketch, s: import('./types.ts').PlannedSection, family: Family, carried: NoteEvent[] = []): NoteEvent[] {
  const STEP = PPQ / 4;
  const over = (a: NoteEvent, b: NoteEvent, by: number) => Math.min(a.tick + a.length, b.tick + b.length) - Math.max(a.tick, b.tick) >= by;
  const reprise = events.filter((e) => e.voice === 'reprise');
  let out = events;
  if (reprise.length) {
    // (With the tune's notes held over from the bar before: a note sung ahead of the bar line sounds into it, 16 Dec.)
    const tune = [...carried, ...events].filter((e) => e.role === 'hook');
    const clash = (e: NoteEvent) => tune.some((t) => over(e, t, STEP / 2) && [0, 1, 2, 10, 11].includes((((e.pitch - t.pitch) % 12) + 12) % 12));
    out = out.filter((e) => e.voice !== 'reprise' || !clash(e));
  }
  if (!sketch.ownVerse || s.template !== 'verse') return out;
  // The bass gives way to the singer (the tune is the piece's own, whatever take the bass is): a bass note a semitone from a verse
  // note sounding with it moves to the nearest chord tone clear of the tune, within a third, or, off the beat, is left out.
  const tune = out.filter((e) => e.role === 'hook');
  const BAR = 4 * PPQ;
  const rubs = (e: NoteEvent, p: number) => tune.some((t) => over(e, t, STEP / 2) && [1, 11].includes(Math.abs(p - t.pitch) % 12));
  return out.flatMap((e) => {
    if (e.role !== 'bass' || !rubs(e, e.pitch)) return [e];
    const chord = chordAt(sketch, Math.floor(e.tick / BAR));
    const near = [1, -1, 2, -2, 3, -3, 4, -4].map((d) => e.pitch + d).find((p) => p >= bassLowest(family) && p <= Math.max(52, e.pitch) && chord.tones.slice(0, 3).some((t) => pc(t) === pc(p)) && !rubs(e, p));
    if (near !== undefined) return [{ ...e, pitch: near }];
    return (e.tick % BAR) === 0 ? [e] : [];
  });
}

/**
 * Under a lowered tune (a pop singer's range, 24 Nov), the keys and the pad make room, as a pianist accompanying one
 * does: a chord note over the tune, or within a tone of it, goes down an octave, where it still sits over the bass and
 * isn't already played, and isn't now a semitone from the tune; a note that can't and is within a tone of the tune is
 * left out, so long as its chord keeps two. Where tunes were lowered without it, a third of their notes had the
 * accompaniment over them. (A guitar's shapes are left as the hand holds them, apart from the notes left out.)
 */
export function underTheTune(events: NoteEvent[]): NoteEvent[] {
  const tune = events.filter((e) => e.role === 'hook');
  if (!tune.length) return events;
  const STEP = PPQ / 4;
  const during = (e: NoteEvent) => tune.filter((h) => Math.min(e.tick + e.length, h.tick + h.length) - Math.max(e.tick, h.tick) >= STEP);
  const played = (e: NoteEvent) => e.role === 'chords' || (e.role === 'texture' && e.voice === 'pad');
  const near = (p: number, hs: NoteEvent[]) => hs.some((h) => Math.abs(p - h.pitch) <= 2 && p !== h.pitch);
  const groups = new Map<string, NoteEvent[]>();
  for (const e of events) if (played(e)) groups.set(`${e.role}/${e.voice}/${e.tick}`, [...(groups.get(`${e.role}/${e.voice}/${e.tick}`) ?? []), e]);
  const moved = new Map<NoteEvent, NoteEvent | null>();
  for (const chord of groups.values()) {
    let left = chord.length;
    const pitches = new Set(chord.map((e) => e.pitch));
    for (const e of [...chord].sort((a, b) => b.pitch - a.pitch)) {
      const hs = during(e);
      const over = hs.some((h) => e.pitch > h.pitch);
      const close = near(e.pitch, hs);
      if (!over && !close) continue;
      const down = e.pitch - 12;
      if (!e.stroke && down >= 48 && !pitches.has(down) && !near(down, hs) && !hs.some((h) => down > h.pitch)) {
        pitches.delete(e.pitch);
        pitches.add(down);
        moved.set(e, { ...e, pitch: down });
      } else if (close && left > 2) {
        left--;
        moved.set(e, null);
      }
    }
  }
  return events.flatMap((e) => (moved.has(e) ? (moved.get(e) ? [moved.get(e)!] : []) : [e]));
}

/** The share of pieces that start with the voice alone, at the usual adventure (shareAt). */
export const VOICE_FIRST = 0.15;

export function compose(family: Family, seed: number, options: PlanOptions = {}): Composition {
  // Three-four and six-eight have their own players.
  if (family.meter) return composeTriple(family, seed, options);
  // A later chapter carries the piece's theme: the tune of its first chapter, in this chapter's key and chords.
  // (A piece that writes its hook first has its chords found for it: every chapter alike.)
  const planned = hookFirst(planSketch(family, seed, options), family);
  const first = options.chapter ? hookFirst(planSketch(family, seed, { ...options, chapter: 0, scene: undefined, from: undefined }), family) : null;
  const carried = first ? { ...planned, theme: themeOf(takeOf(first, options.tweaks?.tune)), themeTonic: first.scale.tonic } : planned;
  const motif = planMotif(takeOf(carried, options.tweaks?.tune));
  // The chords varied on later passes, where the tune still fits them.
  const withChords: Sketch = { ...carried, varied: varyHarmony(carried, family, motif, fullHook) };
  // And where the music falls silent: stop-time, a pause, a cappella, a false ending.
  const sketch: Sketch = { ...withChords, silences: planSilence(withChords, family) };
  if (options.tweaks?.tune) setMotif(sketch, motif);
  const intent = sketchIntent(family, sketch);
  const story = planStory(sketch, family);
  if (story.speaks) sketch.speaks = story.speaks;
  const handed = !!handFor(family.id, rhythmFor(family, seed).playing);
  // (A line sung ahead of the beat or led into from the bar before leans over bar lines the written tune doesn't, 16 Dec: lines.ts.)
  const crossing = crossesBars(motif, 16) || (!sketch.meter && !sketch.plainLines && pushHabit(family) > 0);
  const guest = options.guest && options.guest.id === sketch.guest ? options.guest : undefined;
  const play = (b: number, section?: import('./types.ts').PlannedSection) => {
    const ctx = barContext(sketch, family, b, intent.snapshot(b * 4 * PPQ), section);
    // Interleaved (guest.ts): outside the chorus the guest's band plays, under this piece's chords and tune.
    const here = section ?? sectionAt(sketch, b);
    const guestCtx = guest ? barContext(sketch, guest, b, intent.snapshot(b * 4 * PPQ), section) : ctx;
    // Part by part: the guest writes it here, or the host (guest.ts: all at once, handed over in turn, or the drums alone).
    const by = (role: import('../core/project.ts').Role) => (guest && guestWrites(family, here, role, b, sketch.guestMode, sketch.guestFrom) ? guestCtx : ctx);
    // A tweaked part plays another take: its own choices drawn afresh (the tune and the rest as they were).
    const take = (part: 'drums' | 'bass' | 'rhythm' | 'arrange'): typeof ctx => {
      const band = by(part === 'rhythm' ? 'chords' : part === 'arrange' ? 'accents' : part);
      const t = options.tweaks?.[part];
      return t ? { ...band, pattern: takeOf(sketch, t).seed, rng: (purpose: string) => makeRng(takeOf(sketch, t).seed, `${part}/${band.section.id}/${b}/${purpose}`) } : band;
    };
    let events = [...drums(take('drums')), ...bass(take('bass')), ...chords(take('rhythm')), ...hook(ctx, motif), ...catches(ctx, motif), ...texture(by('texture'))];
    // The arrangement around the tune: backing singers, a counter-melody, accents (where the style has an instrument
    // for them).
    // (With the tune's notes still sounding from the bar before, where its rhythm leans over the bar line.)
    const carried = crossing && b > 0 && !section ? hook(barContext(sketch, family, b - 1, intent.snapshot((b - 1) * 4 * PPQ)), motif).filter((e) => e.tick + e.length > b * 4 * PPQ) : [];
    const arranger = by('accents') === ctx ? family : guest!;
    events.push(...arrange(take('arrange'), motif, events, !!arranger.palette.accent && arranger.palette.accent !== 'none' && !arranger.palette.passTune, carried));
    if (family.palette.passTune) {
      // Which statement this is (the full-tune sections in order): the accent instrument takes the even ones; the
      // last, everyone together.
      const statements = sketch.sections.filter((x) => x.kind === 'drop');
      const here = section ?? sectionAt(sketch, b);
      const n = statements.findIndex((x) => x.id === here.id);
      const last = n === statements.length - 1;
      if (n >= 0 && (n % 2 === 1 || last)) {
        const passed = events.filter((e) => e.role === 'hook').map((e) => ({ ...e, role: 'accents' as const, voice: 'tune' }));
        if (!last) events = events.filter((e) => e.role !== 'hook');
        events.push(...passed);
      }
    }

    // A breath before the drop: the last half beat of some builds is silent.
    const s = section ?? sectionAt(sketch, b);
    if (s.kind === 'build' && b - s.startBar === s.bars - 1 && buildPlan(sketch, family, s.id).breath) {
      const cut = b * 4 * PPQ + 14 * (PPQ / 4);
      events = events.filter((e) => e.tick < cut);
    }
    // The song as a story: the section dressed for its part, and the piece's moments (story.ts).
    events = candyBar(story, sketch, b, dressBar(events, story, s, b, sketch.seed));
    // A bass locked to the kick goes where the kick goes (half time, a dropped beat).
    if (family.playing.bass === 'locked') {
      const kicks = new Set(events.filter((e) => e.voice === 'kick').map((e) => e.tick));
      events = events.filter((e) => e.role !== 'bass' || kicks.has(e.tick));
    }
    events = bassUnderSurprises(events, sketch, b);
    const placed = playScene(events.sort((x, y) => x.tick - y.tick), sketch.scene, b, sketch.seed, { from: sketch.fromScene, start: sketch.sections[1]?.startBar ?? 0 });
    // The feel of the pattern (straight, broken, half time), read continuously from the intent.
    // A bass note ringing over the bar line stops there only if it would clash with the next chord (stopping them all
    // thinned the bass, 20 Nov).
    const barEnd = (b + 1) * 4 * PPQ;
    const nextTones = chordAt(sketch, b + 1).tones.slice(0, 4).map((t) => ((t % 12) + 12) % 12);
    const clashes = (p: number) => nextTones.some((t) => [1, 11].includes((((p % 12) - t) % 12 + 12) % 12));
    for (const e of placed) if (e.role === 'bass' && e.tick + e.length > barEnd && clashes(e.pitch)) e.length = Math.max(PPQ / 8, barEnd - e.tick);
    const felt = playFeel(placed, intent.at(b * 4 * PPQ, 'feel'), b, sketch.seed);
    const played = handed ? clearHand(felt, chordAt(sketch, b).tones) : felt;
    // (The bass gives way to a verse's tune first, so what the arrangement then clears is against the bass as it ends up.)
    const done = applySilence(clearArrangement(yieldToTune(leanGivesWay(verseGivesWay(bassMoves(sketch.tune ? underTheTune(played) : played, sketch, b, family), sketch, s, family, carried), sketch, family), carried), carried), section ? undefined : sketch.silences?.[b], b);
    return onceEach(done);
  };
  // The voice first (18 Dec, the author: "starting with a sung phrase"): in some pieces the intro's phrase is sung alone, the band coming in
  // after it (the bars from the intro's first to its last with the tune in them, where its first has; its own stream).
  const intro = sketch.sections[0];
  if (intro?.kind === 'intro' && intro.bars > 0 && intro.roles.includes('hook') && intro.roles.length > 1 && !sketch.chapter && family.group !== 'Classical' && makeRng(seed, `opening/${family.id}/voice-first`).chance(shareAt(VOICE_FIRST, sketch.adventure))) {
    const sung = (b: number) => play(b).some((e) => e.role === 'hook');
    if (sung(intro.startBar)) {
      let last = intro.startBar;
      for (let b = intro.startBar + 1; b < intro.startBar + intro.bars; b++) if (sung(b)) last = b;
      sketch.silences = { ...sketch.silences };
      for (let b = intro.startBar; b <= last; b++) sketch.silences[b] = 'acappella';
    }
  }
  const bar = (b: number) => play(b);
  return {
    sketch,
    motif,
    intent,
    bar,
    barAs: (b, section) => play(b, section),
    all: () => Array.from({ length: sketch.totalBars }, (_, b) => bar(b)).flat(),
  };
}
