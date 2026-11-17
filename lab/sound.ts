// Sound lab (step 0.3): play the proof loop live, or render it offline, master it and download a WAV.
// Automated use: ?auto=render&report=PORT renders the loop and each stem, posting files and measurements.

import { PPQ, TempoMap } from '../src/core/time.ts';
import { Scheduler } from '../src/engine/scheduler.ts';
import { workerTimer } from '../src/engine/timers.ts';
import { encodeWav } from '../src/export/wav.ts';
import { loudness, samplePeak, truePeak } from '../src/sound/master/loudness.ts';
import { master, STREAMING } from '../src/sound/master/master.ts';
import { BARS, BPM, LOOP_SECONDS, proofLoop, type LoopEvent, type Part } from './proof-loop.ts';
import { buildSession, PARTS } from './proof-session.ts';

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const SAMPLE_RATE = 48000;
const TAIL = 2.5;

let ctx: AudioContext | null = null;
let stopLive: (() => void) | null = null;

async function playLive(): Promise<void> {
  ctx ??= new AudioContext({ latencyHint: 'interactive' });
  if (ctx.state !== 'running') await ctx.resume();
  const audio = ctx;
  const out = audio.createGain();
  out.connect(audio.destination);
  const session = buildSession(audio, out, { realtime: true });
  const events = proofLoop();
  const loopTicks = BARS * 4 * PPQ;
  const tickOf = (e: LoopEvent) => (e.bar * 16 + e.step) * (PPQ / 4);
  const timer = workerTimer();
  let startTime = 0;
  // The scheduler hands over events by grid position; the session adds swing when it plays them.
  const scheduler = new Scheduler<{ tick: number; event: LoopEvent }>({
    now: () => audio.currentTime,
    tempo: TempoMap.constant(BPM),
    lookahead: 0.25,
    interval: 0.025,
    source: (from, to) => {
      const out: { tick: number; event: LoopEvent }[] = [];
      for (let loop = Math.floor(from / loopTicks); loop * loopTicks < to; loop++) {
        for (const event of events) {
          const tick = loop * loopTicks + tickOf(event);
          if (tick >= from && tick < to) out.push({ tick, event });
        }
      }
      return out.sort((a, b) => a.tick - b.tick);
    },
    play: ({ tick, event }) => session.play(event, startTime + Math.floor(tick / loopTicks) * LOOP_SECONDS),
    setTimer: (fn, ms) => {
      timer.start(fn, ms);
      return timer;
    },
    clearTimer: () => timer.stop(),
  });
  startTime = audio.currentTime + 0.1;
  scheduler.start(startTime);
  stopLive = () => {
    scheduler.stop();
    timer.dispose();
    out.gain.setTargetAtTime(0, audio.currentTime, 0.01);
    setTimeout(() => out.disconnect(), 200);
  };
}

/** Render the loop (or one part) offline, unmastered. */
async function render(solo: Part | null = null, loops = 1): Promise<Float32Array[]> {
  const seconds = LOOP_SECONDS * loops + TAIL;
  const offline = new OfflineAudioContext(2, Math.round(seconds * SAMPLE_RATE), SAMPLE_RATE);
  const session = buildSession(offline, offline.destination, { realtime: false, solo });
  const events = proofLoop().sort((a, b) => a.bar * 16 + a.step - (b.bar * 16 + b.step));
  for (let loop = 0; loop < loops; loop++) {
    // Ducking needs time order across loops, so kicks are played in order with everything else.
    for (const e of events) session.play(e, 0.05 + loop * LOOP_SECONDS);
  }
  const buffer = await offline.startRendering();
  return [buffer.getChannelData(0), buffer.getChannelData(1)];
}

