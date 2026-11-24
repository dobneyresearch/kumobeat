// The guitar listening page (24 Nov): the pluck, the rhythm hand and the string, compared blind, as the voice and the
// winds were. The author on the metal lead: "not an amp problem, but a 'plucking' problem… the pluck itself lacks nuance
// or feel which would give it a more vocal feel by varying the attack". Choices are kept in this browser and saved to
// docs/feasibility/listening/guitar-listen.json; the author's own recordings only to private/guitar/ (never committed).
// ?auto=1 checks that every version renders, differs from the others, and is played at the same loudness.

import type { Inflection, Stroke } from '../src/core/inflection.ts';
import { PPQ } from '../src/core/time.ts';
import { compose } from '../src/compose/compose.ts';
import { HANDS, rhythmHand } from '../src/compose/hand.ts';
import { FAMILIES } from '../src/families/index.ts';
import { rhythmFor } from '../src/families/rhythm.ts';
import { Guitar, LEAD_TONE, preparePlucks, strumDelay, type Amp, type GuitarLead, type Touch } from '../src/sound/instruments/guitar.ts';
import { neutralColour } from '../src/sound/instruments/types.ts';
import { flourishAt } from '../src/sound/session.ts';
import { loudness } from '../src/sound/master/loudness.ts';

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const FS = 48000;
const params = new URLSearchParams(location.search);

interface Ev { at: number; pitch: number; length: number; velocity: number; stroke?: Stroke; sing?: Inflection; flourish?: 'rake' | 'squeal' | undefined }
interface Part { make: (c: BaseAudioContext) => Guitar; evs: Ev[]; level?: number }

async function render(parts: Part[], seconds: number): Promise<AudioBuffer> {
  const off = new OfflineAudioContext(1, Math.round(seconds * FS), FS);
  await preparePlucks(off, '/');
  for (const p of parts) {
    const g = p.make(off);
    const l = off.createGain();
    l.gain.value = p.level ?? 1;
    g.output.connect(l).connect(off.destination);
    for (const e of [...p.evs].sort((a, b) => a.at - b.at)) g.play({ time: 0.15 + e.at, pitch: e.pitch, velocity: e.velocity, duration: e.length, ...(e.stroke ? { stroke: e.stroke } : {}), ...(e.sing ? { sing: e.sing } : {}), ...(e.flourish ? { flourish: e.flourish } : {}) });
  }
  return off.startRendering();
}

/** At one loudness, so a louder version isn't chosen for that. */
function levelled(b: AudioBuffer, target = -23): AudioBuffer {
  const x = b.getChannelData(0);
  const gain = 10 ** ((target - loudness([x, x], b.sampleRate).integrated) / 20);
  const peak = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0) * gain;
  const g = peak > 0.98 ? gain * (0.98 / peak) : gain;
  for (let i = 0; i < x.length; i++) x[i]! *= g;
  return b;
}

// ---- What there is to hear ----------------------------------------------------------------------------------------

/** The lead line of a style's first chorus, as the composer writes it for the guitar, and the chords under it. */
function leadPhrase(style: string, seed: number, bars = 8): { lead: Ev[]; chords: Ev[]; seconds: number; amp: Amp } {
  const f = FAMILIES[style]!;
  const c = compose(f, seed);
  const s = c.sketch.sections.find((x) => x.kind === 'drop') ?? c.sketch.sections[1]!;
  const tick = 60 / c.sketch.bpm / PPQ;
  const lead: Ev[] = [];
  const chords: Ev[] = [];
  for (let b = s.startBar; b < s.startBar + bars && b < c.sketch.totalBars; b++) {
    for (const e of c.bar(b)) {
      const at = (e.tick - s.startBar * 4 * PPQ) * tick;
      if (e.role === 'hook') lead.push({ at, pitch: e.pitch, length: e.length * tick * 0.95, velocity: e.velocity, sing: e.sing ?? {}, flourish: flourishAt(b - s.startBar, (e.tick % (4 * PPQ)) / PPQ, e.length * tick * 0.95) });
      if (e.role === 'chords') chords.push({ at: at + (e.stroke ? strumDelay(e.stroke) : 0), pitch: e.pitch, length: e.length * tick * 0.95, velocity: e.velocity, ...(e.stroke ? { stroke: e.stroke } : {}) });
    }
  }
  return { lead, chords, seconds: bars * 4 * PPQ * tick + 1, amp: rhythmFor(f, seed).amp ?? 'clean' };
}

