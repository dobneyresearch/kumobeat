// The planner: from a family and a seed, decide key, mode, tempo, swing, progression and form, and the intent
// curves each section contributes. Pure and deterministic.

import { canInterleave } from './guest.ts';
import { constant, ramp } from '../core/curves.ts';
import { IntentBus, type Dimension } from '../core/intent.ts';
import { makeRng } from '../core/rng.ts';
import { PPQ } from '../core/time.ts';
import type { Family } from '../families/types.ts';
import { chordOn, isDiminished, type Chord } from '../theory/chords.ts';
import { HOOK_FIRST, shareAt } from '../families/verse.ts';
import { BRIGHTNESS, modeForMood, Scale, type Mode } from '../theory/scales.ts';
import { isPayoff, templateOf, varyForm } from './forms.ts';
import { SCENES, slideBars, type Scene } from './scenery.ts';
import type { PlannedSection, Sketch } from './types.ts';

const BAR = 4 * PPQ;

/** The players a new take can be asked of. */
export const TAKES = ['drums', 'bass', 'rhythm', 'tune', 'arrange'] as const;
export type Take = (typeof TAKES)[number];

/** A sketch seeded for another take of something (the same one for none). */
export const takeOf = <S extends { seed: number }>(sketch: S, take: number | undefined): S => (take ? { ...sketch, seed: sketch.seed + 104729 * take } : sketch);

export interface PlanOptions {
  /** How adventurous the piece is (the Variation dial as it started; 0.7 the usual): see shareAt. */
  adventure?: number;
  /** 0 dark – 1 bright; defaults to the family's mood. */
  mood?: number;
  /** The mode, fixed for the whole piece when it started (the live player's); otherwise the mood picks it. */
  mode?: Mode;
  /** Prefer simple progressions (default) or allow rich ones as often as their weights say. */
  colour?: 'simple' | 'any';
  /** A short intro (the default: get to the music quickly) or the longest the family allows. */
  intro?: 'short' | 'long';
  /**
   * Which chapter of an evolving piece (0, the default, is the piece as first composed). Later chapters keep the
   * tempo, the sound and the hook's rhythm, but may take another progression, other section lengths, a developed
   * hook, each by chance scaled by `evolve` (never a lift in key: banned, 20 Nov).
   */
  chapter?: number;
  /**
   * The chorus sings its Latin-like words (words.ts). Off by default (the author, 20 Nov: the hooks were "clearer and
   * cleaner without the added phrasing"), so it can be heard with and without. 'plain': the words without the
   * singer's bends (no slides, scoops, falls, swells or vibrato on the worded notes; the author, 22 Nov: "'latin sung'
   * versus 'latin unsung' and 'latin off' might be useful as settings anyway").
   */
  words?: boolean | 'plain';
  /** A voice leads (said only where the style's lead is too quick to sing: see Sketch.sung). */
  sung?: boolean;
  /** Scat the tune wherever it may be scatted. */
  scatted?: boolean;
  /** The verse lines as written, without a singer's pushes and pickups (lines.ts): for comparing by ear. */
  plainLines?: boolean;
  /** Where the tune sits, lowest and highest note (the lead's range, range.ts; as written if not given). */
  tune?: [number, number];
  /**
   * Another take of a player's part: the drums, the bass, the rhythm, the arrangement round the tune (backing, accents),
   * or the tune itself, which takes what follows it along (its harmonies, and any chord varied only where it fitted).
   */
  tweaks?: Partial<Record<Take, number>>;
  /** How much each chapter changes, 0 (it repeats exactly) to 1 (restless). Default 0.5. */
  evolve?: number;
  /** The key's home note (pitch class), instead of the style's own choice: set so a piece blends with the one before. */
  tonic?: number;
  /**
   * The chapter's scenery: the motorway (the piece's own groove, the default) or a detour that changes its colour,
   * timing and pattern. A detour is short: 16 to 24 bars after its intro.
   */
  scene?: Scene;
  /** The scenery of the chapter before, so this one can slide in from it. */
  from?: Scene;
  /** Where in the style's tempo range, 0 (its slowest) to 1 (its quickest), instead of by chance (a picture's pace, 1 Dec). */
  tempoAt?: number;
  /** A style interleaved with this one (guest.ts): the tempo is found where both styles' ranges meet. */
  guest?: Family;
  /** How it takes over (guest.ts): the whole band at once by default. */
  guestMode?: import('./guest.ts').GuestMode;
  /** A lead-out (guest.ts): the guest's groove from this bar on, in every section, at the host's own tempo. */
  guestFrom?: number;
}

