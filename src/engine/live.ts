// The live player: composes a bar at a time just ahead of playback, so music starts at once, and changes everything
// on bar lines. A press is intent, not timing: whatever is asked for (more energy, a darker mood, another piece,
// "again", a build and drop) lands on the next bar not yet handed to the audio clock, and is shown on the timeline
// as soon as it's known.
//
// Music plays in runs, each at one tempo. A piece at a new tempo starts a new run exactly where the old one stops,
// on a bar line.

import { compose, type Composition } from '../compose/compose.ts';
import { fullHook } from '../compose/players.ts';
import type { NoteEvent, PlannedSection } from '../compose/types.ts';
import { constant } from '../core/curves.ts';
import { PPQ, TempoMap } from '../core/time.ts';
import type { Family } from '../families/types.ts';
import { loadSetsFor, partOf, soundFor } from '../app/route.ts';
import { buildSession, type Session, type SoundOptions, type Style } from '../sound/session.ts';
import { Scheduler } from './scheduler.ts';
import { workerTimer, type TimerSource } from './timers.ts';

export const BAR = 4 * PPQ;
const STEP = PPQ / 4;

export interface Piece {
  family: Family;
  seed: number;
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
}

/** What plays from one bar onwards: a piece, its steering, and how its bars map onto the run's bars. */
export interface Segment {
  fromBar: number;
  piece: Piece;
  steering: Steering;
  composition: Composition;
  session: Session;
  style: Style;
  /** The piece bar playing at `fromBar`. */
  pieceBarAtStart: number;
  /** A live build: these bars are composed as a build, then the piece jumps to `then` (its drop or chorus). */
  build?: { from: number; bars: number; then: number };
}

export interface Position {
  /** Position in the current run, ticks. */
  tick: number;
  segment: Segment;
  section: PlannedSection;
  pieceBar: number;
  building: boolean;
}

/** After the last bar, a piece loops back to its first section after the intro (skipping any outro). */
export function loopBar(c: Composition, pieceBar: number): number {
  const { sections, totalBars } = c.sketch;
  const start = sections[1]?.startBar ?? 0;
  const last = sections[sections.length - 1]!;
  const end = last.template === 'outro' && sections.length > 2 ? last.startBar : totalBars;
  if (pieceBar < end) return pieceBar;
  return start + ((pieceBar - end) % Math.max(1, end - start));
}

/** Map a run bar to the piece bar it plays, following loops, "again" and builds. */
export function pieceBarOf(seg: Segment, bar: number): { pieceBar: number; building: boolean } {
  if (seg.build) {
    const into = bar - seg.build.from;
    if (into >= 0 && into < seg.build.bars) return { pieceBar: loopBar(seg.composition, seg.pieceBarAtStart + into), building: true };
    if (into >= seg.build.bars) return { pieceBar: loopBar(seg.composition, seg.build.then + into - seg.build.bars), building: false };
  }
  return { pieceBar: loopBar(seg.composition, seg.pieceBarAtStart + bar - seg.fromBar), building: false };
}

/** One tempo's worth of playing: a scheduler, its segments and the bars composed so far. */
class Run {
  readonly scheduler: Scheduler<{ tick: number; note: NoteEvent; segment: Segment }>;
  segments: Segment[];
  /** Ticks at or after this aren't played (the run is handing over to another). */
  cutoff = Infinity;
  private readonly composed = new Map<number, { segment: Segment; events: NoteEvent[] }>();

  constructor(
    first: Segment,
    readonly startTime: number,
    private readonly timer: TimerSource,
    now: () => number,
  ) {
    this.segments = [first];
    this.scheduler = new Scheduler({
      now,
      tempo: TempoMap.constant(first.composition.sketch.bpm),
      lookahead: 0.25,
      interval: 0.025,
      source: (from, to) => this.events(from, Math.min(to, this.cutoff)),
      play: ({ note, segment }, time) => sound(segment, note, time),
      setTimer: (fn, ms) => {
        timer.start(fn, ms);
        return timer;
      },
      clearTimer: () => timer.stop(),
    });
    this.scheduler.start(startTime);
  }

