// The performance meter (23 Nov: Kumobeat online was too demanding for phones, tablets and old laptops). It measures
// where the time goes on the device it runs on, so the cheap fixes and the Lite setting go where they are needed:
// - the audio clock against the wall clock (when the audio thread can't keep up, its clock falls behind: dropouts);
// - notes handed to the audio late (scheduled for a time already past: the main thread was busy too long);
// - stalls on the main thread (a timer that should fire every 100 ms, late by more than 50);
// - how long composing a chapter and building a guitar note take.
// Always counting (it costs next to nothing); shown with ?perf in the address.

import { aheadStats } from './ahead.ts';
import { trouble } from '../sound/instruments/loading.ts';

interface Timing {
  n: number;
  total: number;
  max: number;
}
const timing = (): Timing => ({ n: 0, total: 0, max: 0 });

export const perf = {
  since: 0,
  /** Where starting a piece has got to (said if it takes too long). */
  step: '',
  /** Notes handed to the audio, and how many were already late (and the worst, in ms). */
  notes: 0,
  late: 0,
  lateWorst: 0,
  /** Main-thread stalls over 50 ms, and the worst. */
  stalls: 0,
  stallWorst: 0,
  /** The audio clock's lag behind the wall clock while playing (ms, summed over windows where it fell behind). */
  audioBehind: 0,
  audioChecks: 0,
  audioSlowWindows: 0,
  /** Each of the last seconds' lag, ms (0 when it kept up), newest last: slow.ts judges the device by them. */
  lags: [] as number[],
  compose: timing(),
  guitar: timing(),
  session: timing(),
  /** Drawing the page: the road, the map, the dials and meters (each frame of each loop). */
  draw: timing(),
  /** When the audio last fell behind (performance.now, ms): the page draws less for a while after. */
  audioSlowAt: -Infinity,
};

/** Time a piece of work under a heading. */
export function timed<T>(what: 'compose' | 'guitar' | 'session' | 'draw', fn: () => T): T {
  const t0 = performance.now();
  try {
    return fn();
  } finally {
    const ms = performance.now() - t0;
    const t = perf[what];
    t.n++;
    t.total += ms;
    t.max = Math.max(t.max, ms);
  }
}

/** A note handed to the audio for `time`, when the audio clock reads `now` (seconds). */
export function notePlayed(time: number, now: number): void {
  perf.notes++;
  if (time < now) {
    perf.late++;
    perf.lateWorst = Math.max(perf.lateWorst, 1000 * (now - time));
  }
}

let watching = false;
/** Start the stall watch, and the audio clock watch on a context. */
export function watch(ctx: BaseAudioContext): void {
  if (watching) return;
  watching = true;
  perf.since = performance.now();
  let last = performance.now();
  setInterval(() => {
    const now = performance.now();
    const late = now - last - 100;
    if (late > 50) {
      perf.stalls++;
      perf.stallWorst = Math.max(perf.stallWorst, late);
    }
    last = now;
  }, 100);
  // Every second: did the audio clock advance as far as the wall clock? (Only while it runs.)
  let wall = performance.now();
  let audio = ctx.currentTime;
  setInterval(() => {
    const w = performance.now();
    const a = ctx.currentTime;
    if ((ctx as AudioContext).state === 'running' && a > audio) {
      perf.audioChecks++;
      const behind = (w - wall) - 1000 * (a - audio);
      perf.lags.push(behind > 30 ? behind : 0);
      if (perf.lags.length > 60) perf.lags.shift();
      // (A little jitter is the timers'; 30 ms in a second is the audio thread falling behind.)
      if (behind > 30) {
        perf.audioSlowWindows++;
        perf.audioBehind += behind;
        perf.audioSlowAt = w;
      }
    }
    wall = w;
    audio = a;
  }, 1000);
}

const mean = (t: Timing) => (t.n ? t.total / t.n : 0);

