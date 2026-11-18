// A lookahead scheduler: a coarse timer wakes it, and it hands every event that falls inside the
// lookahead window to the audio clock with an exact time. This is the classic Web Audio pattern; step 0.2
// measures it and decides whether scheduling must move into an AudioWorklet.

import { PPQ, type TempoMap } from '../core/time.ts';

export interface TimedEvent {
  tick: number;
}

/** Supplies events in [fromTick, toTick). Must be pure for a given range so windows can be re-asked. */
export type EventSource<E extends TimedEvent> = (fromTick: number, toTick: number) => E[];

export interface SchedulerOptions<E extends TimedEvent> {
  /** The audio clock, in seconds (AudioContext.currentTime). */
  now: () => number;
  tempo: TempoMap;
  source: EventSource<E>;
  /** Called once per event with its exact audio-clock time. */
  play: (event: E, time: number) => void;
  /** How far ahead of the clock events are handed over, in seconds. */
  lookahead?: number;
  /** How often the timer wakes, in seconds. Must be well below the lookahead. */
  interval?: number;
  /** Timer functions, replaceable in tests. */
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
}

export class Scheduler<E extends TimedEvent> {
  private opts: Required<SchedulerOptions<E>>;
  private startTime = 0;
  /** Everything before this tick has been handed over. */
  private scheduledTo = 0;
  private timer: unknown = null;

  constructor(options: SchedulerOptions<E>) {
    this.opts = {
      lookahead: 0.1,
      interval: 0.025,
      setTimer: (fn, ms) => setInterval(fn, ms),
      clearTimer: (h) => clearInterval(h as ReturnType<typeof setInterval>),
      ...options,
    };
    if (this.opts.interval >= this.opts.lookahead) {
      throw new Error('The timer interval must be shorter than the lookahead');
    }
  }

  get running(): boolean {
    return this.timer !== null;
  }

  /** Everything before this tick has been handed to the audio clock and can no longer change. */
  get scheduledThrough(): number {
    return this.scheduledTo;
  }

  get tempo(): TempoMap {
    return this.opts.tempo;
  }

  /**
   * A new tempo map, for a tempo glide. It must agree with the old one up to `scheduledThrough`: only what hasn't
   * been handed to the audio clock may change.
   */
  setTempo(tempo: TempoMap): void {
    this.opts.tempo = tempo;
  }

  /** The audio-clock time of a tick. */
  timeOf(tick: number): number {
    return this.startTime + this.opts.tempo.ticksToSeconds(tick);
  }

  /** Start playing tick 0 at the given audio time (default: a short moment from now). */
  start(at = this.opts.now() + 0.05): void {
    this.stop();
    this.startTime = at;
    this.scheduledTo = 0;
    this.tick();
    this.timer = this.opts.setTimer(() => this.tick(), this.opts.interval * 1000);
  }

  stop(): void {
    if (this.timer !== null) this.opts.clearTimer(this.timer);
    this.timer = null;
  }

  /**
   * The musical position at an audio-clock time (default now), in ticks; negative before playback starts.
   * Displays pass `now - outputLatency` so they show what is being heard, not what is being scheduled.
   */
  positionTicks(at = this.opts.now()): number {
    const elapsed = at - this.startTime;
    return elapsed < 0 ? (elapsed * this.opts.tempo.bpmAt(0) * PPQ) / 60 : this.opts.tempo.secondsToTicks(elapsed);
  }

  /** Hand over everything up to now + lookahead. Public so tests can drive it directly. */
  tick(): void {
    const horizon = this.opts.now() + this.opts.lookahead - this.startTime;
    if (horizon <= 0) return;
    const toTick = Math.floor(this.opts.tempo.secondsToTicks(horizon));
    if (toTick <= this.scheduledTo) return;
    for (const ev of this.opts.source(this.scheduledTo, toTick)) {
      this.opts.play(ev, this.startTime + this.opts.tempo.ticksToSeconds(ev.tick));
    }
    this.scheduledTo = toTick;
  }
}