function download(bytes: Uint8Array, name: string): void {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'audio/wav' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const fmt = (n: number, d = 1) => (Number.isFinite(n) ? n.toFixed(d) : '–');

function reportTable(rows: [string, string][]): void {
  $('#report').innerHTML = rows.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('');
}

async function renderMastered(loops = 2) {
  const t0 = performance.now();
  const mix = await render(null, loops);
  const renderMs = performance.now() - t0;
  const pre = { peak: samplePeak(mix), loudness: loudness(mix, SAMPLE_RATE) };
  const t1 = performance.now();
  const { output, report } = master(mix, SAMPLE_RATE, STREAMING);
  const masterMs = performance.now() - t1;
  return { mix, output, report, pre, renderMs, masterMs };
}

$<HTMLButtonElement>('#play').addEventListener('click', async (e) => {
  const button = e.currentTarget as HTMLButtonElement;
  if (stopLive) {
    stopLive();
    stopLive = null;
    button.textContent = 'Play loop';
    button.setAttribute('aria-pressed', 'false');
    return;
  }
  await playLive();
  button.textContent = 'Stop';
  button.setAttribute('aria-pressed', 'true');
});

$<HTMLButtonElement>('#render').addEventListener('click', async (e) => {
  const button = e.currentTarget as HTMLButtonElement;
  button.disabled = true;
  $('#status').textContent = 'Rendering…';
  const r = await renderMastered(2);
  reportTable([
    ['Length', `${fmt(r.output[0]!.length / SAMPLE_RATE)} s (8 bars twice, at ${BPM} BPM)`],
    ['Mix before mastering', `${fmt(r.pre.loudness.integrated)} LUFS, peak ${fmt(r.pre.peak)} dBFS`],
    ['Mastered loudness', `${fmt(r.report.outputLufs)} LUFS (target ${STREAMING.lufs})`],
    ['True peak', `${fmt(r.report.outputTruePeak)} dBTP (ceiling ${STREAMING.ceiling})`],
    ['Limiter', `${fmt(r.report.maxReductionDb)} dB most reduction`],
    ['Render time', `${fmt(r.renderMs, 0)} ms, mastering ${fmt(r.masterMs, 0)} ms`],
  ]);
  download(encodeWav(r.output, SAMPLE_RATE, 24), 'kumobeat-sound-proof.wav');
  $('#status').textContent = 'Downloaded kumobeat-sound-proof.wav';
  button.disabled = false;
});

// Automated render: the mastered loop and each stem (unmastered) go to the runner as files.
const params = new URLSearchParams(location.search);
if (params.get('auto') === 'render') {
  void (async () => {
    const port = params.get('report') ?? '8772';
    const send = (name: string, bytes: Uint8Array) =>
      fetch(`http://127.0.0.1:${port}/file/${name}`, { method: 'POST', body: bytes as BlobPart, mode: 'no-cors' });
    const results: { name: string; ok: boolean; detail: string }[] = [];
    const data: Record<string, unknown> = {};
    try {
      const r = await renderMastered(2);
      await send('sound-proof.wav', encodeWav(r.output, SAMPLE_RATE, 24));
      data.master = { ...r.report, pre: r.pre, renderMs: r.renderMs, masterMs: r.masterMs };
      results.push({
        name: 'Mastered to −14 LUFS',
        ok: Math.abs(r.report.outputLufs + 14) < 0.3,
        detail: `${fmt(r.report.outputLufs, 2)} LUFS`,
      });
      results.push({ name: 'True peak at or under −1 dBTP', ok: r.report.outputTruePeak <= -1, detail: `${fmt(r.report.outputTruePeak, 2)} dBTP` });
      results.push({ name: 'Mix headroom before mastering', ok: r.pre.peak < -0.5, detail: `peak ${fmt(r.pre.peak, 2)} dBFS` });
      results.push({
        name: 'Limiter works lightly (under 4 dB)',
        ok: r.report.maxReductionDb < 4,
        detail: `${fmt(r.report.maxReductionDb, 2)} dB`,
      });
      results.push({ name: 'Offline render faster than real time', ok: r.renderMs / 1000 < LOOP_SECONDS * 2, detail: `${fmt(r.renderMs, 0)} ms for ${fmt(LOOP_SECONDS * 2)} s` });
      const stems: Record<string, unknown> = {};
      for (const part of PARTS) {
        const stem = await render(part, 1);
        await send(`stem-${part}.wav`, encodeWav(stem, SAMPLE_RATE, 24));
        stems[part] = { lufs: loudness(stem, SAMPLE_RATE).integrated, peak: samplePeak(stem), truePeak: truePeak(stem) };
      }
      data.stems = stems;
      results.push({ name: 'Every stem has sound', ok: Object.values(stems).every((s) => Number.isFinite((s as { lufs: number }).lufs)), detail: PARTS.join(', ') });
    } catch (e) {
      results.push({ name: 'render completed', ok: false, detail: String(e) });
    }
    await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify({ results, data }), mode: 'no-cors' });
  })();
}

// Automated check of the listening-test variants: each renders, meets the targets, and is posted as a WAV.
if (params.get('auto') === 'variants') {
  void (async () => {
    const { renderVariant } = await import('./render.ts');
    const port = params.get('report') ?? '8772';
    const variants: Record<string, import('./render.ts').Variant> = {
      base: {},
      warmth: { sound: { warm: true }, loop: { drift: 6 } },
      harmony: { loop: { harmony: 'rich' } },
      keys: { loop: { keys: 'riff' } },
      groove: { loop: { groove: 1 } },
      darker: { sound: { air: -10, hatTop: 7000 } },
    };
    const results: { name: string; ok: boolean; detail: string }[] = [];
    for (const [name, v] of Object.entries(variants)) {
      try {
        const { channels, report } = await renderVariant(v, 2);
        await fetch(`http://127.0.0.1:${port}/file/variant-${name}.wav`, {
          method: 'POST',
          body: encodeWav(channels, SAMPLE_RATE, 24) as BlobPart,
          mode: 'no-cors',
        });
        results.push({
          name: `variant ${name} renders at target`,
          ok: Math.abs(report.outputLufs + 14) < 0.3 && report.outputTruePeak <= -1,
          detail: `${fmt(report.outputLufs, 2)} LUFS, ${fmt(report.outputTruePeak, 2)} dBTP, limiter ${fmt(report.maxReductionDb, 2)} dB`,
        });
      } catch (e) {
        results.push({ name: `variant ${name} renders`, ok: false, detail: String(e) });
      }
    }
    await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify({ results, data: {} }), mode: 'no-cors' });
  })();
}
