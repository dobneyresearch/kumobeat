// The live player: composes a bar at a time just ahead of playback, so music starts at once, and changes everything
// on bar lines. A press is intent, not timing: whatever is asked for (more energy, a darker mood, another piece,
// staying in a section, a build and drop) lands on the next bar not yet handed to the audio clock, and is shown on the timeline
// as soon as it's known.
//
// Music plays in runs, each at one tempo. A piece at a new tempo starts a new run exactly where the old one stops,
// on a bar line.

import { freeze, thaw, type Frozen } from '../compose/frozen.ts';
import { notePlayed, perf, timed } from './perf.ts';
import { AHEAD_GROWS, AHEAD_START, Recorded, Renderer, type Recipe } from './ahead.ts';
import { preparePlucks } from '../sound/instruments/guitar.ts';
import { NETWORKS, prepareModelled, prepareVoiceNets, type ModelledName } from '../sound/instruments/modelled.ts';
import { HOOK_RANGE, isLearnedOnly, LEARNED_HOOKS } from '../sound/session.ts';
import { boundsFor, WRITTEN, type TuneBounds } from '../compose/range.ts';
import { compose, type Composition } from '../compose/compose.ts';
import { fullHook } from '../compose/players.ts';
import { bridgeInto } from '../compose/bridge.ts';
import { PARTS as CHOIR_PARTS, type ChoirPart } from '../compose/choir.ts';
import { chordAt, planSketch, sectionAt, type Take } from '../compose/plan.ts';
import { canInterleave, guestNote, guestSounds, keepsFeel, type GuestMode } from '../compose/guest.ts';
import { grainBars, setGrain } from '../core/noisemap.ts';
import { FAMILIES } from '../families/index.ts';
import type { Inflection } from '../core/inflection.ts';
import type { Mode } from '../theory/scales.ts';
import { contrastWith, detourFrom, nextScene, type Scene } from '../compose/scenery.ts';
import type { NoteEvent, PlannedSection, Sketch } from '../compose/types.ts';
import type { Role } from '../core/project.ts';
import { constant } from '../core/curves.ts';
import { phraseLean } from '../core/order.ts';
import { PPQ, TempoMap } from '../core/time.ts';
import type { Family } from '../families/types.ts';
import { hookFor, leadRangeFor, loadSetsFor, partOf, soundFor } from '../app/route.ts';
import { swingAt } from '../theory/rhythm.ts';
import { type Group, type Trims, buildSession, prepareSessions, type Session, type SoundOptions, type Style } from '../sound/session.ts';
import { makeRng } from '../core/rng.ts';
import { noiseBuffer } from '../sound/instruments/types.ts';
import { strumDelay } from '../sound/instruments/guitar.ts';
import { Scheduler } from './scheduler.ts';
import { workerTimer, type TimerSource } from './timers.ts';
import type { PlayedNote } from '../export/recorder.ts';

export const BAR = 4 * PPQ;
const STEP = PPQ / 4;

/** How one piece gives way to the next: a lane change, a tunnel, a turn at an intersection, or a fade-out. */
export type Manoeuvre = 'lane' | 'tunnel' | 'turn' | 'fade';

export interface Piece {
  family: Family;
  seed: number;
  /** A saved piece's own notes (frozen.ts), instead of composing it afresh. */
  frozen?: Frozen;
}

export interface Steering {
  /** 0–1, or null to follow the piece's own shape. */
  energy: number | null;
  /** 0 dark – 1 bright. */
  mood: number;
  /** How much each hit varies, 0–1. */
  variation: number;
  /** Optional hook instrument instead of the style's own. */
  hook?: SoundOptions['hook'];
  /** How much the piece changes each time round, 0 (it repeats) to 1 (restless). Default 0.5. */
  evolve?: number;
  /** The piece's key (home note), when set to blend with what played before it. */
  tonic?: number;
  /** Stripped (0) ↔ rich (1); 0.5, the default, leaves the piece as it is. */
  richness?: number;
  /** Earth (0: gritty, close) ↔ air (1: vast, ethereal); 0.5, the default, leaves the piece as it is. */
  element?: number;
  /** The chorus sings Latin-like words (off by default); 'plain' without the singer's bends. */
  words?: boolean | 'plain';
  /** Sung without words: 'none', oohs and aahs alone, no consonants; 'scat', scatted throughout (24 Nov). */
  singing?: 'none' | 'scat';
  /** The tune played by its learned instrument where it has one (DDSP-lite, 22 Nov): off by default. */
  learned?: boolean;
  /** The lead's range, 0 (pop) to 1 (opera, instrumental), instead of the style's own: the tune's from the next piece, the singer's manner at once. */
  leadRange?: number;
  /** The sung lead produced as a pop vocal, 0–1 (see SoundOptions.produced): a sound, so a kept piece takes today's. */
  produced?: number;
  /** Where a kept piece's tune sat (so it comes back as it was kept). */
  tune?: TuneBounds;
  /** A kept piece's mode. */
  mode?: Mode;
  /** Who sings when the voice leads, instead of the style's own singer (24 Nov). */
  singer?: 'high' | 'low' | 'both';
  /** What plays the bass, the rhythm and the drums, instead of the style's own (the tweakers, 20 Nov). */
  parts?: { bass?: SoundOptions['bass']; keys?: SoundOptions['keys']; drums?: SoundOptions['drums'] };
  /** A new variation of a part's pattern: a different number gives the drums, bass or rhythm another take. */
  tweaks?: Tweaks;
  /** The verse lines as written, without a singer's pushes and pickups (lines.ts): for the lab's comparisons. */
  plainLines?: boolean;
  /** From a picture (1 Dec): where in the style's tempo range, 0 slowest to 1 quickest. */
  tempoAt?: number;
  /** From a picture: a second style interleaved with this one, playing the band outside the chorus (guest.ts). */
  guest?: string;
  /** How it takes over (guest.ts): the whole band at once unless said. */
  guestMode?: import('../compose/guest.ts').GuestMode;
  /** A lead-out (guest.ts): the next track's style, its groove from this bar of the piece on. */
  leadOut?: { guest: string; from: number };
  /** From a picture: its grain read left to right across the piece, −1 tight to 1 loose, painting the noise map (noisemap.ts). */
  grain?: number[];
}

/**
 * The listener's tempo (20 Nov, the author: "add a tempo one too, so the user can adjust the BPM"): every piece's
 * tempo times this, 0.8 to 1.25. One player plays at a time, so it lives here, read wherever a tempo is set.
 */
let tempoScale = 1;
const scaled = (bpm: number) => bpm * tempoScale;

/** The pattern variations asked for by the tweakers. */
export type Tweaks = Partial<Record<Take, number>>;

/** The same sound and the same patterns? (For whether a change of steering needs a new segment.) */
const sameParts = (a: Steering, b: Steering) => JSON.stringify(a.parts ?? {}) === JSON.stringify(b.parts ?? {}) && JSON.stringify(a.tweaks ?? {}) === JSON.stringify(b.tweaks ?? {});

/** The choices of instrument a saved piece keeps (its levels and tones stay the app's own). */
export const INSTRUMENT_CHOICES = ['hook', 'keys', 'bass', 'drums', 'perc', 'accent', 'amp', 'pad', 'guitarLead', 'singer'] as const satisfies readonly (keyof SoundOptions)[];

/** What plays from one bar onwards: a piece, its steering, and how its bars map onto the run's bars. */
export interface Segment {
  fromBar: number;
  piece: Piece;
  steering: Steering;
  /** The composition of the chapter playing at `fromBar`. */
  composition: Composition;
  session: Session;
  style: Style;
  /** An interleaved style's band (guest.ts): its own instruments, for its sections. */
  guest?: { family: Family; session: Session; style: Style };
  /** The sound as it was built (what would be chosen now may be something else: a lead rejected since). */
  sound?: Partial<SoundOptions>;
  /** The chapter playing at `fromBar`: an evolving piece moves to its next chapter each time round. */
  chapterAtStart: number;
  /** The piece bar (in that chapter) playing at `fromBar`. */
  pieceBarAtStart: number;
  /** Chapters composed so far, shared by the segments of one piece and steering. */
  chapters: Map<number, Composition>;
  /** A live build: these bars are composed as a build, then the piece jumps to `then` (its drop or chorus). */
  build?: { from: number; bars: number; then: number; chapter: number };
  /** Stay here: the piece loops the section of `bars` bars from `start` instead of moving on. */
  hold?: { start: number; bars: number; chapter: number };
  /** The piece's journey: the scenery of each chapter, shared by the segments of one piece. */
  journey: Journey;
}

/**
 * Where a piece goes: each chapter's scenery (the motorway or a detour), chosen as the chapter is first needed,
 * unless asked for. `wander` 0–1 is how restless it is (the like dial sets it: lower, more detours).
 */
export interface Journey {
  wander: number;
  /**
   * Where the tune sits, decided when the piece starts (by the lead's range, and by what leads) and kept to its end
   * (24 Nov, the author: "when a new song starts the range can be adjusted"). The voice chosen mid-piece sings it in
   * the octave that fits (octaveFor).
   */
  tune: TuneBounds | undefined;
  /** How adventurous the piece is: the Variation dial as it started (30 Nov); a saved piece's as it was composed. */
  adventure?: number;
  /** The piece's key, decided when it starts and never changed (24 Nov, the author: key changes "banned outright"). */
  key: { tonic: number; mode: Mode };
  scenes: Map<number, Scene>;
}