const TOUCHES: Record<string, Touch> = {
  before: { kind: 'before' },
  picked: { kind: 'picked' },
  'spoken, light': { kind: 'spoken', amount: 0.45 },
  'spoken, strong': { kind: 'spoken', amount: 1 },
  played: { kind: 'played' },
};
/** What the second round compares (24 Nov): the first round's two favourites and the mix made from its notes. */
const ROUND2 = ['before', 'spoken, light', 'played'];
const LEADS: { id: string; title: string; style: string; seed: number; lead: GuitarLead }[] = [
  { id: 'metal-1', title: 'Metal', style: 'metal', seed: 1, lead: 'metal' },
  { id: 'metal-2', title: 'Metal, another piece', style: 'metal', seed: 4, lead: 'metal' },
  { id: 'blues', title: 'Grunge (the blues-rock player)', style: 'grunge', seed: 2, lead: 'blues' },
  { id: 'country', title: 'Country', style: 'country', seed: 3, lead: 'country' },
  { id: 'acoustic', title: 'British beat, on an acoustic', style: 'british-beat', seed: 2, lead: 'acoustic' },
  { id: 'jazz', title: 'Café jazz, a jazz box', style: 'cafe-jazz', seed: 2, lead: 'jazz' },
];

async function leadVersion(l: (typeof LEADS)[number], touch: Touch, band: boolean): Promise<AudioBuffer> {
  const p = leadPhrase(l.style, l.seed);
  const parts: Part[] = [{ make: (c) => new Guitar(c, LEAD_TONE[l.lead], neutralColour(), 1.3, 1, l.lead, false, touch), evs: p.lead }];
  if (band && p.chords.some((e) => e.stroke)) parts.push({ make: (c) => new Guitar(c, p.amp, neutralColour()), evs: p.chords, level: 0.12 });
  return levelled(await render(parts, p.seconds));
}

const SINGLES: { id: string; title: string; notes: Ev[] }[] = [
  // (Each twice, the second a step up, at different dynamics.)
  { id: 'dug', title: 'Dug in (a "t"): choked, bright, the level spiking', notes: [{ at: 0, pitch: 64, length: 0.9, velocity: 0.85, sing: { consonant: 't', vowel: 'ah' } }, { at: 1.4, pitch: 67, length: 0.9, velocity: 0.85, sing: { consonant: 't', vowel: 'ah' } }] },
  { id: 'touched', title: 'Touched (an "l"): dark, a moment late, blooming', notes: [{ at: 0, pitch: 64, length: 0.9, velocity: 0.7, sing: { consonant: 'l', vowel: 'ah' } }, { at: 1.4, pitch: 67, length: 0.9, velocity: 0.7, sing: { consonant: 'l', vowel: 'ah' } }] },
  { id: 'struck', title: 'Struck (a "b"): the pick as usual', notes: [{ at: 0, pitch: 64, length: 0.9, velocity: 0.8, sing: { consonant: 'b', vowel: 'ah' } }, { at: 1.4, pitch: 67, length: 0.9, velocity: 0.8, sing: { consonant: 'b', vowel: 'ah' } }] },
  { id: 'vowels', title: 'The vowels: "boo, bah, bee" on one note', notes: (['oo', 'ah', 'ee'] as const).map((vowel, i) => ({ at: i * 1.1, pitch: 64, length: 0.8, velocity: 0.8, sing: { consonant: 'b' as const, vowel } })) },
  { id: 'raked', title: 'Raked into: several phrase starts, some raked', notes: [64, 66, 67, 69].map((pitch, i) => ({ at: i * 1.0, pitch, length: 0.6, velocity: 0.9, sing: { consonant: 't' as const, vowel: 'ah' as const } })) },
  { id: 'squeal', title: 'The squeal (metal): long notes struck hard, some squealing', notes: [69, 71, 72, 74].map((pitch, i) => ({ at: i * 1.3, pitch, length: 1, velocity: 0.95, sing: { consonant: 'k' as const, vowel: 'ah' as const, vibrato: 0.8 } })) },
];

