// The live player: composes a bar at a time just ahead of playback, so music starts at once, and changes everything
// on bar lines. A press is intent, not timing: whatever is asked for (more energy, a darker mood, another piece,
// staying in a section, a build and drop) lands on the next bar not yet handed to the audio clock, and is shown on the timeline
// as soon as it's known.
//
// Music plays in runs, each at one tempo. A piece at a new tempo starts a new run exactly where the old one stops,
// on a bar line.

import { compose, type Composition } from '../compose/compose.ts';
import { fullHook } from '../compose/players.ts';
import type { NoteEvent, PlannedSection } from '../compose/types.ts';
import type { Role } from '../core/project.ts';
import { constant } from '../core/curves.ts';
import { PPQ, TempoMap } from '../core/time.ts';
import type { Family } from '../families/types.ts';
import { loadSetsFor, partOf, soundFor } from '../app/route.ts';
import { buildSession, type Session, type SoundOptions, type Style } from '../sound/session.ts';
import { makeRng } from '../core/rng.ts';
import { noiseBuffer } from '../sound/instruments/types.ts';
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
  /** Stay here: the piece loops the section of `bars` bars from `start` instead of moving on. */
  hold?: { start: number; bars: number };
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

/** Map a run bar to the piece bar it plays, following loops, holds and builds. */
export function pieceBarOf(seg: Segment, bar: number): { pieceBar: number; building: boolean } {
  if (seg.hold) {
    const { start, bars } = seg.hold;
    const raw = seg.pieceBarAtStart + bar - seg.fromBar;
    return { pieceBar: start + ((((raw - start) % bars) + bars) % bars), building: false };
  }
  if (seg.build) {
    const into = bar - seg.build.from;
    if (into >= 0 && into < seg.build.bars) return { pieceBar: loopBar(seg.composition, seg.pieceBarAtStart + into), building: true };
    if (into >= seg.build.bars) return { pieceBar: loopBar(seg.composition, seg.build.then + into - seg.build.bars), building: false };
  }
  return { pieceBar: loopBar(seg.composition, seg.pieceBarAtStart + bar - seg.fromBar), building: false };
}

/** A run's own path to the speakers: a fader and two filters, for transitions and builds. */
interface Bus {
  input: GainNode;
  low: BiquadFilterNode;
  high: BiquadFilterNode;
  fader: GainNode;
}

function makeBus(ctx: AudioContext, out: AudioNode): Bus {
  const input = ctx.createGain();
  const low = ctx.createBiquadFilter();
  low.type = 'lowpass';
  low.frequency.value = 20000;
  low.Q.value = 0.8;
  const high = ctx.createBiquadFilter();
  high.type = 'highpass';
  high.frequency.value = 10;
  high.Q.value = 0.8;
  const fader = ctx.createGain();
  input.connect(low).connect(high).connect(fader).connect(out);
  return { input, low, high, fader };
}

/** One tempo's worth of playing: a scheduler, its segments, its bus and the bars composed so far. */
class Run {
  readonly scheduler: Scheduler<{ tick: number; note: NoteEvent; segment: Segment }>;
  segments: Segment[];
  /** Ticks at or after this aren't played (the run is handing over to another). */
  cutoff = Infinity;
  /** Parts kept silent over a span of bars, while a morph hands them over one at a time. */
  silences: { roles: Role[]; from: number; to: number }[] = [];
  private readonly composed = new Map<number, { segment: Segment; events: NoteEvent[] }>();

