// Saved pieces (step 16): kept with their notes, reopened after a reload, sent as a file, carried on with; undo and redo;
// the same audio after saving; a newcomer's first tracks. Run: npm run check:projects.
import { ELECTRONIC } from '../../src/app/newcomer.ts';
import { loadSetsFor, partOf, soundFor } from '../../src/app/route.ts';
import { compose, type Composition } from '../../src/compose/compose.ts';
import { freeze, thaw } from '../../src/compose/frozen.ts';
import { PPQ } from '../../src/core/time.ts';
import type { LivePlayer } from '../../src/engine/live.ts';
import { FAMILIES } from '../../src/families/index.ts';
import { buildSession, prepareSessions } from '../../src/sound/session.ts';

type Result = { name: string; ok: boolean; detail: string };
const results: Result[] = [];
const check = (name: string, ok: unknown, detail: unknown = '') => results.push({ name, ok: !!ok, detail: String(detail) });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until(fn: () => unknown, ms = 20000): Promise<boolean> {
  const start = performance.now();
  while (performance.now() - start < ms) {
    if (await fn()) return true;
    await sleep(50);
  }
  return false;
}
interface Toy {
  state: () => { playing: boolean; familyId: string; seed: number; hint: string | null };
  player: () => LivePlayer | null;
  tracks: () => { upNext: string; surprise: boolean };
  chooseStyle: (id: string) => void;
}
type Page = Window & typeof globalThis & { kumobeat?: Toy };
const errors: string[] = [];
async function open(): Promise<{ win: Page; doc: Document; toy: Toy; close: () => Promise<void>; $: <T extends HTMLElement>(s: string) => T }> {
  const frame = document.createElement('iframe');
  frame.style.cssText = 'width:1200px;height:900px';
  frame.src = '/index.html';
  document.body.append(frame);
  await new Promise((r) => frame.addEventListener('load', r, { once: true }));
  const win = frame.contentWindow as Page;
  win.addEventListener('error', (e) => errors.push(e.message));
  win.addEventListener('unhandledrejection', (e) => errors.push(String((e.reason as Error)?.stack ?? e.reason)));
  await until(() => win.kumobeat);
  const doc = win.document;
  return { win, doc, toy: win.kumobeat!, close: async () => { frame.remove(); await sleep(100); }, $: <T extends HTMLElement>(s: string) => doc.querySelector<T>(s)! };
}
type P = Awaited<ReturnType<typeof open>>;
const play = async (p: P) => (p.$('#play').click(), until(() => p.toy.state().playing && p.toy.player()!.position()));
const kept = (p: P) => [...p.doc.querySelectorAll<HTMLButtonElement>('#library .kept-play')];
const captured = async (p: P) => JSON.parse(JSON.stringify((await p.toy.player()!.capture(240))!.frozen)) as import('../../src/compose/frozen.ts').Frozen;

async function sameAudio(id: string): Promise<void> {
  const f = FAMILIES[id]!;
  const c = compose(f, 9);
  const t = thaw(JSON.parse(JSON.stringify(await freeze(c))), () => compose(f, 10));
  const render = async (x: Composition) => {
    const s = x.sketch.sections.find((y) => y.kind === 'drop') ?? x.sketch.sections[1]!;
    const tick = 60 / x.sketch.bpm / PPQ;
    const ctx = new OfflineAudioContext(2, Math.round((4 * 4 * PPQ * tick + 1) * 48000), 48000);
    await prepareSessions(ctx);
    const { style, sound } = soundFor(f, {}, 9);
    const session = buildSession(ctx, ctx.destination, { realtime: true, style, sound, sets: await loadSetsFor(style, sound), bpm: x.sketch.bpm, seed: 9, variation: 0.7 });
    for (let b = s.startBar; b < s.startBar + 4; b++)
      for (const e of x.bar(b)) {
        const to = partOf(e, style, f.palette.chords === 'pad');
        if (to) session.playNote(to.part, { time: 0.1 + (e.tick - s.startBar * 4 * PPQ) * tick, pitch: to.pitch, velocity: e.velocity, duration: e.length * tick, sing: e.sing, ...(e.stroke ? { stroke: e.stroke } : {}) }, { tick: e.tick, bar: b, phrase: b - s.startBar, kind: s.kind });
      }
    return ctx.startRendering();
  };
  const [a, b, again] = [await render(c), await render(t), await render(c)];
  let diff = 0;
  let noise = 0;
  let peak = 0;
  for (let ch = 0; ch < 2; ch++) {
    const [x, y, z] = [a.getChannelData(ch), b.getChannelData(ch), again.getChannelData(ch)];
    for (let i = 0; i < x.length; i++) {
      diff = Math.max(diff, Math.abs(x[i]! - y[i]!));
      noise = Math.max(noise, Math.abs(x[i]! - z[i]!));
      peak = Math.max(peak, Math.abs(x[i]!));
    }
  }
  // (No further from it than two renders of the piece itself are from each other.)
  check(`${id}: the same audio after saving`, diff <= noise + 1e-7 && peak > 0.05, `largest difference ${diff}, of two renders of the original ${noise}; peak ${peak.toFixed(2)}`);
}

