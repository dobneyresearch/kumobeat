// Sketch lab: the composer's first real output, heard. Pick a family and a seed; the planner and players compose a
// whole sketch, which is rendered with the family's sound palette, mastered, played, and drawn on the timeline.
// ?auto=1 renders every family at seed 1 and posts WAVs and measurements (for the browser check).

import { chordAt } from '../src/compose/plan.ts';
import { compose, type Composition } from '../src/compose/compose.ts';
import { partOf, soundFor } from '../src/app/route.ts';
import type { NoteEvent } from '../src/compose/types.ts';
import { BAR, BEAT, type Phase } from '../src/engine/build-drop.ts';
import { PPQ } from '../src/core/time.ts';
import { encodeMidi, type MidiTrack } from '../src/export/midi.ts';
import { encodeWav } from '../src/export/wav.ts';
import { swingAt } from '../src/theory/rhythm.ts';
import { FAMILIES, family as getFamily, type Family } from '../src/families/index.ts';
import { loudness, samplePeak, truePeak } from '../src/sound/master/loudness.ts';
import type { MasterReport } from '../src/sound/master/master.ts';
import { masterInWorker } from '../src/sound/master/master-async.ts';
import { drawTimeline } from '../src/ui/timeline.ts';
import type { LoopEvent, Part, Style } from './proof-loop.ts';
import { buildSession, prepareSessions, type SoundOptions } from './proof-session.ts';
import { loadSets, SAMPLE_RATE } from './render.ts';
import { NETWORKS, prepareModelled, prepareVoiceNets, type ModelledName } from '../src/sound/instruments/modelled.ts';
// Lead sound: Learned (?learned=1): the learned voice where the tune is sung (LEADS 18).
const learnedLead = new URLSearchParams(location.search).get('learned') === '1';
import { voiceSource, voiceTone } from '../src/sound/instruments/voice.ts';
import { lyricTone } from '../src/compose/words.ts';
import { applyStyleTrials } from '../src/families/trials.ts';
import { buildPlan } from '../src/compose/players.ts';
import { electricSource } from '../src/sound/instruments/guitar.ts';
import { isLearnedOnly } from '../src/sound/session.ts';

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const STEP = PPQ / 4;
const LEAD_IN = 0.1;

