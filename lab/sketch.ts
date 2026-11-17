// Sketch lab: the composer's first real output, heard. Pick a family and a seed; the planner and players compose a
// whole sketch, which is rendered with the family's sound palette, mastered, played, and drawn on the timeline.
// ?auto=1 renders every family at seed 1 and posts WAVs and measurements (for the browser check).

import { compose, type Composition } from '../src/compose/compose.ts';
import type { NoteEvent } from '../src/compose/types.ts';
import { BAR, BEAT, type Phase } from '../src/engine/build-drop.ts';
import { PPQ } from '../src/core/time.ts';
import { encodeMidi, type MidiTrack } from '../src/export/midi.ts';
import { encodeWav } from '../src/export/wav.ts';
import { FAMILIES, family as getFamily, type Family } from '../src/families/index.ts';
import { loudness, samplePeak, truePeak } from '../src/sound/master/loudness.ts';
import type { MasterReport } from '../src/sound/master/master.ts';
import { masterInWorker } from '../src/sound/master/master-async.ts';
import { drawTimeline } from '../src/ui/timeline.ts';
import type { LoopEvent, Part, Style } from './proof-loop.ts';
import { buildSession, type SoundOptions } from './proof-session.ts';
import { loadSets, SAMPLE_RATE } from './render.ts';

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const STEP = PPQ / 4;
const LEAD_IN = 0.1;

/** The family's palette as sound options for the session. */
function soundFor(f: Family): { style: Style; sound: Partial<SoundOptions> } {
  const p = f.palette;
  return {
    style: p.pump ? 'house' : 'boombap',
    sound: {
      drums: p.drums,
      perc: p.perc === 'recorded' ? 'recorded' : 'synth',
      keys: p.chords === 'pad' ? 'piano' : p.chords,
      hook: p.hook,
      warm: p.warm,
    },
  };
}

/** Which instrument in the session plays an event. */
function partOf(e: NoteEvent, style: Style, padChords = false): { part: Part; pitch: number } | null {
  if (e.role === 'bass') return { part: 'bass', pitch: e.pitch };
  if (e.role === 'chords') return { part: padChords ? 'pad' : 'keys', pitch: e.pitch };
  if (e.role === 'hook') return { part: 'hook', pitch: e.pitch };
  if (e.role === 'texture') return { part: 'pad', pitch: e.pitch };
  switch (e.voice) {
    case 'kick':
      return { part: 'kick', pitch: 36 };
    case 'clap':
      return { part: 'clap', pitch: style === 'boombap' ? 38 : 39 };
    case 'snare':
      return { part: 'clap', pitch: 38 };
    case 'hat':
      return { part: 'hat', pitch: 42 };
    case 'openhat':
      return { part: 'hat', pitch: 46 };
    case 'shaker':
      return { part: 'shaker', pitch: 70 };
    case 'conga':
      return { part: 'conga', pitch: e.pitch === 63 ? 64 : 57 };
    case 'perc':
      return { part: 'perc', pitch: e.pitch };
    default:
      return null; // the crash is left out for now
  }
}

interface Rendered {
  composition: Composition;
  family: Family;
  channels: Float32Array[];
  seconds: number;
  report: MasterReport;
  pre: { peak: number; lufs: number };
}

interface SketchOptions {
  intro: 'short' | 'long';
  /** The hook's instrument, or the family's own. */
  hook?: SoundOptions['hook'];
  /** How much each hit and note varies, 0–1. */
  variation: number;
}

const DEFAULTS: SketchOptions = { intro: 'short', variation: 0.7 };

