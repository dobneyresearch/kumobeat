// Timing lab: listen to a hi-hat pattern under different scheduler settings, or run the full study.
// Automated use: ?auto=study&report=PORT runs the study muted and posts results; ?auto=soak&seconds=N runs one
// configuration for N seconds.

import type { TimerKind } from '../src/engine/timers.ts';
import { TimingRun, type RunConfig, type RunStats } from './timing-run.ts';

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

let ctx: AudioContext | null = null;
let run: TimingRun | null = null;
let liveTimer: ReturnType<typeof setInterval> | null = null;

async function audio(): Promise<AudioContext> {
  ctx ??= new AudioContext({ latencyHint: 'interactive' });
  if (ctx.state !== 'running') await ctx.resume();
  return ctx;
}

function readConfig(): RunConfig {
  const stall = $<HTMLSelectElement>('#stall').value;
  const [ms, every] = stall.split(',').map(Number);
  return {
    timer: $<HTMLSelectElement>('#timer').value as TimerKind,
    lookahead: Number($<HTMLSelectElement>('#lookahead').value),
    interval: 25,
    stall: stall ? { ms: ms!, every: every! } : null,
    bpm: Math.min(180, Math.max(60, Number($<HTMLInputElement>('#bpm').value) || 124)),
    kick: $<HTMLInputElement>('#kick').checked,
  };
}

const fmt = (n: number, d = 2) => (Number.isFinite(n) ? n.toFixed(d) : '–');
const timerLabel: Record<TimerKind, string> = { main: 'Page timer', worker: 'Worker', worklet: 'Audio clock' };
const stallLabel = (c: RunConfig) => (c.stall ? `${c.stall.ms} ms / ${c.stall.every} s` : 'none');

const COLUMNS = ['Wake-up', 'Lookahead', 'Stalls', 'Hats', 'Missed', 'Late', 'Min margin ms', 'Wake p99 ms', 'Wake max ms', 'Offset mean ms', 'Offset sd ms', 'Offset max ms'];

function row(s: RunStats): string {
  const cells = [
    timerLabel[s.config.timer],
    `${s.config.lookahead * 1000} ms`,
    stallLabel(s.config),
    String(s.hatsHeard),
    String(s.hatsMissed),
    String(s.late),
    fmt(s.margin.min * 1000, 1),
    fmt(s.wake.p99, 1),
    fmt(s.wake.max, 1),
    fmt(s.onsetOffset.mean, 3),
    fmt(s.onsetOffset.sd, 3),
    fmt(s.onsetOffset.max, 3),
  ];
  const bad = new Set<number>();
  if (s.hatsMissed > 0) bad.add(4);
  if (s.late > 0) bad.add(5);
  if (s.onsetOffset.max > 1) bad.add(11);
  return `<tr>${cells.map((c, i) => `<td${bad.has(i) ? ' class="bad"' : ''}>${c}</td>`).join('')}</tr>`;
}

function table(el: HTMLElement, stats: RunStats[]): void {
  el.innerHTML = `<thead><tr>${COLUMNS.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${stats.map(row).join('')}</tbody>`;
}

async function toggle(): Promise<void> {
  const button = $<HTMLButtonElement>('#play');
  if (run) {
    table($('#live'), [run.stop()]);
    run = null;
    if (liveTimer) clearInterval(liveTimer);
    button.textContent = 'Start';
    button.setAttribute('aria-pressed', 'false');
    return;
  }
  run = new TimingRun(await audio(), readConfig());
  await run.start();
  button.textContent = 'Stop';
  button.setAttribute('aria-pressed', 'true');
  liveTimer = setInterval(() => run && table($('#live'), [run.stats()]), 500);
}

function studyConfigs(): RunConfig[] {
  const configs: RunConfig[] = [];
  for (const timer of ['main', 'worker', 'worklet'] as const) {
    for (const lookahead of [0.05, 0.1, 0.25]) {
      for (const stall of [null, { ms: 50, every: 1 }, { ms: 150, every: 2 }, { ms: 300, every: 3 }]) {
        configs.push({ timer, lookahead, interval: 25, stall, bpm: 124, kick: false });
      }
    }
  }
  return configs;
}

