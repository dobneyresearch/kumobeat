// A piece rendered from start to finish off the clock (step 15): the mix, and its groups apart for stems, both from the
// one pass, so the same instruments play both.

import { PPQ, type TempoMap } from '../core/time.ts';
import { offlineSession, playWritten, warmthTone, writeOut, writtenTempo, type Piece, type Steering, type WrittenBar } from '../engine/live.ts';
import { GROUPS, type Group, type Trims } from '../sound/session.ts';
import type { Stereo } from './stems.ts';

export const RATE = 48000;
const BAR = 4 * PPQ;
/** Silence rendered before bar 1 (nothing sounds in it), and how long the end may ring. */
const LEAD = 0.1;
const TAIL = 5;
/** What the desk delays everything by (two compressors' look-ahead and the tape's delay), taken off so bar 1 is bar 1. */
const LATENCY = 0.016;

export interface Rendered {
  mix: Stereo;
  stems: Record<Group, Stereo> | null;
  bars: WrittenBar[];
  tempo: TempoMap;
  seconds: number;
}

export interface RenderOptions {
  piece: Piece;
  steering: Steering;
  trims: Trims;
  tempoScale: number;
  stems: boolean;
  /** At least this long, in whole times round. */
  seconds: number;
  /** Only these of its bars (from, to), as if it began there. */
  part?: (bars: readonly WrittenBar[]) => [number, number];
  /** 0–1 as it goes. */
  progress?: (done: number) => void;
  breathe?: () => Promise<void>;
}

export async function renderPiece(o: RenderOptions): Promise<Rendered> {
  const { bars: all, seg } = writeOut(o.piece, o.steering, o.seconds);
  const [from0, to0] = o.part?.(all) ?? [0, all.length];
  const bars = o.part ? all.slice(from0, to0).map((b) => ({ ...b, events: b.events.map((e) => ({ ...e, tick: e.tick - from0 * BAR })) })) : all;
  const tempo = writtenTempo(bars, o.tempoScale);
  const length = LEAD + tempo.ticksToSeconds(bars.length * BAR) + TAIL;
  const channels = o.stems ? 2 + 2 * GROUPS.length : 2;
  const ctx = new OfflineAudioContext(channels, Math.ceil(length * RATE), RATE);
  const merge = ctx.createChannelMerger(channels);
  merge.connect(ctx.destination);
  ctx.destination.channelInterpretation = 'discrete';
  const timeOf = (tick: number) => LEAD + tempo.ticksToSeconds(tick);
  // Each output in its place, through the bus's warmth (a run's own low-pass, as it plays live).
  const out = (n: number): AudioNode => {
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 20000;
    tone.Q.value = 0.5;
    tone.channelCount = 2;
    tone.channelCountMode = 'explicit';
    bars.forEach((b, i) => tone.frequency.setTargetAtTime(warmthTone(b.composition.intent.at(b.pieceBar * BAR, 'warmth')), i ? timeOf(i * BAR) : 0, i ? 0.8 : 0.001));
    const split = ctx.createChannelSplitter(2);
    tone.connect(split);
    split.connect(merge, 0, 2 * n);
    split.connect(merge, 1, 2 * n + 1);
    return tone;
  };
  const mixOut = out(0);
  const stemOut = o.stems ? (Object.fromEntries(GROUPS.map((g, i) => [g, out(i + 1)])) as Record<Group, AudioNode>) : undefined;
  const { session, style, guest } = await offlineSession(ctx, mixOut, o.piece, o.steering, bars[0]!.composition, stemOut);
  session.setTrims(o.trims, 0);
  guest?.session.setTrims(o.trims, 0);
  for (const [n, bar] of bars.entries()) {
    playWritten(seg, session, style, bar, n, timeOf, (t) => tempo.bpmAt(t), LEAD, guest);
    if (n % 4 === 3) await o.breathe?.();
  }
  const watch = setInterval(() => o.progress?.(Math.min(1, ctx.currentTime / length)), 250);
  let buffer: AudioBuffer;
  try {
    buffer = await ctx.startRendering();
  } finally {
    clearInterval(watch);
    session.dispose();
    guest?.session.dispose();
  }
  const from = Math.round((LEAD + LATENCY) * RATE);
  // To where it has rung out (70 dB under full scale), and never cut while it sounds.
  const [l, r] = [buffer.getChannelData(0), buffer.getChannelData(1)];
  const last = Math.round((LEAD + tempo.ticksToSeconds(bars.length * BAR)) * RATE);
  let end = buffer.length;
  while (end > last && Math.abs(l[end - 1]!) < 3e-4 && Math.abs(r[end - 1]!) < 3e-4) end--;
  end = Math.min(buffer.length, end + Math.round(0.05 * RATE));
  const fade = Math.min(Math.round(0.3 * RATE), end - from);
  const cut = (c: number): Float32Array => {
    const x = buffer.getChannelData(c).slice(from, end);
    for (let i = 0; i < fade; i++) x[x.length - 1 - i]! *= i / fade;
    return x;
  };
  return {
    mix: [cut(0), cut(1)],
    stems: o.stems ? (Object.fromEntries(GROUPS.map((g, i) => [g, [cut(2 * i + 2), cut(2 * i + 3)]])) as Record<Group, Stereo>) : null,
    bars,
    tempo,
    seconds: (end - from) / RATE,
  };
}