/** The device and the counts so far, as plain words and as data. */
export function report(ctx: BaseAudioContext | null, lite = false): { lines: string[]; data: Record<string, unknown> } {
  const nav = navigator as Navigator & { deviceMemory?: number };
  const a = ctx as (AudioContext & { outputLatency?: number }) | null;
  const minutes = perf.since ? (performance.now() - perf.since) / 60000 : 0;
  const data = {
    lite,
    device: { cores: nav.hardwareConcurrency, memoryGB: nav.deviceMemory ?? null, agent: nav.userAgent, screen: `${screen.width}x${screen.height}@${devicePixelRatio}` },
    audio: { sampleRate: ctx?.sampleRate, baseLatencyMs: a?.baseLatency ? +(1000 * a.baseLatency).toFixed(1) : null, outputLatencyMs: a?.outputLatency ? +(1000 * a.outputLatency).toFixed(1) : null },
    minutes: +minutes.toFixed(1),
    notes: perf.notes,
    lateNotes: perf.late,
    lateWorstMs: Math.round(perf.lateWorst),
    stalls: perf.stalls,
    stallWorstMs: Math.round(perf.stallWorst),
    audioSlowSeconds: perf.audioSlowWindows,
    audioBehindMs: Math.round(perf.audioBehind),
    composeMs: { n: perf.compose.n, mean: Math.round(mean(perf.compose)), max: Math.round(perf.compose.max) },
    sessionMs: { n: perf.session.n, mean: Math.round(mean(perf.session)), max: Math.round(perf.session.max) },
    guitarNoteMs: { n: perf.guitar.n, mean: +mean(perf.guitar).toFixed(2), max: +perf.guitar.max.toFixed(1) },
    /** Recordings that couldn't be had (loading.ts), and why. */
    recordingsFailed: trouble.length,
    recordingsTrouble: trouble.slice(-3),
    ahead: aheadStats.chunks ? { chunks: aheadStats.chunks, renderMs: Math.round(aheadStats.renderMs / aheadStats.chunks), renderMaxMs: Math.round(aheadStats.renderMax), spareMinMs: Math.round(1000 * aheadStats.spareMin), late: aheadStats.late, skipped: aheadStats.skipped, failed: aheadStats.failed, dropped: aheadStats.dropped, errors: aheadStats.errors } : null,
    drawMs: { n: perf.draw.n, mean: +mean(perf.draw).toFixed(2), max: Math.round(perf.draw.max), perSecond: minutes ? Math.round(perf.draw.total / (minutes * 60)) : 0 },
  };
  const lines = [
    `${lite ? 'Lite' : 'Full'} · ${data.device.cores ?? '?'} cores${data.device.memoryGB ? `, ${data.device.memoryGB} GB` : ''} · audio ${data.audio.sampleRate} Hz, latency ${data.audio.baseLatencyMs ?? '?'}+${data.audio.outputLatencyMs ?? '?'} ms`,
    `Audio fell behind: ${perf.audioSlowWindows} of ${perf.audioChecks} s (${data.audioBehindMs} ms lost)`,
    `Late notes: ${perf.late} of ${perf.notes}${perf.late ? ` (worst ${data.lateWorstMs} ms)` : ''}`,
    `Main thread stalls: ${perf.stalls}${perf.stalls ? ` (worst ${data.stallWorstMs} ms)` : ''}`,
    `Composing a chapter: ${data.composeMs.mean} ms (worst ${data.composeMs.max}, ${data.composeMs.n}×)`,
    `Building the sound: ${data.sessionMs.mean} ms (worst ${data.sessionMs.max}, ${data.sessionMs.n}×)`,
    `A guitar note: ${data.guitarNoteMs.mean} ms (worst ${data.guitarNoteMs.max}, ${data.guitarNoteMs.n}×)`,
    ...(trouble.length ? [`Recordings that wouldn’t decode: ${trouble.length} (${trouble[trouble.length - 1]})`] : []),
    ...(data.ahead ? [`Rendered ahead: ${data.ahead.chunks} chunks of 2 s, ${data.ahead.renderMs} ms each (worst ${data.ahead.renderMaxMs}); closest ${data.ahead.spareMinMs} ms before needed; late ${data.ahead.late}, skipped ${data.ahead.skipped}`] : []),
    `Drawing: ${data.drawMs.mean} ms a frame (worst ${data.drawMs.max}), ${data.drawMs.perSecond} ms in each second`,
  ];
  return { lines, data };
}
