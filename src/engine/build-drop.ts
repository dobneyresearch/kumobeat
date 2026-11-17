// Build and drop: the timing logic, kept pure so it can be tested. Hold to build, release to drop.
//
//  groove ──hold──▶ build, from the next beat: layers leave one at a time while a roll speeds up and the filter and
//                   riser rise
//         ──release──▶ the drop lands on the next downbeat that hasn't been handed to the audio clock yet,
//                     with a short silence (the gap) just before it.

import { PPQ } from '../core/time.ts';

export const BEAT = PPQ;
export const BAR = 4 * PPQ;
export const SIXTEENTH = PPQ / 4;
/** A build reaches full intensity after this many bars, then holds there. */
export const BUILD_BARS = 4;

/**
 * The tick the drop lands on: the next bar start strictly after everything already scheduled, so it can still be
 * composed, and far enough ahead to fit the gap.
 */
export function dropTick(scheduledThrough: number, gapTicks = BEAT / 2): number {
  let tick = Math.ceil(scheduledThrough / BAR) * BAR;
  if (tick - gapTicks < scheduledThrough) tick += BAR;
  return tick;
}

/** Build progress 0–1 at a tick, from where the build began. */
export function buildProgress(tick: number, buildStart: number): number {
  return Math.max(0, Math.min(1, (tick - buildStart) / (BUILD_BARS * BAR)));
}

/** Where a build begins after a press: the next beat not yet handed to the audio clock. */
export function buildStartTick(scheduledThrough: number): number {
  return Math.ceil(scheduledThrough / BEAT) * BEAT;
}

/** Groove parts that carry on through a build, one layer leaving each bar: the build thins out, it doesn't cut. */
export function buildKeeps(progress: number): ReadonlySet<string> {
  if (progress < 0.25) return new Set(['kick', 'hat', 'shaker', 'bass', 'keys', 'conga']);
  if (progress < 0.5) return new Set(['kick', 'hat', 'keys']);
  return new Set(['keys']);
}

export interface BuildHit {
  /** Tick of the hit (may fall between 16ths for 32nd-note rolls). */
  tick: number;
  part: 'clap';
  velocity: number;
}

/**
 * The roll on one 16th step: a clap that doubles in speed each quarter of the build (quarters, 8ths, 16ths, 32nds)
 * and grows louder. It replaces the groove's own clap.
 */
export function buildStep(stepTick: number, buildStart: number): BuildHit[] {
  const p = buildProgress(stepTick, buildStart);
  const hits: BuildHit[] = [];
  const inBeat = stepTick % BEAT;
  const velocity = 0.35 + 0.65 * p;
  if (p < 0.25) {
    if (inBeat === 0) hits.push({ tick: stepTick, part: 'clap', velocity });
  } else if (p < 0.5) {
    if (stepTick % (BEAT / 2) === 0) hits.push({ tick: stepTick, part: 'clap', velocity });
  } else if (p < 0.75) {
    hits.push({ tick: stepTick, part: 'clap', velocity });
  } else {
    hits.push({ tick: stepTick, part: 'clap', velocity }, { tick: stepTick + SIXTEENTH / 2, part: 'clap', velocity: velocity * 0.85 });
  }
  return hits;
}

export type Phase = 'groove' | 'build' | 'gap' | 'drop';

/** Which phase a tick belongs to, given when the build began and where the drop lands (if released). */
export function phaseAt(tick: number, buildStart: number | null, drop: number | null, gapTicks = BEAT / 2): Phase {
  if (drop !== null && tick >= drop) return 'drop';
  if (drop !== null && tick >= drop - gapTicks) return 'gap';
  if (buildStart !== null && tick >= buildStart) return 'build';
  return 'groove';
}