async function measure(config: RunConfig, seconds: number, muted: boolean): Promise<RunStats> {
  const r = new TimingRun(await audio(), config, muted);
  await r.start();
  await sleep(seconds * 1000);
  const stats = r.stop();
  await sleep(700);
  return stats;
}

async function study(seconds = 5): Promise<RunStats[]> {
  const status = $('#study-status');
  const all: RunStats[] = [];
  const configs = studyConfigs();
  for (const [i, config] of configs.entries()) {
    status.textContent = `Running ${i + 1} of ${configs.length}…`;
    all.push(await measure(config, seconds, true));
    table($('#results'), all);
  }
  status.textContent = `Study finished: ${configs.length} runs of ${seconds} s each.`;
  return all;
}

$<HTMLButtonElement>('#play').addEventListener('click', () => void toggle());
$<HTMLButtonElement>('#study').addEventListener('click', async (e) => {
  const button = e.currentTarget as HTMLButtonElement;
  button.disabled = true;
  if (run) await toggle();
  await study();
  button.disabled = false;
});

// Automated runs.
const params = new URLSearchParams(location.search);
const auto = params.get('auto');
if (auto) {
  void (async () => {
    const port = params.get('report') ?? '8772';
    const results: { name: string; ok: boolean; detail: string }[] = [];
    let data: unknown;
    try {
      if (auto === 'study') {
        const stats = await study(Number(params.get('seconds') ?? 5));
        data = stats;
        const worstOffset = (runs: RunStats[]) => Math.max(...runs.map((s) => s.onsetOffset.max));
        for (const timer of ['main', 'worker'] as const) {
          const calm = stats.filter((s) => s.config.timer === timer && !s.config.stall);
          results.push({
            name: `${timerLabel[timer]}: without stalls, every hat lands within 1 ms`,
            ok: calm.every((s) => s.hatsMissed === 0 && s.onsetOffset.max < 1),
            detail: `worst ${fmt(worstOffset(calm), 3)} ms over ${calm.length} runs`,
          });
          // A stall is absorbed when the lookahead exceeds it plus a timer interval.
          const covered = stats.filter(
            (s) => s.config.timer === timer && s.config.stall && s.config.lookahead * 1000 >= s.config.stall.ms + 2 * s.config.interval,
          );
          results.push({
            name: `${timerLabel[timer]}: stalls shorter than the lookahead are absorbed`,
            ok: covered.every((s) => s.hatsMissed === 0 && s.onsetOffset.max < 1),
            detail: `worst ${fmt(worstOffset(covered), 3)} ms over ${covered.length} runs`,
          });
        }
        const clock = stats.filter((s) => s.config.timer === 'worklet');
        results.push({
          name: 'Audio-thread clock measured (information only)',
          ok: true,
          detail: `wake p99 ${fmt(Math.max(...clock.map((s) => s.wake.p99)), 1)} ms; worst offset ${fmt(worstOffset(clock), 2)} ms`,
        });
      } else if (auto === 'soak') {
        const seconds = Number(params.get('seconds') ?? 600);
        const config: RunConfig = {
          timer: (params.get('timer') as TimerKind) ?? 'worker',
          lookahead: Number(params.get('lookahead') ?? 0.25),
          interval: 25,
          stall: null,
          bpm: 124,
          kick: true,
        };
        const s = await measure(config, seconds, true);
        data = s;
        results.push({
          name: `Soak ${seconds} s (${timerLabel[config.timer]}, ${config.lookahead * 1000} ms)`,
          ok: s.hatsMissed === 0 && s.onsetOffset.max < 1,
          detail: `${s.hatsHeard} hats, missed ${s.hatsMissed}, offset max ${fmt(s.onsetOffset.max, 3)} ms, wake max ${fmt(s.wake.max, 1)} ms`,
        });
      }
    } catch (e) {
      results.push({ name: 'run completed', ok: false, detail: String(e) });
    }
    await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify({ results, data }), mode: 'no-cors' });
  })();
}
