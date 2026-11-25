// The dial as a search, in the toy (step 27): off until ticked; with the dial low it moves; left alone it doesn't; what
// the listener set is never undone by accident. Run: npm run check:search.
import type { LivePlayer } from '../../src/engine/live.ts';

export {};
const results: { name: string; ok: boolean; detail: string }[] = [];
const check = (name: string, ok: unknown, detail: unknown = '') => results.push({ name, ok: !!ok, detail: String(detail) });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
interface Toy {
  state: () => { playing: boolean; hint: string | null };
  player: () => LivePlayer | null;
  chooseStyle: (id: string) => void;
}
async function run(): Promise<void> {
  localStorage.clear();
  const frame = document.createElement('iframe');
  frame.style.cssText = 'width:1200px;height:900px';
  frame.src = '/index.html?style=ska';
  document.body.append(frame);
  await new Promise((r) => frame.addEventListener('load', r, { once: true }));
  const win = frame.contentWindow as Window & typeof globalThis;
  const errors: string[] = [];
  win.addEventListener('error', (e) => errors.push(e.message));
  win.addEventListener('unhandledrejection', (e) => errors.push(String(e.reason)));
  const toyOf = () => (win as unknown as { kumobeat?: Toy }).kumobeat;
  while (!toyOf()) await sleep(50);
  const toy = toyOf()!;
  const doc = win.document;
  const $ = <T extends HTMLElement>(s: string) => doc.querySelector<T>(s)!;
  const at = () => `${$<HTMLInputElement>('#mood').value}/${$<HTMLInputElement>('#follow').checked ? 'piece' : $<HTMLInputElement>('#energy').value}`;
  const dial = (v: number) => {
    const d = $<HTMLInputElement>('#dial');
    d.value = String(v);
    d.dispatchEvent(new win.Event('input', { bubbles: true }));
  };
  const search = $<HTMLInputElement>('#search');
  check('off to begin with', !search.checked);
  $('#play').click();
  for (let i = 0; i < 300 && !(toy.state().playing && toy.player()!.position()); i++) await sleep(50);
  const start = at();
  for (let i = 0; i < 6; i++) (dial(0.15), await sleep(5000));
  check('off, a low dial doesn’t steer', at() === start, `${start} → ${at()}`);
  search.click();
  await sleep(500);
  const quiet = at();
  await sleep(40000);
  check('on, the dial left alone changes nothing', at() === quiet, `${quiet} → ${at()}`);
  let moved = at();
  for (let i = 0; i < 12 && moved === quiet; i++) (dial(0.2), await sleep(5000), (moved = at()));
  check('on, a low dial moves it a little', moved !== quiet, `${quiet} → ${moved}`);
  const seg = toy.player()!.position()!.segment.steering;
  await sleep(1500);
  check('and it is heard', toy.player()!.position()!.segment.steering.energy !== null, JSON.stringify([seg.mood, seg.energy]));
  check('undo is the listener’s own changes, not the search’s', !/Mood|Energy/.test($('#undo').title), $('#undo').title);
  check('remembered', localStorage.getItem('kumobeat.search') === 'on');
  check('no page errors', !errors.length, errors.join(' | '));
}
const port = new URLSearchParams(location.search).get('report');
void run()
  .catch((e: unknown) => check('completed', false, (e as Error)?.stack ?? e))
  .finally(() => {
    if (port) void fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
  });