/** Whether a voice leads a piece, and whether it scats it. */
const voiceLeads = (piece: Piece, steering: Steering) => (steering.hook ?? hookFor(piece.family, piece.seed)) === 'voice';
const scats = (piece: Piece, steering: Steering) => steering.singing === 'scat' && voiceLeads(piece, steering);

/** A piece's key: as it was kept, or by the mood it starts in and the key it blends with. */
export function keyFor(piece: Piece, steering: Steering): { tonic: number; mode: Mode } {
  const { scale } = planSketch(piece.family, piece.seed, { mood: steering.mood, ...(steering.tonic !== undefined ? { tonic: steering.tonic } : {}), ...(steering.mode ? { mode: steering.mode } : {}) });
  return { tonic: scale.tonic, mode: scale.mode };
}

/** Where a piece's tune sits: as it was kept, or by the lead's range and the lowest note of what plays it. */
export function tuneFor(piece: Piece, steering: Steering): TuneBounds | undefined {
  if (steering.tune) return steering.tune[0] === WRITTEN[0] && steering.tune[1] === WRITTEN[1] ? undefined : steering.tune;
  const hook = steering.hook ?? hookFor(piece.family, piece.seed);
  return boundsFor(steering.leadRange ?? leadRangeFor(piece.family), HOOK_RANGE[hook]?.[0]);
}

/** The scenery of a chapter: as asked for, or chosen from the one before and how restless the journey is. */
export function sceneOf(seg: Segment, chapter: number): Scene {
  let scene = seg.journey.scenes.get(chapter);
  if (!scene) {
    scene = chapter <= 0 ? 'motorway' : nextScene(seg.piece.seed, chapter, sceneOf(seg, chapter - 1), seg.journey.wander);
    seg.journey.scenes.set(chapter, scene);
  }
  return scene;
}

/** A place in an evolving piece: a chapter, and a bar of it. */
export interface Place {
  chapter: number;
  pieceBar: number;
}

export interface Position {
  /** Position in the current run, ticks. */
  tick: number;
  segment: Segment;
  section: PlannedSection;
  pieceBar: number;
  building: boolean;
  chapter: number;
  /** The composition of that chapter. */
  composition: Composition;
}

/** Where a piece's loop ends: before its outro, if it has one. */
function loopEnd(c: Composition): number {
  const { sections, totalBars } = c.sketch;
  const last = sections[sections.length - 1]!;
  return last.template === 'outro' && sections.length > 2 ? last.startBar : totalBars;
}

/** After the last bar, a piece loops back to its first section after the intro (skipping any outro). */
export function loopBar(c: Composition, pieceBar: number): number {
  const start = c.sketch.sections[1]?.startBar ?? 0;
  const end = loopEnd(c);
  if (pieceBar < end) return pieceBar;
  return start + ((pieceBar - end) % Math.max(1, end - start));
}

type Composed = Pick<Segment, 'piece' | 'steering' | 'journey'>;

/** What a chapter is composed under (the scenery besides). */
function recipeOf({ piece, steering, journey }: Composed) {
  return { mood: steering.mood, ...journey.key, ...(journey.adventure !== undefined && journey.adventure !== 0.7 ? { adventure: journey.adventure } : {}), evolve: steering.evolve ?? 0.5, words: steering.words || false, ...(scats(piece, steering) ? { scatted: true } : {}), ...(piece.family.shred && voiceLeads(piece, steering) ? { sung: true } : {}), ...(journey.tune ? { tune: journey.tune } : {}), ...(steering.tweaks ? { tweaks: steering.tweaks } : {}), ...(steering.tempoAt !== undefined ? { tempoAt: steering.tempoAt } : {}), ...(guestOf(piece, steering) ? guestRecipe(steering) : {}), ...(steering.grain ? { grain: steering.grain } : {}), ...(steering.plainLines ? { plainLines: true } : {}) };
}

/** The second style in a piece's recipe: interleaved, or a lead-out's (its groove on the host's instruments, from a bar on). */
function guestRecipe(steering: Steering): { guest?: string; guestMode?: GuestMode; guestFrom?: number } {
  if (steering.leadOut) return { guest: steering.leadOut.guest, guestMode: 'groove', guestFrom: steering.leadOut.from };
  return { guest: steering.guest, ...(steering.guestMode && steering.guestMode !== 'band' ? { guestMode: steering.guestMode } : {}) };
}

/** The style interleaved with a piece's own, where it can be (guest.ts). */
function guestOf(piece: Piece, steering: Steering): Family | undefined {
  const id = steering.leadOut?.guest ?? steering.guest;
  const g = id ? FAMILIES[id] : undefined;
  return g && canInterleave(piece.family, g) ? g : undefined;
}

/** The same, as a key: while it is what a saved piece was composed under, its notes are its own. (The mood only picks the key.) */
const recipeKey = (seg: Composed): string => JSON.stringify({ ...recipeOf(seg), mood: 0, sung: undefined });

/**
 * A piece's adventure (30 Nov): the Variation dial as it starts; a saved piece's as its notes were composed (its key says it, or the usual
 * for pieces saved before the dial reached the songs).
 */
function adventureFor(piece: Piece, steering: Steering): number {
  if (piece.frozen) {
    try {
      return (JSON.parse(piece.frozen.key) as { adventure?: number }).adventure ?? 0.7;
    } catch {
      return 0.7;
    }
  }
  return steering.variation ?? 0.7;
}

/** Compose a chapter, or thaw it if the piece was saved with its notes. */
function composeChapter(seg: Composed, chapter: number, scene: Scene, from: Scene | undefined): Composition {
  const { piece } = seg;
  const { guest: _g, grain, guestMode, ...rest } = recipeOf(seg);
  const guest = guestOf(piece, seg.steering);
  // The picture's grain paints the noise map for this piece (by its seed), before anything is composed.
  setGrain(piece.seed, grain, grainBars(piece.family));
  const recipe = () => compose(piece.family, piece.seed, { ...rest, ...(guest ? { guest, ...(guestMode ? { guestMode } : {}) } : {}), chapter, scene, from });
  const saved = piece.frozen?.chapters[chapter];
  if (saved && (saved.sketch.scene ?? 'motorway') === scene && piece.frozen!.key === recipeKey(seg)) return thaw(saved, recipe);
  return recipe();
}

/** A chapter of the segment's piece, composed when first needed. */
export function chapterOf(seg: Segment, chapter: number): Composition {
  if (chapter === seg.chapterAtStart) return seg.composition;
  let c = seg.chapters.get(chapter);
  if (!c) {
    c = timed('compose', () => composeChapter(seg, chapter, sceneOf(seg, chapter), sceneOf(seg, chapter - 1)));
    applyLevers(c, seg.steering);
    seg.chapters.set(chapter, c);
  }
  return c;
}

/**
 * `n` bars on from a bar of a chapter. At the end of a chapter an evolving piece goes on into its next chapter
 * (which starts after its intro); with evolve at 0 it loops, as a fixed piece does.
 */
function advance(seg: Segment, chapter: number, pieceBar: number, n: number): { chapter: number; pieceBar: number } {
  let c = chapter;
  let p = pieceBar + n;
  for (let guard = 0; guard < 1000; guard++) {
    // With "each time round" at none, the piece loops; a detour still comes back to the motorway.
    if ((seg.steering.evolve ?? 0.5) === 0 && !chapterOf(seg, c).sketch.scene) return { chapter: c, pieceBar: loopBar(chapterOf(seg, c), p) };
    const end = loopEnd(chapterOf(seg, c));
    if (p < end) return { chapter: c, pieceBar: p };
    const next = chapterOf(seg, c + 1);
    p = (next.sketch.sections[1]?.startBar ?? 0) + p - end;
    c++;
  }
  return { chapter: c, pieceBar: loopBar(chapterOf(seg, c), p) };
}

/** Map a run bar to the chapter and piece bar it plays, following chapters, holds and builds. */
export function pieceBarOf(seg: Segment, bar: number): { pieceBar: number; building: boolean; chapter: number } {
  if (seg.hold) {
    const { start, bars, chapter } = seg.hold;
    const raw = seg.pieceBarAtStart + bar - seg.fromBar;
    return { pieceBar: start + ((((raw - start) % bars) + bars) % bars), building: false, chapter };
  }
  if (seg.build) {
    const into = bar - seg.build.from;
    if (into >= 0 && into < seg.build.bars) return { ...advance(seg, seg.chapterAtStart, seg.pieceBarAtStart, into), building: true };
    if (into >= seg.build.bars) return { ...advance(seg, seg.build.chapter, seg.build.then, into - seg.build.bars), building: false };
  }
  return { ...advance(seg, seg.chapterAtStart, seg.pieceBarAtStart, bar - seg.fromBar), building: false };
}

/** A run's own path to the speakers: a fader and two filters, for transitions and builds. */
interface Bus {
  input: GainNode;
  /** Warmth: a gentle low-pass that closes as the music moves somewhere warm. */
  tone: BiquadFilterNode;
  low: BiquadFilterNode;
  high: BiquadFilterNode;
  fader: GainNode;
}

function makeBus(ctx: AudioContext, out: AudioNode): Bus {
  const input = ctx.createGain();
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 20000;
  tone.Q.value = 0.5;
  const low = ctx.createBiquadFilter();
  low.type = 'lowpass';
  low.frequency.value = 20000;
  low.Q.value = 0.8;
  const high = ctx.createBiquadFilter();
  high.type = 'highpass';
  high.frequency.value = 10;
  high.Q.value = 0.8;
  const fader = ctx.createGain();
  input.connect(tone).connect(low).connect(high).connect(fader).connect(out);
  return { input, tone, low, high, fader };
}

