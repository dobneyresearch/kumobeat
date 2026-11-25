// Under the lid (steps 10 and 14): the step grid shows what plays, note for note; a new take of one player changes only
// that player; locks hold. Run: npm run check:lid.
import type { LivePlayer } from '../../src/engine/live.ts';
import type { Line } from '../../src/ui/stepgrid.ts';
import type { NoteEvent } from '../../src/compose/types.ts';

export {};
const port = new URLSearchParams(location.search).get('report');
type Result = { name: string; ok: boolean; detail: string };
const results: Result[] = [];
const check = (name: string, ok: unknown, detail: unknown = '') => results.push({ name, ok: !!ok, detail: String(detail) });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until(fn: () => unknown, ms = 20000): Promise<boolean> {
  const start = performance.now();
  while (performance.now() - start < ms) {
    if (fn()) return true;
    await sleep(30);
  }
  return false;
}
interface Toy {
  state: () => { playing: boolean; familyId: string; seed: number; hint: string | null };
  player: () => LivePlayer | null;
  grid: () => { lines: Line[] };
  chooseStyle: (id: string) => void;
}
const BAR = 3840;

async function run(): Promise<void> {
  localStorage.clear();
  const frame = document.createElement('iframe');
  frame.style.cssText = 'width:1200px;height:900px';
  frame.src = '/index.html';
  document.body.append(frame);
  await new Promise((r) => frame.addEventListener('load', r, { once: true }));
  const win = frame.contentWindow as Window & typeof globalThis;
  const toyOf = () => (win as unknown as { kumobeat?: Toy }).kumobeat;
  const errors: string[] = [];
  win.addEventListener('error', (e) => errors.push(e.message));
  win.addEventListener('unhandledrejection', (e) => errors.push(String((e.reason as Error)?.stack ?? e.reason)));
  await until(toyOf);
  const toy = toyOf()!;
  const doc = win.document;
  const $ = <T extends HTMLElement>(s: string) => doc.querySelector<T>(s)!;
  $('#tab-advanced').click();
  $<HTMLDetailsElement>('#lid').open = true;
  await sleep(300);
  check('empty before playing, its buttons off', toy.grid().lines.length === 0 && $<HTMLButtonElement>('#take-rest').disabled && [...doc.querySelectorAll<HTMLButtonElement>('.lane button')].every((b) => b.disabled));
  toy.chooseStyle('euro-house');
  $('#play').click();
  await until(() => toy.state().playing && toy.player()!.position());
  const player = toy.player()!;

  // What is handed to the sound, bar by bar, against what the grid's bars hold.
  const played = new Map<number, string[]>();
  const tell = player.onPlay;
  const run0 = player.position()!.run.startTime;
  const grid = new Map<number, string[]>();
  const sig = (e: NoteEvent, shift: number) => `${e.tick - shift}/${e.pitch}/${e.role}/${e.voice ?? ''}`;
  player.onPlay = (n) => {
    tell?.(n);
    const bar = Math.floor(n.note.tick / BAR);
    played.set(bar, [...(played.get(bar) ?? []), sig(n.note, bar * BAR)]);
  };
  const first = player.nextBar() + 1;
  for (const end = performance.now() + 14000; performance.now() < end; ) {
    const bar = Math.floor(player.position()!.tick / BAR) + 1;
    const l = player.look(bar);
    if (l && !grid.has(bar)) grid.set(bar, l.events.map((e) => sig(e, l.pieceBar * BAR)));
    await sleep(100);
  }
  const bars = [...grid.keys()].filter((b) => b >= first && played.has(b) && played.has(b + 1));
  const wrong = bars.filter((b) => JSON.stringify([...grid.get(b)!].sort()) !== JSON.stringify([...played.get(b)!].sort()));
  check('the grid’s bars are what plays, note for note', bars.length >= 4 && !wrong.length && player.position()!.run.startTime === run0, `${bars.length} bars, ${bars.reduce((n, b) => n + grid.get(b)!.length, 0)} notes; wrong: ${wrong.join()}`);
  check('it is drawn', toy.grid().lines.length > 3 && $<HTMLCanvasElement>('#step-grid').height > 80, toy.grid().lines.map((l) => `${l.name} ${l.cells.length}`).join(', '));

  // (Its picture, to look at.)
  const picture = await new Promise<Blob | null>((r) => $<HTMLCanvasElement>('#step-grid').toBlob(r));
  if (port && picture) await fetch(`http://127.0.0.1:${port}/file/grid.png`, { method: 'POST', body: picture, mode: 'no-cors' });

  // A section looked at, its bars turned over.
  const select = $<HTMLSelectElement>('#grid-section');
  const drop = [...select.options].find((o) => /^drop/.test(o.textContent!))!;
  select.value = drop.value;
  select.dispatchEvent(new win.Event('change', { bubbles: true }));
  await sleep(300);
  const c = player.position()!.composition;
  const want = (b: number) => c.bar(b).length + c.bar(b + 1).length;
  const marks = () => toy.grid().lines.reduce((n, l) => n + l.cells.reduce((m, k) => m + k.notes, 0), 0);
  check('a section chosen is the one shown', marks() === want(Number(drop.value)), `${marks()} of ${want(Number(drop.value))}`);
  $('#grid-on').click();
  await sleep(300);
  check('◂ ▸ turn its bars over', marks() === want(Number(drop.value) + 2), `${marks()} of ${want(Number(drop.value) + 2)}`);

  // New takes: only that player, heard from the next bar.
  const lanes = () => {
    const x = player.position()!.composition;
    const by = (f: (e: NoteEvent) => boolean) => JSON.stringify(x.all().filter(f).map((e) => [e.tick, e.pitch, e.voice]));
    return { drums: by((e) => e.role === 'drums'), bass: by((e) => e.role === 'bass'), tune: by((e) => e.role === 'hook') };
  };
  const lane = (id: string, b: 'take' | 'lock') => $<HTMLButtonElement>(`.lane[data-lane="${id}"] .lane-${b}`);
  const a = lanes();
  lane('drums', 'take').click();
  const changed = await until(() => lanes().drums !== a.drums, 8000);
  const b = lanes();
  check('new drums: the bass and the tune as they were', changed && b.bass === a.bass && b.tune === a.tune);
  lane('tune', 'take').click();
  // (But for the drums' catches of it: a hit here and there.)
  const same = (x: string, y: string) => {
    const [p, q] = [JSON.parse(x) as unknown[][], new Set((JSON.parse(y) as unknown[][]).map(String))];
    return p.filter((z) => q.has(String(z))).length / p.length;
  };
  const retuned = await until(() => lanes().tune !== b.tune, 8000);
  check('a new tune: the drums as they were, but for their catches of it', retuned && same(b.drums, lanes().drums) > 0.95, `${(100 * same(b.drums, lanes().drums)).toFixed(1)}% the same`);
  const d = lanes();
  lane('drums', 'lock').click();
  await sleep(200);
  check('locked, it says so and can’t be taken again', lane('drums', 'take').disabled && lane('drums', 'lock').getAttribute('aria-pressed') === 'true');
  $('#take-rest').click();
  check('New take of the rest leaves the locked', (await until(() => lanes().tune !== d.tune, 10000)) && same(d.drums, lanes().drums) > 0.95, `${(100 * same(d.drums, lanes().drums)).toFixed(1)}% the same`);
  const e = lanes();
  doc.querySelector<HTMLButtonElement>('#tweak-drums')!.click();
  await sleep(1500);
  check('nor does the Drums dial’s Change', lanes().drums === e.drums);
  doc.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }));
  check('a new take is undone', await until(() => lanes().tune === d.tune, 8000));
  check('no page errors', !errors.length, errors.slice(0, 2).join(' | '));
}
void run()
  .catch((e: unknown) => check('completed', false, (e as Error)?.stack ?? e))
  .finally(() => {
    if (port) void fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
  });
