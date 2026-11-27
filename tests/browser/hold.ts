// Pause, by the timer (25 Nov): the music stands still and carries on from the same place, its track's time with it, in the
// middle of a blend too; Stop and a kept piece work while paused. Run: npm run check:hold.
import type { LivePlayer } from '../../src/engine/live.ts';

export {};
const results: { name: string; ok: boolean; detail: string }[] = [];
const check = (name: string, ok: unknown, detail: unknown = '') => results.push({ name, ok: !!ok, detail: String(detail) });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until(fn: () => unknown, ms = 15000): Promise<boolean> {
  const start = performance.now();
  while (performance.now() - start < ms) {
    if (fn()) return true;
    await sleep(30);
  }
  return false;
}
interface Toy {
  state: () => { playing: boolean; seed: number; familyId: string };
  player: () => LivePlayer | null;
  tracks: () => { list: unknown[] };
}
async function open(query: string) {
  const frame = document.createElement('iframe');
  frame.style.cssText = 'width:1100px;height:900px';
  frame.src = `/index.html${query}`;
  document.body.append(frame);
  await new Promise((r) => frame.addEventListener('load', r, { once: true }));
  const win = frame.contentWindow as Window & typeof globalThis;
  const errors: string[] = [];
  win.addEventListener('error', (e) => errors.push(e.message));
  win.addEventListener('unhandledrejection', (e) => errors.push(String((e.reason as Error)?.stack ?? e.reason)));
  const toyOf = () => (win as unknown as { kumobeat?: Toy }).kumobeat;
  await until(toyOf);
  const doc = win.document;
  return { win, doc, toy: toyOf()!, errors, $: <T extends HTMLElement>(s: string) => doc.querySelector<T>(s)!, close: () => frame.remove() };
}
async function run(): Promise<void> {
  localStorage.clear();
  const p = await open('?style=euro-house&tracksec=30');
  const ctxOf = () => (p.toy.player() as unknown as { ctx: AudioContext }).ctx;
  const btn = p.$<HTMLButtonElement>('#hold');
  check('no pause before playing', btn.hidden);
  p.$('#play').click();
  await until(() => p.toy.state().playing && p.toy.player()!.position());
  await sleep(4000);
  check('there once playing, beside the timer', !btn.hidden && btn.title.startsWith('Pause') && btn.getBoundingClientRect().left > p.$('#countdown').getBoundingClientRect().right - 2, `${Math.round(btn.getBoundingClientRect().left)} after ${Math.round(p.$('#countdown').getBoundingClientRect().right)}`);
  const seed = p.toy.state().seed;
  btn.click();
  await until(() => ctxOf().state === 'suspended', 2000);
  // (Read once the timer has been drawn since the pause: before, it could still show the second just gone.)
  await sleep(400);
  const tick = p.toy.player()!.position()!.tick;
  const left = p.$('#countdown .now-left').textContent;
  await sleep(9000);
  check('paused, the music and the timer stand still', ctxOf().state === 'suspended' && p.toy.player()!.position()!.tick === tick && p.$('#countdown .now-left').textContent === left && btn.title.startsWith('Carry on'), `tick ${tick} → ${p.toy.player()!.position()!.tick}, ${left} → ${p.$('#countdown .now-left').textContent}`);
  const analyser = ctxOf().createAnalyser();
  (p.toy.player() as unknown as { out: GainNode }).out.connect(analyser);
  btn.click();
  await until(() => ctxOf().state === 'running', 2000);
  await sleep(1500);
  const buf = new Float32Array(analyser.fftSize);
  analyser.getFloatTimeDomainData(buf);
  const rms = Math.sqrt(buf.reduce((a, v) => a + v * v, 0) / buf.length);
  const on = p.toy.player()!.position()!.tick;
  check('it carries on from the same place, the same piece, heard', on > tick && on - tick < 6 * 960 && p.toy.state().seed === seed && rms > 0.001, `${((on - tick) / 960).toFixed(1)} beats on, level ${rms.toFixed(3)}`);
  const perf = (p.win as unknown as { kumobeat: { perf: () => { lateNotes: number } } }).kumobeat.perf();
  check('no notes late for it', perf.lateNotes === 0, perf.lateNotes);

  // In the middle of a blend: the old track is heard out.
  await until(() => p.toy.tracks().list.length >= 2, 90000);
  await until(() => (p.toy.player() as unknown as { runs: unknown[] }).runs.length === 2, 30000);
  await sleep(1500);
  btn.click();
  await until(() => ctxOf().state === 'suspended', 2000);
  const runs = () => (p.toy.player() as unknown as { runs: unknown[] }).runs.length;
  const before = runs();
  await sleep(26000);
  const during = runs();
  btn.click();
  await until(() => ctxOf().state === 'running', 2000);
  check('a pause in a blend doesn’t end the old track early', before === 2 && during === 2 && (await until(() => runs() === 1, 40000)), `${before} tracks, ${during} after 26 s paused`);
  check('the next track waits too', p.toy.tracks().list.length === 2, p.toy.tracks().list.length);

  // Stopped while paused, then played again.
  btn.click();
  await until(() => ctxOf().state === 'suspended', 2000);
  p.$('#play').click();
  check('Stop while paused stops', await until(() => !p.toy.state().playing, 4000) && btn.hidden);
  await sleep(500);
  p.$('#play').click();
  check('and Play plays', await until(() => p.toy.state().playing && p.toy.player()!.position(), 10000) && btn.title.startsWith('Pause'));
  await sleep(2500);
  analyser.getFloatTimeDomainData(buf);
  check('heard', Math.sqrt(buf.reduce((a, v) => a + v * v, 0) / buf.length) > 0.001);
  btn.click();
  await until(() => ctxOf().state === 'suspended', 2000);
  const n = p.toy.tracks().list.length;
  p.$('#next').click();
  check('Change it while paused carries on', await until(() => ctxOf().state === 'running', 4000) && (await until(() => p.toy.tracks().list.length > n, 20000)));
  check('no page errors', !p.errors.length, p.errors.slice(0, 2).join(' | '));
  p.close();
}
const port = new URLSearchParams(location.search).get('report');
void run()
  .catch((e: unknown) => check('completed', false, (e as Error)?.stack ?? e))
  .finally(() => {
    if (port) void fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
  });