/** One tempo's worth of playing: a scheduler, its segments, its bus and the bars composed so far. */
class Run {
  readonly scheduler: Scheduler<{ tick: number; note: NoteEvent; segment: Segment }>;
  segments: Segment[];
  /** Ticks at or after this aren't played (the run is handing over to another). */
  cutoff = Infinity;
  /** Parts kept silent over a span of bars, while a morph hands them over one at a time. */
  silences: { roles: Role[]; from: number; to: number }[] = [];
  /** The tempo the chapters ask for, followed with a glide when the scenery changes it; off while morphing out. */
  private chapterBpm: number;
  followTempo = true;
  private readonly composed = new Map<number, { segment: Segment; events: NoteEvent[] }>();

  constructor(
    first: Segment,
    readonly startTime: number,
    private readonly timer: TimerSource,
    now: () => number,
    readonly bus: Bus,
    tempo: TempoMap = TempoMap.constant(scaled(first.composition.sketch.bpm)),
    onPlay: (n: PlayedNote) => void = () => {},
  ) {
    this.segments = [first];
    this.chapterBpm = first.composition.sketch.bpm;
    this.scheduler = new Scheduler({
      now,
      tempo,
      lookahead: 0.25,
      interval: 0.025,
      source: (from, to) => this.events(from, Math.min(to, this.cutoff)),
      play: ({ note, segment }, time) => {
        notePlayed(time, now());
        sound(segment, note, time, this.scheduler.tempo.bpmAt(note.tick));
        // In 3/4 and 6/8 the scheduler runs at a scaled tempo (a bar is four quarters' worth of ticks); MIDI counts in
        // the style's own quarters, so the bars line up in a sequencer.
        const meter = segment.composition.sketch.meter;
        // (As played: the listener's tempo and the glides included.)
        const at_ = this.scheduler.tempo.bpmAt(note.tick);
        const bpm = meter ? ((meter.name === '3/4' ? meter.beatBpm : meter.beatBpm * 1.5) * at_) / segment.composition.sketch.bpm : at_;
        // (Note lengths too: they are counted in the scheduler's ticks.)
        const played = meter ? { ...note, length: Math.round((note.length * bpm) / this.scheduler.tempo.bpmAt(note.tick)) } : note;
        onPlay({ time, bpm, note: played, piece: `${segment.piece.family.name} #${segment.piece.seed}`, ...(meter ? { meter: meter.name } : {}) });
      },
      setTimer: (fn, ms) => {
        timer.start(fn, ms);
        return timer;
      },
      clearTimer: () => timer.stop(),
    });
    this.scheduler.start(startTime);
  }

  /** The tempo now being scheduled (it changes during a morph's glide). */
  get bpm(): number {
    return this.scheduler.tempo.bpmAt(this.scheduler.scheduledThrough);
  }

  silent(note: NoteEvent): boolean {
    const bar = Math.floor(note.tick / BAR);
    return this.silences.some((x) => bar >= x.from && bar < x.to && x.roles.includes(note.role));
  }

  /** Over: its sounds ring out for `tail` ms, then everything of it is let go. */
  stop(tail = 3000): void {
    this.scheduler.stop();
    this.timer.dispose();
    setTimeout(() => {
      this.bus.fader.disconnect();
      for (const s of this.segments) for (const x of sessionsOf(s)) this.sessions.add(x);
      for (const s of this.sessions) s.dispose();
      this.sessions.clear();
    }, tail);
  }

  /** The sounds built for this run, to let go of once nothing plays through them (a lead changed mid-piece). */
  private readonly sessions = new Set<Session>();
  private readonly gone = new WeakSet<Session>();
  private letGo(bar: number): void {
    for (const s of this.segments) for (const x of sessionsOf(s)) if (!this.gone.has(x)) this.sessions.add(x);
    const using = new Set([bar - 2, bar - 1, bar].flatMap((b) => sessionsOf(this.segmentAt(b))));
    for (const s of this.segments) if (s.fromBar > bar) for (const x of sessionsOf(s)) using.add(x);
    for (const s of this.sessions) {
      if (using.has(s)) continue;
      this.sessions.delete(s);
      this.gone.add(s);
      setTimeout(() => {
        // (Unless it has come back into use.)
        if (this.segments.some((x) => sessionsOf(x).includes(s) && x.fromBar >= this.segmentAt(this.nextBar()).fromBar)) this.gone.delete(s);
        else s.dispose();
      }, 8000);
    }
  }

  nextBar(): number {
    return Math.ceil(this.scheduler.scheduledThrough / BAR);
  }

  segmentAt(bar: number): Segment {
    let s = this.segments[0]!;
    for (const seg of this.segments) if (seg.fromBar <= bar) s = seg;
    return s;
  }

  commit(seg: Segment): number {
    for (const s of this.segments) for (const x of sessionsOf(s)) this.sessions.add(x);
    this.segments = [...this.segments.filter((s) => s.fromBar < seg.fromBar), seg];
    this.forget(seg.fromBar);
    return seg.fromBar;
  }

  forget(fromBar: number): void {
    for (const bar of [...this.composed.keys()]) if (bar >= fromBar) this.composed.delete(bar);
  }

  /** What a bar of the run plays, its ticks the piece's own: pure, so it can be looked at before it is played. */
  barPlan(bar: number): { segment: Segment; composition: Composition; chapter: number; pieceBar: number; building: boolean; events: NoteEvent[] } {
    const segment = this.segmentAt(bar);
    const { pieceBar, building, chapter } = pieceBarOf(segment, bar);
    const c = chapterOf(segment, chapter);
    let events: NoteEvent[];
    if (building && segment.build) {
      const section: PlannedSection = {
        id: `live-build-${segment.build.from}`,
        template: 'build',
        kind: 'build',
        startBar: pieceBar - (bar - segment.build.from),
        bars: segment.build.bars,
        roles: ['drums', 'chords', 'texture'],
      };
      events = c.barAs(pieceBar, section);
    } else {
      events = c.bar(pieceBar);
      // Where this chapter hands over to the next (a new time round, a change of scenery) on another chord, the
      // last two beats turn towards it.
      const after = this.segmentAt(bar + 1);
      if (after.piece === segment.piece && !after.build) {
        const n = pieceBarOf(after, bar + 1);
        // A new chapter, or the same piece recomposed on other chords from the next bar.
        const next = chapterOf(after, n.chapter);
        const into = chordAt(next.sketch, n.pieceBar);
        const expected = n.chapter === chapter ? chordAt(c.sketch, n.pieceBar) : null;
        if (n.chapter !== chapter || (next !== c && expected && expected.symbol !== into.symbol)) {
          events = bridgeInto(events, pieceBar, chordAt(c.sketch, pieceBar), into, segment.piece.family);
        }
      }
    }
    return { segment, composition: c, chapter, pieceBar, building, events };
  }

  private barEvents(bar: number): { segment: Segment; events: NoteEvent[] } {
    let hit = this.composed.get(bar);
    if (!hit) {
      const { segment, composition: c, pieceBar, events } = this.barPlan(bar);
      // A chapter at another tempo (a detour slows or quickens a little): glide to it over two bars.
      if (this.followTempo && c.sketch.bpm !== this.chapterBpm) {
        this.chapterBpm = c.sketch.bpm;
        this.scheduler.setTempo(this.scheduler.tempo.withGlide(Math.max(bar * BAR, this.scheduler.scheduledThrough), 4 * BAR, scaled(c.sketch.bpm)));
      }
      // Warmth: above the middle, the top softens (to about 5 kHz at the warmest), easing in over a second.
      const warmth = c.intent.at(pieceBar * BAR, 'warmth');
      this.bus.tone.frequency.setTargetAtTime(warmthTone(warmth), this.scheduler.timeOf(bar * BAR), 0.8);
      // The synths' timbres follow the colour: brighter with the mood, more bite with the energy, softer when warm.
      // And the mix sits between air (space: a long hall, wider) and earth (grit: driven), from this bar.
      for (const x of sessionsOf(segment)) x.setColour(barColour(c, pieceBar), this.scheduler.timeOf(bar * BAR));
      const shift = (bar - pieceBar) * BAR;
      hit = { segment, events: events.map((e) => ({ ...e, tick: e.tick + shift })) };
      this.composed.set(bar, hit);
      this.letGo(bar);
      for (const b of this.composed.keys()) if (b < bar - 4) this.composed.delete(b);
    }
    return hit;
  }

  private events(from: number, to: number) {
    const out: { tick: number; note: NoteEvent; segment: Segment }[] = [];
    for (let bar = Math.floor(from / BAR); bar * BAR < to; bar++) {
      const { segment, events } = this.barEvents(bar);
      for (const note of events) if (note.tick >= from && note.tick < to && !this.silent(note)) out.push({ tick: note.tick, note, segment });
    }
    return out;
  }
}

/**
 * When a note sounds against the grid, seconds: the style's swing, taken by each part as much as its feel says,
 * breathing a little over phrases with the noise map, and the part's push ahead of the beat or lay back behind it.
 */