/** A verse (four bars) and a chorus (four) of a style's rhythm guitar, with the hand or as it was strummed. */
function rhythmPart(style: string, playing: string, on: boolean, full = false): { evs: Ev[]; amp: Amp; seconds: number } {
  rhythmHand.on = on;
  rhythmHand.full = full;
  const f = FAMILIES[style]!;
  let seed = 1;
  while (seed < 400 && rhythmFor(f, seed).playing !== playing) seed++;
  const c = compose(f, seed);
  const tick = 60 / c.sketch.bpm / PPQ;
  const evs: Ev[] = [];
  let at = 0;
  const seen = new Set<boolean>();
  for (const s of c.sketch.sections) {
    const chorus = s.kind === 'drop' || s.template === 'hook';
    if (s.kind === 'intro' || s.kind === 'break' || s.kind === 'build' || !s.roles.includes('chords') || seen.has(chorus)) continue;
    seen.add(chorus);
    const bars = Math.min(8, s.bars);
    for (let b = s.startBar; b < s.startBar + bars; b++)
      for (const e of c.bar(b)) if (e.role === 'chords') evs.push({ at: at + (e.tick - s.startBar * 4 * PPQ) * tick + (e.stroke ? strumDelay(e.stroke) : 0), pitch: e.pitch, length: e.length * tick * 0.95, velocity: e.velocity, ...(e.stroke ? { stroke: e.stroke } : {}) });
    at += bars * 4 * PPQ * tick;
  }
  rhythmHand.on = true;
  rhythmHand.full = false;
  return { evs, amp: rhythmFor(f, seed).amp ?? 'clean', seconds: at + 1 };
}
const RHYTHMS: [key: string, title: string][] = Object.keys(HANDS).map((k) => {
  const [style, playing] = k.split('/') as [string, string];
  return [k, `${FAMILIES[style]!.name}, ${playing}`];
});
async function rhythmVersion(key: string, on: boolean, full = false): Promise<AudioBuffer> {
  const [style, playing] = key.split('/') as [string, string];
  const p = rhythmPart(style, playing, on, full);
  return levelled(await render([{ make: (c) => new Guitar(c, p.amp, neutralColour()), evs: p.evs }], p.seconds));
}

// ---- Choices, kept as they are made -------------------------------------------------------------------------------

type Answers = Record<string, { order?: string[]; choice?: string; singer?: string; ornate?: string; note?: string }>;
const KEY = 'kumobeat.guitar-listen-2';
let answers: Answers = {};
try {
  answers = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Answers;
} catch {
  // Nothing kept yet.
}
let saving = 0;
function keep(id: string, a: Answers[string]): void {
  answers[id] = { ...answers[id], ...a };
  try {
    localStorage.setItem(KEY, JSON.stringify(answers));
  } catch {
    // Only for this visit.
  }
  clearTimeout(saving);
  saving = window.setTimeout(() => {
    void fetch('/__lab/save', { method: 'POST', body: JSON.stringify({ name: 'guitar-listen-2', answers }) }).then(
      (r) => ($('#status').textContent = r.ok ? `Saved, ${Object.values(answers).filter((x) => x.choice).length} answered.` : 'Kept in this browser (not saved to the project: is this the development server?).'),
      () => ($('#status').textContent = 'Kept in this browser.'),
    );
  }, 400);
}

