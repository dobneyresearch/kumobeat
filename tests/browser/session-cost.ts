// What a finished track's sound costs once it is over (24 Nov: the slow laptop glitched from the first transition on).
// Renders 20 s of silence offline after N tracks have each played a bar, kept or disposed; run: npm run check:session-cost.
import { buildSession, prepareSessions, sessionsAlive } from '../../src/sound/session.ts';
import { FAMILIES } from '../../src/families/index.ts';
import { loadSetsFor, soundFor } from '../../src/app/route.ts';

const port = new URLSearchParams(location.search).get('report');
const results: { name: string; ok: boolean; detail: string }[] = [];
async function cost(sessions: number, end: boolean): Promise<number> {
  const ctx = new OfflineAudioContext(2, 32000 * 20, 32000);
  await prepareSessions(ctx);
  const { style, sound } = soundFor(FAMILIES['euro-pop']!, {}, 1);
  const sets = await loadSetsFor(style, sound);
  for (let i = 0; i < sessions; i++) {
    const s = buildSession(ctx, ctx.destination, { realtime: true, style, sound, sets, bpm: 120, seed: 1, lite: true });
    for (let k = 0; k < 8; k++) s.playNote('hook', { time: 0.1 + 0.25 * k, pitch: 69, velocity: 0.8, duration: 0.2 });
    if (end) s.dispose();
  }
  const t = performance.now();
  await ctx.startRendering();
  return performance.now() - t;
}
void (async () => {
  try {
    await cost(1, false);
    const none = await cost(0, false);
    const one = await cost(1, false);
    const six = await cost(6, false);
    const ended = await cost(6, true);
    results.push({ name: 'a finished session, disposed, costs (nearly) nothing', ok: ended < none + 0.25 * (six - none), detail: `20 s rendered in: none ${none.toFixed(0)} ms, one ${one.toFixed(0)}, six kept ${six.toFixed(0)}, six disposed ${ended.toFixed(0)}; sessions alive ${sessionsAlive()}` });
  } catch (e) {
    results.push({ name: 'ran', ok: false, detail: String(e) });
  }
  if (port) await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
})();