export function grooveOffset(family: Family, sketch: Sketch, e: NoteEvent, bpm: number): number {
  const sixteenth = 60 / bpm / 4;
  const key = (m?: Partial<Record<string, number>>) => (m ? (e.voice !== undefined ? m[e.voice] : undefined) ?? m[e.role] : undefined);
  const share = key(family.feel?.swing) ?? 1;
  const breathe = 1 + 0.2 * phraseLean(sketch.seed, e.tick, 'swing');
  const swing = swingAt(e.tick, sketch.swing * share * breathe, sketch.swingEighths) * sixteenth;
  return swing + (key(family.feel?.push) ?? 0) / 1000;
}

/** Sung on the vowel alone: no consonants, nothing closed (the hums opened). */
export function bare(s: Inflection): Inflection {
  const { consonant: _c, stop: _s, lead: _l, text: _t, ...rest } = s;
  return { ...rest, vowel: s.vowel === 'mm' ? 'oo' : s.vowel };
}

/** A choir's note, by its part. */
export const choirOf = (e: NoteEvent): { choir?: ChoirPart } => (e.role === 'backing' && (CHOIR_PARTS as readonly string[]).includes(e.voice ?? '') ? { choir: e.voice as ChoirPart } : {});

function sound(seg: Segment, e: NoteEvent, time: number, bpm: number, notBefore = 0): void {
  // An interleaved style's sections go to its own band (guest.ts).
  const { pieceBar: at, chapter: ch, building: built } = pieceBarOf(seg, Math.floor(e.tick / BAR));
  const sec = built ? ({ id: 'build', template: 'build', kind: 'build', startBar: at, bars: 1, roles: [] } as const) : sectionAt(chapterOf(seg, ch).sketch, at);
  const way = chapterOf(seg, ch).sketch.guestMode;
  const g = seg.guest && guestNote(seg.piece.family, { ...sec, roles: [...sec.roles] }, e.role, at, way, chapterOf(seg, ch).sketch.guestFrom) ? seg.guest : null;
  const family = g ? g.family : seg.piece.family;
  // (The groove's ways keep the host's feel, whichever instruments sound: the swing of one band throughout.)
  const feel = g && !keepsFeel(way) ? g.family : seg.piece.family;
  const session = g ? g.session : seg.session;
  const target = partOf(e, g ? g.style : seg.style, family.palette.chords === 'pad');
  if (!target) return;
  const sketch = seg.composition.sketch;
  const sixteenth = 60 / bpm / 4;
  const swing = grooveOffset(feel, sketch, e, bpm);
  // A strummed chord's strings sound one after another, low to high on a down stroke (a dead "chk" is quicker).
  const sweep = e.stroke ? strumDelay(e.stroke) : 0;
  // Where in the piece, for the noise map.
  const { pieceBar, building, chapter } = pieceBarOf(seg, Math.floor(e.tick / BAR));
  // (By the piece's own bar, in the chapter playing: by the run's bar, after a blend or a steer, the dub's throws and
  // the Wall of Sound's doubling fell in the wrong sections, 24 Nov.)
  const here = chapterOf(seg, chapter).sketch;
  const section = here.sections.find((s) => pieceBar >= s.startBar && pieceBar < s.startBar + s.bars);
  // (phrase: the bar within its section, for the dub's throws at phrase ends; root: the chord's, for the timpani.)
  const where = { bar: pieceBar, tick: pieceBar * BAR + (e.tick % BAR), phrase: pieceBar - (section?.startBar ?? 0), kind: building ? 'build' : section?.kind, root: chordAt(here, pieceBar).root };
  session.playNote(target.part, {
    time: Math.max(notBefore, time + swing + sweep),
    pitch: target.pitch,
    velocity: e.velocity,
    duration: (e.length / STEP) * sixteenth * 0.95,
    sing: seg.steering.singing === 'none' && e.sing && (e.role === 'backing' || (e.role === 'hook' && voiceLeads(seg.piece, seg.steering))) ? bare(e.sing) : e.sing,
    ...(e.stroke ? { stroke: e.stroke } : {}),
    ...(e.front ? { front: e.front } : {}),
    ...choirOf(e),
  }, where);
}

/** The sessions a segment plays through: its own, and an interleaved style's. */
const sessionsOf = (seg: Segment): Session[] => (seg.guest ? [seg.session, seg.guest.session] : [seg.session]);

/** What plays a piece: its style's instruments, as saved with it, or as steered. */
function soundOf(piece: Piece, steering: Steering, composition: Composition) {
  const { style, sound: s } = soundFor(piece.family, { ...((piece.frozen?.instruments ?? {}) as Partial<SoundOptions>), ...(steering.hook ? { hook: steering.hook } : {}), ...(steering.parts ?? {}), ...(steering.learned ? { learned: true } : {}), ...(steering.singer ? { singer: steering.singer } : {}), ...(steering.leadRange !== undefined ? { leadRange: steering.leadRange } : {}), ...(steering.produced !== undefined ? { produced: steering.produced } : {}) }, piece.seed);
  if (s.hook === 'voice') s.sings = [...composition.motif.segments.flat(), ...(composition.motif.verse?.flat() ?? [])].map((n) => n.pitch);
  return { style, sound: s };
}

/** The learned model its tune needs, if any. */
async function modelsFor(ctx: BaseAudioContext, s: Partial<SoundOptions>) {
  // (The learned voice, LEADS 18: its two networks.)
  if (s.hook === 'voice' && s.learned) return { voice: await prepareVoiceNets(ctx, import.meta.env.BASE_URL) };
  return s.hook && ((s.learned && (LEARNED_HOOKS as string[]).includes(s.hook)) || isLearnedOnly(s.hook))
    ? { [s.hook]: await prepareModelled(ctx, s.hook as ModelledName, import.meta.env.BASE_URL, NETWORKS.includes(s.hook as ModelledName)) }
    : null;
}

/** The low-pass a bar's warmth closes to, Hz: above the middle, the top softens (to about 5 kHz at the warmest). */
export const warmthTone = (warmth: number): number => (warmth <= 0.5 ? 20000 : 20000 * 0.25 ** ((warmth - 0.5) * 2));

/** The colours a bar gives the synths and the mix. */
export function barColour(c: Composition, pieceBar: number) {
  const at = (d: 'mood' | 'energy' | 'warmth' | 'space' | 'grit') => c.intent.at(pieceBar * BAR, d);
  return { bright: at('mood'), energy: at('energy'), warmth: at('warmth'), space: at('space'), grit: at('grit') };
}

/** A bar of a piece as it is written out from start to finish, for export. */
export interface WrittenBar {
  chapter: number;
  pieceBar: number;
  section: PlannedSection;
  composition: Composition;
  /** Its notes, ticks from the piece's first bar. */
  events: NoteEvent[];
}

/**
 * A piece from its first bar to its last, as it plays when left alone: its first chapter, then as many more as reach
 * `seconds`, the last to its end (the outro, if it has one).
 */
export function writeOut(piece: Piece, steering: Steering, seconds: number): { bars: WrittenBar[]; seg: Omit<Segment, 'session' | 'style'> } {
  const journey: Journey = { wander: piece.frozen?.wander ?? 0.5, scenes: new Map((piece.frozen?.scenes ?? []) as [number, Scene][]), tune: tuneFor(piece, steering), key: keyFor(piece, steering), adventure: adventureFor(piece, steering) };
  const first = composeChapter({ piece, steering, journey }, 0, 'motorway', undefined);
  applyLevers(first, steering);
  const seg = { fromBar: 0, piece, steering, composition: first, chapterAtStart: 0, pieceBarAtStart: 0, chapters: new Map<number, Composition>(), journey };
  // (With nothing changing each time round, the same chapter again.)
  const nth = (n: number) => ((steering.evolve ?? 0.5) === 0 ? 0 : n);
  const passes: { chapter: number; c: Composition; from: number; to: number }[] = [];
  let held = 0;
  for (let n = 0; n < 12; n++) {
    const chapter = nth(n);
    const c = chapterOf(seg as Segment, chapter);
    const from = n ? (c.sketch.sections[1]?.startBar ?? 0) : 0;
    const whole = held + ((c.sketch.totalBars - from) * 240) / scaled(c.sketch.bpm);
    const last = whole >= seconds || n === 11;
    passes.push({ chapter, c, from, to: last ? c.sketch.totalBars : loopEnd(c) });
    if (last) break;
    held += ((loopEnd(c) - from) * 240) / scaled(c.sketch.bpm);
  }
  const bars: WrittenBar[] = [];
  passes.forEach(({ chapter, c, from, to }, n) => {
    for (let b = from; b < to; b++) {
      let events = c.bar(b);
      const next = passes[n + 1];
      // The last two beats turn towards the next chapter's chord (as Run does).
      if (next && b === to - 1 && next.chapter !== chapter) events = bridgeInto(events, b, chordAt(c.sketch, b), chordAt(next.c.sketch, next.from), piece.family);
      const shift = (bars.length - b) * BAR;
      const section = c.sketch.sections.find((x) => b >= x.startBar && b < x.startBar + x.bars) ?? c.sketch.sections[0]!;
      bars.push({ chapter, pieceBar: b, section, composition: c, events: events.map((e) => ({ ...e, tick: e.tick + shift })) });
    }
  });
  return { bars, seg };
}

