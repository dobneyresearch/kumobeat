// Hook lab (20 Nov, the author: "I'm just not quite getting the hook right… I can't tell where the issue is"): the
// chorus tune of a real piece, played seven ways on one instrument, and a blind comparison of two at a time, tallied,
// so the ear can say which layer of the singer's phrasing helps an instrument and which hurts it.

import { compose } from '../src/compose/compose.ts';
import { fullHook } from '../src/compose/players.ts';
import type { NoteEvent } from '../src/compose/types.ts';
import { PPQ } from '../src/core/time.ts';
import { FAMILIES } from '../src/families/index.ts';
import { createReverb } from '../src/sound/fx/space.ts';
import { Accordion, Lead, SoftSquare, Whistle } from '../src/sound/instruments/classic.ts';
import { Guitar } from '../src/sound/instruments/guitar.ts';
import { loadSampleSet, Sampler } from '../src/sound/instruments/sampler.ts';
import { Bass, Pluck } from '../src/sound/instruments/synths.ts';
import type { Instrument, Note } from '../src/sound/instruments/types.ts';
import { PLAYINGS, SUNG, Voice } from '../src/sound/instruments/voice.ts';
import { SINGING_SETS, TONGUED_SETS, type SetName } from '../src/sound/session.ts';

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const BAR = 4 * PPQ;

const RECORDED = ['flute', 'clarinet', 'sax', 'violin', 'harmonica', 'ocarina', 'trumpet', 'vibes', 'marimba'] as const;
const SYNTHS = ['pluck', 'whistle', 'accordion', 'lead', 'square', 'guitar', 'voice'] as const;
type Inst = (typeof RECORDED)[number] | (typeof SYNTHS)[number];

/** The seven ways. */
const VARIANTS = [
  { id: 'plain', title: '1 · Plain (no phrasing)' },
  { id: 'tongued', title: '2 · Tongued only' },
  { id: 'played', title: '3 · As played now' },
  { id: 'sung', title: '4 · The full singer (before today)' },
  { id: 'voice', title: '5 · The voice alone' },
  { id: 'doubled', title: '6 · Voice and instrument' },
  { id: 'old', title: '7 · Full singer, no effort' },
] as const;
type Variant = (typeof VARIANTS)[number]['id'];

const sets = new Map<string, Awaited<ReturnType<typeof loadSampleSet>>>();
async function set(name: string) {
  if (!sets.has(name)) sets.set(name, await loadSampleSet(`/sounds/${name}`));
  return sets.get(name)!;
}

/** The instrument, playing all of the singer's phrasing or only its own part of it. */
async function make(ctx: BaseAudioContext, inst: Inst, full: boolean, effort = true): Promise<Instrument> {
  if ((RECORDED as readonly string[]).includes(inst)) {
    const name = inst as SetName;
    const playing = full ? (effort ? SUNG : { ...SUNG, effort: 0 }) : (PLAYINGS[name] ?? SUNG);
    return new Sampler(ctx, await set(name), { colour: { cents: 6 }, ...(SINGING_SETS[name] ? { sings: SINGING_SETS[name], tongue: TONGUED_SETS[name], playing } : {}) });
  }
  switch (inst) {
    case 'pluck':
      return new Pluck(ctx);
    case 'whistle':
      return new Whistle(ctx);
    case 'accordion':
      return new Accordion(ctx);
    case 'lead':
      return new Lead(ctx);
    case 'square':
      return new SoftSquare(ctx);
    case 'guitar':
      return new Guitar(ctx, 'crunch', undefined, 1.3);
    default:
      return new Voice(ctx);
  }
}

/** The tune of a piece's first chorus (four bars), and its band, as notes from the chorus's start. */
function phrase(): { tune: NoteEvent[]; band: NoteEvent[]; start: number; bpm: number } {
  const f = FAMILIES[$<HTMLSelectElement>('#style').value]!;
  const c = compose(f, Number($<HTMLInputElement>('#seed').value) || 1, { chapter: 1, words: $<HTMLInputElement>('#words').checked });
  const s = c.sketch.sections.find(fullHook) ?? c.sketch.sections[1]!;
  const start = s.startBar * BAR;
  const bars = Array.from({ length: Math.min(4, s.bars) }, (_, k) => c.bar(s.startBar + k)).flat();
  return { tune: bars.filter((e) => e.role === 'hook'), band: bars.filter((e) => e.role === 'bass' || e.role === 'chords'), start, bpm: c.sketch.bpm };
}