async function run(): Promise<void> {
  localStorage.clear();
  await new Promise((r) => { const q = indexedDB.deleteDatabase('kumobeat'); q.onsuccess = q.onerror = q.onblocked = r; });
  for (const id of ['euro-house', 'motown', 'cafe-jazz', 'irish-jig']) await sameAudio(id);

  // Kept before notes were: its recipe still opens.
  localStorage.setItem('kumobeat.library', JSON.stringify([{ id: 'old', familyId: 'ska', seed: 5, steering: { energy: null, mood: 0.6, variation: 0.7 }, keptAt: '2026-11-20T10:00:00.000Z' }]));
  let p = await open();
  check('a piece kept before is still in the list', await until(() => kept(p).length === 1) && /Ska #5/.test(kept(p)[0]!.textContent!), kept(p)[0]?.textContent);
  check('nothing to carry on with at first', p.$('#resume').hidden);
  kept(p)[0]!.click();
  check('and plays', await until(() => p.toy.state().playing) && p.toy.state().familyId === 'ska' && p.toy.state().seed === 5);
  await p.close();

  // A newcomer.
  localStorage.clear();
  await new Promise((r) => { const q = indexedDB.deleteDatabase('kumobeat'); q.onsuccess = q.onerror = q.onblocked = r; });
  const firsts = new Set<string>();
  for (let i = 0; i < 4; i++) {
    localStorage.clear();
    p = await open();
    await play(p);
    firsts.add(p.toy.state().familyId);
    firsts.add(p.toy.tracks().upNext);
    if (i < 3) await p.close();
  }
  check('a newcomer’s first and second tracks are electronic', [...firsts].every((id) => (ELECTRONIC as readonly string[]).includes(id)), [...firsts].join(', '));
  check('…none counted as heard yet', localStorage.getItem('kumobeat.heard') === '0', localStorage.getItem('kumobeat.heard'));

  // Kept, with what had been changed; then reopened after a reload.
  const mood = p.$<HTMLInputElement>('#mood');
  const set = (el: HTMLInputElement, v: string) => { el.value = v; el.dispatchEvent(new p.win.Event('input', { bubbles: true })); };
  set(p.$<HTMLInputElement>('#energy'), '0.9');
  p.$<HTMLInputElement>('#follow').click();
  set(p.$<HTMLInputElement>('#energy'), '0.8');
  await sleep(800);
  p.$('#tweak-drums').click();
  await sleep(1500);
  const before = await captured(p);
  const was = p.toy.state();
  p.$('#keep').click();
  check('Keep puts it in the list', await until(() => kept(p).length === 1), kept(p)[0]?.textContent);
  check('autosaved', await until(async () => localStorage.getItem('kumobeat.autoPlace'), 20000), localStorage.getItem('kumobeat.autoPlace'));
  await p.close();

  p = await open();
  check('after a reload it is still there', await until(() => kept(p).length === 1));
  check('and the piece playing is offered to carry on with', await until(() => !p.$('#resume').hidden) && p.$('#resume').textContent!.includes(`#${was.seed}`), p.$('#resume').textContent);
  kept(p)[0]!.click();
  check('opened: the same piece', await until(() => p.toy.state().playing && p.toy.player()!.position()) && p.toy.state().familyId === was.familyId && p.toy.state().seed === was.seed);
  check('with its settings', p.$<HTMLInputElement>('#energy').value === '0.8' && !p.$<HTMLInputElement>('#follow').checked, p.$<HTMLInputElement>('#energy').value);
  const after = await captured(p);
  check('and every note', JSON.stringify(after.chapters) === JSON.stringify(before.chapters) && after.key === before.key, `${Object.keys(before.chapters).length} chapters, ${(JSON.stringify(before).length / 1000).toFixed(0)} kB`);

  // Undo and redo.
  const now = mood && p.$<HTMLInputElement>('#mood');
  const had = now.value;
  now.value = '0.1';
  now.dispatchEvent(new p.win.Event('input', { bubbles: true }));
  await sleep(600);
  check('a change can be undone', !p.$<HTMLButtonElement>('#undo').disabled && /Mood/.test(p.$('#undo').title), p.$('#undo').title);
  p.doc.dispatchEvent(new p.win.KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }));
  await sleep(200);
  check('Ctrl+Z puts it back', now.value === had && p.toy.player()!.position()!.segment.steering.mood === Number(had), `${now.value} (was ${had})`);
  p.doc.dispatchEvent(new p.win.KeyboardEvent('keydown', { key: 'Z', ctrlKey: true, shiftKey: true, bubbles: true }));
  await sleep(200);
  check('Ctrl+Shift+Z does it again', now.value === '0.1', now.value);
  p.$('#undo').click();
  await sleep(600);
  check('the saved notes are back with it', JSON.stringify((await captured(p)).chapters) === JSON.stringify(before.chapters));
  p.doc.querySelector<HTMLButtonElement>('.strip[data-group="bass"] .strip-pause')!.click();
  await sleep(500);
  p.$('#undo').click();
  await sleep(200);
  check('a pause is undone', !p.doc.querySelector('.strip[data-group="bass"]')!.classList.contains('paused'));
  p.doc.querySelector<HTMLButtonElement>('#library .kept-remove')!.click();
  const gone = await until(() => kept(p).length === 0);
  p.$('#undo').click();
  check('a removed piece comes back', gone && (await until(() => kept(p).length === 1)));

  // As a file.
  let file: Blob | null = null;
  const real = p.win.URL.createObjectURL;
  p.win.URL.createObjectURL = ((b: Blob) => ((file = b), real.call(p.win.URL, b))) as typeof real;
  p.win.HTMLAnchorElement.prototype.click = () => undefined;
  [...p.doc.querySelectorAll<HTMLButtonElement>('#library .kept-tool')].find((b) => b.textContent === '⤓')!.click();
  const saved = JSON.parse(await file!.text()) as { frozen: { chapters: Record<string, { bars: number[][][] }> }; name: string };
  check('saved as a file', !!saved.frozen && saved.name.length > 0, `${(file!.size / 1000).toFixed(0)} kB`);
  // Its notes changed by hand: what is in the file is what plays, not what the recipe would compose.
  const changed = JSON.parse(JSON.stringify(saved)) as typeof saved & { seed: number };
  for (const c of Object.values(changed.frozen.chapters)) for (const b of c.bars) for (const n of b) n[3] = Math.round(n[3]! * 50) / 100;
  changed.name = 'By <b>hand</b>';
  const choose = (text: string, name: string) => {
    const input = p.$<HTMLInputElement>('#open-file');
    const d = new p.win.DataTransfer();
    d.items.add(new p.win.File([text], name));
    input.files = d.files;
    input.dispatchEvent(new p.win.Event('change', { bubbles: true }));
  };
  choose(JSON.stringify(changed), 'hand.kumobeat');
  check('a file opens, into the list, its name as text', await until(() => kept(p).some((b) => b.textContent!.startsWith('By <b>hand</b>'))), kept(p).map((b) => b.textContent).join(' | '));
  await until(async () => JSON.stringify((await captured(p)).chapters[0]!.bars) === JSON.stringify(changed.frozen.chapters[0]!.bars), 25000);
  check('and its notes are what plays', JSON.stringify((await captured(p)).chapters[0]!.bars) === JSON.stringify(changed.frozen.chapters[0]!.bars));
  const n = kept(p).length;
  choose('not a piece', 'x.kumobeat');
  check('a file that isn’t one is refused, and said', await until(() => /can’t be opened: it isn’t a Kumobeat piece/.test(p.$('#hint').textContent!)), p.$('#hint').textContent);
  check('…and nothing is lost', kept(p).length === n && p.toy.state().playing);
  // Exported from the list, as it plays: its window, its file.
  [...p.doc.querySelectorAll<HTMLElement>('#library li')].find((li) => li.textContent!.startsWith('By <b>'))!.querySelector<HTMLButtonElement>('.kept-tool[title^=Export]')!.click();
  const go = p.$<HTMLButtonElement>('#export-go');
  check('the export window opens on it', (await until(() => !go.disabled, 8000)) && p.$<HTMLDialogElement>('#export-box').open, p.$('#export-what').textContent);
  for (const id of ['#export-mix', '#export-stems', '#export-piece']) p.$<HTMLInputElement>(id).checked = false;
  go.click();
  check('with nothing ticked it says so', await until(() => /Tick at least one/.test(p.$('#export-progress').textContent!), 3000));
  p.$<HTMLInputElement>('#export-midi').checked = true;
  p.$<HTMLInputElement>('#export-mix').checked = true;
  go.click();
  check('exported, while playing', await until(() => !p.$('#export-link').hidden, 240000), p.$('#export-progress').textContent);
  const made = new Uint8Array(await (await p.win.fetch(p.$<HTMLAnchorElement>('#export-link').href)).arrayBuffer());
  check('a zip of the mix and the MIDI, named safely', made[0] === 0x50 && made[1] === 0x4b && p.$<HTMLAnchorElement>('#export-link').download === 'By b hand b.zip', `${p.$<HTMLAnchorElement>('#export-link').download}, ${(made.length / 1e6).toFixed(0)} MB`);
  check('and still playing', p.toy.state().playing);
  p.$('#export-close').click();
  // (The autosave comes round every five seconds, and takes a moment.)
  await sleep(9000);
  // (What was playing when the page was closed: the export can take long enough for the track to have moved on, and Carry on then
  // rightly resumes the next one, 30 Nov.)
  const closing = (await captured(p)).chapters[0]!;
  await p.close();

  // Carry on.
  p = await open();
  await until(() => !p.$('#resume').hidden);
  const name = p.$('#resume').textContent;
  p.$('#resume').click();
  check('Carry on plays it', await until(() => p.toy.state().playing && p.toy.player()!.position()) && p.$('#resume').hidden, name);
  {
    const got = (await captured(p)).chapters[0]!;
    const want = closing;
    const differ = want.bars.map((b, i) => (JSON.stringify(b) === JSON.stringify(got.bars[i]) ? -1 : i)).filter((i) => i >= 0);
    const first = differ[0];
    check('a first chapter’s notes as saved', !differ.length && got.bars.length === want.bars.length, `${got.bars.length}/${want.bars.length} bars; ${differ.length} differ${first !== undefined ? `, first ${first}: ${JSON.stringify(want.bars[first]).slice(0, 160)} / ${JSON.stringify(got.bars[first]).slice(0, 160)}` : ''}`);
  }
  p.$('#play').click();
  check('offered again once stopped', await until(() => !p.$('#resume').hidden));
  check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
  await p.close();
}
const port = new URLSearchParams(location.search).get('report');
void run()
  .catch((e: unknown) => check('completed', false, (e as Error)?.stack ?? e))
  .finally(() => {
    if (port) void fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
  });