/** The tempo through a piece as written out: each chapter's own, gliding into it, by the listener's tempo. */
export function writtenTempo(bars: readonly WrittenBar[], scale = tempoScale): TempoMap {
  let map = TempoMap.constant(bars[0]!.composition.sketch.bpm * scale);
  bars.forEach((b, i) => {
    if (i && b.composition.sketch.bpm !== bars[i - 1]!.composition.sketch.bpm) map = map.withGlide(i * BAR, 4 * BAR, b.composition.sketch.bpm * scale);
  });
  return map;
}

/** A session to play a written-out piece in an offline context, its groups apart as well if asked for. */
export async function offlineSession(ctx: OfflineAudioContext, into: AudioNode, piece: Piece, steering: Steering, first: Composition, stems?: Record<Group, AudioNode>): Promise<{ session: Session; style: Style; guest?: Segment['guest'] }> {
  const { style, sound: s } = soundOf(piece, steering, first);
  await Promise.all([prepareSessions(ctx), preparePlucks(ctx, import.meta.env.BASE_URL)]);
  const [sets, models] = [await loadSetsFor(style, s), await modelsFor(ctx, s)];
  const session = buildSession(ctx, into, { realtime: false, style, sound: s, sets, ...(models ? { models } : {}), bpm: first.sketch.bpm, variation: steering.variation, seed: piece.seed, ...(stems ? { stems } : {}) });
  // An interleaved style's band, on its own instruments (guest.ts).
  const gf = first.sketch.guest && guestSounds(first.sketch.guestMode) ? guestOf(piece, steering) : undefined;
  if (!gf) return { session, style };
  const { style: gStyle, sound: gSound } = soundFor(gf, { hook: 'pluck' }, piece.seed);
  const gSession = buildSession(ctx, into, { realtime: false, style: gStyle, sound: gSound, sets: await loadSetsFor(gStyle, gSound), bpm: first.sketch.bpm, variation: steering.variation, seed: piece.seed, ...(stems ? { stems } : {}) });
  return { session, style, guest: { family: gf, session: gSession, style: gStyle } };
}

/** Play a written-out bar, the `n`th, its first beat at `time`. */
export function playWritten(seg: Omit<Segment, 'session' | 'style'>, session: Session, style: Style, bar: WrittenBar, n: number, timeOf: (tick: number) => number, bpmAt: (tick: number) => number, notBefore: number, guest?: Segment['guest']): void {
  // (A segment of its own, held on this bar, so every bar is where it says, the outro included.)
  const here: Segment = { ...seg, session, style, ...(guest ? { guest } : {}), composition: bar.composition, fromBar: n, chapterAtStart: bar.chapter, pieceBarAtStart: bar.pieceBar, hold: { start: bar.pieceBar, bars: 1, chapter: bar.chapter } };
  for (const x of sessionsOf(here)) x.setColour(barColour(bar.composition, bar.pieceBar), timeOf(n * BAR));
  for (const e of bar.events) sound(here, e, timeOf(e.tick), bpmAt(e.tick), notBefore);
}

export class LivePlayer {
  private runs: Run[] = [];
  private restless = 0.5;

  /** How restless the journey is, 0 (stays on the motorway) to 1 (mostly detours); for chapters not yet chosen. */
  get wander(): number {
    return this.restless;
  }

  set wander(w: number) {
    this.restless = Math.max(0, Math.min(1, w));
    for (const run of this.runs) for (const seg of run.segments) seg.journey.wander = this.restless;
  }
  private readonly out: GainNode;
  /** Told of every note as it's handed to the audio clock (for recording). */
  onPlay: ((n: PlayedNote) => void) | null = null;
  private readonly tell = (n: PlayedNote) => this.onPlay?.(n);

  /** Everything the player sounds passes through here. */
  get output(): AudioNode {
    return this.out;
  }

  /** Lite: the lighter sound for slower devices (see buildSession's `lite`). */
  lite = false;

  constructor(private readonly ctx: AudioContext) {
    this.out = ctx.createGain();
    this.out.connect(ctx.destination);
  }

  /**
   * Rendering ahead (phones and tablets, 30 Nov; ahead.ts): the player schedules `seconds` ahead of what is heard, its sessions record,
   * and the music is rendered in chunks offline and played as finished audio. What is heard (position) is as ever.
   */
  private ahead = 0;
  private aheadFrom = 0;
  private renderer: Renderer | null = null;
  renderAhead(seconds: number): void {
    this.ahead = seconds;
    this.renderer?.close();
    this.renderer = seconds > 0 ? new Renderer(this.ctx, this.sched, import.meta.env.BASE_URL, (c, snd) => modelsFor(c, snd ?? {}) as Promise<Recipe['models'] | null>) : null;
  }
  get rendering(): boolean {
    return this.ahead > 0;
  }
  /** What the music plays into: the speakers, or (on a phone, to play on with the screen off) a media stream. */
  routeTo(node: AudioNode): void {
    this.out.disconnect();
    this.out.connect(node);
  }
  /** The lead now: from Play it grows to the most, so the music starts soon and soon has seconds in hand. */
  private lead(): number {
    return this.ahead ? Math.min(this.ahead, AHEAD_START + AHEAD_GROWS * Math.max(0, this.ctx.currentTime - this.aheadFrom)) : 0;
  }
  /** The clock the player schedules by: the audio's, ahead by as much as it renders ahead. */
  private readonly sched = (): number => this.ctx.currentTime + this.lead();

  get playing(): boolean {
    return this.runs.length > 0;
  }

  /** How many runs are sounding (two while one piece blends into the next). For checks. */
  get runCount(): number {
    return this.runs.length;
  }

  /** The run being heard now (a new run takes over once its start time arrives). */
  private get heardRun(): Run | null {
    const now = this.ctx.currentTime - (this.ctx.outputLatency || 0);
    let r: Run | null = null;
    for (const run of this.runs) if (run.startTime <= now || !r) r = run;
    return r;
  }

  /** The run that changes go into (the newest). */
  private get latest(): Run | null {
    return this.runs[this.runs.length - 1] ?? null;
  }

  /** Start a piece, from its beginning or from a place in it (a kept piece starts where it was kept). */
  async start(piece: Piece, steering: Steering, at: Place = { chapter: 0, pieceBar: 0 }): Promise<void> {
    this.stop();
    this.out.gain.cancelScheduledValues(this.ctx.currentTime);
    this.out.gain.setValueAtTime(1, this.ctx.currentTime);
    const bus = makeBus(this.ctx, this.out);
    const seg = await this.makeSegment(0, piece, steering, at.pieceBar, bus, undefined, at.chapter);
    this.aheadFrom = this.ctx.currentTime;
    this.runs = [new Run(seg, this.sched() + 0.1, workerTimer(), this.sched, bus, undefined, this.tell)];
  }

  /** The sound down, or back up, over a few hundredths of a second: for pausing without a click. */
  hush(on: boolean): void {
    const g = this.out.gain;
    g.cancelScheduledValues(this.ctx.currentTime);
    g.setTargetAtTime(on ? 0 : 1, this.ctx.currentTime, 0.015);
  }

