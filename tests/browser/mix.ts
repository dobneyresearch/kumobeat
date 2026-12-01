// A style's balance, learned (25 Nov): the dials turned in a track are learned for its style and go back to the middle for the
// next; they go up to eleven; another style keeps its own; a kept piece comes back as it was. Run: npm run check:mix.
import type { LivePlayer } from '../../src/engine/live.ts';

export {};
const results: { name: string; ok: boolean; detail: string }[] = [];
const check = (name: string, ok: unknown, detail: unknown = '') => results.push({ name, ok: !!ok, detail: String(detail) });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until(fn: () => unknown, ms = 20000): Promise<boolean> {
  const start = performance.now();
  while (performance.now() - start < ms) {
    if (fn()) return true;
    await sleep(40);
  }
  return false;
}
interface Toy { state: () => { playing: boolean; familyId: string }; player: () => LivePlayer | null; chooseStyle: (id: string) => void }
async function run(): Promise<void> {
  localStorage.clear();
  localStorage.setItem('kumobeat.trims', '{"lead":6}');
  await new Promise((r) => { const q = indexedDB.deleteDatabase('kumobeat'); q.onsuccess = q.onerror = q.onblocked = r; });
  const frame = document.createElement('iframe');
  frame.style.cssText = 'width:1200px;height:1000px';
  frame.src = '/index.html?style=euro-disco&tracksec=14';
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
  const strip = (g: string, what: string) => $<HTMLButtonElement>(`.strip[data-group="${g}"] ${what}`);
  const db = (g: string) => strip(g, '.strip-db').textContent;
  const knob = (g: string) => Number(strip(g, '.strip-knob').getAttribute('aria-valuenow'));
  const trims = () => (toy.player() as unknown as { trims: Record<string, number> }).trims;
  const mix = () => JSON.parse(localStorage.getItem('kumobeat.mix') ?? '{}') as Record<string, Record<string, number>>;
  const gain = () => {
    const seg = toy.player()!.position()!.segment;
    return seg.session as unknown as object;
  };
  $('#play').click();
  await until(() => toy.state().playing && toy.player()!.position());
  await sleep(800);
  check('it starts at the style’s own mix, not at an old setting', db('lead') === '0' && trims().lead === 0, `${db('lead')} ${JSON.stringify(trims())}`);
  const start = knob('bass');
  strip('bass', '.trim-up').click();
  strip('bass', '.trim-up').click();
  await sleep(300);
  check('the bass turned up 3', db('bass') === '+3' && trims().bass === 3 && knob('bass') > start, `${db('bass')}, knob ${start} → ${knob('bass')}`);
  for (let i = 0; i < 12; i++) strip('lead', '.trim-up').click();
  await sleep(200);
  check('it goes up to eleven', db('lead') === '+11' && trims().lead === 11 && strip('lead', '.trim-up').disabled, db('lead'));
  for (let i = 0; i < 12; i++) strip('lead', '.trim-down').click();
  while (db('lead') !== '0' && parseFloat(db('lead')!.replace('−', '-')) < 0) strip('lead', '.trim-up').click();
  await sleep(200);
  check('and back to 0', db('lead') === '0', db('lead'));
  const first = gain();
  // (What is passed on, on the way: this track's turn is in it.)
  $('#copy-settings').click();
  await sleep(300);
  const report = $<HTMLTextAreaElement>('#settings-text');
  check('the settings as text: what is playing and its dials', !report.hidden && /this track: .*bass/.test(report.value) && /Build \S+/.test(report.value) && /Off the playlist/.test(report.value) && !/undefined|NaN|object/.test(report.value), report.value.slice(0, 300));
  // The next track, the same style.
  check('the next track: the dial back to 0, the change learned', (await until(() => db('bass') === '0' && gain() !== first, 60000)) && mix()['euro-disco']?.bass === 2 && mix()['euro-disco']?.answers === undefined && mix()['euro-disco']?.lead === undefined, JSON.stringify(mix()));
  await sleep(400);
  check('and heard: the bass 2 up, its dial starting there', trims().bass === 2 && knob('bass') > start, `${JSON.stringify(trims())}, knob ${start} → ${knob('bass')}`);
  // Left alone, it stays.
  const second = gain();
  await until(() => gain() !== second, 60000);
  await sleep(500);
  check('left alone, it stays as it is', mix()['euro-disco']?.bass === 2 && db('bass') === '0' && trims().bass === 2, JSON.stringify(mix()));
  // The other dials: tempo, variation and range, learned and back to where the style starts.
  const dials = () => JSON.parse(localStorage.getItem('kumobeat.dials') ?? '{}') as Record<string, { tempo?: number; variation?: number; range?: number }>;
  const third = gain();
  $('#tempo-up').click();
  $('#tempo-up').click();
  const v = $<HTMLInputElement>('#variation-strip');
  v.value = '0.3';
  v.dispatchEvent(new win.Event('input', { bubbles: true }));
  const r = $<HTMLInputElement>('#lead-range');
  r.value = '0.9';
  r.dispatchEvent(new win.Event('change', { bubbles: true }));
  await sleep(300);
  check('the tempo turned up', $('#tempo-change').textContent === '+6%', $('#tempo-change').textContent);
  check('the next track: the other dials learned', (await until(() => dials()['euro-disco']?.tempo !== undefined && gain() !== third, 60000)) && JSON.stringify(dials()['euro-disco']) === JSON.stringify({ tempo: 1.04, variation: 0.45, range: 0.9 }), JSON.stringify(dials()));
  // (Heard, not only on its way.)
  await until(() => toy.player()!.position()!.segment.steering.variation === 0.45, 60000);
  const steer = toy.player()!.position()!.segment.steering;
  check('and it starts there, its dials in the middle', $('#tempo-change').textContent === '0%' && Math.abs(toy.player()!.tempoScale - 1.04) < 0.001 && $<HTMLInputElement>('#variation').value === '0.45' && steer.variation === 0.45 && steer.leadRange === 0.9, `${$('#tempo-change').textContent}, ${toy.player()!.tempoScale}, ${$<HTMLInputElement>('#variation').value}, ${JSON.stringify([steer.variation, steer.leadRange])}`);
  // (And the song's variety with it, 30 Nov: the piece composed at that adventure.)
  check('the piece composed at its variation', toy.player()!.position()!.composition.sketch.adventure === 0.45, toy.player()!.position()!.composition.sketch.adventure);
  // (Some way into a track: a blend glides there from the last one's tempo.)
  let nearest = 9;
  await until(() => {
    const at = toy.player()!.position()!;
    const ratio = at.run.bpm / at.composition.sketch.bpm;
    if (Math.abs(ratio - 1.04) < Math.abs(nearest - 1.04)) nearest = ratio;
    return Math.abs(nearest - 1.04) < 0.005;
  }, 60000);
  check('heard at that tempo', Math.abs(nearest - 1.04) < 0.005, nearest.toFixed(3));
  // The lead (27 Nov): tried and turned straight back, nothing is held against it; turned, it plays this track only, unless fixed.
  const leadRejections = () => (JSON.parse(localStorage.getItem('kumobeat.rejections') ?? '[]') as { what: string }[]).filter((x) => x.what === 'lead').length;
  const r0 = leadRejections();
  $<HTMLButtonElement>('#lead-dial [data-lead="piano"]').click();
  await sleep(300);
  const r1 = leadRejections();
  $<HTMLButtonElement>('#lead-dial [data-lead="style"]').click();
  await sleep(300);
  check('a lead tried and turned straight back is not held against it', r1 === r0 + 1 && leadRejections() === r0, `${r0} → ${r1} → ${leadRejections()}`);
  $<HTMLButtonElement>('#lead-dial [data-lead="piano"]').click();
  await sleep(300);
  const onPiano = gain();
  check('unfixed, the next track starts on Auto', (await until(() => gain() !== onPiano && $('#lead-now').textContent === 'Auto', 60000)) && $('#lead-fix') && !$<HTMLInputElement>('#lead-fix').checked, $('#lead-now').textContent);
  $<HTMLButtonElement>('#lead-dial [data-lead="piano"]').click();
  $<HTMLInputElement>('#lead-fix').click();
  await sleep(300);
  const fixed = gain();
  check('fixed, it stays for the next', (await until(() => gain() !== fixed, 60000)) && $('#lead-now').textContent === 'Piano' && localStorage.getItem('kumobeat.leadFixed') === '1', `${$('#lead-now').textContent} ${localStorage.getItem('kumobeat.leadFixed')}`);
  $<HTMLInputElement>('#lead-fix').click();
  $<HTMLButtonElement>('#lead-dial [data-lead="style"]').click();
  await sleep(300);
  // Another style has its own.
  toy.chooseStyle('nocturne');
  await until(() => toy.player()!.position()!.segment.piece.family.id === 'nocturne', 60000);
  await sleep(600);
  check('another style has its own', trims().bass === 0 && !mix().nocturne && !dials().nocturne && $<HTMLInputElement>('#variation').value === '0.7' && toy.player()!.tempoScale === 1, `${JSON.stringify(trims())} ${toy.player()!.tempoScale}`);
  strip('rhythm', '.trim-down').click();
  await sleep(300);
  $('#play').click();
  await until(() => !toy.state().playing);
  check('Stop learns it too', mix().nocturne?.rhythm === -1, JSON.stringify(mix()));
  check('and it is said, under what has been learned', /Euro-disco pop bass \+2/.test($('#taste').textContent!) && /Euro-disco pop 4% quicker, variation 45%, range 90%/.test($('#taste').textContent!), $('#taste').textContent);
  check('a style chosen turns Surprise me off for this visit only', localStorage.getItem('kumobeat.surpriseOff') === null && localStorage.getItem('kumobeat.surprise') === null, String(localStorage.getItem('kumobeat.surpriseOff')));
  // Playing around (1 Dec): the dials turned and the track stopped, nothing learnt.
  const around = $<HTMLInputElement>('#playing-around');
  around.checked = true;
  around.dispatchEvent(new Event('change'));
  const learnt = JSON.stringify([mix(), dials()]);
  $('#play').click();
  await until(() => toy.state().playing && toy.player()!.position(), 20000);
  await sleep(600);
  strip('bass', '.trim-up').click();
  strip('bass', '.trim-up').click();
  await sleep(300);
  $('#play').click();
  await until(() => !toy.state().playing);
  check('playing around, nothing is learnt', JSON.stringify([mix(), dials()]) === learnt && doc.documentElement.classList.contains('playing-around') && sessionStorage.getItem('kumobeat.playingAround') === '1', `${learnt} → ${JSON.stringify([mix(), dials()])}`);
  around.checked = false;
  around.dispatchEvent(new Event('change'));
  $('#forget-taste').click();
  check('Forget it forgets', Object.keys(mix()).length === 0 && Object.keys(dials()).length === 0);
  check('no page errors', !errors.length, errors.slice(0, 2).join(' | '));
}
const port = new URLSearchParams(location.search).get('report');
void run()
  .catch((e: unknown) => check('completed', false, (e as Error)?.stack ?? e))
  .finally(() => {
    if (port) void fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
  });
