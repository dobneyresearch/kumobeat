// Where Lite's audio time goes (24 Nov): a chorus of several styles rendered offline as Lite plays it, whole, and with
// each part left out; and the standing cost of the mix with nothing playing. Run: npm run check:lite-cost.
import { buildSession, prepareSessions, PARTS } from '../../src/sound/session.ts';
import { compose } from '../../src/compose/compose.ts';
import { PPQ } from '../../src/core/time.ts';
import { FAMILIES } from '../../src/families/index.ts';
import { loadSetsFor, partOf, soundFor } from '../../src/app/route.ts';
import { setDecodeRate } from '../../src/sound/instruments/sampler.ts';
import { strumDelay } from '../../src/sound/instruments/guitar.ts';

const params = new URLSearchParams(location.search);
const port = params.get('report');
const results: { name: string; ok: boolean; detail: string }[] = [];
const RATE = 32000;
setDecodeRate(RATE);
const styles = (params.get('styles') ?? 'euro-pop,british-beat,metal,soul,irish-jig,anthem').split(',');

async function cost(id: string, skip: string | null, silent = false): Promise<{ ms: number; seconds: number; notes: number }> {
  const f = FAMILIES[id]!;
  const c = compose(f, 1);
  const s = c.sketch.sections.find((x) => x.kind === 'drop') ?? c.sketch.sections[1]!;
  const bars = Math.min(8, s.bars);
  const tick = 60 / c.sketch.bpm / PPQ;
  const seconds = bars * 4 * PPQ * tick + 1;
  const ctx = new OfflineAudioContext(2, Math.round(seconds * RATE), RATE);
  await prepareSessions(ctx);
  const { style, sound } = soundFor(f, {}, 1);
  const sets = await loadSetsFor(style, sound);
  const session = buildSession(ctx, ctx.destination, { realtime: true, style, sound, sets, bpm: c.sketch.bpm, seed: 1, variation: 0.5, lite: params.get('full') === null });
  let notes = 0;
  if (!silent)
    for (let b = s.startBar; b < s.startBar + bars; b++)
      for (const e of c.bar(b)) {
        const t = partOf(e, style, f.palette.chords === 'pad');
        if (!t || t.part === skip) continue;
        notes++;
        session.playNote(t.part, { time: 0.2 + (e.tick - s.startBar * 4 * PPQ) * tick + (e.stroke ? strumDelay(e.stroke) : 0), pitch: t.pitch, velocity: e.velocity, duration: e.length * tick * 0.95, sing: e.sing, ...(e.stroke ? { stroke: e.stroke } : {}) }, { tick: e.tick, bar: b, phrase: b - s.startBar, kind: s.kind });
      }
  const t0 = performance.now();
  await ctx.startRendering();
  return { ms: performance.now() - t0, seconds, notes };
}
const best = async (id: string, skip: string | null, silent = false) => {
  let m = await cost(id, skip, silent);
  for (let i = 0; i < 2; i++) {
    const n = await cost(id, skip, silent);
    if (n.ms < m.ms) m = n;
  }
  return m;
};
void (async () => {
  try {
    for (const id of styles) {
      const all = await best(id, null);
      const pct = (ms: number) => (ms / 10 / all.seconds).toFixed(1);
      const idle = await best(id, null, true);
      const parts: [string, number, number][] = [];
      for (const p of PARTS) {
        const without = await best(id, p);
        if (without.notes < all.notes) parts.push([p, all.ms - without.ms, all.notes - without.notes]);
      }
      parts.sort((a, b) => b[1] - a[1]);
      results.push({ name: id, ok: true, detail: `${pct(all.ms)}% of real time; nothing playing ${pct(idle.ms)}%; ${parts.slice(0, 6).map(([p, ms, n]) => `${p} ${pct(ms)} (${n} notes)`).join(', ')}` });
    }
  } catch (e) {
    results.push({ name: 'ran', ok: false, detail: String(e) });
  }
  if (port) await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
})();