let audio: AudioContext | null = null;
let playing: { src: AudioBufferSourceNode; button: HTMLElement } | null = null;
function stop(): void {
  playing?.src.stop();
  playing?.button.classList.remove('now');
  playing = null;
}
async function sound(get: () => Promise<AudioBuffer>, button: HTMLElement): Promise<void> {
  const again = playing?.button === button;
  stop();
  if (again) return;
  audio ??= new AudioContext();
  await audio.resume();
  button.classList.add('now');
  try {
    const b = await get();
    const src = audio.createBufferSource();
    src.buffer = b;
    src.connect(audio.destination);
    stop();
    button.classList.add('now');
    playing = { src, button };
    src.onended = () => {
      if (playing?.src === src) stop();
    };
    src.start();
  } catch (e) {
    button.classList.remove('now');
    $('#status').textContent = `Could not play it: ${String(e)}`;
  }
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', cls = ''): HTMLElementTagNameMap[K] => {
  const n = document.createElement(tag);
  if (text) n.textContent = text;
  if (cls) n.className = cls;
  return n;
};
const cached = (make: () => Promise<AudioBuffer>) => {
  let b: Promise<AudioBuffer> | null = null;
  return () => (b ??= make());
};

/** Versions played blind under letters (an order kept for the trial), and what to choose between them. */
function blind(box: HTMLElement, id: string, title: string, versions: Record<string, () => Promise<AudioBuffer>>, asks: [key: 'choice' | 'singer' | 'ornate', text: string][]): void {
  const names = Object.keys(versions);
  let order = answers[id]?.order;
  if (!order || order.length !== names.length || order.some((n) => !names.includes(n))) {
    order = [...names];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    answers[id] = { ...answers[id], order };
  }
  const fixed = order;
  const t = el('div', '', 'trial');
  t.append(el('h3', title));
  const plays = el('div', '', 'row');
  plays.append(el('span', 'Play', 'ask'));
  fixed.forEach((name, i) => {
    const b = el('button', `▶ ${'ABCD'[i]}`);
    const get = cached(versions[name]!);
    b.addEventListener('click', () => void sound(get, b));
    plays.append(b);
  });
  t.append(plays);
  for (const [key, text] of asks) {
    const row = el('div', '', 'row');
    row.append(el('span', text, 'ask'));
    const options = [...fixed.map((name, i) => [name, 'ABCD'[i]!] as const), ['none', 'None of them'] as const, ['same', "Can't tell"] as const];
    for (const [name, label] of options) {
      const b = el('button', label);
      b.setAttribute('aria-pressed', String(answers[id]?.[key] === name));
      b.addEventListener('click', () => {
        keep(id, { [key]: name });
        for (const x of row.querySelectorAll('button')) x.setAttribute('aria-pressed', String(x === b));
      });
      row.append(b);
    }
    t.append(row);
  }
  t.append(noteBox(id));
  box.append(t);
}
function noteBox(id: string): HTMLElement {
  const row = el('div', '', 'row');
  const input = el('input');
  input.type = 'text';
  input.placeholder = 'What is right or wrong about it (optional)';
  input.value = answers[id]?.note ?? '';
  input.addEventListener('change', () => keep(id, { note: input.value }));
  row.append(input);
  return row;
}

async function fetchAudio(url: string): Promise<AudioBuffer> {
  audio ??= new AudioContext();
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok || !/audio|ogg|octet/.test(r.headers.get('content-type') ?? '')) throw new Error(`no recording at ${url}`);
  return audio.decodeAudioData(await r.arrayBuffer());
}

// ---- The page ------------------------------------------------------------------------------------------------------