function weighted<T extends { weight: number }>(items: readonly T[], r: number): T {
  const total = items.reduce((a, b) => a + b.weight, 0);
  let x = r * total;
  for (const it of items) {
    x -= it.weight;
    if (x < 0) return it;
  }
  return items[items.length - 1]!;
}

/** Where two styles' tempo ranges meet (a little stretch allowed); the host's own if they don't. */
export function tempoMeeting(a: Family, b: Family): [number, number] {
  const lo = Math.max(a.tempo[0], b.tempo[0] * 0.92);
  const hi = Math.min(a.tempo[1], b.tempo[1] * 1.08);
  return lo <= hi ? [lo, hi] : a.tempo;
}

export function planSketch(family: Family, seed: number, options: PlanOptions = {}): Sketch {
  const rng = makeRng(seed, `plan/${family.id}`);
  const chapter = options.chapter ?? 0;
  const evolve = chapter > 0 ? (options.evolve ?? 0.5) : 0;
  const crng = makeRng(seed, `plan/${family.id}/chapter/${chapter}`);
  const scene = SCENES[options.scene ?? 'motorway'];
  const detour = (options.scene ?? 'motorway') !== 'motorway';
  // No change of key inside a piece, of any kind (24 Nov, the author: "I'd like it banned outright"): the scenery's mood
  // used to pick the mode too, so the lake, the clouds and the castle turned a minor piece major, or back.
  const mode = options.mode ?? modeForMood(Math.max(0, Math.min(1, options.mood ?? family.intent.mood ?? 0.5)), family.modes);
  // No lift in key between times round (20 Nov, the author: "ban cliched key-changing (it's a horrible nasty cheap
  // trick)"), nor anywhere inside a piece. (The
  // toss that used to decide the lift is still drawn, so everything else a seed plays stays as it was.)
  crng.chance(0.35 * evolve);
  const lift = 0;
  void detour;
  const picked = rng.pick(family.tonics);
  const tonic = ((options.tonic ?? picked) + lift) % 12;
  const scale = new Scale(tonic, mode);
  // (The draw is made either way, so everything else a seed plays stays as it was.)
  const drawn = rng.range(family.tempo[0], family.tempo[1]);
  const range = options.guest && canInterleave(family, options.guest) && options.guestFrom === undefined ? tempoMeeting(family, options.guest) : family.tempo;
  const placed = options.tempoAt !== undefined ? range[0] + Math.max(0, Math.min(1, options.tempoAt)) * (range[1] - range[0]) : Math.max(range[0], Math.min(range[1], drawn));
  const bpm = Math.round(placed * scene.tempo);
  const swing = Math.round(rng.range(family.swing[0], family.swing[1]) * 100) / 100;
  // Simple chords by default; a style that leans rich weighs its rich progressions up (and its simple ones down).
  const lean = family.richness ?? 0;
  const candidates =
    options.colour === 'any'
      ? family.progressions
      : lean === 0
        ? family.progressions.filter((p) => p.colour === 'simple')
        : family.progressions.map((p) => ({ ...p, weight: p.weight * (p.colour === 'rich' ? 2 * lean : 1 - lean) }));
  let prog = weighted(candidates.length ? candidates : family.progressions, rng.next());
  // Songs differ in shape: the style's form, varied by a few moves (a middle eight, a breakdown, a drum break, a
  // doubled last chorus, a shorter road). Each chapter of an evolving piece may take another shape.
  const formRng = makeRng(seed, `plan/${family.id}/form/${chapter}`);
  const moves = chapter === 0 ? formRng.int(0, 2) : crng.chance(evolve) ? formRng.int(1, 3) : 0;
  const adv = options.adventure;
  const form = shapeForm(varyForm(rng.pick(family.forms), family, formRng, moves), family, seed, adv);
  // A chapter may move to another progression of the same kind.
  const others = (candidates.length ? candidates : family.progressions).filter((p) => p !== prog);
  const moved = others.length > 0 && (detour ? !!scene.otherChords : crng.chance(0.6 * evolve));
  if (moved) prog = weighted(others, crng.next());
  // Not always from home (30 Nov, a watermark: the first chord home in 88%): a loop of four now and then starts halfway round
  // (I-V-vi-IV as vi-IV-I-V), not where a style's chorus must open home.
  const shapeRng = makeRng(seed, `plan/${family.id}/rotate`);
  if (!family.verseProgressions?.length && prog.degrees.length === 4 && shapeRng.chance(shareAt(0.25, adv))) prog = { ...prog, degrees: [...prog.degrees.slice(2), ...prog.degrees.slice(0, 2)] };
  const sections: PlannedSection[] = [];
  let bar = 0;
  // Hit craft: get to the full hook quickly. Every section before the first drop or hook takes its shortest length.
  const firstHook = form.findIndex((n) => isPayoff(family, n));
  // How the piece begins, by the piece (26 Nov, a watermark: 89% had a two-bar intro, and every piece an intro): straight in
  // now and then (never in the dance styles, made for mixing), the style's shortest mostly, sometimes four bars or eight.
  // Its own stream, so nothing else a seed plays moves.
  const introRng = makeRng(seed, `plan/${family.id}/intro`);
  const introDraw = introRng.next();
  const dance = family.group === 'Dance';
  // (Straight in only where what comes first carries the tune: a cold start into an instrumental verse waited 23 s for it.)
  const tuneNext = !!form[1] && templateOf(family, form[1]).roles.includes('hook');
  // (Straight in, four bars and eight, each by its share at the piece's adventure; the style's shortest the rest.)
  const [cold, four, eight] = [shareAt(0.15, adv), shareAt(0.25, adv), shareAt(0.15, adv)];
  const introBars = (t: { bars: number[] }) => {
    const shortest = Math.min(...t.bars);
    const x = dance || !tuneNext ? cold + (1 - cold) * introDraw : introDraw;
    return x < cold ? 0 : x < 1 - four - eight ? shortest : x < 1 - eight ? Math.max(shortest, 4) : Math.max(shortest, 8);
  };
  form.forEach((name, i) => {
    const t = templateOf(family, name);
    const pick = rng.pick(t.bars);
    const shortest = Math.min(...t.bars);
    // Later chapters: the hook is known by now, so any section may take any of its lengths.
    const chapterPick = crng.pick(t.bars);
    const bars =
      t.kind === 'intro'
        ? options.intro === 'long' ? Math.max(...t.bars) : chapter === 0 && !detour && !family.meter ? introBars(t) : shortest
        : evolve > 0 && crng.chance(evolve) ? chapterPick : i < firstHook ? shortest : pick;
    // A detour is a short stretch through the piece's hook: from the first section with the full hook, and once 16
    // bars have passed after the intro, the road goes back. (Starting with the verses, detours could end before the
    // hook came, and felt like another piece.)
    if (detour && i > 0 && i < firstHook) return;
    if (detour && i > 0 && bar - (sections[0]?.bars ?? 0) >= 16) return;
    sections.push({ id: `${name}-${i}`, template: name, kind: t.kind, startBar: bar, bars, roles: [...t.roles], ...(t.harmony ? { harmony: t.harmony } : {}) });
    bar += bars;
  });
  // The full hook still within about 35 seconds (hit craft): a longer intro that would push it later is the style's shortest.
  const first = sections.find((s) => isPayoff(family, s.template));
  if (sections[0]?.kind === 'intro' && first && (first.startBar * 240) / bpm > 35) {
    const shortest = Math.min(...templateOf(family, sections[0].template).bars);
    const by = sections[0].bars - shortest;
    if (by > 0) {
      sections[0] = { ...sections[0], bars: shortest };
      for (const s of sections.slice(1)) s.startBar -= by;
      bar -= by;
    }
  }
  // The full hook still within about 38 seconds with a pre-chorus before it: if not, that pre-chorus goes.
  const firstPay = sections.find((s) => isPayoff(family, s.template));
  const prePos = firstPay ? sections.findIndex((s, i) => s.template === 'pre' && sections[i + 1] === firstPay) : -1;
  if (firstPay && prePos > 0 && (firstPay.startBar * 240) / bpm > 38) {
    const by = sections[prePos]!.bars;
    sections.splice(prePos, 1);
    for (const s of sections.slice(prePos)) s.startBar -= by;
    bar -= by;
  }
  // Borrowed chords come from another mode on the same tonic (e.g. the major V of harmonic minor).
  const chords: Chord[] = prog.degrees.map((d) =>
    noFlatNinth(typeof d === 'number' ? diatonicChord(scale, d, prog.notes) : chordOn(new Scale(tonic, d[1]), d[0], prog.notes), d, scale, tonic),
  );
  // The middle eight's chords: another progression of the style, or the main one started from its middle.
  // The verses' own colour, where the style has one (the minor verse under a major chorus).
  // The verse as the song's other view (26 Nov): in some pieces, a darker mode on the same home note, its chords that mode's,
  // turning back on the chorus's own V at the end so the chorus is reached as home. Its own stream, so nothing else moves.
  const viewRng = makeRng(seed, `plan/${family.id}/view`);
  // (Not where the style's verse has its own colour already: Euro-disco's minor verse is its own.)
  const viewMode = family.ownVerse && !family.verseProgressions?.length && viewRng.chance(shareAt(family.ownVerse.view, adv)) ? viewRng.pick(VIEWS[mode] ?? [null]) : null;
  const viewProg = viewMode ? VIEW_PROGRESSIONS[viewMode]![viewRng.int(0, VIEW_PROGRESSIONS[viewMode]!.length - 1)]! : null;
  // The verse's own tune, in some pieces (its own stream, so the view above stays as it was).
  const ownTune = !!family.ownVerse && makeRng(seed, `plan/${family.id}/verse-tune`).chance(shareAt(family.ownVerse.tune, adv));
  if (viewMode) for (const s of sections) if (s.template === 'verse' && !s.harmony) s.harmony = 'verse';
  const verseProg = viewProg ? null : family.verseProgressions?.length ? weighted(family.verseProgressions, makeRng(seed, `plan/${family.id}/verse/${chapter}`).next()) : null;
  const bridgeProg = others.length ? weighted(others, makeRng(seed, `plan/${family.id}/bridge/${chapter}`).next()) : null;
  const bridgeChords = bridgeProg
    ? bridgeProg.degrees.map((d) => noFlatNinth(typeof d === 'number' ? diatonicChord(scale, d, bridgeProg.notes) : chordOn(new Scale(tonic, d[1]), d[0], bridgeProg.notes), d, scale, tonic))
    : [...chords.slice(Math.floor(chords.length / 2)), ...chords.slice(0, Math.floor(chords.length / 2))];
  return {
    familyId: family.id,
    seed,
    bpm,
    ...(options.guest && canInterleave(family, options.guest) ? { guest: options.guest.id, ...(options.guestMode && options.guestMode !== 'band' ? { guestMode: options.guestMode } : {}), ...(options.guestFrom !== undefined ? { guestFrom: options.guestFrom } : {}) } : {}),
    swing,
    ...(family.swingOn === 'eighths' ? { swingEighths: true } : {}),
    scale,
    sections,
    totalBars: bar,
    progression: { chords, barsPerChord: scene.slowChords ? Math.min(4, prog.barsPerChord * 2) : prog.barsPerChord, notes: prog.notes, note: prog.note },
    bridge: { chords: bridgeChords, barsPerChord: bridgeProg?.barsPerChord ?? prog.barsPerChord },
    ...(ownTune ? { ownVerse: true } : {}),
    ...(sections.some((s) => s.harmony === 'pre') ? { pre: preChords(scale, tonic, prog.notes, makeRng(seed, `plan/${family.id}/pre`)) } : {}),
    ...(!family.meter && family.playing.bass !== 'drone' && family.playing.bass !== 'locked' && makeRng(seed, `plan/${family.id}/bass-moves`).chance(shareAt(0.35, adv)) ? { bassMoves: true } : {}),
    ...(viewMode && makeRng(seed, `plan/${family.id}/verse-half`).chance(shareAt(0.5, adv)) ? { verseHalf: true } : {}),
    ...developOf(family, seed, adv),
    ...(adv !== undefined && adv !== 0.7 ? { adventure: adv } : {}),
    // (Another progression on purpose, for a detour or a later time round: a hook written first leaves it be, and travels.)
    ...(moved ? { newChords: true as const } : {}),
    ...(!family.meter && makeRng(seed, `plan/${family.id}/hook-first`).chance(shareAt(hookFirstShare(family), adv)) ? { hookFirst: true } : {}),
    // The hook's shape, by the piece (26 Nov, a watermark: 92% a four-bar call and answer): eight bars in some, A A B A.
    ...(!family.meter && makeRng(seed, `plan/${family.id}/hook-shape`).chance(shareAt(0.35, adv)) ? { hookShape: 'long' as const } : {}),
    ...(viewMode && viewProg
      ? {
          verseMode: viewMode,
          verse: {
            chords: [...viewProg.slice(0, -1).map((d) => noFlatNinth(diatonicChord(new Scale(tonic, viewMode), d, prog.notes), d, new Scale(tonic, viewMode), tonic)), turnHome(scale, tonic, prog.notes)],
            barsPerChord: 1,
          },
        }
      : {}),
    ...(verseProg ? { verse: { chords: verseProg.degrees.map((d) => noFlatNinth(typeof d === 'number' ? diatonicChord(scale, d, verseProg.notes) : chordOn(new Scale(tonic, d[1]), d[0], verseProg.notes), d, scale, tonic)), barsPerChord: verseProg.barsPerChord } } : {}),
    chapter,
    ...(options.words ? { words: options.words } : {}),
    ...(options.tune ? { tune: options.tune } : {}),
    ...(options.scatted ? { scatted: true } : {}),
    ...(options.plainLines ? { plainLines: true } : {}),
    ...(options.sung ? { sung: true } : {}),
    ...(detour ? { scene: options.scene } : {}),
    ...(options.from && options.from !== (options.scene ?? 'motorway') ? { fromScene: options.from } : {}),
    // A chapter may develop the theme (a backroad always does). Back on the motorway after a detour, the theme comes
    // home exactly as it was first heard: head, travel, head.
    motifVariant: scene.hook === 'developed' || (!detour && !(options.from && options.from !== 'motorway') && crng.chance(0.5 * evolve)) ? chapter : 0,
  };
}

