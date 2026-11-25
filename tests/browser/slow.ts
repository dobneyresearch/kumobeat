// A slow device (the road put away for the bars, and said), and recordings that won't decode (tried again, left out,
// counted; the music plays). Run: npm run check:slow.
export {};
type Result = { name: string; ok: boolean; detail: string };
const results: Result[] = [];
const check = (name: string, ok: unknown, detail: unknown = '') => results.push({ name, ok: !!ok, detail: String(detail) });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until(fn: () => boolean, ms = 30000): Promise<boolean> {
  const start = performance.now();
  while (performance.now() - start < ms) {
    if (fn()) return true;
    await sleep(50);
  }
  return false;
}
interface Toy {
  state: () => { playing: boolean; hint: string | null; now: string };
  road: () => { view: string };
  perf: () => { recordingsFailed: number; recordingsTrouble: string[]; notes: number };
}
type Page = Window & typeof globalThis & { kumobeat?: Toy };

async function open(query: string): Promise<{ win: Page; doc: Document; toy: Toy; errors: string[]; close: () => void }> {
  const frame = document.createElement('iframe');
  frame.style.cssText = 'width:1100px;height:900px';
  frame.src = `/index.html${query}`;
  document.body.append(frame);
  await new Promise((r) => frame.addEventListener('load', r, { once: true }));
  const win = frame.contentWindow as Page;
  const errors: string[] = [];
  win.addEventListener('error', (e) => errors.push(e.message));
  win.addEventListener('unhandledrejection', (e) => errors.push(String(e.reason)));
  await until(() => !!win.kumobeat);
  return { win, doc: win.document, toy: win.kumobeat!, errors, close: () => frame.remove() };
}
const note = (doc: Document) => doc.querySelector<HTMLElement>('#slow-note')!;
const roadButton = (doc: Document) => doc.querySelector<HTMLButtonElement>('.view-switch [data-view="road"]')!;
const play = async (p: { doc: Document; toy: Toy }) => {
  p.doc.querySelector<HTMLButtonElement>('#play')!.click();
  return until(() => p.toy.state().playing);
};

async function run(): Promise<void> {
  localStorage.clear();
  {
    const p = await open('?cores=2&quality=lite');
    check('two cores: said, and the bars in place of the road', !note(p.doc).hidden && /too slow/.test(note(p.doc).textContent ?? '') && p.toy.road().view === 'timeline' && roadButton(p.doc).disabled, note(p.doc).textContent);
    p.win.dispatchEvent(new p.win.KeyboardEvent('keydown', { key: 'v', bubbles: true }));
    p.doc.dispatchEvent(new p.win.KeyboardEvent('keydown', { key: 'v', bubbles: true }));
    check('V doesn’t bring it back', p.toy.road().view === 'timeline', p.toy.road().view);
    check('it plays', await play(p));
    await sleep(4000);
    const c = p.doc.querySelector<HTMLCanvasElement>('#timeline')!;
    const data = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    const seen = new Set<number>();
    for (let i = 0; i < data.length; i += 4) seen.add((data[i]! << 16) | (data[i + 1]! << 8) | data[i + 2]!);
    check('the bars are drawn', !c.hidden && c.clientHeight > 40 && seen.size > 4, `${c.clientWidth}×${c.clientHeight}, ${seen.size} colours`);
    check('the styles and the playlist can still be chosen', (p.doc.querySelector<HTMLElement>('#turns-left')!.clientHeight ?? 0) > 40);
    check('no page errors', !p.errors.length, p.errors.join(' | '));
    p.close();
    check('the choice of view isn’t overwritten', localStorage.getItem('kumobeat.view') !== 'timeline', localStorage.getItem('kumobeat.view'));
  }
  {
    const p = await open('?cores=2&quality=full');
    check('Full asked for keeps the road', note(p.doc).hidden && p.toy.road().view === 'road' && !roadButton(p.doc).disabled);
    p.close();
  }
  {
    const p = await open('?cores=8&quality=lite');
    check('eight cores: the road', note(p.doc).hidden && p.toy.road().view === 'road');
    await play(p);
    const perf = ((await p.win.eval(`import('/src/engine/perf.ts')`)) as { perf: { lags: number[] } }).perf;
    perf.lags.splice(0, perf.lags.length, ...Array<number>(30).fill(400));
    check('found slow as it plays', await until(() => !note(p.doc).hidden, 4000) && p.toy.road().view === 'timeline');
    check('and still playing', p.toy.state().playing);
    p.close();
    const q = await open('?cores=8&quality=lite');
    check('remembered next time', !note(q.doc).hidden && q.toy.road().view === 'timeline');
    const s = q.doc.querySelector<HTMLSelectElement>('#quality')!;
    s.value = 'auto';
    s.dispatchEvent(new q.win.Event('change', { bubbles: true }));
    q.close();
    const r = await open('?cores=8&quality=lite');
    check('judged afresh when Sound quality is chosen', note(r.doc).hidden);
    r.close();
  }
  for (const every of [5, 1]) {
    const p = await open('?cores=8&quality=lite');
    const proto = p.win.OfflineAudioContext.prototype;
    const real = proto.decodeAudioData;
    let n = 0;
    let tries = 0;
    const bad = new Set<number>();
    proto.decodeAudioData = function (this: OfflineAudioContext, data: ArrayBuffer) {
      // (The same recording fails each time: told by its length.)
      tries++;
      const id = data.byteLength;
      if (n++ % every === 0) bad.add(id);
      return bad.has(id) ? Promise.reject(new p.win.DOMException('The buffer passed to decodeAudioData contains invalid content which cannot be decoded successfully.', 'EncodingError')) : real.call(this, data);
    } as typeof real;
    const ok = await play(p);
    await sleep(3000);
    const perf = p.toy.perf();
    check(`${every === 1 ? 'no' : 'not every'} recording decodes: it still plays`, ok && p.toy.state().playing && perf.notes > 5, `${perf.recordingsFailed} failed after ${tries} tries, ${perf.notes} notes: ${perf.recordingsTrouble[0] ?? ''}`);
    check('…and it is said', perf.recordingsFailed > 0 && /couldn’t be loaded/.test(p.doc.querySelector('#hint')!.textContent ?? ''), p.doc.querySelector('#hint')!.textContent);
    check('…with no page errors', !p.errors.length, p.errors.join(' | '));
    p.close();
  }
  localStorage.clear();
}
const port = new URLSearchParams(location.search).get('report');
void run()
  .catch((e) => check('completed', false, String(e)))
  .finally(() => {
    if (port) void fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
  });
