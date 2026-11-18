// Musical time. All composition happens in ticks; only the tempo map turns ticks into seconds.

/** Ticks per quarter note. */
export const PPQ = 960;

export interface TempoPoint {
  /** Tick at which this tempo starts. */
  tick: number;
  /** Beats (quarter notes) per minute from this tick on. */
  bpm: number;
}

/** A tempo map of constant-tempo segments. Ramps can be added later as more segment kinds. */
export class TempoMap {
  private readonly points: { tick: number; bpm: number; seconds: number }[];

  constructor(points: TempoPoint[]) {
    if (points.length === 0) throw new Error('A tempo map needs at least one point');
    const sorted = [...points].sort((a, b) => a.tick - b.tick);
    if (sorted[0]!.tick !== 0) throw new Error('A tempo map must start at tick 0');
    let seconds = 0;
    this.points = sorted.map((p, i) => {
      if (!(p.bpm > 0)) throw new Error(`Invalid tempo ${p.bpm} at tick ${p.tick}`);
      if (i > 0) {
        const prev = sorted[i - 1]!;
        seconds += ticksAtTempo(p.tick - prev.tick, prev.bpm);
      }
      return { tick: p.tick, bpm: p.bpm, seconds };
    });
  }

  static constant(bpm: number): TempoMap {
    return new TempoMap([{ tick: 0, bpm }]);
  }

  /**
   * This map up to `from`, then a glide to `toBpm` over `ticks`, a step per beat (small enough to hear as a smooth
   * change), and `toBpm` from then on. Whatever this map said after `from` is replaced.
   */
  withGlide(from: number, ticks: number, toBpm: number): TempoMap {
    const kept = this.points.filter((p) => p.tick < from).map(({ tick, bpm }) => ({ tick, bpm }));
    const startBpm = this.bpmAt(from);
    const beats = Math.max(1, Math.round(ticks / PPQ));
    const glide = Array.from({ length: beats }, (_, i) => ({ tick: from + i * PPQ, bpm: startBpm + ((toBpm - startBpm) * (i + 0.5)) / beats }));
    return new TempoMap([...kept, ...glide, { tick: from + beats * PPQ, bpm: toBpm }]);
  }

  /** Tempo in force at a tick. */
  bpmAt(tick: number): number {
    return this.segmentAtTick(tick).bpm;
  }

  /** Seconds from tick 0 to the given tick. */
  ticksToSeconds(tick: number): number {
    const seg = this.segmentAtTick(tick);
    return seg.seconds + ticksAtTempo(tick - seg.tick, seg.bpm);
  }

  /** The tick reached after the given number of seconds from tick 0. */
  secondsToTicks(seconds: number): number {
    let seg = this.points[0]!;
    for (const p of this.points) {
      if (p.seconds <= seconds) seg = p;
      else break;
    }
    return seg.tick + ((seconds - seg.seconds) * seg.bpm * PPQ) / 60;
  }

  private segmentAtTick(tick: number) {
    let seg = this.points[0]!;
    for (const p of this.points) {
      if (p.tick <= tick) seg = p;
      else break;
    }
    return seg;
  }
}

function ticksAtTempo(ticks: number, bpm: number): number {
  return (ticks * 60) / (bpm * PPQ);
}

/** Ticks in one bar of the given meter, e.g. [4, 4]. */
export function ticksPerBar(meter: readonly [number, number]): number {
  const [beats, unit] = meter;
  return (beats * PPQ * 4) / unit;
}

/** Bar, beat and tick (bar and beat counted from 1) for display. */
export function toBarBeat(tick: number, meter: readonly [number, number] = [4, 4]) {
  const perBar = ticksPerBar(meter);
  const perBeat = (PPQ * 4) / meter[1];
  const bar = Math.floor(tick / perBar);
  const inBar = tick - bar * perBar;
  const beat = Math.floor(inBar / perBeat);
  return { bar: bar + 1, beat: beat + 1, tick: inBar - beat * perBeat };
}