  get bpm(): number {
    return this.segments[0]!.composition.sketch.bpm;
  }

  stop(): void {
    this.scheduler.stop();
    this.timer.dispose();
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
    this.segments = [...this.segments.filter((s) => s.fromBar < seg.fromBar), seg];
    this.forget(seg.fromBar);
    return seg.fromBar;
  }

  forget(fromBar: number): void {
    for (const bar of [...this.composed.keys()]) if (bar >= fromBar) this.composed.delete(bar);
  }

  private barEvents(bar: number): { segment: Segment; events: NoteEvent[] } {
    let hit = this.composed.get(bar);
    if (!hit) {
      const segment = this.segmentAt(bar);
      const { pieceBar, building } = pieceBarOf(segment, bar);
      const c = segment.composition;
      let events: NoteEvent[];
      if (building && segment.build) {
        const section: PlannedSection = {
          id: `live-build-${segment.build.from}`,
          template: 'build',
          kind: 'build',
          startBar: pieceBar - (bar - segment.build.from),
          bars: segment.build.bars,
          roles: ['drums', 'chords'],
        };
        events = c.barAs(pieceBar, section);
      } else {
        events = c.bar(pieceBar);
      }
      const shift = (bar - pieceBar) * BAR;
      hit = { segment, events: events.map((e) => ({ ...e, tick: e.tick + shift })) };
      this.composed.set(bar, hit);
      for (const b of this.composed.keys()) if (b < bar - 4) this.composed.delete(b);
    }
    return hit;
  }

  private events(from: number, to: number) {
    const out: { tick: number; note: NoteEvent; segment: Segment }[] = [];
    for (let bar = Math.floor(from / BAR); bar * BAR < to; bar++) {
      const { segment, events } = this.barEvents(bar);
      for (const note of events) if (note.tick >= from && note.tick < to) out.push({ tick: note.tick, note, segment });
    }
    return out;
  }
}

function sound(seg: Segment, e: NoteEvent, time: number): void {
  const target = partOf(e, seg.style, seg.piece.family.palette.chords === 'pad');
  if (!target) return;
  const sketch = seg.composition.sketch;
  const sixteenth = 60 / sketch.bpm / 4;
  const step = Math.round(e.tick / STEP);
  const swing = step % 2 === 1 ? sketch.swing * sixteenth : 0;
  seg.session.playNote(target.part, {
    time: time + swing,
    pitch: target.pitch,
    velocity: e.velocity,
    duration: (e.length / STEP) * sixteenth * 0.95,
  });
}

export class LivePlayer {
  private runs: Run[] = [];
  private readonly out: GainNode;

  constructor(private readonly ctx: AudioContext) {
    this.out = ctx.createGain();
    this.out.connect(ctx.destination);
  }