/** How many of a style's pieces write the hook first: its own share, or every style with the verse's at HOOK_FIRST (26 Nov). */
export const hookFirstShare = (family: Family): number => family.hookFirst ?? (family.ownVerse ? HOOK_FIRST : 0);

/**
 * The form shaped by the piece (30 Nov, the author: the remaining watermarks and a pre-chorus): a pre-chorus climbing into each
 * chorus that follows a verse (in some pieces of the styles that sing their verses, not the dance styles, which build instead), a
 * one-bar tag after the first chorus now and then (a section of odd length), and some pieces ending on their last chorus, with no
 * outro. Its own stream; the same in every chapter.
 */
function shapeForm(form: string[], family: Family, seed: number, adv?: number): string[] {
  if (family.meter) return form;
  const rng = makeRng(seed, `plan/${family.id}/shape`);
  const pre = rng.chance(shareAt(0.4, adv));
  const tag = rng.chance(shareAt(0.25, adv));
  const cold = rng.chance(shareAt(0.2, adv));
  const dance = family.group === 'Dance';
  let out = [...form];
  if (pre && !dance && !out.includes('pre') && family.sections.verse?.roles.includes('hook')) {
    out = out.flatMap((n, i) => (isPayoff(family, n) && out[i - 1] === 'verse' ? ['pre', n] : [n]));
  }
  if (tag) {
    const at = out.findIndex((n, i) => isPayoff(family, n) && out[i + 1] !== undefined && !isPayoff(family, out[i + 1]!) && out[i + 1] !== 'outro');
    if (at >= 0) out.splice(at + 1, 0, 'tag');
  }
  if (cold && !dance && out.at(-1) === 'outro' && isPayoff(family, out.at(-2) ?? '')) out = out.slice(0, -1);
  return out;
}