async function renderSketch(f: Family, seed: number, options: SketchOptions = DEFAULTS, solo: Part | null = null): Promise<Rendered> {
  const composition = compose(f, seed, { intro: options.intro });
  const { sketch } = composition;
  const { style, sound: familySound } = soundFor(f);
  const sound = options.hook ? { ...familySound, hook: options.hook } : familySound;
  const sixteenth = 60 / sketch.bpm / 4;
  const seconds = LEAD_IN + sketch.totalBars * 16 * sixteenth + 3;
  const offline = new OfflineAudioContext(2, Math.round(seconds * SAMPLE_RATE), SAMPLE_RATE);
  const sets = await loadSets({ loop: { style }, sound });
  const session = buildSession(offline, offline.destination, {
    realtime: false,
    style,
    sound,
    sets,
    bpm: sketch.bpm,
    variation: options.variation,
    seed,
    solo,
  });
  for (const e of composition.all()) {
    const target = partOf(e, style, f.palette.chords === 'pad');
    if (!target) continue;
    const step = e.tick / STEP;
    const swing = Math.round(step) % 2 === 1 ? sketch.swing : 0;
    const event: LoopEvent = { bar: 0, step: 0, part: target.part, pitch: target.pitch, velocity: e.velocity, length: e.length / STEP, time: (step + swing) * sixteenth };
    session.play(event, LEAD_IN);
  }
  const buffer = await offline.startRendering();
  const raw = [buffer.getChannelData(0), buffer.getChannelData(1)];
  const pre = { peak: samplePeak(raw), lufs: 0 };
  const { output, report } = await masterInWorker(raw, SAMPLE_RATE);
  pre.lufs = report.inputLufs;
  return { composition, family: f, channels: output, seconds, report, pre };
}

function midiFor(c: Composition): Uint8Array {
  const roles: [NoteEvent['role'], string, number, number?][] = [
    ['drums', 'Drums', 10],
    ['bass', 'Bass', 1, 38],
    ['chords', 'Chords', 2, 0],
    ['hook', 'Hook', 3, 81],
    ['texture', 'Pad', 4, 89],
  ];
  const drumPitch: Record<string, number> = { kick: 36, clap: 39, snare: 38, hat: 42, openhat: 46, shaker: 70, conga: 63, crash: 49 };
  const all = c.all();
  const tracks: MidiTrack[] = roles.map(([role, name, channel, program]) => ({
    name,
    channel,
    program,
    notes: all
      .filter((e) => e.role === role)
      .map((e) => ({ tick: e.tick, length: e.length, pitch: e.voice ? (drumPitch[e.voice] ?? e.pitch) : e.pitch, velocity: e.velocity })),
  }));
  return encodeMidi({
    ppq: PPQ,
    tempo: [{ tick: 0, bpm: c.sketch.bpm }],
    meter: [4, 4],
    markers: c.sketch.sections.map((s) => ({ tick: s.startBar * BAR, text: s.template })),
    tracks,
  });
}

function describe(r: Rendered): string {
  const s = r.composition.sketch;
  const names = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  return `${r.family.name} · ${s.bpm} BPM · ${names[s.scale.tonic]} ${s.scale.mode} · ${s.progression.chords.map((c) => c.symbol).join(' – ')} · ${s.sections.map((x) => `${x.template} ${x.bars}`).join(', ')} · ${Math.round(r.seconds - 3)} s`;
}

// ---- Playing it ----------------------------------------------------------------------------------------------

let ctx: AudioContext | null = null;
let playing: { source: AudioBufferSourceNode; startedAt: number; rendered: Rendered } | null = null;
let current: Rendered | null = null;
let drawing = false;

function stop(): void {
  playing?.source.stop();
  playing = null;
}

async function play(r: Rendered): Promise<void> {
  ctx ??= new AudioContext({ latencyHint: 'interactive' });
  await ctx.resume();
  stop();
  const buffer = ctx.createBuffer(2, r.channels[0]!.length, SAMPLE_RATE);
  r.channels.forEach((c, i) => buffer.copyToChannel(c as Float32Array<ArrayBuffer>, i));
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(ctx.destination);
  const startedAt = ctx.currentTime + 0.05;
  source.start(startedAt);
  source.onended = () => {
    if (playing?.source === source) playing = null;
  };
  playing = { source, startedAt, rendered: r };
  if (!drawing) {
    drawing = true;
    requestAnimationFrame(draw);
  }
}

