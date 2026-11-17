// Sound lab (step 0.3): play the proof loop live, or render it offline, master it and download a WAV.
// Automated use: ?auto=render&report=PORT renders the loop and each stem, posting files and measurements.

import { PPQ, TempoMap } from '../src/core/time.ts';
import { Scheduler } from '../src/engine/scheduler.ts';
import { workerTimer } from '../src/engine/timers.ts';
import { encodeWav } from '../src/export/wav.ts';
import { loudness, samplePeak, truePeak } from '../src/sound/master/loudness.ts';
import { master, STREAMING } from '../src/sound/master/master.ts';
import { BARS, loopInfo, proofLoop, type LoopEvent, type Part, type Style } from './proof-loop.ts';
import { buildSession, PARTS } from './proof-session.ts';
import { loadSets, type Variant } from './render.ts';

/** The variation chosen on the page. */
function chosenVariant(): Variant {
  const on = (id: string) => document.querySelector<HTMLInputElement>(id)?.checked ?? false;
  const style = (document.querySelector<HTMLSelectElement>('#opt-style')?.value ?? 'house') as Style;
  const recorded = on('#opt-drums') ? 'recorded' : 'synth';
  if (style === 'boombap') {
    return { loop: { style, groove: on('#opt-groove') ? 1 : 0 }, sound: { drums: recorded } };
  }
  return {
    sound: {
      keys: on('#opt-piano') ? 'piano' : 'epiano',
      hook: on('#opt-hook') ? 'piano' : 'pluck',
      drums: recorded,
      perc: on('#opt-perc') ? 'recorded' : 'synth',
    },
    loop: { style, keys: on('#opt-riff') ? 'riff' : 'stabs', groove: on('#opt-groove') ? 1 : 0 },
  };
}

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const SAMPLE_RATE = 48000;

let ctx: AudioContext | null = null;
let stopLive: (() => void) | null = null;
/** Live playback statistics, for the long-play soak. */
const liveStats = { events: 0, late: 0, minMargin: Infinity, loops: 0 };