interface Rendered {
  composition: Composition;
  family: Family;
  channels: Float32Array[];
  seconds: number;
  report: MasterReport;
  pre: { peak: number; lufs: number };
  /** The hook rider's report: the tune above the band, ridden and unridden, and its gain at the end. */
  rider: { mean: number | null; raw: number | null; gain: number } | null;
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
  const sound = { ...(options.hook ? { ...familySound, hook: options.hook } : familySound), ...(learnedLead ? { learned: true } : {}) };
  const sixteenth = 60 / sketch.bpm / 4;
  const seconds = LEAD_IN + sketch.totalBars * 16 * sixteenth + 3;
  const offline = new OfflineAudioContext(2, Math.round(seconds * SAMPLE_RATE), SAMPLE_RATE);
  const sets = await loadSets({ loop: { style }, sound });
  if (!solo) await prepareSessions(offline);
  // The learned-only tunes (cello, oboe, horn) need their network loaded first.
  const models = sound.hook && isLearnedOnly(sound.hook)
    ? { [sound.hook]: await prepareModelled(offline, sound.hook as ModelledName, '/', NETWORKS.includes(sound.hook as ModelledName)) }
    : sound.hook === 'voice' && sound.learned
      ? { voice: await prepareVoiceNets(offline, '/') }
      : undefined;
  const session = buildSession(offline, offline.destination, {
    ...(models ? { models } : {}),
    realtime: false,
    style,
    sound,
    sets,
    bpm: sketch.bpm,
    variation: options.variation,
    seed,
    solo,
  });
  // The crescendo's ride (as the live player sets it, bar by bar).
  if (sound.crescendo) for (let bar = 0; bar < sketch.totalBars; bar++) session.setColour({ energy: composition.intent.at(bar * 16 * STEP, 'energy') }, LEAD_IN + bar * 16 * sixteenth);
  for (const e of composition.all()) {
    const target = partOf(e, style, f.palette.chords === 'pad');
    if (!target) continue;
    const step = e.tick / STEP;
    const swing = swingAt(e.tick, sketch.swing, sketch.swingEighths);
    const event: LoopEvent = { bar: 0, step: 0, part: target.part, pitch: target.pitch, velocity: e.velocity, length: e.length / STEP, time: (step + swing) * sixteenth, sing: e.sing, ...(e.front ? { front: e.front } : {}) };
    const bar = Math.floor(e.tick / (16 * STEP));
    const section = sketch.sections.find((x) => bar >= x.startBar && bar < x.startBar + x.bars);
    session.play(event, LEAD_IN, { tick: e.tick, bar, phrase: bar - (section?.startBar ?? 0), kind: section?.kind, root: chordAt(sketch, bar).root });
  }
  let rider: { mean: number | null; raw: number | null; gain: number } | null = null;
  if (session.rider) session.rider.port.onmessage = (e) => (rider = e.data);
  const buffer = await offline.startRendering();
  await new Promise((r) => setTimeout(r, 50));
  const raw = [buffer.getChannelData(0), buffer.getChannelData(1)];
  const pre = { peak: samplePeak(raw), lufs: 0 };
  const { output, report } = await masterInWorker(raw, SAMPLE_RATE);
  pre.lufs = report.inputLufs;
  return { composition, family: f, channels: output, seconds, report, pre, rider };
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

/**
 * What this piece does that is new and easy to miss (18 Dec, the author: "I looked at sketch but didn't realise what I needed to listen
 * to"): the voice first (the intro's bars sung alone) and a spoken verse, with when each comes.
 */
function toListenFor(r: Rendered): string {
  const s = r.composition.sketch;
  const at = (bar: number) => {
    const sec = Math.max(0, Math.round((bar * 4 * 60) / s.bpm + LEAD_IN));
    return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  };
  const out: string[] = [];
  if (s.silences?.[0] === 'acappella') {
    let b = 0;
    while (s.silences[b] === 'acappella') b++;
    out.push(`The voice first: the intro's phrase sung alone from 0:00, the band coming in at ${at(b)}.`);
  }
  if (s.speaks) {
    const sec = s.sections.find((x) => x.id === s.speaks);
    if (sec) out.push(`A spoken verse: from ${at(sec.startBar)} to ${at(sec.startBar + sec.bars)}, the words said over the drums and bass.`);
  }
  // The styles changed on 19 Dec (families/trials.ts; the same seed with ?styles=before for as it was).
  const first = (kind: string) => s.sections.find((x) => x.kind === kind);
  const build = first('build');
  if (build) {
    const plan = buildPlan(s, r.family, build.id);
    out.push(plan.roll ? `The build at ${at(build.startBar)} rolls into the drop (a third of pieces now).` : `The build at ${at(build.startBar)} carries the groove and stops for its last bar, the drop coming in on the silence (no roll).`);
  }
  const chorus = s.sections.find((x) => x.kind === 'drop' || x.template === 'hook');
  const notes: Record<string, string> = {
    metal: "Metal's guitars: the rhythm tighter (the mids scooped, less wool), the lead sustaining into a scream on held notes, its quick runs hammered on and pulled off, a long note after a leap slid into.",
    chanson: 'The waltz lifted: a soft touch on one, a swish on two and three (two a hair early), the bass lighter and shorter.',
    'french-chanson': `No middle section; the accordion held under the choruses${chorus ? ` (from ${at(chorus.startBar)})` : ''}; the voice 2 dB up.`,
    'celtic-air': `The chorus opening out${chorus ? ` at ${at(chorus.startBar)}` : ''}: about 3 dB over the verse.`,
    country: 'The verse told as a story: lines coming in just before the beat, more words on fewer notes, landing on a held note.',
    'euro-disco': "The bass: the verse's figure and the chorus's this piece's own (from nine, not three).",
  };
  if (notes[r.family.id]) out.push(notes[r.family.id]!);
  // The new style (19 Dec): where its parts come.
  if (r.family.id === 'voices') {
    const alone = s.sections.find((x) => x.template === 'alone');
    const first = s.sections.find((x) => x.roles.includes('drums'));
    const choruses = s.sections.filter((x) => x.template === 'chorus');
    out.push(
      `No instruments: ${s.sections[0]!.bars ? 'the voice alone to begin, then ' : ''}the verse half-spoken over stomps and claps${first ? ` (from ${at(first.startBar)})` : ''}; ` +
        `the chorus answered by a group and sung with them, a choir coming in from the second${choruses[1] ? ` (${at(choruses[1].startBar)})` : ''}; ` +
        `${alone ? `the voices alone at ${at(alone.startBar)}, ` : ''}then the last chorus with everyone.`,
    );
  }
  return out.length ? `To listen for: ${out.join(' ')}` : '';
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
  $('#listen').textContent = '';
  $('#status').textContent = `Composing and rendering ${f.name}, seed ${seed}…`;
  const t0 = performance.now();
  current = await renderSketch(f, seed, {
    intro: $<HTMLSelectElement>('#intro').value as SketchOptions['intro'],
    hook: ($<HTMLSelectElement>('#hook').value || undefined) as SketchOptions['hook'],
    variation: Number($<HTMLInputElement>('#variation').value),
  });
  $('#status').textContent = `${describe(current)} · rendered in ${((performance.now() - t0) / 1000).toFixed(1)} s`;
  $('#listen').textContent = toListenFor(current);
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
$<HTMLSelectElement>('#new').addEventListener('change', (e) => {
  const [id, seed] = (e.target as HTMLSelectElement).value.split('/');
  if (!id || !FAMILIES[id]) return;
  $<HTMLSelectElement>('#family').value = id;
  $<HTMLInputElement>('#seed').value = seed!;
  void composeAndPlay();
});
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
// The voice made a person's and fitted to VocalSet (16 Dec; off by default again): ?voice=new.
if (params.get('voice') === 'new') voiceSource.human = true;
// The sung voice made anew (17 Dec, LEADS 22): the default since 18 Dec (round six heard); ?voice=old for the voice before it, the
// band's grit on it again and the singers in the short room as they were. The singers kept out of the short room (voiceTone.open,
// "singing into a bottle"; round seven) since 18 Dec: ?room=on puts them back in it.
if (params.get('voice') === 'old') {
  voiceSource.next = false;
  voiceTone.clean = false;
  voiceTone.open = false;
  voiceTone.home = false;
}
if (params.get('room') === 'on') voiceTone.open = false;
// (English since 19 Dec, the author: "I'd keep English words on - I think that needs a fuller listen over time"; ?words=latin for the
// Latin-like.)
if (params.get('words') === 'latin') lyricTone.english = false;
// The singer's rasp off since round nine (voiceTone.rasp): ?rasp=on for it.
if (params.get('rasp') === 'on') voiceTone.rasp = true;
// Consonants made in the mouth (voiceTone.mouth, LEADS 23; off until heard): ?mouth=on.
if (params.get('mouth') === 'on') voiceTone.mouth = true;
// The electric guitars on the classical guitar's strings, as they were (16 Dec): ?guitar=old.
if (params.get('guitar') === 'old') electricSource.learned = false;
// The style changes of 19 Dec, each with a way back (families/trials.ts): ?builds=old, ?metal=old, ?waltz=old, ?chanson=old,
// ?celtic=old, ?discobass=old,
// ?country=old; ?styles=before for all of them.
applyStyleTrials(params);
const port = params.get('report');
if (params.get('auto') === '1' && port) {
  void (async () => {
    const results: { name: string; ok: boolean; detail: string }[] = [];
    const only = params.get('families')?.split(',');
    for (const f of Object.values(FAMILIES).filter((x) => !only || only.includes(x.id))) {
      try {
        const t0 = performance.now();
        const hookParam = params.get('hook') as SoundOptions['hook'] | null;
        const r = await renderSketch(f, Number(params.get('seed')) || 1, hookParam ? { ...DEFAULTS, hook: hookParam } : DEFAULTS);
        const ms = performance.now() - t0;
        await fetch(`http://127.0.0.1:${port}/file/sketch-${f.id}.wav`, { method: 'POST', body: encodeWav(r.channels, SAMPLE_RATE, 24) as BlobPart, mode: 'no-cors' });
        await fetch(`http://127.0.0.1:${port}/file/sketch-${f.id}.mid`, { method: 'POST', body: midiFor(r.composition) as BlobPart, mode: 'no-cors' });
        results.push({
          name: `${f.name}: composes and renders at target`,
          // The tune held near the band by the hook rider (target −2 dB; within 5 dB either way over a whole piece).
          ok: Math.abs(r.report.outputLufs + 14) < 0.3 && truePeak(r.channels) <= -1 && r.pre.peak < 0 && r.rider?.mean != null && Math.abs(r.rider.mean + 2) <= 5,
          detail: `${describe(r)}; ${r.report.outputLufs.toFixed(1)} LUFS, ${r.report.outputTruePeak.toFixed(1)} dBTP, limiter ${r.report.maxReductionDb.toFixed(1)} dB, peak before mastering ${r.pre.peak.toFixed(1)} dBFS; hook above band ${r.rider?.raw?.toFixed(1) ?? '–'} dB unridden, ${r.rider?.mean?.toFixed(1) ?? '–'} ridden; ${(ms / 1000).toFixed(1)} s to render`,
        });
      } catch (e) {
        results.push({ name: `${f.name}: composes and renders`, ok: false, detail: String(e) });
      }
    }
    // The learned-only tunes (23 Nov) in the styles that use them: the whole piece, the tune held near the band.
    if (!only && !params.get('hook')) {
      const homes: [string, SoundOptions['hook']][] = [['furniture', 'cello'], ['french-chanson', 'cello'], ['furniture', 'oboe'], ['soul-ballad', 'horn']];
      for (const [id, hook] of homes) {
        try {
          const r = await renderSketch(getFamily(id), 1, { ...DEFAULTS, hook });
          results.push({
            name: `${r.family.name} with the learned ${hook}: renders at target, the tune near the band`,
            ok: Math.abs(r.report.outputLufs + 14) < 0.3 && truePeak(r.channels) <= -1 && r.pre.peak < 0 && r.rider?.mean != null && Math.abs(r.rider.mean + 2) <= 5,
            detail: `${describe(r)}; ${r.report.outputLufs.toFixed(1)} LUFS, peak before mastering ${r.pre.peak.toFixed(1)} dBFS; hook above band ${r.rider?.raw?.toFixed(1) ?? '–'} dB unridden, ${r.rider?.mean?.toFixed(1) ?? '–'} ridden`,
          });
          await fetch(`http://127.0.0.1:${port}/file/sketch-${id}-${hook}.wav`, { method: 'POST', body: encodeWav(r.channels, SAMPLE_RATE, 24) as BlobPart, mode: 'no-cors' });
        } catch (e) {
          results.push({ name: `${id} with the learned ${hook}: renders`, ok: false, detail: String(e) });
        }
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
      // (?rate= to try another sample rate: the performance work.)
      const rate = Number(params.get('rate')) || SAMPLE_RATE;
      const off = new OfflineAudioContext(2, Math.round(seconds * rate), rate);
      const sets = await loadSets({ loop: { style }, sound });
      const session = buildSession(off, off.destination, { realtime: false, style, sound, sets, bpm: sketch.bpm, variation: 0.6, seed: 1, solo: part, ...(params.get('lite') ? { lite: true } : {}) });
      let played = 0;
      for (const e of composition.all()) {
        const target = partOf(e, style, f.palette.chords === 'pad');
        if (!target) continue;
        if (target.part === part) played++;
        // (?only=1: only this part's notes, so its render time is its own cost.)
        if (params.get('only') && target.part !== part) continue;
        const step = e.tick / STEP;
        const swing = swingAt(e.tick, sketch.swing, sketch.swingEighths);
        session.play({ bar: 0, step: 0, part: target.part, pitch: target.pitch, velocity: e.velocity, length: e.length / STEP, time: (step + swing) * sixteenth }, LEAD_IN);
      }
      // (How long it takes to render: the part's cost on the audio thread, for the performance work.)
      const r0 = performance.now();
      const buf = await off.startRendering();
      const renderMs = performance.now() - r0;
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
      results.push({ name: `${f.name} ${part}${hookChoice ? ` (hook: ${hookChoice})` : ''}`, ok: true, detail: `${played} notes; loudness ${lufs.toFixed(1)} LUFS; below 100 Hz ${db(lowSum)} dB, all ${db(allSum)} dB; rendered in ${Math.round(renderMs)} ms (${((renderMs / 1000 / buf.duration) * 100).toFixed(1)}% of real time)` });
    }
    await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
  })();
}
