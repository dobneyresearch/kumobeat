// Rendering ahead, for phones and tablets (30 Nov): the music made a few seconds ahead in chunks offline and played as finished audio.
// Forced on here with ?ahead=1. Run: npm run check:ahead.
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
interface Ahead { chunks: number; renderMs: number; renderMaxMs: number; spareMinMs: number; late: number; skipped: number; failed: number; dropped: number; errors: string[] }
interface Toy {
  state: () => { playing: boolean; seed: number; familyId: string };
  player: () => (LivePlayer & { rendering: boolean }) | null;
  tracks: () => { list: unknown[] };
}
async function run(): Promise<void> {
  localStorage.clear();
  const frame = document.createElement('iframe');
  frame.style.cssText = 'width:1100px;height:900px';
  frame.src = '/index.html?ahead=1&quality=lite&style=euro-pop&tracksec=24';
  document.body.append(frame);
  await new Promise((r) => frame.addEventListener('load', r, { once: true }));
  const win = frame.contentWindow as Window & typeof globalThis;
  const errors: string[] = [];
  win.addEventListener('error', (e) => errors.push(e.message));
  win.addEventListener('unhandledrejection', (e) => errors.push(String((e.reason as Error)?.stack ?? e.reason)));
  const toyOf = () => (win as unknown as { kumobeat?: Toy & { perf: () => { ahead: Ahead | null; lateNotes: number } } }).kumobeat;
  await until(toyOf);
  const toy = toyOf()!;
  const doc = win.document;
  const $ = <T extends HTMLElement>(s: string) => doc.querySelector<T>(s)!;
  const ctxOf = () => (toy.player() as unknown as { ctx: AudioContext }).ctx;
  const t0 = performance.now();
  $('#play').click();
  await until(() => toy.state().playing && toy.player());
  check('rendering ahead, when asked for', toy.player()!.rendering, toy.player()!.rendering);
  // The level of what is heard, every 50 ms, from the player's output.
  const analyser = ctxOf().createAnalyser();
  analyser.fftSize = 1024;
  (toy.player() as unknown as { out: GainNode }).out.connect(analyser);
  const levels: { at: number; rms: number; run: number }[] = [];
  const buf = new Float32Array(analyser.fftSize);
  const sample = setInterval(() => {
    analyser.getFloatTimeDomainData(buf);
    levels.push({ at: ctxOf().currentTime, rms: Math.sqrt(buf.reduce((a, v) => a + v * v, 0) / buf.length), run: (toy.player() as unknown as { runs: unknown[] }).runs.length });
  }, 50);
  const first = await until(() => levels.some((l) => l.rms > 0.005), 15000);
  check('it is heard, a few seconds after Play', first, `${((performance.now() - t0) / 1000).toFixed(1)} s`);
  // Through a change of track.
  await until(() => toy.tracks().list.length >= 2, 90000);
  await sleep(12000);
  clearInterval(sample);
  const a = toy.perf().ahead;
  check('no chunk failed to render (a failed one is silent), no note left out', !!a && !a.failed && !a.dropped, a?.errors.join(' || '));
  check('chunks rendered in time: none late or skipped', !!a && a.chunks > 8 && a.late === 0 && a.skipped === 0 && a.spareMinMs > 200, JSON.stringify(a));
  // Within a track the sound is continuous: no window of silence between the first sound and the change (album tracks may breathe at
  // the change itself).
  const startAt = levels.find((l) => l.rms > 0.005)!.at;
  const steady = levels.filter((l) => l.at > startAt + 1 && l.at < startAt + 16);
  const holes = steady.filter((l) => l.rms < 0.0005).length;
  check('within a track, no gap', steady.length > 100 && holes === 0, `${holes} silent windows of ${steady.length}`);
  check('the track list moved on', toy.tracks().list.length >= 2, toy.tracks().list.length);
  // Pause: the audio stands still, and comes back.
  const btn = $<HTMLButtonElement>('#hold');
  btn.click();
  await until(() => ctxOf().state === 'suspended', 3000);
  await sleep(2500);
  btn.click();
  await until(() => ctxOf().state === 'running', 3000);
  await sleep(2500);
  analyser.getFloatTimeDomainData(buf);
  const back = Math.sqrt(buf.reduce((x, v) => x + v * v, 0) / buf.length);
  const a2 = toy.perf().ahead!;
  check('paused and back: heard, nothing late', back > 0.001 && a2.late === 0, `level ${back.toFixed(4)}, ${JSON.stringify(a2)}`);
  // Stop: silent at once, and stays so (what was rendered ahead isn't played on).
  $('#play').click();
  await until(() => !toy.state().playing, 3000);
  await sleep(1500);
  analyser.getFloatTimeDomainData(buf);
  const after = Math.sqrt(buf.reduce((x, v) => x + v * v, 0) / buf.length);
  check('stopped: silent', after < 0.0005, after.toFixed(5));
  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
}
const port = new URLSearchParams(location.search).get('report');
void run()
  .catch((e) => check('ran', false, (e as Error).stack ?? e))
  .then(() => fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' }));