/** The pre-chorus's chords: four bars climbing to the chorus's V (IV-V, ii-IV-V, vi-IV-V; in minor, iv-v or VI-VII-V). */
function preChords(scale: Scale, tonic: number, notes: number, rng: ReturnType<typeof makeRng>): { chords: Chord[]; barsPerChord: number } {
  const major = scale.mode === 'ionian' || scale.mode === 'mixolydian' || scale.mode === 'lydian';
  const ways: number[][] = major ? [[3, 4], [1, 3, 4, 4], [5, 3, 4, 4]] : [[3, 4], [5, 6, 4, 4], [3, 5, 4, 4]];
  const way = ways[rng.int(0, ways.length - 1)]!;
  const chords = way.map((d, i) => (i === way.length - 1 && d === 4 ? turnHome(scale, tonic, notes) : diatonicChord(scale, d, Math.min(4, notes))));
  return { chords, barsPerChord: way.length === 2 ? 2 : 1 };
}

/** Whether, and how, a piece develops its theme as classical themes do (30 Nov): a third of pieces, each device in most of those. */
function developOf(family: Family, seed: number, adv?: number): { develop?: { invert: boolean; augment: boolean; lean: boolean } } {
  if (family.meter || ['anthem', 'dance-anthem', 'minimal', 'furniture', 'crescendo'].includes(family.id)) return {};
  const rng = makeRng(seed, `plan/${family.id}/develop`);
  if (!rng.chance(shareAt(0.35, adv))) return {};
  const d = { invert: rng.chance(0.6), augment: rng.chance(0.6), lean: rng.chance(0.6) };
  return d.invert || d.augment || d.lean ? { develop: d } : {};
}

