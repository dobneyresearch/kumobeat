// The listener's ear (25 Nov): a thumb down marks a part down and lets it play; stars on the tracks, the one playing and
// those gone by; a track kept after the event; a track sat through noted. Run: npm run check:listener.
import type { LivePlayer } from '../../src/engine/live.ts';

export {};
const results: { name: string; ok: boolean; detail: string }[] = [];
const check = (name: string, ok: unknown, detail: unknown = '') => results.push({ name, ok: !!ok, detail: String(detail) });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until(fn: () => unknown, ms = 20000): Promise<boolean> {
  const start = performance.now();
  while (performance.now() - start < ms) {
    if (fn()) return true;
    await sleep(50);
  }
  return false;
}
interface Toy {
  state: () => { playing: boolean; familyId: string; seed: number; hint: string };
  player: () => LivePlayer | null;
  tracks: () => { list: { n: number; familyId: string; stars?: number; saved: boolean; kept: boolean }[] };
}
interface Said { kind: string; familyId: string; seed: number; stars?: number; share?: number }
const responses = (): Said[] => JSON.parse(localStorage.getItem('kumobeat.responses') ?? '[]') as Said[];
const rejections = (): { what: string; value: string; style: string }[] => JSON.parse(localStorage.getItem('kumobeat.rejections') ?? '[]') as never;

async function run(): Promise<void> {
  localStorage.clear();
  await new Promise((r) => { const q = indexedDB.deleteDatabase('kumobeat'); q.onsuccess = q.onerror = q.onblocked = r; });
  const frame = document.createElement('iframe');
  frame.style.cssText = 'width:1200px;height:1000px';
  frame.src = '/index.html?style=motown&tracksec=25';
  document.body.append(frame);
  await new Promise((r) => frame.addEventListener('load', r, { once: true }));
  const win = frame.contentWindow as Window & typeof globalThis;
  const errors: string[] = [];
  win.addEventListener('error', (e) => errors.push(e.message));
  win.addEventListener('unhandledrejection', (e) => errors.push(String((e.reason as Error)?.stack ?? e.reason)));
  const toyOf = () => (win as unknown as { kumobeat?: Toy }).kumobeat;
  await until(toyOf);
  const toy = toyOf()!;
  const doc = win.document;
  const $ = <T extends HTMLElement>(s: string) => doc.querySelector<T>(s)!;
  const thumb = (p: string) => $<HTMLButtonElement>(`.strip-down[data-down="${p}"]`);
  check('thumbs wait for the music', ['rhythm', 'bass', 'lead', 'drums'].every((p) => thumb(p).disabled));
  $('#play').click();
  await until(() => toy.state().playing && toy.player()!.position());
  const pos = () => toy.player()!.position()!;

  // A thumb on each part: marked, nothing changed.
  const seg = pos().segment;
  for (const p of ['rhythm', 'bass', 'lead', 'drums']) thumb(p).click();
  await sleep(3000);
  check('a thumb on each part marks it down', rejections().length === 4 && rejections().every((r) => r.style === 'motown') && thumb('bass').getAttribute('aria-pressed') === 'true', JSON.stringify(rejections().map((r) => `${r.what} ${r.value}`)));
  check('and it plays on: the same sound, the same notes', pos().segment.session === seg.session && pos().segment.steering.hook === seg.steering.hook && JSON.stringify(pos().segment.steering.parts ?? {}) === JSON.stringify(seg.steering.parts ?? {}));
  // Something else changed afterwards: what was marked down is still held for this piece.
  const hook = seg.steering.hook;
  const before = await toy.player()!.capture(60);
  const v = $<HTMLInputElement>('#variation');
  v.value = '0.3';
  v.dispatchEvent(new win.Event('input', { bubbles: true }));
  await sleep(4000);
  const after = await toy.player()!.capture(60);
  check('even when something else is changed', after!.frozen.instruments !== null && after!.steering.hook === before!.steering.hook && (hook === undefined || after!.steering.hook === hook), `${before!.steering.hook} → ${after!.steering.hook}`);
  thumb('drums').click();
  check('pressed again, taken back', rejections().length === 3 && thumb('drums').getAttribute('aria-pressed') === 'false');

  // Stars: the one playing; changed; taken back.
  const star = (row: string, k: number) => $<HTMLButtonElement>(`#tracks .track${row} .star:nth-child(${k})`);
  star('.now', 4).click();
  check('stars for the track playing', responses().some((r) => r.kind === 'stars' && r.stars === 4) && toy.tracks().list[0]!.stars === 4 && star('.now', 4).textContent === '★' && star('.now', 5).textContent === '☆');
  star('.now', 2).click();
  check('changed: the last say', toy.tracks().list[0]!.stars === 2);
  star('.now', 2).click();
  check('the same again takes them back', toy.tracks().list[0]!.stars === undefined && responses().filter((r) => r.kind === 'stars').at(-1)!.stars === 0);
  // The row isn't made again under the pointer while nothing in it changes.
  const button = star('.now', 3);
  await sleep(2500);
  check('a star stays the same button as the time goes by', button.isConnected && /0:\d\d|\d:\d\d/.test($('#tracks .track.now .track-time').textContent!), $('#tracks .track.now .track-time').textContent);

  // The track goes by: noted as heard, its stars still there to give, and it can be kept.
  win.dispatchEvent(new win.Event('pointerdown'));
  await until(() => toy.tracks().list[0]!.saved, 20000);
  check('the next track comes', await until(() => toy.tracks().list.length >= 2, 90000), toy.tracks().list.length);
  check('a track sat through is noted', responses().some((r) => r.kind === 'heard' && (r.share ?? 0) > 0.9), JSON.stringify(responses().filter((r) => r.kind === 'heard')));
  check('the thumbs are up again for the new piece', await until(() => thumb('bass').getAttribute('aria-pressed') === 'false', 3000));
  const gone = toy.state();
  star('.done', 5).click();
  check('stars for the one gone by', toy.tracks().list[0]!.stars === 5 && responses().filter((r) => r.kind === 'stars').at(-1)!.familyId === 'motown' && toy.state().seed === gone.seed);
  const keep = $<HTMLButtonElement>('#tracks .track.done .track-keep');
  check('it can be kept after it has gone', !keep.hidden, keep.textContent);
  keep.click();
  check('…and is in the list, with its notes', await until(() => doc.querySelectorAll('#library li').length === 1 && toy.tracks().list[0]!.kept, 8000) && /with its notes/.test($('#library .kept-play').title), $('#library .kept-play').title);
  check('no page errors', !errors.length, errors.slice(0, 2).join(' | '));
}
const port = new URLSearchParams(location.search).get('report');
void run()
  .catch((e: unknown) => check('completed', false, (e as Error)?.stack ?? e))
  .finally(() => {
    if (port) void fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
  });