function draw(): void {
  if (!playing || !ctx) {
    drawing = false;
    return;
  }
  const { sketch, intent } = playing.rendered.composition;
  const sixteenth = 60 / sketch.bpm / 4;
  const heard = ctx.currentTime - (ctx.outputLatency || 0) - playing.startedAt - LEAD_IN;
  const tick = (heard / sixteenth) * STEP;
  const sectionAt = (t: number) => sketch.sections.find((s) => t >= s.startBar * BAR && t < (s.startBar + s.bars) * BAR);
  const phaseAt = (t: number): Phase => {
    const s = sectionAt(t);
    return s?.kind === 'build' ? 'build' : s?.kind === 'drop' ? 'drop' : 'groove';
  };
  const s = sectionAt(Math.max(0, tick));
  $('#phase').textContent = s ? `${s.template[0]!.toUpperCase()}${s.template.slice(1)} · bar ${Math.floor(Math.max(0, tick) / BAR) - s.startBar + 1} of ${s.bars}` : '';
  drawTimeline($<HTMLCanvasElement>('#timeline'), {
    tick,
    phaseAt,
    progressAt: (t) => {
      const sec = sectionAt(t);
      return sec ? (t - sec.startBar * BAR) / (sec.bars * BAR) : 0;
    },
    originAt: (t) => (sectionAt(t)?.startBar ?? 0) * BAR,
    isIntro: () => false,
    buildStart: null,
    drop: null,
    energyAt: (t) => intent.at(Math.max(0, t), 'energy'),
    labels: sketch.sections.map((x) => ({ tick: x.startBar * BAR, text: x.template })),
  });
  void BEAT;
  requestAnimationFrame(draw);
}

