// Composer lab (step 0.5): how fast the stand-in composer runs in a worker, and whether a live engine composing
// two bars ahead ever runs dry, at normal and multiplied workloads.

import { TempoMap, PPQ } from '../src/core/time.ts';
import { Scheduler } from '../src/engine/scheduler.ts';
import { workerTimer } from '../src/engine/timers.ts';
import type { ComposedEvent } from '../src/engine/dummy-composer.ts';
import { summarise, type Summary } from './timing-run.ts';

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const BAR_TICKS = 4 * PPQ;

interface Reply {
  bar: number;
  events: ComposedEvent[];
  ms: number;
}

function makeWorker(): Worker {
  return new Worker(new URL('../src/engine/composer.worker.ts', import.meta.url), { type: 'module' });
}

/** Compose `bars` bars back to back and time each one. */
async function benchmark(bars: number, work: number): Promise<Summary> {
  const worker = makeWorker();
  const times: number[] = [];
  await new Promise<void>((resolve) => {
    worker.onmessage = (e: MessageEvent<Reply>) => {
      times.push(e.data.ms);
      if (e.data.bar + 1 < bars) worker.postMessage({ seed: 7, bar: e.data.bar + 1, work });
      else resolve();
    };
    worker.postMessage({ seed: 7, bar: 0, work });
  });
  worker.terminate();
  return summarise(times);
}

interface LiveResult {
  work: number;
  bars: number;
  /** Bars that were needed before they were composed. */
  dry: number;
  /** Smallest lead, in bars, between a bar arriving and it starting to play. */
  minLeadBars: number;
  composeMs: Summary;
}

/**
 * Live: the scheduler plays from composed bars only. When a bar starts, the worker is asked for the bar
 * `horizon` ahead. A bar the scheduler needs that hasn't arrived counts as running dry.
 */
async function live(seconds: number, bpm: number, work: number, horizon = 2): Promise<LiveResult> {
  const ctx = new AudioContext();
  await ctx.resume();
  const worker = makeWorker();
  const composed = new Map<number, ComposedEvent[]>();
  const arrivedAt = new Map<number, number>();
  const times: number[] = [];
  const dry = new Set<number>();
  let startTime = 0;
  const tempo = TempoMap.constant(bpm);
  const barSeconds = tempo.ticksToSeconds(BAR_TICKS);
  worker.onmessage = (e: MessageEvent<Reply>) => {
    composed.set(e.data.bar, e.data.events);
    arrivedAt.set(e.data.bar, ctx.currentTime);
    times.push(e.data.ms);
  };
  let requested = -1;
  const request = (upTo: number) => {
    while (requested < upTo) {
      requested += 1;
      worker.postMessage({ seed: 7, bar: requested, work });
    }
  };
  // Start with the horizon composed, as the engine would before pressing play.
  request(horizon - 1);
  await new Promise<void>((resolve) => {
    const check = () => (composed.size >= horizon ? resolve() : setTimeout(check, 10));
    check();
  });
  const timer = workerTimer();
  let played = 0;
  const scheduler = new Scheduler<{ tick: number }>({
    now: () => ctx.currentTime,
    tempo,
    lookahead: 0.25,
    interval: 0.025,
    source: (from, to) => {
      const out: { tick: number }[] = [];
      for (let bar = Math.floor(from / BAR_TICKS); bar * BAR_TICKS < to; bar++) {
        request(bar + horizon);
        const events = composed.get(bar);
        if (!events) {
          dry.add(bar);
          continue;
        }
        for (const e of events) if (e.tick >= from && e.tick < to) out.push({ tick: e.tick });
      }
      return out;
    },
    play: () => {
      played += 1;
    },
    setTimer: (fn, ms) => {
      timer.start(fn, ms);
      return timer;
    },
    clearTimer: () => timer.stop(),
  });
  startTime = ctx.currentTime + 0.1;
  scheduler.start(startTime);
  await new Promise((r) => setTimeout(r, seconds * 1000));
  scheduler.stop();
  timer.dispose();
  worker.terminate();
  const bars = Math.floor((ctx.currentTime - startTime) / barSeconds);
  let minLead = Infinity;
  for (let bar = horizon; bar < bars; bar++) {
    const at = arrivedAt.get(bar);
    if (at !== undefined) minLead = Math.min(minLead, (startTime + bar * barSeconds - at) / barSeconds);
  }
  await ctx.close();
  void played;
  return { work, bars, dry: dry.size, minLeadBars: minLead, composeMs: summarise(times) };
}

const fmt = (n: number, d = 2) => (Number.isFinite(n) ? n.toFixed(d) : '–');

async function study(): Promise<{ results: { name: string; ok: boolean; detail: string }[]; data: unknown }> {
  const status = $('#status');
  const rows: string[] = [];
  const show = () => ($('#results').innerHTML = `<thead><tr><th>Test</th><th>Result</th></tr></thead><tbody>${rows.join('')}</tbody>`);
  status.textContent = 'Benchmarking…';
  const bench = await benchmark(500, 1);
  rows.push(`<tr><td>Compose one bar in a worker (500 bars)</td><td>mean ${fmt(bench.mean)} ms, p99 ${fmt(bench.p99)} ms, max ${fmt(bench.max)} ms</td></tr>`);
  show();
  const barMs = (4 * 60 * 1000) / 126;
  const liveRuns: LiveResult[] = [];
  for (const work of [1, 100, 1000]) {
    status.textContent = `Live at 126 BPM, workload ×${work}…`;
    const r = await live(12, 126, work);
    liveRuns.push(r);
    rows.push(`<tr><td>Live, 126 BPM, workload ×${work}</td><td>${r.bars} bars, ran dry ${r.dry} times, composing ${fmt(r.composeMs.mean, 1)} ms per bar (max ${fmt(r.composeMs.max, 1)}), smallest lead ${fmt(r.minLeadBars)} bars</td></tr>`);
    show();
  }
  status.textContent = 'Finished.';
  const headroom = barMs / bench.p99;
  return {
    results: [
      { name: 'Composing a bar takes a small fraction of the bar', ok: bench.p99 < barMs / 20, detail: `p99 ${fmt(bench.p99)} ms of a ${fmt(barMs, 0)} ms bar: about ${Math.round(headroom)}× headroom` },
      { name: 'Live, normal workload: never runs dry', ok: liveRuns[0]!.dry === 0, detail: `${liveRuns[0]!.bars} bars, smallest lead ${fmt(liveRuns[0]!.minLeadBars)} bars` },
      { name: 'Live, 100× workload: never runs dry', ok: liveRuns[1]!.dry === 0, detail: `${fmt(liveRuns[1]!.composeMs.mean, 1)} ms per bar, smallest lead ${fmt(liveRuns[1]!.minLeadBars)} bars` },
      { name: 'Live, 1000× workload measured (information only)', ok: true, detail: `${fmt(liveRuns[2]!.composeMs.mean, 0)} ms per bar, ran dry ${liveRuns[2]!.dry} times, smallest lead ${fmt(liveRuns[2]!.minLeadBars)} bars` },
    ],
    data: { bench, live: liveRuns, barMs },
  };
}

$<HTMLButtonElement>('#run').addEventListener('click', () => void study());
const params = new URLSearchParams(location.search);
const port = params.get('report');
if (params.get('auto') === '1' && port) {
  void study().then(({ results, data }) =>
    fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify({ results, data }), mode: 'no-cors' }),
  );
}
