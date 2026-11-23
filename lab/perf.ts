// What the standing sound graph costs (23 Nov: too demanding for phones): silence rendered through each piece of it,
// timed. A render's time against its length is the share of one core the audio thread would need in real time.

import { soundFor } from '../src/app/route.ts';
import { family } from '../src/families/index.ts';
import { Mixer } from '../src/sound/mix/mixer.ts';
import { mixSettings, PARTS, prepareSessions, resolveSound } from '../src/sound/session.ts';
import { buildSession } from './proof-session.ts';
import { loadSets } from './render.ts';

const FS = 48000;
const SECONDS = 20;

async function cost(build: (ctx: OfflineAudioContext) => Promise<void> | void): Promise<number> {
  const ctx = new OfflineAudioContext(2, SECONDS * FS, FS);
  await build(ctx);
  const t0 = performance.now();
  await ctx.startRendering();
  return (performance.now() - t0) / 10 / SECONDS;
}

async function run(port: string | null): Promise<void> {
  const results: { name: string; ok: boolean; detail: string }[] = [];
  const out = document.querySelector('#out')!;
  const note = (name: string, pct: number) => {
    results.push({ name, ok: true, detail: `${pct.toFixed(1)}% of real time` });
    out.textContent += `${name}: ${pct.toFixed(1)}%\n`;
  };
  const id = new URLSearchParams(location.search).get('family') ?? 'irish-jig';
  const f = family(id);
  const { style, sound: partial } = soundFor(f, {}, 1);
  const sound = resolveSound(style, partial);
  note('empty context', await cost((ctx) => void ctx.createGain().connect(ctx.destination)));
  const mixer = (ctx: OfflineAudioContext, channels: boolean) => {
    const m = new Mixer(ctx, { bpm: 120, realtime: false, master: -6, air: sound.air, warmth: sound.warm ? 1 : 0 });
    m.output.connect(ctx.destination);
    if (channels) {
      const settings = mixSettings(sound, style);
      for (const p of PARTS) m.channel(p, settings[p]);
    }
    return m;
  };
  const noise = (ctx: OfflineAudioContext) => {
    const b = ctx.createBuffer(2, FS, FS);
    for (let c = 0; c < 2; c++) b.getChannelData(c).forEach((_, i, d) => (d[i] = 0.1 * (Math.random() * 2 - 1)));
    const src = ctx.createBufferSource();
    src.buffer = b;
    src.loop = true;
    src.start();
    return src;
  };
  note('noise straight out', await cost((ctx) => void noise(ctx).connect(ctx.destination)));
  note('noise into every channel of the mix', await cost((ctx) => {
    const m = mixer(ctx, true);
    const src = noise(ctx);
    for (const c of m.channels.values()) src.connect(c.input);
  }));
  note('mixer: buses, reverbs, master', await cost((ctx) => void mixer(ctx, false)));
  note('mixer and its channels', await cost((ctx) => void mixer(ctx, true)));
  const sets = await loadSets({ loop: { style }, sound: partial });
  note(`whole session (${id}), no rider`, await cost((ctx) => void buildSession(ctx, ctx.destination, { realtime: false, style, sound: partial, sets, bpm: 120, seed: 1, solo: 'kick' })));
  note(`whole session (${id}), with the rider`, await cost(async (ctx) => {
    await prepareSessions(ctx);
    buildSession(ctx, ctx.destination, { realtime: false, style, sound: partial, sets, bpm: 120, seed: 1 });
  }));
  if (port) await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
}

const params = new URLSearchParams(location.search);
void run(params.get('auto') ? params.get('report') : null);
