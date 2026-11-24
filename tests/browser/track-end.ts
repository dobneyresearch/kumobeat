// A track ends by itself when its time is up, and the next begins (24 Nov: the author heard the crescendo play on
// past its timer's 0:00). Tracks shortened to 20 s with ?tracksec=20; run: npm run check:track-end.
type Result = { name: string; ok: boolean; detail: string };
const results: Result[] = [];
const port = new URLSearchParams(location.search).get('report');
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until(fn: () => boolean, ms: number): Promise<boolean> {
  const t = performance.now();
  while (performance.now() - t < ms) {
    if (fn()) return true;
    await sleep(100);
  }
  return false;
}
interface Toy {
  chooseStyle: (id: string) => void;
  tracks: () => { count: number };
  perf: () => { sessionsAlive: number };
  player: () => { runCount: number } | null;
  state: () => { playing: boolean; now: string; pending: { text: string }[]; lastSwitch: { how: string } | null };
}
async function run(style: string, lite = false): Promise<void> {
  const frame = document.createElement('iframe');
  frame.src = `/index.html?tracksec=20${lite ? '&quality=lite' : ''}`;
  frame.style.width = '1200px';
  frame.style.height = '900px';
  document.body.append(frame);
  const toy = () => (frame.contentWindow as unknown as { kumobeat?: Toy }).kumobeat;
  await until(() => !!toy(), 15000);
  toy()!.chooseStyle(style);
  frame.contentDocument!.querySelector<HTMLButtonElement>('#play')!.click();
  await until(() => toy()!.state().playing && /BPM/.test(toy()!.state().now), 20000);
  const t0 = performance.now();
  const ended = await until(() => toy()!.tracks().count >= 2, 60000);
  results.push({ name: `${style}: the track ends by itself when its time is up and the next begins`, ok: ended, detail: ended ? `after ${((performance.now() - t0) / 1000).toFixed(0)} s` : `still ${toy()!.tracks().count} track(s) after 60 s; pending ${JSON.stringify(toy()!.state().pending)}; ${toy()!.state().now}` });
  if (lite) {
    const how = toy()!.state().lastSwitch?.how;
    const modes = [...frame.contentDocument!.querySelectorAll<HTMLButtonElement>('#modes .chip')].filter((b) => !b.disabled).map((b) => b.dataset.mode);
    results.push({ name: 'Lite: always an album, its tracks fading out and starting afresh', ok: how === 'fade' && modes.join() === 'album', detail: `${how}; ${modes.join()}` });
    const one = await until(() => toy()!.player()?.runCount === 1 && toy()!.perf().sessionsAlive === 1, 60000);
    results.push({ name: 'Lite: the finished track’s sound is let go of', ok: one, detail: `${toy()!.perf().sessionsAlive} alive` });
  }
  frame.remove();
}
// A slow track after a quick one (24 Nov): the change marked at a bar of the quick one's kept the next from coming until
// the slow one had played as many bars.
async function slowAfterQuick(): Promise<void> {
  const frame = document.createElement('iframe');
  frame.src = '/index.html?tracksec=25';
  frame.style.width = '1200px';
  frame.style.height = '900px';
  document.body.append(frame);
  const toy = () => (frame.contentWindow as unknown as { kumobeat?: Toy }).kumobeat;
  await until(() => !!toy(), 15000);
  toy()!.chooseStyle('liquid-dnb');
  frame.contentDocument!.querySelector<HTMLButtonElement>('#play')!.click();
  await until(() => toy()!.state().playing && /BPM/.test(toy()!.state().now), 20000);
  await sleep(18000);
  toy()!.chooseStyle('minimal');
  await until(() => toy()!.tracks().count >= 2, 30000);
  const t0 = performance.now();
  const ended = await until(() => toy()!.tracks().count >= 3, 31000);
  results.push({ name: 'a slow track after a quick one ends on time too', ok: ended, detail: ended ? `${((performance.now() - t0) / 1000).toFixed(0)} s after it was chosen (25 s tracks)` : `still playing 31 s on; pending ${JSON.stringify(toy()!.state().pending)}` });
  frame.remove();
}
void (async () => {
  await slowAfterQuick();
  for (const style of ['crescendo', 'euro-pop']) await run(style);
  await run('euro-pop', true);
  if (port) await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
})();
