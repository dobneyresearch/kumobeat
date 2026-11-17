// Browser check for step 0.1, run by run-browser-check.sh in headless Firefox.
// It drives the real app in an iframe and renders a click track offline, then posts results to the runner.

import { PPQ, TempoMap } from '../../src/core/time.ts';
import { clickSource } from '../../src/engine/clicktrack.ts';
import { playClick } from '../../src/sound/click.ts';

type Result = { name: string; ok: boolean; detail: string };
const results: Result[] = [];
const check = (name: string, ok: unknown, detail: unknown = '') =>
  results.push({ name, ok: !!ok, detail: String(detail) });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function until(fn: () => boolean, ms = 5000): Promise<boolean> {
  const start = performance.now();
  while (performance.now() - start < ms) {
    if (fn()) return true;
    await sleep(25);
  }
  return false;
}

async function appCheck(): Promise<void> {
  const frame = document.createElement('iframe');
  frame.src = '/index.html';
  frame.style.width = '800px';
  frame.style.height = '600px';
  document.body.append(frame);
  await new Promise((r) => frame.addEventListener('load', r, { once: true }));
  const win = frame.contentWindow as Window;
  const loaded = await until(() => !!win.kumobeat);
  check('app loads and exposes its state', loaded);
  if (!loaded) return;

  const button = win.document.querySelector<HTMLButtonElement>('#play')!;
  check('start button is present', button?.textContent === 'Start', button?.textContent);
  button.click();
  const running = await until(() => win.kumobeat!.state().contextState === 'running', 5000);
  check('audio context runs after pressing Start', running, win.kumobeat!.state().contextState);

  // At 120 BPM, about 2 clicks per second, plus up to 250 ms of lookahead.
  await sleep(2000);
  const s = win.kumobeat!.state();
  check('click track is scheduling', s.running && s.clicksScheduled >= 4 && s.clicksScheduled <= 6, `${s.clicksScheduled} clicks in 2s`);
  check('Start became Stop', button.textContent === 'Stop', button.textContent);

  button.click();
  await sleep(300);
  const after = win.kumobeat!.state().clicksScheduled;
  await sleep(500);
  check('Stop stops scheduling', !win.kumobeat!.state().running && win.kumobeat!.state().clicksScheduled === after);
}

async function offlineCheck(): Promise<void> {
  const sampleRate = 48000;
  const bpm = 120;
  const seconds = 2.2;
  const offline = new OfflineAudioContext(1, Math.round(sampleRate * seconds), sampleRate);
  const tempo = TempoMap.constant(bpm);
  for (const ev of clickSource()(0, 4 * PPQ)) {
    playClick(offline, offline.destination, 0.05 + tempo.ticksToSeconds(ev.tick), ev.accent);
  }
  const buffer = await offline.startRendering();
  const data = buffer.getChannelData(0);

  // Find onsets: first sample above a threshold after a silent gap.
  const onsets: number[] = [];
  let quietSince = -Infinity;
  for (let i = 0; i < data.length; i++) {
    if (Math.abs(data[i]!) > 0.02) {
      if (i - quietSince > sampleRate * 0.1) onsets.push(i / sampleRate);
      quietSince = i;
    }
  }
  const expected = [0.05, 0.55, 1.05, 1.55];
  check('offline render has four clicks', onsets.length === 4, onsets.map((t) => t.toFixed(4)).join(', '));
  const worst = Math.max(...expected.map((t, i) => Math.abs((onsets[i] ?? 99) - t)));
  check('clicks land within 1 ms of their beats', worst < 0.001, `worst ${(worst * 1000).toFixed(3)} ms`);
  let peak = 0;
  for (const v of data) peak = Math.max(peak, Math.abs(v));
  check('click does not clip', peak < 1, `peak ${peak.toFixed(3)}`);
}

async function main(): Promise<void> {
  const errors: string[] = [];
  window.addEventListener('error', (e) => errors.push(e.message));
  window.addEventListener('unhandledrejection', (e) => errors.push(String(e.reason)));
  try {
    await offlineCheck();
    await appCheck();
  } catch (e) {
    check('check ran without throwing', false, e);
  }
  check('no page errors', errors.length === 0, errors.join(' | '));
  const port = new URLSearchParams(location.search).get('report') ?? '8772';
  await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
  document.body.dataset.done = 'true';
}

void main();