const strip = (e: NoteEvent, keep: 'none' | 'tongue' | 'all'): NoteEvent =>
  keep === 'all' || !e.sing ? e : keep === 'none' ? { ...e, sing: undefined } : { ...e, sing: { ...(e.sing.consonant ? { consonant: e.sing.consonant } : {}), ...(e.sing.stop ? { stop: e.sing.stop } : {}), ...(e.sing.vowel ? { vowel: e.sing.vowel } : {}) } };

let audio: AudioContext | null = null;
let stopAt = 0;

/** Play a version at `at` seconds; returns how long it lasts. */
async function play(variant: Variant, at: number): Promise<number> {
  audio ??= new AudioContext();
  if (audio.state !== 'running') await audio.resume();
  const ctx = audio;
  const inst = $<HTMLSelectElement>('#inst').value as Inst;
  const { tune, band, start, bpm } = phrase();
  const sec = (tick: number) => ((tick - start) / PPQ) * (60 / bpm);
  const out = ctx.createGain();
  out.gain.value = 0.8;
  const verb = createReverb(ctx, 1.8);
  const send = ctx.createGain();
  send.gain.value = 0.25;
  out.connect(ctx.destination);
  out.connect(send).connect(verb.input);
  verb.output.connect(ctx.destination);
  const sound = (i: Instrument, notes: NoteEvent[], gain = 1) => {
    const g = ctx.createGain();
    g.gain.value = gain;
    i.output.connect(g).connect(out);
    for (const e of notes) i.play({ time: at + sec(e.tick), pitch: e.pitch, velocity: e.velocity, duration: sec(e.tick + e.length) - sec(e.tick), ...(e.sing ? { sing: e.sing } : {}) } as Note);
  };
  if ($<HTMLInputElement>('#band').checked) {
    const piano = new Sampler(ctx, await set('piano'));
    sound(piano, band.filter((e) => e.role === 'chords'), 0.35);
    sound(new Bass(ctx), band.filter((e) => e.role === 'bass'), 0.5);
  }
  if (variant === 'voice' || variant === 'doubled') sound(new Voice(ctx), tune.map((e) => strip(e, 'all')), variant === 'doubled' ? 0.8 : 1);
  if (variant !== 'voice') {
    const full = variant === 'sung' || variant === 'old';
    const keep = variant === 'plain' ? 'none' : variant === 'tongued' ? 'tongue' : 'all';
    sound(await make(ctx, inst, full, variant !== 'old'), tune.map((e) => strip(e, keep)), variant === 'doubled' ? 0.7 : 1);
  }
  const last = Math.max(...tune.map((e) => sec(e.tick + e.length)), 4 * 4 * (60 / bpm));
  return last + 0.5;
}

// ---- Blind pairs and the tally -----------------------------------------------------------------------------

type Result = { style: string; inst: string; a: Variant; b: Variant; pick: number };
const KEY = 'kumobeat.hooklab.results';
const load = (): Result[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Result[];
  } catch {
    return [];
  }
};
const store = (r: Result[]) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(r));
  } catch {
    /* private mode: the tally lasts the page */
  }
};
let results = load();
let pair: [Variant, Variant] | null = null;

function tally(): void {
  const wins = new Map<string, { won: number; heard: number }>();
  for (const r of results) {
    for (const [v, k] of [[r.a, 0], [r.b, 1]] as const) {
      const key = `${r.inst} · ${VARIANTS.find((x) => x.id === v)!.title}`;
      const w = wins.get(key) ?? { won: 0, heard: 0 };
      w.heard++;
      if (r.pick === k) w.won++;
      if (r.pick === -1) w.won += 0.5;
      wins.set(key, w);
    }
  }
  const rows = [...wins.entries()].sort((x, y) => y[1].won / y[1].heard - x[1].won / x[1].heard);
  $('#tally').innerHTML = rows.length
    ? `<table><tr><th>Instrument · version</th><th>Preferred</th><th>Heard</th></tr>${rows.map(([k, w]) => `<tr><td>${k}</td><td>${Math.round((100 * w.won) / w.heard)}%</td><td>${w.heard}</td></tr>`).join('')}</table>`
    : '<p>No comparisons yet.</p>';
}

