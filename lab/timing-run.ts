// One timing run: a 16th-note hi-hat pattern (optionally with a kick), a chosen way of waking the scheduler,
// optional deliberate stalls of the page, and an onset probe measuring where each hat really landed.

import { PPQ, TempoMap } from '../src/core/time.ts';
import { Scheduler, type TimedEvent } from '../src/engine/scheduler.ts';
import { createTimer, type TimerKind, type TimerSource } from '../src/engine/timers.ts';
import { playHat, playKick } from '../src/sound/drums-basic.ts';
import probeUrl from '../src/sound/worklets/probe.worklet.ts?worker&url';

export interface RunConfig {
  timer: TimerKind;
  /** Seconds of lookahead. */
  lookahead: number;
  /** Timer interval in ms. */
  interval: number;
  /** Deliberate page stalls: busy for `ms` every `every` seconds. */
  stall: { ms: number; every: number } | null;
  bpm: number;
  kick: boolean;
}

export interface Summary {
  count: number;
  mean: number;
  sd: number;
  p99: number;
  max: number;
  min: number;
}

export interface RunStats {
  config: RunConfig;
  seconds: number;
  hatsScheduled: number;
  hatsHeard: number;
  hatsMissed: number;
  /** Events handed over after their time had already passed. */
  late: number;
  /** Seconds between handing an event over and its time. Negative = late. */
  margin: Summary;
  /** Milliseconds between timer wake-ups. */
  wake: Summary;
  /** Milliseconds from the intended time to the onset heard in the output. */
  onsetOffset: Summary;
  baseLatencyMs: number;
  outputLatencyMs: number;
}

export function summarise(values: number[]): Summary {
  if (values.length === 0) return { count: 0, mean: NaN, sd: NaN, p99: NaN, max: NaN, min: NaN };
  const sorted = [...values].sort((a, b) => a - b);
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const sd = Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length);
  const p99 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.99))]!;
  return { count: values.length, mean, sd, p99, max: sorted[sorted.length - 1]!, min: sorted[0]! };
}

interface DrumEvent extends TimedEvent {
  kind: 'hat' | 'kick';
  velocity: number;
}

const SIXTEENTH = PPQ / 4;
const HAT_VELOCITY = [0.55, 0.35, 0.9, 0.35];

function drumSource(kick: boolean) {
  return (fromTick: number, toTick: number): DrumEvent[] => {
    const events: DrumEvent[] = [];
    for (let t = Math.ceil(fromTick / SIXTEENTH) * SIXTEENTH; t < toTick; t += SIXTEENTH) {
      const step = (t / SIXTEENTH) % 4;
      events.push({ tick: t, kind: 'hat', velocity: HAT_VELOCITY[step]! });
      if (kick && step === 0) events.push({ tick: t, kind: 'kick', velocity: 1 });
    }
    return events;
  };
}

const loadedProbe = new WeakMap<BaseAudioContext, Promise<void>>();

export class TimingRun {
  private scheduler: Scheduler<DrumEvent> | null = null;
  private timer: TimerSource | null = null;
  private probe: AudioWorkletNode | null = null;
  private nodes: AudioNode[] = [];
  private stallHandle: ReturnType<typeof setInterval> | null = null;
  private hatTimes: number[] = [];
  private onsets: number[] = [];
  private margins: number[] = [];
  private wakes: number[] = [];
  private lastWake = 0;
  private startedAt = 0;

  constructor(
    private readonly ctx: AudioContext,
    private readonly config: RunConfig,
    private readonly muted = false,
  ) {}

  async start(): Promise<void> {
    const ctx = this.ctx;
    if (!loadedProbe.has(ctx)) loadedProbe.set(ctx, ctx.audioWorklet.addModule(probeUrl));
    await loadedProbe.get(ctx);

    const out = ctx.createGain();
    out.gain.value = this.muted ? 0 : 1;
    out.connect(ctx.destination);
    // Hats go through their own bus, so the probe hears only them.
    const hats = ctx.createGain();
    hats.connect(out);
    this.probe = new AudioWorkletNode(ctx, 'kumobeat-probe', { numberOfInputs: 1, numberOfOutputs: 1 });
    const silent = ctx.createGain();
    silent.gain.value = 0;
    hats.connect(this.probe).connect(silent).connect(ctx.destination);
    this.probe.port.onmessage = (e: MessageEvent<number[]>) => {
      for (const frame of e.data) this.onsets.push(frame / ctx.sampleRate);
    };
    this.nodes = [out, hats, this.probe, silent];

    this.timer = await createTimer(this.config.timer, ctx);
    const timer = this.timer;
    this.scheduler = new Scheduler<DrumEvent>({
      now: () => ctx.currentTime,
      tempo: TempoMap.constant(this.config.bpm),
      source: drumSource(this.config.kick),
      lookahead: this.config.lookahead,
      interval: this.config.interval / 1000,
      play: (event, time) => {
        this.margins.push(time - ctx.currentTime);
        if (event.kind === 'hat') {
          playHat(ctx, hats, time, event.velocity);
          this.hatTimes.push(time);
        } else {
          playKick(ctx, out, time, event.velocity);
        }
      },
      setTimer: (fn, ms) => {
        timer.start(() => {
          const now = performance.now();
          if (this.lastWake) this.wakes.push(now - this.lastWake);
          this.lastWake = now;
          fn();
        }, ms);
        return timer;
      },
      clearTimer: () => timer.stop(),
    });

    if (this.config.stall) {
      const { ms, every } = this.config.stall;
      this.stallHandle = setInterval(() => {
        const until = performance.now() + ms;
        while (performance.now() < until) {
          /* deliberately busy */
        }
      }, every * 1000);
    }
    this.startedAt = ctx.currentTime;
    this.scheduler.start();
  }

  /** Statistics so far; safe to call while running. */
  stats(): RunStats {
    const ctx = this.ctx;
    // Only judge hats whose sound should have been fully heard by now.
    const judged = this.hatTimes.filter((t) => t < ctx.currentTime - 0.1);
    const offsets: number[] = [];
    let missed = 0;
    let j = 0;
    const onsets = this.onsets;
    for (const t of judged) {
      while (j < onsets.length - 1 && onsets[j + 1]! <= t) j++;
      const candidates = [onsets[j], onsets[j + 1]].filter((o): o is number => o !== undefined);
      const nearest = candidates.reduce<number | null>(
        (best, o) => (best === null || Math.abs(o - t) < Math.abs(best - t) ? o : best),
        null,
      );
      if (nearest === null || Math.abs(nearest - t) > 0.03) missed++;
      else offsets.push((nearest - t) * 1000);
    }
    return {
      config: this.config,
      seconds: ctx.currentTime - this.startedAt,
      hatsScheduled: this.hatTimes.length,
      hatsHeard: offsets.length,
      hatsMissed: missed,
      late: this.margins.filter((m) => m < 0).length,
      margin: summarise(this.margins),
      wake: summarise(this.wakes),
      onsetOffset: summarise(offsets),
      baseLatencyMs: ctx.baseLatency * 1000,
      outputLatencyMs: (ctx.outputLatency || 0) * 1000,
    };
  }

  stop(): RunStats {
    this.scheduler?.stop();
    this.timer?.dispose();
    if (this.stallHandle !== null) clearInterval(this.stallHandle);
    const stats = this.stats();
    // Let already-scheduled sounds finish before disconnecting.
    const nodes = this.nodes;
    setTimeout(() => nodes.forEach((n) => n.disconnect()), 600);
    return stats;
  }
}