  get playing(): boolean {
    return this.runs.length > 0;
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

  async start(piece: Piece, steering: Steering): Promise<void> {
    this.stop();
    this.out.gain.cancelScheduledValues(this.ctx.currentTime);
    this.out.gain.setValueAtTime(1, this.ctx.currentTime);
    const seg = await this.makeSegment(0, piece, steering, 0);
    this.runs = [new Run(seg, this.ctx.currentTime + 0.1, workerTimer(), () => this.ctx.currentTime)];
  }

  stop(): void {
    for (const r of this.runs) r.stop();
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
    const { pieceBar, building } = pieceBarOf(segment, bar);
    const sections = segment.composition.sketch.sections;
    const section = sections.find((s) => pieceBar >= s.startBar && pieceBar < s.startBar + s.bars) ?? sections[0]!;
    return { tick, segment, section, pieceBar, building };
  }

  /** The bar (in the heard run) where the next change lands. */
  nextBar(): number {
    return this.latest?.nextBar() ?? 0;
  }

  /** Another piece from the next bar line. A new tempo starts a new run there. Returns the change's tick. */
  async switchTo(piece: Piece, steering: Steering): Promise<number> {
    const run = this.latest;
    if (!run) {
      await this.start(piece, steering);
      return 0;
    }
    const seg = await this.makeSegment(0, piece, steering, 0);
    const bar = run.nextBar();
    if (seg.composition.sketch.bpm === run.bpm) {
      seg.fromBar = bar;
      return run.commit(seg) * BAR;
    }
    // A new tempo: the old run plays up to the bar line, and the new one starts on it.
    const boundary = bar * BAR;
    run.cutoff = boundary;
    const startTime = run.scheduler.timeOf(boundary);
    this.runs.push(new Run(seg, startTime, workerTimer(), () => this.ctx.currentTime));
    const old = run;
    setTimeout(() => {
      old.stop();
      this.runs = this.runs.filter((r) => r !== old);
    }, Math.max(0, (startTime - this.ctx.currentTime) * 1000) + 500);
    return boundary;
  }

  /** New steering for the current piece, from the next bar line. Returns the change's tick. */
  async steer(steering: Steering): Promise<number> {
    const run = this.latest;
    if (!run) return 0;
    const bar = run.nextBar();
    const current = run.segmentAt(bar);
    const { pieceBar } = pieceBarOf(current, bar);
    const onlyEnergy = current.steering.mood === steering.mood && current.steering.hook === steering.hook && current.steering.variation === steering.variation;
    if (onlyEnergy) {
      applyEnergy(current.composition, steering.energy);
      current.steering = { ...current.steering, energy: steering.energy };
      run.forget(bar);
      return bar * BAR;
    }
    const seg = await this.makeSegment(bar, current.piece, steering, pieceBar, current);
    return run.commit(seg) * BAR;
  }

  /** Again! The last four bars once more, from the next bar line. */
  again(): number {
    const run = this.latest;
    if (!run) return 0;
    const bar = run.nextBar();
    const current = run.segmentAt(bar);
    const { pieceBar } = pieceBarOf(current, bar);
    return run.commit({ ...current, fromBar: bar, pieceBarAtStart: Math.max(0, pieceBar - 4), build: undefined }) * BAR;
  }

  /** A build of `bars` bars from the next bar line, then the piece jumps to its drop or chorus. */
  buildAndDrop(bars = 2): { buildFrom: number; drop: number } | null {
    const run = this.latest;
    if (!run) return null;
    const bar = run.nextBar();
    const current = run.segmentAt(bar);
    const target = current.composition.sketch.sections.find(fullHook) ?? current.composition.sketch.sections[0]!;
    run.commit({ ...current, fromBar: bar, pieceBarAtStart: pieceBarOf(current, bar).pieceBar, build: { from: bar, bars, then: target.startBar } });
    return { buildFrom: bar * BAR, drop: (bar + bars) * BAR };
  }

  private async makeSegment(fromBar: number, piece: Piece, steering: Steering, pieceBarAtStart: number, reuse?: Segment): Promise<Segment> {
    const composition = compose(piece.family, piece.seed, { mood: steering.mood });
    applyEnergy(composition, steering.energy);
    const { style, sound: s } = soundFor(piece.family, steering.hook ? { hook: steering.hook } : {});
    const sameSound =
      reuse && reuse.style === style && reuse.steering.hook === steering.hook && reuse.steering.variation === steering.variation && reuse.piece.family.id === piece.family.id;
    const session = sameSound
      ? reuse.session
      : buildSession(this.ctx, this.out, {
          realtime: true,
          style,
          sound: s,
          sets: await loadSetsFor(style, s),
          bpm: composition.sketch.bpm,
          variation: steering.variation,
          seed: piece.seed,
        });
    return { fromBar, piece, steering, composition, session, style, pieceBarAtStart };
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