  stop(): void {
    // (Rendered ahead, what was already rendered is let go at once: it would play on under the next start.)
    for (const r of this.runs) r.stop(this.ahead ? 0 : 3000);
    this.runs = [];
    this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02);
  }

  /** Where the music is, as heard. Ticks are counted within the run being heard. */
  position(): (Position & { run: { startTime: number; bpm: number } }) | null {
    const run = this.heardRun;
    if (!run) return null;
    const heard = this.ctx.currentTime - (this.ctx.outputLatency || 0);
    const tick = Math.max(0, run.scheduler.positionTicks(heard));
    return { ...this.at(run, tick), run: { startTime: run.startTime, bpm: run.bpm } };
  }

  /** What plays at a tick of the heard run, as planned so far. */
  planAt(tick: number): Position | null {
    const run = this.heardRun;
    return run ? this.at(run, tick) : null;
  }

  private at(run: Run, tick: number): Position {
    const bar = Math.floor(tick / BAR);
    const segment = run.segmentAt(bar);
    const { pieceBar, building, chapter } = pieceBarOf(segment, bar);
    const composition = chapterOf(segment, chapter);
    const sections = composition.sketch.sections;
    const section = sections.find((s) => pieceBar >= s.startBar && pieceBar < s.startBar + s.bars) ?? sections[0]!;
    return { tick, segment, section, pieceBar, building, chapter, composition };
  }

  /** The bar (in the heard run) where the next change lands. */
  nextBar(): number {
    return this.latest?.nextBar() ?? 0;
  }

  /**
   * Another piece from the next bar line, morphed in the way a DJ mixes: over `bars` bars (8 by default) both play
   * at one tempo, gliding from the old piece's to the new one's, and the parts hand over one at a time. The new
   * drums come in first with their low end filtered out; a quarter of the way the old hook drops out; halfway the
   * bass, chords and pads swap over and the old piece stops; three quarters of the way the new hook arrives.
   * Returns the change's tick.
   */
  /**
   * Another piece, by one of four manoeuvres (DESIGN_PLAN section 5a), landing on a phrase line of what's playing:
   * - lane: a DJ's blend over eight bars, one tempo gliding, the parts handed over in turn (drums first, the old hook
   *   leaving early, bass and chords swapping halfway, the new hook last);
   * - tunnel: everything muffles and narrows over two bars, then the new piece bursts out at its own tempo;
   * - turn: the old piece slows over two bars, its last bar rings out without drums, a breath, then the new piece
   *   starts fresh from its intro;
   * - fade: the old piece fades over about eight bars, a moment of silence, then a fresh start, as album tracks do.
   * Returns the change's tick (in the run playing now).
   */
  async switchTo(piece: Piece, steering: Steering, place?: Place, how: Manoeuvre = 'lane'): Promise<number> {
    const run = this.latest;
    if (!run) {
      await this.start(piece, steering, place);
      return 0;
    }
    // Blending in, a piece enters at its first full section, not its intro: the intro is a taste for starting from
    // silence, and under a blend it left nothing strong playing (the author: "the immediate start point can leave the
    // music feeling off"). After a turn or a fade it starts afresh, from its intro.
    const fresh = how === 'turn' || how === 'fade';
    const at = place ?? { chapter: 0, pieceBar: fresh ? 0 : piece.frozen?.chapters[0] ? (piece.frozen.chapters[0].sketch.sections[1]?.startBar ?? 0) : compose(piece.family, piece.seed, { mood: steering.mood, tonic: steering.tonic }).sketch.sections[1]?.startBar ?? 0 };
    const bus = makeBus(this.ctx, this.out);
    const seg = await this.makeSegment(0, piece, steering, at.pieceBar, bus, undefined, at.chapter);
    const toBpm = scaled(seg.composition.sketch.bpm);
    run.followTempo = false;
    const fader = run.bus.fader.gain;
    const retire = (when: number) => {
      const old = run;
      const due = when + (this.lite ? 0 : 1.5);
      // (By the audio's clock, which stands still while the music is paused: by the wall's, a pause in the middle of a
      // blend ended the old track before it had been heard.)
      const wait = (): void => {
        const left = due - this.ctx.currentTime;
        if (left > 0.01) return void setTimeout(wait, Math.max(50, left * 1000));
        // (Lite: let go at once, so two tracks' sounds never run together.)
        old.stop(this.lite ? 50 : 3000);
        this.runs = this.runs.filter((r) => r !== old);
      };
      setTimeout(wait, Math.max(0, (due - this.ctx.currentTime) * 1000));
    };
    this.lastSwitch = { how, at: 0, start: 0 };

    if (how === 'lane') {
      const bars = 8;
      // A lead-out (guest.ts), where the two can take turns: the old piece takes the new one's groove on its own instruments for a
      // phrase first, at its own tempo; then the blend, the new drums in at full playing that groove.
      const old = run.segmentAt(run.nextBar());
      const leading = Math.random() < this.leadOut && old.piece.family.id !== piece.family.id && canInterleave(old.piece.family, piece.family);
      let from = -1;
      if (leading) {
        from = this.phraseBar(run, run.nextBar() + 1);
        const { pieceBar, chapter } = pieceBarOf(old, from);
        const led = await this.makeSegment(from, old.piece, { ...old.steering, leadOut: { guest: piece.family.id, from: pieceBar } }, pieceBar, run.bus, old, chapter);
        run.commit({ ...led, hold: old.hold });
      }
      // On a phrase line of the piece playing, so the old phrase finishes and the new one starts with it.
      const boundaryBar = leading ? this.phraseBar(run, from + 4) : this.phraseBar(run);
      const boundary = boundaryBar * BAR;
      const quarter = bars / 4;
      const fromBpm = run.scheduler.tempo.bpmAt(boundary);
      run.scheduler.setTempo(run.scheduler.tempo.withGlide(boundary, bars * BAR, toBpm));
      const startTime = run.scheduler.timeOf(boundary);
      const next = new Run(seg, startTime, workerTimer(), this.sched, bus, TempoMap.constant(fromBpm).withGlide(0, bars * BAR, toBpm), this.tell);
      // The old piece: its hook leaves first, everything else at the halfway swap, easing down in the bar before.
      run.silences = [...run.silences, { roles: ['hook'], from: boundaryBar + quarter, to: Infinity }];
      run.cutoff = Math.min(run.cutoff, (boundaryBar + 2 * quarter) * BAR);
      const swapTime = run.scheduler.timeOf(run.cutoff);
      const easeFrom = run.scheduler.timeOf(run.cutoff - BAR);
      fader.cancelScheduledValues(easeFrom);
      fader.setValueAtTime(fader.value || 1, easeFrom);
      fader.linearRampToValueAtTime(0.7, swapTime);
      // The new piece: drums only until the swap, thinned of their low end so two kicks don't fight; the hook last. (Led out, the old
      // drums step out instead and the new come in whole: they play the groove already heard.)
      next.silences = [
        { roles: ['bass', 'chords', 'texture'], from: 0, to: 2 * quarter },
        { roles: ['hook'], from: 0, to: 3 * quarter },
      ];
      const swapNew = next.scheduler.timeOf(2 * quarter * BAR);
      if (leading) run.silences = [...run.silences, { roles: ['drums'], from: boundaryBar, to: Infinity }];
      else {
        bus.high.frequency.setValueAtTime(180, startTime);
        bus.high.frequency.setValueAtTime(180, swapNew - 0.03);
        bus.high.frequency.exponentialRampToValueAtTime(10, swapNew);
      }
      bus.fader.gain.setValueAtTime(0.6, startTime);
      bus.fader.gain.linearRampToValueAtTime(1, swapNew);
      this.runs.push(next);
      retire(swapTime);
      this.lastSwitch = { how, at: startTime, start: startTime, ...(leading ? { leadFrom: from } : {}) };
      return boundary;
    }

    // The others need room to happen: two bars (eight for a fade) before the phrase line where the old piece ends.
    const lead = how === 'fade' ? 6 : 2;
    const boundaryBar = this.phraseBar(run, run.nextBar() + lead);
    const boundary = boundaryBar * BAR;
    const leadFrom = (boundaryBar - (how === 'fade' ? Math.max(lead, boundaryBar - run.nextBar()) : 2)) * BAR;
    const fromBpm = run.scheduler.tempo.bpmAt(leadFrom);
    if (how === 'turn') run.scheduler.setTempo(run.scheduler.tempo.withGlide(leadFrom, 2 * BAR, fromBpm * 0.84));
    run.cutoff = Math.min(run.cutoff, boundary);
    const t0 = run.scheduler.timeOf(leadFrom);
    const end = run.scheduler.timeOf(boundary);
    let startTime = end;
    if (how === 'tunnel') {
      run.bus.low.frequency.cancelScheduledValues(t0);
      run.bus.low.frequency.setValueAtTime(18000, t0);
      run.bus.low.frequency.exponentialRampToValueAtTime(320, end);
      run.bus.high.frequency.setValueAtTime(10, t0);
      run.bus.high.frequency.exponentialRampToValueAtTime(140, end);
      fader.cancelScheduledValues(end - 0.05);
      fader.setTargetAtTime(0, end, 0.03);
      // Out of the tunnel: the new piece opens up over its first bar.
      bus.low.frequency.setValueAtTime(500, startTime);
      bus.low.frequency.exponentialRampToValueAtTime(20000, startTime + (60 / toBpm) * 4);
    } else if (how === 'turn') {
      // The band stops: the drums drop out for the last bar and everything rings out after it; a breath of two beats.
      run.silences = [...run.silences, { roles: ['drums'], from: boundaryBar - 1, to: Infinity }];
      fader.cancelScheduledValues(end);
      fader.setValueAtTime(fader.value || 1, end);
      fader.setTargetAtTime(0, end, 0.35);
      startTime = end + (2 * 60) / (fromBpm * 0.84);
    } else {
      // A fade-out over the last bars, then a moment of silence.
      fader.cancelScheduledValues(t0);
      fader.setValueAtTime(fader.value || 1, t0);
      fader.linearRampToValueAtTime(0.0001, end);
      startTime = end + 1.5;
    }
    const next = new Run(seg, startTime, workerTimer(), this.sched, bus, TempoMap.constant(toBpm), this.tell);
    this.runs.push(next);
    retire(this.lite ? startTime - 0.1 : end + 2);
    this.lastSwitch = { how, at: end, start: startTime };
    return boundary;
  }

  /** How often a track on the drive leads out with the next one's groove (guest.ts), where the two can take turns: 0 to 1. */
  leadOut = 0;

  /** The last change of piece: how, when the old piece ended and when the new one started (audio clock). For checks. */
  lastSwitch: { how: Manoeuvre; at: number; start: number; leadFrom?: number } | null = null;

  /**
   * The next phrase line of what's playing: the next bar that starts a four-bar phrase of its section (or the
   * section's end, if sooner), unless that is more than two bars off, then the next two-bar line.
   */
  private phraseBar(run: Run, from = run.nextBar()): number {
    const bar = from;
    const seg = run.segmentAt(bar);
    const { pieceBar, chapter } = pieceBarOf(seg, bar);
    const sections = chapterOf(seg, chapter).sketch.sections;
    const s = sections.find((x) => pieceBar >= x.startBar && pieceBar < x.startBar + x.bars) ?? sections[0]!;
    const into = pieceBar - s.startBar;
    const left = s.startBar + s.bars - pieceBar;
    const to4 = Math.min((4 - (into % 4)) % 4, left);
    return bar + (to4 <= 2 ? to4 : Math.min((2 - (into % 2)) % 2, left));
  }

  /** New steering for the current piece, from the next bar line. Returns the change's tick. */
  async steer(steering: Steering): Promise<number> {
    const run = this.latest;
    if (!run) return 0;
    const bar = run.nextBar();
    const current = run.segmentAt(bar);
    const { pieceBar, chapter } = pieceBarOf(current, bar);
    const was = current.steering;
    // Energy, mood and richness only move the intent: no new composition or sound needed. (Nor ever a new key: the mood
    // picks the mode of the pieces to come.)
    const onlyLevers = was.hook === steering.hook && was.variation === steering.variation && (was.evolve ?? 0.5) === (steering.evolve ?? 0.5) && (was.words || false) === (steering.words || false) && !!was.learned === !!steering.learned && was.singing === steering.singing && was.singer === steering.singer && was.leadRange === steering.leadRange && sameParts(was, steering);
    if (onlyLevers) {
      // This segment and any planned after it (a change of scenery on the way).
      for (const sg of run.segments.filter((x) => x === current || x.fromBar > bar)) {
        sg.steering = { ...sg.steering, energy: steering.energy, mood: steering.mood, richness: steering.richness, element: steering.element };
        applyLevers(sg.composition, sg.steering);
        for (const c of sg.chapters.values()) applyLevers(c, sg.steering);
      }
      run.forget(bar);
      return bar * BAR;
    }
    const planned = this.plannedDetour(run, bar);
    const seg = await this.makeSegment(bar, current.piece, steering, pieceBar, run.bus, current, chapter);
    const at = run.commit({ ...seg, hold: current.hold });
    if (planned) this.commitDetour(run, planned.land, planned.scene);
    return at * BAR;
  }

  /**
   * Stay here: from the next bar line the current section loops (still varying, never cut short) until released;
   * released, the piece carries on from where it is. Returns the change's tick.
   */
  stay(on: boolean): number {
    const run = this.latest;
    if (!run) return 0;
    const bar = run.nextBar();
    const current = run.segmentAt(bar);
    const { pieceBar, chapter } = pieceBarOf(current, bar);
    const composition = chapterOf(current, chapter);
    const sections = composition.sketch.sections;
    const section = sections.find((x) => pieceBar >= x.startBar && pieceBar < x.startBar + x.bars) ?? sections[0]!;
    const hold = on ? { start: section.startBar, bars: section.bars, chapter } : undefined;
    return run.commit({ ...current, fromBar: bar, composition, chapterAtStart: chapter, pieceBarAtStart: pieceBar, build: undefined, hold }) * BAR;
  }

  /** Whether the music is staying in a section (as planned from the next bar line). */
  get staying(): boolean {
    const run = this.latest;
    return !!run?.segmentAt(run.nextBar()).hold;
  }

  /**
   * A build of `bars` bars from the next bar line, then the piece jumps to its drop or chorus. Under the composed
   * build, the run's high-pass sweeps up and a noise riser climbs; the drop either hits at once or bursts open
   * through a filter. Returns where the build starts and the drop lands, and how the drop arrives.
   */
  buildAndDrop(bars = 2): { buildFrom: number; drop: number; burst: boolean } | null {
    const run = this.latest;
    if (!run) return null;
    const bar = run.nextBar();
    const current = run.segmentAt(bar);
    const { pieceBar, chapter } = pieceBarOf(current, bar);
    const composition = chapterOf(current, chapter);
    const target = composition.sketch.sections.find(fullHook) ?? composition.sketch.sections[0]!;
    run.commit({ ...current, fromBar: bar, composition, chapterAtStart: chapter, pieceBarAtStart: pieceBar, build: { from: bar, bars, then: target.startBar, chapter }, hold: undefined });
    const from = run.scheduler.timeOf(bar * BAR);
    const drop = run.scheduler.timeOf((bar + bars) * BAR);
    const burst = makeRng(current.piece.seed, `drop/${bar}`).chance(0.5);
    const { high, low } = run.bus;
    high.frequency.cancelScheduledValues(from);
    high.frequency.setValueAtTime(10, from);
    high.frequency.exponentialRampToValueAtTime(650, drop - 0.02);
    high.frequency.setValueAtTime(10, drop);
    if (burst) {
      // The drop bursts open: everything starts muffled and the filter opens over the first bar.
      low.frequency.cancelScheduledValues(drop);
      low.frequency.setValueAtTime(700, drop);
      low.frequency.exponentialRampToValueAtTime(20000, drop + (60 / run.bpm) * 4);
    }
    // A noise riser climbing through the build.
    const noise = this.ctx.createBufferSource();
    noise.buffer = noiseBuffer(this.ctx);
    noise.loop = true;
    const band = this.ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 2.5;
    band.frequency.setValueAtTime(400, from);
    band.frequency.exponentialRampToValueAtTime(7000, drop);
    const level = this.ctx.createGain();
    level.gain.setValueAtTime(0.0001, from);
    level.gain.exponentialRampToValueAtTime(0.12, drop - 0.03);
    level.gain.setTargetAtTime(0, drop - 0.03, 0.01);
    noise.connect(band).connect(level).connect(run.bus.fader);
    noise.start(from);
    noise.stop(drop + 0.2);
    return { buildFrom: bar * BAR, drop: (bar + bars) * BAR, burst };
  }

  /**
   * A change of scenery: from the start of the next four-bar phrase (or the end of the section, if sooner), the
   * piece goes into a new chapter with this scenery. With none given, a detour unlike the one it's on (or, from a
   * detour, back to the motorway); `contrast` picks one with another colour. Returns where it lands and where to.
   */
  detour(scene?: Scene, options: { contrast?: boolean; random?: () => number } = {}): { tick: number; scene: Scene } | null {
    const run = this.latest;
    if (!run) return null;
    const bar = run.nextBar();
    const current = run.segmentAt(bar);
    const { pieceBar, chapter } = pieceBarOf(current, bar);
    const composition = chapterOf(current, chapter);
    const sections = composition.sketch.sections;
    const section = sections.find((x) => pieceBar >= x.startBar && pieceBar < x.startBar + x.bars) ?? sections[0]!;
    const into = pieceBar - section.startBar;
    const toPhrase = (4 - (into % 4)) % 4;
    const land = bar + Math.min(toPhrase, section.startBar + section.bars - pieceBar);
    const here = sceneOf(current, chapter);
    const random = options.random ?? Math.random;
    const to = scene ?? (options.contrast ? contrastWith(here, random()) : here === 'motorway' ? detourFrom(random, here) : 'motorway');
    this.commitDetour(run, land, to);
    return { tick: land * BAR, scene: to };
  }

  /** From `land`, a new chapter of the piece playing there, with this scenery. */
  private commitDetour(run: Run, land: number, to: Scene): void {
    const current = run.segmentAt(land - 1);
    const { chapter } = pieceBarOf(current, land - 1);
    const next = chapter + 1;
    // The chapters after this one are chosen afresh from here on.
    for (const k of [...current.journey.scenes.keys()]) if (k >= next) current.journey.scenes.delete(k);
    for (const k of [...current.chapters.keys()]) if (k >= next) current.chapters.delete(k);
    current.journey.scenes.set(next, to);
    const target = chapterOf(current, next);
    const start = target.sketch.sections[1]?.startBar ?? 0;
    run.commit({ ...current, fromBar: land, composition: target, chapterAtStart: next, pieceBarAtStart: start, build: undefined, hold: undefined });
  }

  /** A change of scenery already planned after this bar (so steering on the way doesn't lose it). */
  private plannedDetour(run: Run, bar: number): { land: number; scene: Scene } | null {
    const later = run.segments.find((x) => x.fromBar > bar && !x.build && !x.hold);
    return later ? { land: later.fromBar, scene: sceneOf(later, later.chapterAtStart) } : null;
  }

  private async makeSegment(fromBar: number, piece: Piece, steering: Steering, pieceBarAtStart: number, bus: Bus, reuse?: Segment, chapter = 0): Promise<Segment> {
    const journey: Journey = reuse && reuse.piece === piece ? reuse.journey : { wander: piece.frozen?.wander ?? this.restless, scenes: new Map((piece.frozen?.scenes ?? []) as [number, Scene][]), tune: tuneFor(piece, steering), key: keyFor(piece, steering), adventure: adventureFor(piece, steering) };
    const scene = sceneOf({ piece, journey } as Segment, chapter);
    const composition = timed('compose', () => composeChapter({ piece, steering, journey }, chapter, scene, chapter > 0 ? sceneOf({ piece, journey } as Segment, chapter - 1) : undefined));
    applyLevers(composition, steering);
    const { style, sound: s } = soundOf(piece, steering, composition);
    const sung = s.hook === 'voice';
    // (Its own instruments only where it sounds on them: not for its patterns on the host's.)
    const guestFamily = composition.sketch.guest && guestSounds(composition.sketch.guestMode) ? guestOf(piece, steering) : undefined;
    const sameSound =
      reuse && (reuse.guest?.family.id ?? '') === (guestFamily?.id ?? '') && reuse.style === style && reuse.steering.hook === steering.hook && !!reuse.steering.learned === !!steering.learned && (!sung || (reuse.steering.singer === steering.singer && reuse.steering.leadRange === steering.leadRange)) && reuse.steering.variation === steering.variation && reuse.piece.family.id === piece.family.id && JSON.stringify(reuse.steering.parts ?? {}) === JSON.stringify(steering.parts ?? {});
    perf.step = 'preparing the audio worklets';
    // (Rendered ahead, the sound is built in each chunk's own context, not here.)
    if (!sameSound && !this.renderer) await prepareSessions(this.ctx);
    // The wooden guitars' real plucks, in the background (they play once they've arrived).
    if (!sameSound && !this.renderer) void preparePlucks(this.ctx, import.meta.env.BASE_URL);
    // (What it needs loaded first, then the building itself, timed for the performance meter.)
    perf.step = 'loading the recorded instruments';
    const sets = sameSound ? null : await loadSetsFor(style, s);
    perf.step = 'loading the learned instrument';
    const models = sameSound || this.renderer ? null : await modelsFor(this.ctx, s);
    perf.step = 'building the sound';
    const recipe = { style, sound: s, sets: sets!, bpm: composition.sketch.bpm, variation: steering.variation, seed: piece.seed, lite: this.lite };
    const session = sameSound
      ? reuse.session
      : this.renderer
        ? new Recorded(recipe, bus.input, this.renderer)
        : timed('session', () =>
          buildSession(this.ctx, bus.input, {
            realtime: true,
            style,
            sound: s,
            sets: sets!,
            ...(models ? { models } : {}),
            bpm: composition.sketch.bpm,
            variation: steering.variation,
            seed: piece.seed,
            lite: this.lite,
          }),
        );
    // The listener's balance, on every session as it's made.
    session.setTrims(this.trims, this.renderer ? undefined : this.ctx.currentTime);
    // An interleaved style's band, on its own instruments (guest.ts).
    let guest: Segment['guest'];
    if (guestFamily) {
      if (sameSound && reuse.guest) guest = reuse.guest;
      else {
        const { style: gStyle, sound: gSound } = soundFor(guestFamily, { hook: 'pluck' }, piece.seed);
        const gSets = await loadSetsFor(gStyle, gSound);
        const gRecipe = { style: gStyle, sound: gSound, sets: gSets, bpm: composition.sketch.bpm, variation: steering.variation, seed: piece.seed, lite: this.lite };
        const gSession = this.renderer ? new Recorded(gRecipe, bus.input, this.renderer) : buildSession(this.ctx, bus.input, { realtime: true, ...gRecipe });
        gSession.setTrims(this.trims, this.renderer ? undefined : this.ctx.currentTime);
        guest = { family: guestFamily, session: gSession, style: gStyle };
      }
    }
    return { fromBar, piece, steering, composition, session, style, ...(guest ? { guest } : {}), sound: sameSound ? reuse.sound ?? s : s, chapterAtStart: chapter, pieceBarAtStart, chapters: new Map(), journey };
  }

  /**
   * The piece being heard, as it stands, for saving: its recipe (steering, key, tune, scenery) and its notes, from the
   * first chapter to the one after this and for at least `seconds`.
   */
  async capture(seconds = 240, breathe: () => Promise<void> = async () => {}): Promise<{ piece: Piece; steering: Steering; journey: Journey; place: Place & { section: string }; frozen: Frozen } | null> {
    const run = this.heardRun;
    const pos = this.position();
    if (!run || !pos) return null;
    const piece = pos.segment.piece;
    const seg = [...run.segments].reverse().find((s) => s.piece === piece && !s.build) ?? pos.segment;
    const { journey } = seg;
    const steering = { ...seg.steering };
    const key = recipeKey(seg);
    const scenes: [number, Scene][] = [];
    const chapters: Frozen['chapters'] = {};
    let held = 0;
    const done: Composition[] = [];
    for (let n = 0; n <= pos.chapter + 1 || (held < seconds && n < 12); n++) {
      const scene = sceneOf(seg, n);
      scenes.push([n, scene]);
      const c = chapterOf(seg, n);
      done.push(c);
      held += (c.sketch.totalBars * 240) / c.sketch.bpm;
    }
    for (const [n, c] of done.entries()) chapters[n] = await freeze(c, breathe);
    // (Steered while it was being written: not what is playing any more.)
    if (recipeKey(seg) !== key || JSON.stringify(seg.steering) !== JSON.stringify(steering)) return this.capture(seconds, breathe);
    const s = seg.sound ?? soundOf(piece, seg.steering, seg.composition).sound;
    const instruments = Object.fromEntries(INSTRUMENT_CHOICES.flatMap((k) => (typeof s[k] === 'string' ? [[k, s[k] as string]] : [])));
    return { piece, steering: { ...steering, hook: steering.hook ?? (instruments.hook as SoundOptions['hook']), ...journey.key, tune: journey.tune ?? WRITTEN }, journey, place: { chapter: pos.chapter, pieceBar: pos.section.startBar, section: pos.section.template }, frozen: { key, chapters, scenes, wander: journey.wander, instruments } };
  }

  /** The listener's tempo, × each piece's own (0.8–1.25): from the next bar line, gliding there over two bars. */
  setTempoScale(f: number, comingOnly = false): void {
    tempoScale = Math.max(0.8, Math.min(1.25, f));
    // (For the next track: the one playing keeps the tempo it has.)
    if (comingOnly) return;
    const run = this.latest;
    if (!run) return;
    const bar = run.nextBar();
    const c = chapterOf(run.segmentAt(bar), pieceBarOf(run.segmentAt(bar), bar).chapter);
    run.scheduler.setTempo(run.scheduler.tempo.withGlide(Math.max(bar * BAR, run.scheduler.scheduledThrough), 2 * BAR, scaled(c.sketch.bpm)));
  }

  get tempoScale(): number {
    return tempoScale;
  }

  /** The listener's balance (dB per group over the style's mix): kept for every piece to come, and applied now. */
  private trims: Trims = {};
  setTrims(t: Trims, comingOnly = false): void {
    // (For the next track's sound only: the one playing keeps its own until it is over.)
    this.trims = { ...this.trims, ...t };
    if (comingOnly) return;
    for (const run of this.runs) for (const seg of run.segments) for (const x of sessionsOf(seg)) x.setTrims(this.trims);
  }

  /** Whether a player would play this piece (the chapter heard) any differently under other steering. */
  differs(steering: Steering, is: (e: NoteEvent) => boolean): boolean {
    const pos = this.position();
    if (!pos) return false;
    const seg = pos.segment;
    const scene = sceneOf(seg, pos.chapter);
    const c = composeChapter({ piece: seg.piece, steering, journey: seg.journey }, pos.chapter, scene, pos.chapter > 0 ? sceneOf(seg, pos.chapter - 1) : undefined);
    applyLevers(c, steering);
    const sig = (x: Composition) => JSON.stringify(x.all().filter(is).map((e) => [e.tick, e.pitch, e.voice, e.length, e.stroke?.mute]));
    return sig(c) !== sig(pos.composition);
  }

  /** A bar of what is heard, as it plays (from 0, the run's first): for the step grid. */
  look(bar: number): { composition: Composition; chapter: number; pieceBar: number; section: PlannedSection; events: NoteEvent[] } | null {
    const run = this.heardRun;
    if (!run || bar < 0 || bar * BAR >= run.cutoff) return null;
    const p = run.barPlan(bar);
    const section = p.composition.sketch.sections.find((s) => p.pieceBar >= s.startBar && p.pieceBar < s.startBar + s.bars) ?? p.composition.sketch.sections[0]!;
    const shift = (bar - p.pieceBar) * BAR;
    return { composition: p.composition, chapter: p.chapter, pieceBar: p.pieceBar, section, events: p.events.filter((e) => !run.silent({ ...e, tick: e.tick + shift })) };
  }

  /** How loud each group is playing in what is heard now, 0–1. */
  meters(): Record<Group, number> | null {
    const pos = this.position();
    return pos ? pos.segment.session.meters() : null;
  }
}

