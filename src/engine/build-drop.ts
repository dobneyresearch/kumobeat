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
/** A held build reaches full intensity after this many bars, then holds there. */
export const BUILD_BARS = 4;
/** A tapped build is shorter: all four stages in this many bars. */
export const TAP_BARS = 2;

/** Where a drop may land: the next bar line, or (snappier) the next beat, which then becomes the new bar line. */
export type DropOn = 'bar' | 'beat';

/**
 * The tick the drop lands on: the next bar line (or beat) after everything already scheduled, so it can still be
 * composed, and far enough ahead to fit the gap.
 */
export function dropTick(scheduledThrough: number, gapTicks = BEAT / 2, on: DropOn = 'bar'): number {
  const unit = on === 'bar' ? BAR : BEAT;
  let tick = Math.ceil(scheduledThrough / unit) * unit;
  if (tick - gapTicks < scheduledThrough) tick += unit;
  return tick;
}

/** Build progress 0–1 at a tick, from where the build began, for a build of the given length. */
export function buildProgress(tick: number, buildStart: number, bars = BUILD_BARS): number {
  return Math.max(0, Math.min(1, (tick - buildStart) / (bars * BAR)));
}

/**
 * Where a build begins after a press: the next bar line not yet handed to the audio clock, so whenever the button
 * is pressed the build starts where a musician would start it. The user needn't time anything.
 */
export function buildStartTick(scheduledThrough: number, unit = BAR): number {
  return Math.ceil(scheduledThrough / unit) * unit;
}

/** A tap (released before the build began) asks for a whole build: the drop lands when the build reaches full height. */
export function autoDropTick(buildStart: number, bars = TAP_BARS): number {
  return buildStart + bars * BAR;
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
export function buildStep(stepTick: number, buildStart: number, bars = BUILD_BARS): BuildHit[] {
  const p = buildProgress(stepTick, buildStart, bars);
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