/** The verse's darker view of each chorus mode (on the same home note). */
const VIEWS: Partial<Record<Mode, Mode[]>> = { ionian: ['aeolian', 'dorian'], mixolydian: ['dorian', 'aeolian'], lydian: ['dorian'], aeolian: ['phrygian'], dorian: ['aeolian'] };
/** The view's progressions, four bars, degrees from 0; the last bar is the turn home (the chorus's V). */
const VIEW_PROGRESSIONS: Partial<Record<Mode, number[][]>> = {
  aeolian: [[0, 5, 3, 4], [0, 6, 5, 4], [0, 3, 0, 4], [0, 2, 5, 4]],
  dorian: [[0, 3, 0, 4], [0, 6, 3, 4], [0, 2, 3, 4]],
  phrygian: [[0, 1, 0, 4], [0, 6, 1, 4], [0, 5, 1, 4]],
};
/** The chorus's V, major (the minor chorus borrows it, as the Andalusian cadence does): the verse turns home on it. */
function turnHome(scale: Scale, tonic: number, notes: number): Chord {
  // (A plain V7 at most: a ninth on it rubbed against the turnaround into a new chapter.)
  const n = Math.min(4, notes);
  const v = diatonicChord(scale, 4, n);
  return v.intervals[1] === 4 ? v : chordOn(new Scale(tonic, 'harmonicMinor'), 4, n);
}