/** The levers as intent layers: energy (and density with it) pulled towards the lever; richness moved by it. */
function applyLevers(c: Composition, steering: Steering): void {
  applyEnergy(c, steering.energy);
  const r = steering.richness ?? 0.5;
  if (r === 0.5) c.intent.remove('lever/richness');
  else c.intent.set({ id: 'lever/richness', source: 'lever', blend: 'add', curves: { richness: constant(r - 0.5) } });
  // The map's left and right are earth and air too (the elements on the map, 20 Nov): darker music a little grittier
  // and closer, brighter a little more open. The lever pushes further either way.
  // The mood's own brightness: how far the lever is from the style's.
  const own = FAMILIES[c.sketch.familyId]!.intent.mood ?? 0.5;
  if (steering.mood === own) c.intent.remove('lever/mood');
  else c.intent.set({ id: 'lever/mood', source: 'lever', blend: 'add', curves: { mood: constant(steering.mood - own) } });
  const m = steering.mood - 0.5;
  c.intent.set({ id: 'map/elements', source: 'lever', blend: 'add', curves: { space: constant(0.35 * m), grit: constant(m < 0 ? -0.5 * m : 0) } });
  // Earth ↔ air: towards earth the grit rises and the space closes in; towards air the space opens and grit falls
  // away, and the music thins a little to let the air in.
  const el = steering.element ?? 0.5;
  if (el === 0.5) c.intent.remove('lever/element');
  else {
    const d = el - 0.5;
    c.intent.set({
      id: 'lever/element', source: 'lever', blend: 'add',
      curves: { space: constant(0.9 * d), grit: constant(d < 0 ? -1.6 * d : -0.6 * d), density: constant(d > 0 ? -0.3 * d : 0) },
    });
  }
}

function applyEnergy(c: Composition, energy: number | null): void {
  if (energy === null) {
    c.intent.remove('lever/energy');
    return;
  }
  // A strong pull towards the lever, keeping a little of the piece's own shape; density follows energy.
  c.intent.set({
    id: 'lever/energy',
    source: 'lever',
    blend: 'nudge',
    weight: 0.8,
    curves: { energy: constant(energy), density: constant(0.2 + 0.7 * energy) },
  });
}