async function playLive(override?: Variant, muted = false): Promise<void> {
  ctx ??= new AudioContext({ latencyHint: 'interactive' });
  if (ctx.state !== 'running') await ctx.resume();
  const audio = ctx;
  const out = audio.createGain();
  out.gain.value = muted ? 0 : 1;
  out.connect(audio.destination);
  const variant = override ?? chosenVariant();
  const sets = await loadSets(variant);
  const style = variant.loop?.style ?? 'house';
  const info = loopInfo(variant.loop);
  const session = buildSession(audio, out, { realtime: true, style, sound: variant.sound, sets });
  const events = proofLoop(variant.loop);
  const loopTicks = BARS * 4 * PPQ;
  const tickOf = (e: LoopEvent) => (e.bar * 16 + e.step) * (PPQ / 4);
  const timer = workerTimer();
  let startTime = 0;
  // The scheduler hands over events by grid position; the session adds swing when it plays them.
  const scheduler = new Scheduler<{ tick: number; event: LoopEvent }>({
    now: () => audio.currentTime,
    tempo: TempoMap.constant(info.bpm),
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
    play: ({ tick, event }, time) => {
      const margin = time - audio.currentTime;
      liveStats.events += 1;
      liveStats.minMargin = Math.min(liveStats.minMargin, margin);
      if (margin < 0) liveStats.late += 1;
      liveStats.loops = Math.floor(tick / loopTicks);
      session.play(event, startTime + Math.floor(tick / loopTicks) * info.seconds);
    },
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

/** Render the default loop (or one part) offline, unmastered. */
async function render(solo: Part | null = null, loops = 1): Promise<Float32Array[]> {
  const { renderRaw } = await import('./render.ts');
  return renderRaw({}, loops, solo);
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
  const { renderRaw } = await import('./render.ts');
  const mix = await renderRaw(chosenVariant(), loops);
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

$<HTMLButtonElement>('#midi').addEventListener('click', async () => {
  const { proofMidi } = await import('./proof-midi.ts');
  const url = URL.createObjectURL(new Blob([proofMidi(chosenVariant().loop) as BlobPart], { type: 'audio/midi' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'kumobeat-sound-proof.mid';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  $('#status').textContent = 'Downloaded kumobeat-sound-proof.mid';
});

$<HTMLButtonElement>('#render').addEventListener('click', async (e) => {
  const button = e.currentTarget as HTMLButtonElement;
  button.disabled = true;
  $('#status').textContent = 'Rendering…';
  const r = await renderMastered(2);
  reportTable([
    ['Length', `${fmt(r.output[0]!.length / SAMPLE_RATE)} s (8 bars twice, at ${loopInfo(chosenVariant().loop).bpm} BPM)`],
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
      results.push({ name: 'Offline render faster than real time', ok: r.renderMs / 1000 < loopInfo().seconds * 2, detail: `${fmt(r.renderMs, 0)} ms for ${fmt(loopInfo().seconds * 2)} s` });
      const stems: Record<string, unknown> = {};
      // Only the parts the proof loop plays (the percussion-section channel, for instance, it doesn't use).
      const played = new Set(proofLoop().map((e) => e.part));
      for (const part of PARTS.filter((p) => played.has(p))) {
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
      'house-perc': { sound: { perc: 'recorded' } },
      boombap: { loop: { style: 'boombap' } },
      'boombap-kit': { loop: { style: 'boombap' }, sound: { drums: 'recorded' } },
      'boombap-kit-groove': { loop: { style: 'boombap', groove: 1 }, sound: { drums: 'recorded' } },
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

// Automated piano check: the samples load, the piano is level-matched with the synth it replaces, and the
// listening-test variants render at target.
if (params.get('auto') === 'piano') {
  void (async () => {
    const { renderRaw, renderVariant } = await import('./render.ts');
    const { loadSampleSet } = await import('../src/sound/instruments/sampler.ts');
    const port = params.get('report') ?? '8772';
    const results: { name: string; ok: boolean; detail: string }[] = [];
    const data: Record<string, unknown> = {};
    try {
      const t0 = performance.now();
      const set = await loadSampleSet('/sounds/piano');
      results.push({ name: 'Piano samples load and decode', ok: set.samples.length === 100, detail: `${set.samples.length} samples in ${fmt(performance.now() - t0, 0)} ms` });
      const lufs = async (v: import('./render.ts').Variant, part: Part) => loudness(await renderRaw(v, 1, part), SAMPLE_RATE).integrated;
      const keysEp = await lufs({ sound: { keys: 'epiano' } }, 'keys');
      const keysPiano = await lufs({ sound: { keys: 'piano' } }, 'keys');
      const hookPluck = await lufs({}, 'hook');
      const hookPiano = await lufs({ sound: { keys: 'piano', hook: 'piano' } }, 'hook');
      data.levels = { keysEp, keysPiano, hookPluck, hookPiano };
      results.push({ name: 'Piano keys level-matched to the electric piano (±1 LU)', ok: Math.abs(keysPiano - keysEp) < 1, detail: `piano ${fmt(keysPiano)} vs EP ${fmt(keysEp)} LUFS` });
      results.push({ name: 'Piano hook level-matched to the pluck (±1 LU)', ok: Math.abs(hookPiano - hookPluck) < 1, detail: `piano ${fmt(hookPiano)} vs pluck ${fmt(hookPluck)} LUFS` });
      const variants: Record<string, import('./render.ts').Variant> = {
        'piano-keys': { sound: { keys: 'piano' } },
        'piano-hook': { sound: { keys: 'piano', hook: 'piano' } },
        'piano-riff': { sound: { keys: 'piano' }, loop: { keys: 'riff' } },
      };
      for (const [name, v] of Object.entries(variants)) {
        const { channels, report } = await renderVariant(v, 2);
        await fetch(`http://127.0.0.1:${port}/file/variant-${name}.wav`, { method: 'POST', body: encodeWav(channels, SAMPLE_RATE, 24) as BlobPart, mode: 'no-cors' });
        results.push({ name: `variant ${name} renders at target`, ok: Math.abs(report.outputLufs + 14) < 0.3 && report.outputTruePeak <= -1, detail: `${fmt(report.outputLufs, 2)} LUFS, ${fmt(report.outputTruePeak, 2)} dBTP` });
      }
    } catch (e) {
      results.push({ name: 'piano check completed', ok: false, detail: String(e) });
    }
    await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify({ results, data }), mode: 'no-cors' });
  })();
}

// Automated MIDI export: as played and on the grid, posted as files.
if (params.get('auto') === 'midi') {
  void (async () => {
    const { proofMidi } = await import('./proof-midi.ts');
    const port = params.get('report') ?? '8772';
    const results: { name: string; ok: boolean; detail: string }[] = [];
    for (const [name, bytes] of [
      ['proof-as-played.mid', proofMidi({ groove: 1 }, true)],
      ['proof-on-grid.mid', proofMidi({ groove: 1 }, false)],
    ] as const) {
      await fetch(`http://127.0.0.1:${port}/file/${name}`, { method: 'POST', body: bytes as BlobPart, mode: 'no-cors' });
      results.push({ name: `${name} written`, ok: bytes.length > 1000, detail: `${bytes.length} bytes` });
    }
    await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
  })();
}

// Level calibration for recorded drums: each recorded part, soloed, against the synth it replaces. Reports the trim
// (dB) that would match them, and passes when every part already matches within 1 LU.
if (params.get('auto') === 'calibrate') {
  void (async () => {
    const { renderRaw } = await import('./render.ts');
    const { RECORDED_TRIM } = await import('./proof-session.ts');
    const port = params.get('report') ?? '8772';
    const results: { name: string; ok: boolean; detail: string }[] = [];
    const data: Record<string, Record<string, number>> = {};
    try {
      for (const style of ['house', 'boombap'] as const) {
        data[style] = {};
        for (const part of Object.keys(RECORDED_TRIM[style]) as Part[]) {
          // Kicks are mostly low boom, which loudness (LUFS) deliberately discounts, so they are matched by plain
          // energy (RMS, dominated by the low end) instead; everything else by loudness.
          const level = (ch: Float32Array[]) => {
            if (part !== 'kick') return loudness(ch, SAMPLE_RATE).integrated;
            let sum = 0;
            for (const c of ch) for (const v of c) sum += v * v;
            return 10 * Math.log10(sum / (ch.length * ch[0]!.length));
          };
          const synth = level(await renderRaw({ loop: { style } }, 1, part));
          const rec = level(await renderRaw({ loop: { style }, sound: { drums: 'recorded', perc: 'recorded' } }, 1, part));
          const trimNow = RECORDED_TRIM[style][part] ?? 0;
          const suggested = Math.round((trimNow + synth - rec) * 10) / 10;
          data[style][part] = suggested;
          results.push({
            name: `${style} ${part}: recorded matches synth (±1 LU)`,
            ok: Math.abs(synth - rec) < 1,
            detail: `synth ${fmt(synth)} vs recorded ${fmt(rec)} ${part === 'kick' ? 'dB RMS' : 'LUFS'}; trim ${fmt(suggested)} dB`,
          });
        }
      }
    } catch (e) {
      results.push({ name: 'calibration completed', ok: false, detail: String(e) });
    }
    await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify({ results, data }), mode: 'no-cors' });
  })();
}

// Long-play soak: the full house mix (recorded piano and percussion) played live, muted, for ?minutes=N.
if (params.get('auto') === 'soak') {
  void (async () => {
    const port = params.get('report') ?? '8772';
    const minutes = Number(params.get('minutes') ?? 60);
    const errors: string[] = [];
    window.addEventListener('error', (e) => errors.push(e.message));
    window.addEventListener('unhandledrejection', (e) => errors.push(String(e.reason)));
    // When the page loaded and when playback began, so a slow start can be told from a stall.
    const loadedAt = performance.now();
    await fetch(`http://127.0.0.1:${port}/file/long-play-start.json`, { method: 'POST', body: JSON.stringify({ loadedAt, at: Date() }), mode: 'no-cors' }).catch(() => undefined);
    await playLive({ sound: { perc: 'recorded' } }, true);
    const audioStart = ctx!.currentTime;
    const t0 = performance.now();
    await fetch(`http://127.0.0.1:${port}/file/long-play-start.json`, { method: 'POST', body: JSON.stringify({ loadedAt, playingAt: t0, at: Date() }), mode: 'no-cors' }).catch(() => undefined);
    const samples: { minute: number; events: number; drift: number }[] = [];
    for (let m = 1; m <= minutes; m++) {
      const due = t0 + m * 60_000;
      // Short waits, so a slowed timer can't stretch a minute into many.
      while (performance.now() < due) await new Promise((r) => setTimeout(r, 1000));
      // Drift between the audio clock and the page clock shows whether audio is running smoothly.
      const drift = (ctx!.currentTime - audioStart) - (performance.now() - t0) / 1000;
      samples.push({ minute: m, events: liveStats.events, drift });
      // Progress every minute, so a run that stalls still leaves evidence.
      const body = JSON.stringify({ samples, liveStats, wallMinutes: (performance.now() - t0) / 60_000 });
      await fetch(`http://127.0.0.1:${port}/file/long-play-progress.json`, { method: 'POST', body, mode: 'no-cors' }).catch(() => undefined);
    }
    (stopLive as (() => void) | null)?.();
    const audioSeconds = ctx!.currentTime - audioStart;
    const results = [
      { name: `Played ${minutes} minutes without errors`, ok: errors.length === 0, detail: errors.slice(0, 3).join(' | ') || `${liveStats.loops} loops, ${liveStats.events} events` },
      { name: 'No sound handed over late', ok: liveStats.late === 0, detail: `${liveStats.late} late; smallest margin ${(liveStats.minMargin * 1000).toFixed(1)} ms` },
      { name: 'Audio clock kept pace with real time', ok: Math.abs(samples[samples.length - 1]!.drift) < 0.5, detail: `audio ${audioSeconds.toFixed(1)} s; drift ${samples[samples.length - 1]!.drift.toFixed(3)} s` },
      (() => {
        const perMinute = samples.map((s, i) => s.events - (samples[i - 1]?.events ?? 0));
        const typical = [...perMinute].sort((a, b) => a - b)[Math.floor(perMinute.length / 2)]!;
        return {
          name: 'Event rate steady minute by minute (within 5%)',
          ok: perMinute.every((n) => Math.abs(n - typical) <= typical * 0.05),
          detail: perMinute.join(', '),
        };
      })(),
    ];
    await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify({ results, data: { samples, liveStats } }), mode: 'no-cors' });
  })();
}

// Variation check: 32 identical notes at variation 0 and 0.6, for the deterministic kick and the sampled piano.
// At 0 each hit is an exact copy; at 0.6 they should differ in level and length (the random sheet applied to sound).
// (Synthesised hats already differ hit to hit, because each uses a different stretch of noise.)
if (params.get('auto') === 'vary') {
  void (async () => {
    const { loadSets } = await import('./render.ts');
    const port = params.get('report') ?? '8772';
    const results: { name: string; ok: boolean; detail: string }[] = [];
    const sets = await loadSets({});
    const { Kick } = await import('../src/sound/instruments/drums.ts');
    const { Sampler } = await import('../src/sound/instruments/sampler.ts');
    // Dry: the instrument straight to the output, so no reverb or delay tail spills into the next note's window.
    const measure = async (part: Part, pitch: number, amount: number) => {
      const fs = 48000;
      const gap = 1.2;
      const off = new OfflineAudioContext(1, Math.round(fs * (32 * gap + 1)), fs);
      const scratch = new OfflineAudioContext(1, 1, fs);
      const session = buildSession(scratch, scratch.destination, {
        realtime: false, style: 'house', sound: {}, sets, variation: amount, seed: 3,
      });
      const instrument = part === 'kick' ? new Kick(off, 55) : new Sampler(off, sets.piano!);
      instrument.output.connect(off.destination);
      for (let i = 0; i < 32; i++) {
        const time = 0.05 + i * gap;
        instrument.play({ time, pitch, velocity: 0.75, duration: 0.25, vary: session.variationAt(part, i * gap) as never });
      }
      const data = (await off.startRendering()).getChannelData(0);
      const energies: number[] = [];
      const lengths: number[] = [];
      for (let i = 0; i < 32; i++) {
        const a = Math.round((0.05 + i * gap) * fs);
        const b = Math.round((0.05 + (i + 1) * gap) * fs) - 1;
        let e = 0;
        let peak = 0;
        for (let k = a; k < b; k++) {
          e += data[k]! * data[k]!;
          peak = Math.max(peak, Math.abs(data[k]!));
        }
        let last = a;
        for (let k = a; k < b; k++) if (Math.abs(data[k]!) > peak * 0.05) last = k;
        energies.push(10 * Math.log10(e + 1e-12));
        lengths.push(((last - a) / fs) * 1000);
      }
      const sd = (v: number[]) => {
        const m = v.reduce((x, y) => x + y, 0) / v.length;
        return Math.sqrt(v.reduce((x, y) => x + (y - m) ** 2, 0) / v.length);
      };
      return { energySd: sd(energies), lengthSd: sd(lengths) };
    };
    try {
      for (const [part, pitch, label] of [['kick', 36, 'kick'], ['keys', 60, 'piano note']] as const) {
        const none = await measure(part, pitch, 0);
        const some = await measure(part, pitch, 0.6);
        results.push({
          name: `Dry, a ${label} is an exact copy at variation 0 and differs at 0.6`,
          ok: none.lengthSd < 1 && none.energySd < 0.05 && some.lengthSd > 3 && some.energySd > 0.2,
          detail: `at 0: level spread ${none.energySd.toFixed(2)} dB, length spread ${none.lengthSd.toFixed(1)} ms; at 0.6: ${some.energySd.toFixed(2)} dB, ${some.lengthSd.toFixed(1)} ms`,
        });
      }
    } catch (e) {
      results.push({ name: 'variation check completed', ok: false, detail: String(e) });
    }
    await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
  })();
}