/**
 * A chord on a degree of the scale, unless the mode makes it diminished there (the sixth in dorian, the fifth in
 * phrygian): progressions are written as degrees, and a mood change can turn a minor chord into a sour one. Then
 * the same degree is borrowed from the nearest mode where it isn't, darker first (dorian's sixth becomes aeolian's
 * major sixth), never from phrygian or locrian. Deliberate borrowings are written with their mode and left alone.
 */
export function diatonicChord(scale: Scale, degree: number, notes: number): Chord {
  const own = chordOn(scale, degree, notes);
  if (!isDiminished(own)) return own;
  const safe: Mode[] = ['ionian', 'mixolydian', 'dorian', 'aeolian'];
  const here = BRIGHTNESS.indexOf(scale.mode);
  const order = safe
    .filter((m) => m !== scale.mode)
    .sort((a, b) => {
      const da = BRIGHTNESS.indexOf(a) - here;
      const db = BRIGHTNESS.indexOf(b) - here;
      return Math.abs(da) - Math.abs(db) || db - da; // nearer first; on a tie, the darker
    });
  for (const m of order) {
    const c = chordOn(new Scale(scale.tonic, m), degree, notes);
    if (!isDiminished(c)) return c;
  }
  return own;
}

/**
 * A ninth chord whose ninth is a semitone above its root (the flat ninth that darker modes give some degrees) is
 * played as a seventh instead, as a player would: the flat ninth rubs against the bass.
 */
export function noFlatNinth(chord: Chord, d: number | readonly [number, Mode], scale: Scale, tonic: number): Chord {
  if (chord.tones.length < 5 || !chord.tones.some((t) => (t - chord.root + 12) % 12 === 1)) return chord;
  return typeof d === 'number' ? diatonicChord(scale, d, 4) : chordOn(new Scale(tonic, d[1]), d[0], 4);
}