async function playPair(): Promise<void> {
  if (!pair) return;
  audio ??= new AudioContext();
  const t0 = audio.currentTime + 0.1;
  const first = await play(pair[0], t0);
  await play(pair[1], t0 + first + 0.6);
  stopAt = t0 + first + 0.6;
  $('#pair').textContent = 'Playing the first, then the second…';
  void stopAt;
}

function main(): void {
  for (const f of Object.values(FAMILIES)) $('#style').append(new Option(f.name, f.id));
  $<HTMLSelectElement>('#style').value = 'motown';
  for (const i of [...RECORDED, ...SYNTHS]) $('#inst').append(new Option(i, i));
  $<HTMLSelectElement>('#inst').value = 'clarinet';
  for (const v of VARIANTS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = `▶ ${v.title}`;
    b.addEventListener('click', async () => {
      audio ??= new AudioContext();
      await play(v.id, audio.currentTime + 0.1);
    });
    $('#variants').append(b);
  }
  $('#newpair').addEventListener('click', () => {
    // Two different versions (not the voice alone against the doubled, which differ only by the instrument).
    const ids = VARIANTS.map((v) => v.id);
    const a = ids[Math.floor(Math.random() * ids.length)]!;
    let b = a;
    while (b === a) b = ids[Math.floor(Math.random() * ids.length)]!;
    pair = [a, b];
    void playPair();
  });
  $('#again').addEventListener('click', () => void playPair());
  for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-pick]')) {
    btn.addEventListener('click', () => {
      if (!pair) return;
      results.push({ style: $<HTMLSelectElement>('#style').value, inst: $<HTMLSelectElement>('#inst').value, a: pair[0], b: pair[1], pick: Number(btn.dataset.pick) });
      store(results);
      $('#pair').textContent = `It was ${VARIANTS.find((v) => v.id === pair![0])!.title} then ${VARIANTS.find((v) => v.id === pair![1])!.title}.`;
      pair = null;
      tally();
    });
  }
  $('#copy').addEventListener('click', () => {
    const text = JSON.stringify(results);
    void navigator.clipboard?.writeText(text).catch(() => {});
    $('#pair').textContent = `Copied ${results.length} comparisons.`;
  });
  $('#clear').addEventListener('click', () => {
    results = [];
    store(results);
    tally();
  });
  tally();
}

/** ?auto=1: every instrument, every way, renders offline and sounds, without errors. */
async function check(port: string): Promise<void> {
  const results: { name: string; ok: boolean; detail: string }[] = [];
  try {
    $<HTMLSelectElement>('#style').value = 'motown';
    const { tune, start, bpm } = phrase();
    add: for (const inst of [...RECORDED, ...SYNTHS]) {
      for (const v of ['plain', 'played', 'sung'] as const) {
        const off = new OfflineAudioContext(2, 48000 * 6, 48000);
        const i = await make(off, inst, v === 'sung');
        i.output.connect(off.destination);
        const sec = (tick: number) => ((tick - start) / PPQ) * (60 / bpm);
        for (const e of tune.map((x) => strip(x, v === 'plain' ? 'none' : 'all'))) i.play({ time: 0.1 + sec(e.tick), pitch: e.pitch, velocity: e.velocity, duration: sec(e.tick + e.length) - sec(e.tick), ...(e.sing ? { sing: e.sing } : {}) } as Note);
        const b = await off.startRendering();
        const peak = b.getChannelData(0).reduce((m, x) => Math.max(m, Math.abs(x)), 0);
        const ok = peak > 0.005 && b.getChannelData(0).every(Number.isFinite);
        results.push({ name: `${inst}, ${v}`, ok, detail: `peak ${peak.toFixed(3)}` });
        if (!ok) continue add;
      }
    }
  } catch (e) {
    results.push({ name: 'hook lab check completed', ok: false, detail: String(e) });
  }
  await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
}

main();
const params = new URLSearchParams(location.search);
if (params.get('auto') === '1' && params.get('report')) void check(params.get('report')!);