function download(bytes: Uint8Array, name: string, type: string): void {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function composeAndPlay(): Promise<void> {
  const button = $<HTMLButtonElement>('#go');
  button.disabled = true;
  const f = getFamily($<HTMLSelectElement>('#family').value);
  const seed = Number($<HTMLInputElement>('#seed').value) || 1;
  // Stop the old piece at once, so the wait reads as "composing", not as a frozen player.
  stop();
  $('#phase').textContent = 'Composing…';
  $('#status').textContent = `Composing and rendering ${f.name}, seed ${seed}…`;
  const t0 = performance.now();
  current = await renderSketch(f, seed, {
    intro: $<HTMLSelectElement>('#intro').value as SketchOptions['intro'],
    hook: ($<HTMLSelectElement>('#hook').value || undefined) as SketchOptions['hook'],
    variation: Number($<HTMLInputElement>('#variation').value),
  });
  $('#status').textContent = `${describe(current)} · rendered in ${((performance.now() - t0) / 1000).toFixed(1)} s`;
  button.disabled = false;
  await play(current);
}

for (const f of Object.values(FAMILIES)) {
  const o = document.createElement('option');
  o.value = f.id;
  o.textContent = f.name;
  $<HTMLSelectElement>('#family').append(o);
}
$<HTMLButtonElement>('#go').addEventListener('click', () => void composeAndPlay());
$<HTMLButtonElement>('#another').addEventListener('click', () => {
  const seed = $<HTMLInputElement>('#seed');
  seed.value = String((Number(seed.value) || 1) + 1);
  void composeAndPlay();
});
$<HTMLButtonElement>('#stop').addEventListener('click', stop);
$<HTMLButtonElement>('#wav').addEventListener('click', () => {
  if (current) download(encodeWav(current.channels, SAMPLE_RATE, 24), `kumobeat-${current.family.id}-${current.composition.sketch.seed}.wav`, 'audio/wav');
});
$<HTMLButtonElement>('#mid').addEventListener('click', () => {
  if (current) download(midiFor(current.composition), `kumobeat-${current.family.id}-${current.composition.sketch.seed}.mid`, 'audio/midi');
});

// Automated: render every family at seed 1, post the WAVs, and check loudness and peaks.
const params = new URLSearchParams(location.search);
const port = params.get('report');
if (params.get('auto') === '1' && port) {
  void (async () => {
    const results: { name: string; ok: boolean; detail: string }[] = [];
    for (const f of Object.values(FAMILIES)) {
      try {
        const t0 = performance.now();
        const r = await renderSketch(f, 1);
        const ms = performance.now() - t0;
        await fetch(`http://127.0.0.1:${port}/file/sketch-${f.id}.wav`, { method: 'POST', body: encodeWav(r.channels, SAMPLE_RATE, 24) as BlobPart, mode: 'no-cors' });
        await fetch(`http://127.0.0.1:${port}/file/sketch-${f.id}.mid`, { method: 'POST', body: midiFor(r.composition) as BlobPart, mode: 'no-cors' });
        results.push({
          name: `${f.name}: composes and renders at target`,
          ok: Math.abs(r.report.outputLufs + 14) < 0.3 && truePeak(r.channels) <= -1 && r.pre.peak < 0,
          detail: `${describe(r)}; ${r.report.outputLufs.toFixed(1)} LUFS, ${r.report.outputTruePeak.toFixed(1)} dBTP, limiter ${r.report.maxReductionDb.toFixed(1)} dB; ${(ms / 1000).toFixed(1)} s to render`,
        });
      } catch (e) {
        results.push({ name: `${f.name}: composes and renders`, ok: false, detail: String(e) });
      }
    }
    await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
  })();
}

// Stems: each part of one piece alone (unmastered), with its deep-bass content, to find where low end comes from.
if (params.get('auto') === 'stems' && port) {
  void (async () => {
    const f = getFamily(params.get('family') ?? 'boom-bap');
    const results: { name: string; ok: boolean; detail: string }[] = [];
    const parts = (params.get('parts')?.split(',') ?? ['kick', 'clap', 'hat', 'shaker', 'conga', 'bass', 'keys', 'pad', 'hook']) as Part[];
    const hookChoice = params.get('hook') as SoundOptions['hook'] | null;
    for (const part of parts) {
      const composition = compose(f, 1);
      const { sketch } = composition;
      const { style, sound: own } = soundFor(f);
      const sound = hookChoice ? { ...own, hook: hookChoice } : own;
      const sixteenth = 60 / sketch.bpm / 4;
      const seconds = LEAD_IN + sketch.totalBars * 16 * sixteenth + 3;
      const off = new OfflineAudioContext(2, Math.round(seconds * SAMPLE_RATE), SAMPLE_RATE);
      const sets = await loadSets({ loop: { style }, sound });
      const session = buildSession(off, off.destination, { realtime: false, style, sound, sets, bpm: sketch.bpm, variation: 0.6, seed: 1, solo: part });
      for (const e of composition.all()) {
        const target = partOf(e, style, f.palette.chords === 'pad');
        if (!target) continue;
        const step = e.tick / STEP;
        const swing = Math.round(step) % 2 === 1 ? sketch.swing : 0;
        session.play({ bar: 0, step: 0, part: target.part, pitch: target.pitch, velocity: e.velocity, length: e.length / STEP, time: (step + swing) * sixteenth }, LEAD_IN);
      }
      const buf = await off.startRendering();
      const x = buf.getChannelData(0);
      await fetch(`http://127.0.0.1:${port}/file/stem-${f.id}-${part}.wav`, { method: 'POST', body: encodeWav([buf.getChannelData(0), buf.getChannelData(1)], SAMPLE_RATE, 24) as BlobPart, mode: 'no-cors' });
      // Energy below 100 Hz (two-pole low-pass) and in total.
      let lowSum = 0;
      let allSum = 0;
      let y1 = 0;
      let y2 = 0;
      const a = Math.exp((-2 * Math.PI * 100) / SAMPLE_RATE);
      for (const v of x) {
        y1 = (1 - a) * v + a * y1;
        y2 = (1 - a) * y1 + a * y2;
        lowSum += y2 * y2;
        allSum += v * v;
      }
      const db = (s: number) => (10 * Math.log10(s / x.length + 1e-20)).toFixed(1);
      const lufs = loudness([buf.getChannelData(0), buf.getChannelData(1)], SAMPLE_RATE).integrated;
      results.push({ name: `${f.name} ${part}${hookChoice ? ` (hook: ${hookChoice})` : ''}`, ok: true, detail: `loudness ${lufs.toFixed(1)} LUFS; below 100 Hz ${db(lowSum)} dB, all ${db(allSum)} dB` });
    }
    await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
  })();
}