  constructor(
    first: Segment,
    readonly startTime: number,
    private readonly timer: TimerSource,
    now: () => number,
    readonly bus: Bus,
    tempo: TempoMap = TempoMap.constant(first.composition.sketch.bpm),
  ) {
    this.segments = [first];
    this.scheduler = new Scheduler({
      now,
      tempo,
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

  /** The tempo now being scheduled (it changes during a morph's glide). */
  get bpm(): number {
    return this.scheduler.tempo.bpmAt(this.scheduler.scheduledThrough);
  }

  private silent(note: NoteEvent): boolean {
    const bar = Math.floor(note.tick / BAR);
    return this.silences.some((x) => bar >= x.from && bar < x.to && x.roles.includes(note.role));
  }

  stop(): void {
    this.scheduler.stop();
    this.timer.dispose();
    setTimeout(() => this.bus.fader.disconnect(), 3000);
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
          roles: ['drums', 'chords', 'texture'],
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
      for (const note of events) if (note.tick >= from && note.tick < to && !this.silent(note)) out.push({ tick: note.tick, note, segment });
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

  async start(piece: Piece, steering: Steering): Promise<void> {
    this.stop();
    this.out.gain.cancelScheduledValues(this.ctx.currentTime);
    this.out.gain.setValueAtTime(1, this.ctx.currentTime);
    const bus = makeBus(this.ctx, this.out);
    const seg = await this.makeSegment(0, piece, steering, 0, bus);
    this.runs = [new Run(seg, this.ctx.currentTime + 0.1, workerTimer(), () => this.ctx.currentTime, bus)];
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

  /**
   * Another piece from the next bar line, morphed in the way a DJ mixes: over `bars` bars (8 by default) both play
   * at one tempo, gliding from the old piece's to the new one's, and the parts hand over one at a time. The new
   * drums come in first with their low end filtered out; a quarter of the way the old hook drops out; halfway the
   * bass, chords and pads swap over and the old piece stops; three quarters of the way the new hook arrives.
   * Returns the change's tick.
   */
  async switchTo(piece: Piece, steering: Steering, bars = 8): Promise<number> {
    const run = this.latest;
    if (!run) {
      await this.start(piece, steering);
      return 0;
    }
    const bus = makeBus(this.ctx, this.out);
    const seg = await this.makeSegment(0, piece, steering, 0, bus);
    const boundaryBar = run.nextBar();
    const boundary = boundaryBar * BAR;
    const quarter = Math.max(1, Math.round(bars / 4));
    const toBpm = seg.composition.sketch.bpm;
    const fromBpm = run.scheduler.tempo.bpmAt(boundary);
    run.scheduler.setTempo(run.scheduler.tempo.withGlide(boundary, bars * BAR, toBpm));
    const startTime = run.scheduler.timeOf(boundary);
    const next = new Run(seg, startTime, workerTimer(), () => this.ctx.currentTime, bus, TempoMap.constant(fromBpm).withGlide(0, bars * BAR, toBpm));
    // The old piece: its hook leaves first, everything else at the halfway swap, easing down in the bar before.
    run.silences = [...run.silences, { roles: ['hook'], from: boundaryBar + quarter, to: Infinity }];
    run.cutoff = Math.min(run.cutoff, (boundaryBar + 2 * quarter) * BAR);
    const swapTime = run.scheduler.timeOf(run.cutoff);
    const easeFrom = run.scheduler.timeOf(run.cutoff - BAR);
    run.bus.fader.gain.cancelScheduledValues(easeFrom);
    run.bus.fader.gain.setValueAtTime(run.bus.fader.gain.value || 1, easeFrom);
    run.bus.fader.gain.linearRampToValueAtTime(0.7, swapTime);
    // The new piece: drums only until the swap, thinned of their low end so two kicks don't fight; the hook last.
    next.silences = [
      { roles: ['bass', 'chords', 'texture'], from: 0, to: 2 * quarter },
      { roles: ['hook'], from: 0, to: 3 * quarter },
    ];
    const swapNew = next.scheduler.timeOf(2 * quarter * BAR);
    bus.high.frequency.setValueAtTime(180, startTime);
    bus.high.frequency.setValueAtTime(180, swapNew - 0.03);
    bus.high.frequency.exponentialRampToValueAtTime(10, swapNew);
    bus.fader.gain.setValueAtTime(0.6, startTime);
    bus.fader.gain.linearRampToValueAtTime(1, swapNew);
    this.runs.push(next);
    const old = run;
    setTimeout(() => {
      old.stop();
      this.runs = this.runs.filter((r) => r !== old);
    }, Math.max(0, (swapTime - this.ctx.currentTime) * 1000) + 1500);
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
    const seg = await this.makeSegment(bar, current.piece, steering, pieceBar, run.bus, current);
    return run.commit({ ...seg, hold: current.hold }) * BAR;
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
    const { pieceBar } = pieceBarOf(current, bar);
    const sections = current.composition.sketch.sections;
    const section = sections.find((x) => pieceBar >= x.startBar && pieceBar < x.startBar + x.bars) ?? sections[0]!;
    const hold = on ? { start: section.startBar, bars: section.bars } : undefined;
    return run.commit({ ...current, fromBar: bar, pieceBarAtStart: pieceBar, build: undefined, hold }) * BAR;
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
    const target = current.composition.sketch.sections.find(fullHook) ?? current.composition.sketch.sections[0]!;
    run.commit({ ...current, fromBar: bar, pieceBarAtStart: pieceBarOf(current, bar).pieceBar, build: { from: bar, bars, then: target.startBar }, hold: undefined });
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

  private async makeSegment(fromBar: number, piece: Piece, steering: Steering, pieceBarAtStart: number, bus: Bus, reuse?: Segment): Promise<Segment> {
    const composition = compose(piece.family, piece.seed, { mood: steering.mood });
    applyEnergy(composition, steering.energy);
    const { style, sound: s } = soundFor(piece.family, steering.hook ? { hook: steering.hook } : {});
    const sameSound =
      reuse && reuse.style === style && reuse.steering.hook === steering.hook && reuse.steering.variation === steering.variation && reuse.piece.family.id === piece.family.id;
    const session = sameSound
      ? reuse.session
      : buildSession(this.ctx, bus.input, {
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
