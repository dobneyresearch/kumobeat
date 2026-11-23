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
  state: () => { playing: boolean; now: string; pending: { text: string }[] };
}
async function run(style: string): Promise<void> {
  const frame = document.createElement('iframe');
  frame.src = '/index.html?tracksec=20';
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
  frame.remove();
}
void (async () => {
  for (const style of ['crescendo', 'euro-pop']) await run(style);
  if (port) await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
})();