function build(): void {
  for (const l of LEADS) {
    for (const band of l.id === 'metal-1' ? [false, true] : [false]) {
      blind($('#pluck'), `r2/pluck/${l.id}${band ? '/band' : ''}`, `${l.title}${band ? ', over its rhythm guitar' : ''}`, Object.fromEntries(ROUND2.map((n) => [n, () => leadVersion(l, TOUCHES[n]!, band)])), [['choice', 'Most like a real player'], ['singer', 'Most like a voice']]);
    }
  }
  for (const s of SINGLES) {
    const t = el('div', '', 'trial');
    t.append(el('h3', s.title));
    const row = el('div', '', 'row');
    row.append(el('span', 'Play', 'ask'));
    for (const [label, lead, touch] of [['▶ Metal', 'metal', 'spoken, strong'], ['▶ Blues', 'blues', 'spoken, strong'], ['▶ Metal, light', 'metal', 'spoken, light'], ['▶ Metal, as it is now', 'metal', 'picked']] as [string, GuitarLead, string][]) {
      const b = el('button', label);
      const get = cached(async () => levelled(await render([{ make: (c) => new Guitar(c, LEAD_TONE[lead], neutralColour(), 1.3, 1, lead, false, TOUCHES[touch]!), evs: s.notes }], s.notes[s.notes.length - 1]!.at + 2)));
      b.addEventListener('click', () => void sound(get, b));
      row.append(b);
    }
    t.append(row);
    const ask = el('div', '', 'row');
    ask.append(el('span', 'The "▶ Metal" version is', 'ask'));
    for (const choice of ['right', 'too much', 'too little', 'wrong']) {
      const b = el('button', choice);
      b.setAttribute('aria-pressed', String(answers[`single/${s.id}`]?.choice === choice));
      b.addEventListener('click', () => {
        keep(`single/${s.id}`, { choice });
        for (const x of ask.querySelectorAll('button')) x.setAttribute('aria-pressed', String(x === b));
      });
      ask.append(b);
    }
    t.append(ask, noteBox(`single/${s.id}`));
    $('#single').append(t);
  }
  for (const [key, title] of RHYTHMS) blind($('#rhythm'), `r2/rhythm/${key}`, title, { before: () => rhythmVersion(key, false), mixed: () => rhythmVersion(key, true), ...(HANDS[key]!.dose ? { hand: () => rhythmVersion(key, true, true) } : {}) }, [['choice', 'Most like a real player'], ['singer', 'Too plain'], ['ornate', 'Too ornate']]);
  for (const take of ['Guitar.mf.sulG.C4B4', 'Guitar.ff.sulB.C5Gb5']) {
    const real = cached(() => fetchAudio(`/private/training/iowa/guitar/${take}.mono.ogg`));
    const first = take.includes('C4B4') ? 60 : 72;
    const version = (ours: boolean) => async () => {
      const r = await real();
      const x = r.getChannelData(0);
      const fs = r.sampleRate;
      // The first four notes of the run: where it leaps up after falling quiet.
      const at: number[] = [];
      const w = Math.round(0.02 * fs);
      let peak = 0;
      for (const v of x) peak = Math.max(peak, Math.abs(v));
      let last = -1;
      for (let i = w; i + w < x.length && at.length < 5; i += w) {
        let a = 0;
        let b = 0;
        for (let k = 0; k < w; k++) {
          a = Math.max(a, Math.abs(x[i - k]!));
          b = Math.max(b, Math.abs(x[i + k]!));
        }
        if (b > 0.12 * peak && b > 3 * a && (last < 0 || i - last > 0.5 * fs)) {
          at.push(i / fs);
          last = i;
        }
      }
      const notes = at.slice(0, 4);
      if (!notes.length) throw new Error('no notes found in the recording');
      const gap = 1.3;
      const len = notes.length * gap + 0.3;
      const off = new OfflineAudioContext(1, Math.round(len * FS), FS);
      if (!ours) {
        notes.forEach((t, i) => {
          const s = off.createBufferSource();
          s.buffer = r;
          const g = off.createGain();
          g.gain.setValueAtTime(1, i * gap + 1.2);
          g.gain.linearRampToValueAtTime(0, i * gap + 1.29);
          s.connect(g).connect(off.destination);
          s.start(i * gap + 0.05, Math.max(0, t - 0.02), gap);
        });
        return levelled(await off.startRendering());
      }
      return levelled(await render([{ make: (c) => new Guitar(c, 'nylon', neutralColour(), 1.3, 1, 'nylon'), evs: notes.map((_, i) => ({ at: i * gap - 0.08 + 0.08, pitch: first + i, length: 1.15, velocity: take.includes('ff') ? 0.95 : 0.75, sing: {} })) }], len));
    };
    blind($('#string'), `r2/string/${take}`, take.includes('ff') ? 'High and hard' : 'In the middle', { real: version(false), ours: version(true) }, [['choice', 'Which is the real guitar?']]);
  }
  void (async () => {
    const box = $('#real');
    try {
      const list = (await (await fetch('/private/references/instruments/guitar/index.json', { cache: 'no-store' })).json()) as string[];
      for (const f of list) {
        const b = el('button', `▶ ${f.replace(/\.ogg$/, '').replace(/_/g, ' ').slice(0, 44)}`);
        const get = cached(() => fetchAudio(`/private/references/instruments/guitar/${encodeURIComponent(f)}`));
        b.addEventListener('click', () => void sound(get, b));
        box.append(b);
      }
    } catch {
      box.append(el('span', 'None on this computer.', 'done'));
    }
  })();
  const TAKES: [id: string, what: string][] = [
    ['same-medium', 'One note in the middle (G string, 5th fret), plucked three times, medium'],
    ['same-soft', 'The same note three times, as soft as you can with a pick'],
    ['same-hard', 'The same note three times, dug in hard'],
    ['finger', 'The same note three times with your thumb or a finger, not a pick'],
    ['bridge', 'The same note picked right by the bridge, then halfway up the string'],
    ['choked', 'A hard pluck with the strings muted by the left hand (a dead "chk"), three times'],
    ['palm', 'The low E string, palm muted, three times'],
    ['rake', 'Drag the pick across two muted strings into a note, three times'],
    ['hammer', 'Pluck, then hammer on two frets up without plucking again, three times'],
    ['pull', 'Fret the higher note, pluck, and pull off to the lower one, three times'],
    ['bend', 'Pluck and bend up, however far it goes, three times'],
    ['squeal', 'If you can: a pinch harmonic (the thumb catching the string). Skip it if not'],
    ['down-up', 'One note, down and up strokes, eight of them, steadily'],
    ['strum', 'Any chord you know, strummed down and up slowly, four times'],
  ];
  for (const [id, what] of TAKES) {
    const row = el('div', '', 'row');
    row.append(el('span', what, 'ask'));
    const rec = el('button', '● Record');
    const hear = el('button', '▶ Hear it');
    rec.addEventListener('click', () => void record(id, rec));
    hear.addEventListener('click', () => void sound(async () => fetchAudio(`/private/guitar/${id}.ogg`).catch(() => fetchAudio(`/private/guitar/${id}.webm`)), hear));
    row.append(rec, hear);
    $('#record').append(row);
  }
  $('#status').textContent = `${Object.values(answers).filter((x) => x.choice).length} answered so far.`;
}

