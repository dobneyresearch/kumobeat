// Lite's thrifty recordings (loading.ts) against whole ones: each part alone and the mix keep their level, and what each
// costs to render (25 Nov). Run: npm run check:thrift.
import { loadSetsFor, partOf, soundFor } from '../../src/app/route.ts';
import { compose } from '../../src/compose/compose.ts';
import { PPQ } from '../../src/core/time.ts';
import { FAMILIES } from '../../src/families/index.ts';
import { strumDelay } from '../../src/sound/instruments/guitar.ts';
import { setThrift, trouble } from '../../src/sound/instruments/loading.ts';
import { setDecodeRate } from '../../src/sound/instruments/sampler.ts';
import { buildSession, PARTS, prepareSessions, type Part } from '../../src/sound/session.ts';

const params = new URLSearchParams(location.search);
const RATE = 32000;
setDecodeRate(RATE);
const results: { name: string; ok: boolean; detail: string }[] = [];
const db = (x: number) => 20 * Math.log10(Math.max(1e-9, x));

async function render(id: string, thrift: boolean, only: Part | null): Promise<{ rms: number; peak: number; ms: number; notes: number }> {
  setThrift(thrift);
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
  const session = buildSession(ctx, ctx.destination, { realtime: true, style, sound, sets, bpm: c.sketch.bpm, seed: 1, variation: 0, lite: true });
  let notes = 0;
  for (let b = s.startBar; b < s.startBar + bars; b++)
    for (const e of c.bar(b)) {
      const t = partOf(e, style, f.palette.chords === 'pad');
      if (!t || (only && t.part !== only)) continue;
      notes++;
      session.playNote(t.part, { time: 0.2 + (e.tick - s.startBar * 4 * PPQ) * tick + (e.stroke ? strumDelay(e.stroke) : 0), pitch: t.pitch, velocity: e.velocity, duration: e.length * tick * 0.95, sing: e.sing, ...(e.stroke ? { stroke: e.stroke } : {}) }, { tick: e.tick, bar: b, phrase: b - s.startBar, kind: s.kind });
    }
  const t0 = performance.now();
  const out = await ctx.startRendering();
  const ms = performance.now() - t0;
  let sum = 0;
  let peak = 0;
  for (let ch = 0; ch < 2; ch++) for (const v of out.getChannelData(ch)) (sum += v * v), (peak = Math.max(peak, Math.abs(v)));
  return { rms: Math.sqrt(sum / (2 * out.length)), peak, ms, notes };
}

void (async () => {
  try {
    for (const id of (params.get('styles') ?? 'nocturne,cafe-jazz,boom-bap,motown,british-beat,bossa-nova,ska').split(',')) {
      const whole = await render(id, false, null);
      const thin = await render(id, true, null);
      const d = db(thin.rms) - db(whole.rms);
      const parts: string[] = [];
      for (const p of PARTS) {
        const a = await render(id, false, p);
        if (!a.notes || a.rms < 1e-5) continue;
        const b = await render(id, true, p);
        parts.push(`${p} ${(db(b.rms) - db(a.rms)).toFixed(1)}`);
      }
      results.push({ name: id, ok: Math.abs(d) < 1.5 && !trouble.length, detail: `mix ${d.toFixed(1)} dB (${parts.join(', ')}); ${whole.ms.toFixed(0)} → ${thin.ms.toFixed(0)} ms to render ${whole.notes} notes` });
    }
  } catch (e) {
    results.push({ name: 'completed', ok: false, detail: String(e) });
  }
  const port = params.get('report');
  if (port) await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
})();
