// The dial as a search (step 27): where the love-it dial rises the music remembers where it is (how dark or bright, how
// calm or intense); where it falls it moves away; and from the best place found it tries a little further each way, so
// over minutes it climbs towards what the listener likes, within the style. Nothing is tried while the dial is left alone.

export interface At {
  /** Dark to bright, calm to intense, 0–1. */
  x: number;
  y: number;
}
/** The least and most it tries in one go: heard as the same music, a little this way or that. */
export const LEAST_STEP = 0.06;
export const MOST_STEP = 0.2;
const EDGE = 0.05;
const clamp = (v: number) => Math.max(EDGE, Math.min(1 - EDGE, v));

export class DialSearch {
  /** The best place so far, and how well it was liked (the dial over its rest, −1 to 1; null until it has been judged). */
  home: At;
  private liked: number | null = null;
  /** What is being tried; null at home. */
  private trial: At | null = null;
  private step = 0.12;
  /** Which way the last good move went, to go on that way. */
  private way: At | null = null;

  constructor(
    start: At,
    private readonly random: () => number = Math.random,
  ) {
    this.home = { ...start };
  }

  /** Where it is now. */
  get at(): At {
    return this.trial ?? this.home;
  }

  /** The listener has steered by hand: that is home now, to be judged afresh. */
  taken(at: At): void {
    this.home = { x: clamp(at.x), y: clamp(at.y) };
    this.trial = null;
    this.liked = null;
    this.way = null;
  }

  /**
   * A stretch has been heard and judged: `felt` is the dial over its rest (−1 to 1), or null if it was left alone. Where
   * to go next, or null to stay.
   */
  judge(felt: number | null): At | null {
    if (felt === null) return null;
    if (!this.trial) {
      // Home, judged (again: what was liked an hour ago may not be now).
      this.liked = this.liked === null ? felt : 0.5 * this.liked + 0.5 * felt;
      // Loved: nothing needs to change.
      if (felt > 0.6) return null;
      return this.tryFrom(felt < -0.2 ? MOST_STEP : this.step);
    }
    const before = this.liked ?? 0;
    if (felt > before + 0.03) {
      // Better: home from now on, and further the same way.
      this.way = { x: this.trial.x - this.home.x, y: this.trial.y - this.home.y };
      this.home = this.trial;
      this.liked = felt;
      this.trial = null;
      this.step = Math.min(MOST_STEP, this.step * 1.15);
      return felt > 0.6 ? null : this.tryFrom(this.step);
    }
    // No better: back home, and try less far another time.
    this.trial = null;
    this.way = null;
    this.step = Math.max(LEAST_STEP, this.step * 0.85);
    return this.home;
  }

  private tryFrom(step: number): At {
    const turn = (this.random() - 0.5) * 1.2;
    const angle = this.way && Math.hypot(this.way.x, this.way.y) > 0.01 ? Math.atan2(this.way.y, this.way.x) + turn : 2 * Math.PI * this.random();
    this.trial = { x: clamp(this.home.x + step * Math.cos(angle)), y: clamp(this.home.y + step * Math.sin(angle)) };
    // (Against an edge it would hardly move: the other way, then.)
    if (Math.hypot(this.trial.x - this.home.x, this.trial.y - this.home.y) < 0.5 * step) this.trial = { x: clamp(this.home.x - step * Math.cos(angle)), y: clamp(this.home.y - step * Math.sin(angle)) };
    return this.trial;
  }
}