/**
 * The key for a piece that follows another: of the style's own keys (and the one playing), the one whose scale shares
 * the most notes with the scale playing now, so a blend from one to the other doesn't clash (as DJs mix in compatible
 * keys). Ties go to the closer home note.
 */
export function blendTonic(family: Family, mood: number, from: Scale): number {
  const mode = modeForMood(mood, family.modes);
  const pcs = (s: Scale) => new Set(s.steps.map((st) => (s.tonic + st) % 12));
  const playing = pcs(from);
  const shared = (t: number) => [...pcs(new Scale(t, mode))].filter((p) => playing.has(p)).length;
  const distance = (t: number) => Math.min((t - from.tonic + 12) % 12, (from.tonic - t + 12) % 12);
  const candidates = [...new Set([...family.tonics, from.tonic])];
  return candidates.reduce((best, t) => (shared(t) > shared(best) || (shared(t) === shared(best) && distance(t) < distance(best)) ? t : best));
}

/** The section playing in a bar. */
export function sectionAt(sketch: Sketch, bar: number): PlannedSection {
  return sketch.sections.find((s) => bar >= s.startBar && bar < s.startBar + s.bars) ?? sketch.sections[sketch.sections.length - 1]!;
}

/**
 * The chord in a bar. The progression restarts at each section, so every section begins on its first chord; on later
 * passes some chords are varied (harmony.ts).
 */
export function chordAt(sketch: Sketch, bar: number): Chord {
  const varied = sketch.varied?.[bar];
  if (varied) return varied;
  const s = sectionAt(sketch, bar);
  const { chords, barsPerChord } = s.harmony === 'bridge' && sketch.bridge ? sketch.bridge : s.harmony === 'verse' && sketch.verse ? sketch.verse : s.harmony === 'pre' && sketch.pre ? sketch.pre : sketch.progression;
  const i = Math.floor((bar - s.startBar) / barsPerChord) % chords.length;
  return chords[i]!;
}

/** The intent for a sketch: the family's defaults, then each section's ramps. */
export function sketchIntent(family: Family, sketch: Sketch): IntentBus {
  const base: Partial<Record<Dimension, ReturnType<typeof ramp>>> = {};
  for (const [dim, v] of Object.entries(family.intent) as [Dimension, number][]) base[dim] = [{ tick: 0, value: v }];
  const bus = new IntentBus([{ id: 'family', source: 'family', blend: 'base', curves: base }]);
  for (const s of sketch.sections) {
    const t = templateOf(family, s.template);
    const from = s.startBar * BAR;
    const to = (s.startBar + s.bars) * BAR;
    const curves: Partial<Record<Dimension, ReturnType<typeof ramp>>> = {};
    for (const [dim, [a, b]] of Object.entries(t.intent) as [Dimension, [number, number]][]) {
      curves[dim] = ramp(a, b, from, to - 1);
    }
    // The darker verse in half time, where the piece takes it (30 Nov).
    if (sketch.verseHalf && s.harmony === 'verse') curves.feel = ramp(0.9, 0.9, from, to - 1);
    bus.set({ id: `section/${s.id}`, source: 'section', blend: 'override', curves, range: [from, to] });
  }
  // The scenery is a place in the colour space: it moves the energy, density, richness, feel and warmth of
  // everything (the hills climb, the lake is still and lush, the castle stomps in half time), sliding from where the
  // chapter before left them over the bars it takes to get there.
  const to = SCENES[sketch.scene ?? 'motorway'];
  const from = SCENES[sketch.fromScene ?? sketch.scene ?? 'motorway'];
  const start = (sketch.sections[1]?.startBar ?? 0) * BAR;
  const bars = slideBars(sketch.fromScene, sketch.scene);
  const slide = (a: number, b: number) => (a === b ? constant(b) : [{ tick: 0, value: a }, { tick: start, value: a }, { tick: start + bars * BAR, value: b }]);
  const dims = ['energy', 'density', 'richness', 'feel', 'warmth', 'space', 'grit', 'mood'] as const;
  if (dims.some((d) => to[d] || from[d])) {
    bus.set({ id: 'scene', source: 'scene', blend: 'add', curves: Object.fromEntries(dims.map((d) => [d, slide(from[d], to[d])])) });
  }
  return bus;
}

