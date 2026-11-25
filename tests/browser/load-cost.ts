// What loading a style's recordings costs (25 Nov: an old two-core laptop stalled for six seconds at a time, and
// Firefox on Android couldn't decode): the time, the memory the decoded recordings keep, and how far the main thread and
// the audio clock fall behind meanwhile. Run: npm run check:load-cost (?styles=nocturne,lofi; ?full for Full).
import { loadSetsFor, soundFor } from '../../src/app/route.ts';
import { FAMILIES } from '../../src/families/index.ts';
import { setThrift, trouble } from '../../src/sound/instruments/loading.ts';
import { setDecodeRate } from '../../src/sound/instruments/sampler.ts';

const params = new URLSearchParams(location.search);
const lite = params.get('full') === null;
const rate = lite ? 32000 : 48000;
setDecodeRate(rate);
setThrift(lite);
const results: { name: string; ok: boolean; detail: string }[] = [];
const out = document.querySelector('#out')!;

async function load(id: string): Promise<void> {
  const ctx = new AudioContext({ sampleRate: rate });
  void ctx.resume().catch(() => undefined);
  let worst = 0;
  let stalled = 0;
  let last = performance.now();
  const timer = setInterval(() => {
    const now = performance.now();
    const late = now - last - 50;
    if (late > 50) {
      stalled += late;
      worst = Math.max(worst, late);
    }
    last = now;
  }, 50);
  const t0 = performance.now();
  const a0 = ctx.currentTime;
  try {
    const { style, sound } = soundFor(FAMILIES[id]!, {}, 1);
    const sets = await loadSetsFor(style, sound);
    const ms = performance.now() - t0;
    const behind = ctx.state === 'running' ? ms / 1000 - (ctx.currentTime - a0) : NaN;
    let bytes = 0;
    let files = 0;
    for (const s of Object.values(sets))
      for (const x of s!.samples) {
        files++;
        bytes += x.buffer.length * x.buffer.numberOfChannels * 4;
      }
    results.push({ name: id, ok: trouble.length === 0, detail: `${Object.keys(sets).join('+')}: ${files} recordings, ${(bytes / 1e6).toFixed(0)} MB, ${(ms / 1000).toFixed(2)} s; the page held up ${stalled.toFixed(0)} ms (worst ${worst.toFixed(0)}), audio ${(1000 * behind).toFixed(0)} ms behind` });
  } catch (e) {
    results.push({ name: id, ok: false, detail: `after ${((performance.now() - t0) / 1000).toFixed(1)} s: ${e}` });
  }
  clearInterval(timer);
  await ctx.close();
}

void (async () => {
  for (const id of (params.get('styles') ?? 'nocturne,irish-jig,cafe-jazz,euro-house').split(',')) {
    if (!FAMILIES[id]) results.push({ name: id, ok: false, detail: 'no such style' });
    else await load(id);
    out.textContent = results.map((r) => `${r.ok ? 'ok' : 'FAIL'} ${r.name}: ${r.detail}`).join('\n');
  }
  const port = params.get('report');
  if (port) await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
})();