async function record(id: string, button: HTMLButtonElement): Promise<void> {
  stop();
  button.disabled = true;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    const type = MediaRecorder.isTypeSupported('audio/ogg;codecs=opus') ? 'audio/ogg;codecs=opus' : 'audio/webm;codecs=opus';
    const rec = new MediaRecorder(stream, { mimeType: type, audioBitsPerSecond: 256000 });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => chunks.push(e.data);
    const done = new Promise<void>((r) => (rec.onstop = () => r()));
    rec.start();
    for (let s = 6; s > 0; s--) {
      button.textContent = `● ${s}`;
      await new Promise((r) => setTimeout(r, 1000));
    }
    rec.stop();
    await done;
    for (const t of stream.getTracks()) t.stop();
    const r = await fetch(`/__lab/guitar/${id}.${type.includes('ogg') ? 'ogg' : 'webm'}`, { method: 'POST', body: new Blob(chunks, { type }) });
    $('#status').textContent = r.ok ? `Saved ${id}.` : `Not saved (${r.status}).`;
  } catch (e) {
    $('#status').textContent = `Could not record: ${String(e)}`;
  }
  button.disabled = false;
  button.textContent = '● Record again';
}

// ---- The check -----------------------------------------------------------------------------------------------------

async function check(port: string): Promise<void> {
  const results: { name: string; ok: boolean; detail: string }[] = [];
  const add = (name: string, ok: boolean, detail: string) => results.push({ name, ok, detail });
  try {
    for (const l of LEADS) {
      const p = leadPhrase(l.style, l.seed);
      const all = await Promise.all(Object.values(TOUCHES).map((t) => leadVersion(l, t, false)));
      const lu = all.map((b) => loudness([b.getChannelData(0), b.getChannelData(0)], FS).integrated);
      const diff = (a: AudioBuffer, b: AudioBuffer) => {
        const [x, y] = [a.getChannelData(0), b.getChannelData(0)];
        let d = 0;
        let e = 0;
        for (let i = 0; i < x.length; i++) {
          d += (x[i]! - y[i]!) ** 2;
          e += x[i]! ** 2;
        }
        return d / e;
      };
      const apart = Math.min(...all.flatMap((a, i) => all.slice(i + 1).map((b) => diff(a, b))));
      add(`${l.title}: five versions, all different, at one loudness`, p.lead.length >= 6 && Math.max(...lu) - Math.min(...lu) < 1.5 && apart > 0.05, `${p.lead.length} notes; ${lu.map((x) => x.toFixed(1)).join(', ')} LUFS; ${p.lead.filter((e) => e.sing?.consonant).length} with a consonant`);
    }
    // How much of the way a note is struck comes through the metal amp: the same note struck eight ways (four
    // consonants, two dynamics), the spread of its first 60 ms in brightness and in level.
    for (const [name, touch] of Object.entries(TOUCHES)) {
      for (const amp of ['metal', 'acoustic'] as GuitarLead[]) {
        const evs: Ev[] = (['t', 'l', 'b', 'd'] as const).flatMap((consonant, i) => [0.6, 0.9].map((velocity, j) => ({ at: (2 * i + j) * 1.2, pitch: 64, length: 0.7, velocity, sing: { consonant, vowel: 'ah' as const } })));
        const x = (await render([{ make: (c) => new Guitar(c, LEAD_TONE[amp], neutralColour(), 1.3, 1, amp, false, touch), evs }], 11)).getChannelData(0);
        const tops: number[] = [];
        const levels: number[] = [];
        for (const e of evs) {
          const a = Math.round((0.15 + e.at) * FS);
          let hi = 0;
          let sum = 1e-12;
          for (let i = a; i < a + 0.06 * FS; i++) {
            hi += (x[i]! - 2 * x[i - 1]! + x[i - 2]!) ** 2;
            sum += x[i]! ** 2;
          }
          tops.push(10 * Math.log10(hi / sum));
          levels.push(10 * Math.log10(sum));
        }
        const spread = (v: number[]) => Math.sqrt(v.reduce((p, q) => p + (q - v.reduce((m, n) => m + n, 0) / v.length) ** 2, 0) / v.length);
        add(`What comes through of eight ways to strike a note (${name}, ${amp})`, true, `brightness ${spread(tops).toFixed(1)} dB, level ${spread(levels).toFixed(1)} dB`);
      }
    }
    for (const [key] of RHYTHMS) {
      const [a, b] = [await rhythmVersion(key, false), await rhythmVersion(key, true)];
      const ok = [a, b].every((x) => x.getChannelData(0).every(Number.isFinite) && x.getChannelData(0).some((v) => Math.abs(v) > 0.02));
      add(`Rhythm, ${key}: both render`, ok && key.split('/')[1] !== undefined, `${a.duration.toFixed(1)} s and ${b.duration.toFixed(1)} s`);
    }
    build();
    add('the page is built', document.querySelectorAll('.trial').length >= LEADS.length + SINGLES.length + RHYTHMS.length, `${document.querySelectorAll('.trial').length} trials`);
    // Each kind of button plays (and says so if it can't: the recordings are only on the author's computer).
    for (const [sel, what] of [['#pluck .row button', 'a pluck'], ['#single .row button', 'a single'], ['#rhythm .row button', 'a rhythm'], ['#string .row button', 'a string'], ['#string .row button:nth-of-type(2)', 'the other string'], ['#real button', 'a real player']] as const) {
      $('#status').textContent = '';
      document.querySelector<HTMLButtonElement>(sel)?.click();
      const t = performance.now();
      while (performance.now() - t < 15000 && !playing && !$('#status').textContent) await new Promise((r) => setTimeout(r, 100));
      const said = $('#status').textContent ?? '';
      add(`Playing ${what}`, !!playing || /no recording/.test(said) || !document.querySelector(sel), playing ? 'plays' : said || 'not on this computer');
      stop();
    }
  } catch (e) {
    add('ran', false, String(e));
  }
  await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
}

const port = params.get('report');
if (params.get('auto') === '1' && port) void check(port);
else build();
