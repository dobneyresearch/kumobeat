// Learned instruments (LEADS.md, section 4: "DDSP-lite"), against the recordings they were learned from: the same
// phrases on the recorded instrument (the sampler, as the app plays it) and on its harmonic-plus-noise model (one
// continuous voice from the learned timbre). To hear the difference, A/B: the slurs and bends are where the learned
// voice should win (a line, not a string of separate recordings); the timbre is where it must not lose.
//
// ?auto=1 renders each and checks: in tune; the steady timbre close to the recording's (the first ten harmonics);
// about as loud; a slur stays joined (no dip between the notes); a fresh note has an onset of its own.

import type { Inflection } from '../src/core/inflection.ts';
import { MODELLED, Modelled, prepareModelled, type ModelledName } from '../src/sound/instruments/modelled.ts';
import { loadSampleSet, Sampler, type SampleSet } from '../src/sound/instruments/sampler.ts';
import { neutralColour, type Instrument } from '../src/sound/instruments/types.ts';
import { PLAYINGS } from '../src/sound/instruments/voice.ts';
import { loudness } from '../src/sound/master/loudness.ts';
import { SINGING_SETS, TONGUED_SETS } from '../src/sound/session.ts';
import { encodeWav } from '../src/export/wav.ts';

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const FS = 48000;

type Sung = [at: number, pitch: number, length: number, sing?: Inflection];
/** Each instrument's phrases, in its own range (semitones from its middle note). */
const PHRASES: Record<string, { title: string; notes: (mid: number) => Sung[] }> = {
  line: {
    title: 'A sung line (slides, a scoop, a held note that shakes, a fall)',
    notes: (m) => [
      [0, m, 0.28, { consonant: 't' }],
      [0.3, m + 2, 0.28, { slideFrom: -2 }],
      [0.6, m + 5, 0.9, { scoop: 100, vibrato: 0.8 }],
      [1.5, m + 4, 0.3, { consonant: 'd' }],
      [1.8, m + 2, 0.3, { slideFrom: 2 }],
      [2.1, m, 1.2, { vibrato: 1, swell: 0.5 }],
      [3.4, m - 3, 0.6, { fall: 220 }],
    ],
  },
  legato: {
    title: 'Legato: a run up and down, slurred',
    notes: (m) => [0, 2, 4, 5, 7, 9, 7, 5, 4, 2, 0].map((d, i, a): Sung => [i * 0.18, m + d, i === a.length - 1 ? 0.8 : 0.2, i ? { slideFrom: a[i - 1]! - d } : { consonant: 't' }]),
  },
  tongued: {
    title: 'Tongued: the same notes, each started afresh',
    notes: (m) => [0, 2, 4, 5, 7, 9, 7, 5, 4, 2, 0].map((d, i, a): Sung => [i * 0.18, m + d, i === a.length - 1 ? 0.8 : 0.15, { consonant: 't' }]),
  },
  long: {
    title: 'Long notes, soft to loud',
    notes: (m) => [[0, m, 1.2, { swell: 0.6 }], [1.4, m + 7, 1.6, { vibrato: 0.8 }]],
  },
};
/** Each instrument's middle note for the phrases (where its tunes sit). */
const MIDDLE: Record<ModelledName, number> = { clarinet: 67, sax: 62, flute: 76, violin: 74, trumpet: 67, trombone: 53, harmonica: 72 };

const sets = new Map<string, Promise<SampleSet>>();
const setOf = (name: ModelledName) => {
  if (!sets.has(name)) sets.set(name, loadSampleSet(`/sounds/${name}`));
  return sets.get(name)!;
};

/** The instrument: learned, or recorded as the app plays it (or `raw`: the recording itself, no darkening by touch). */
async function make(ctx: BaseAudioContext, name: ModelledName, learned: boolean, raw = false): Promise<Instrument> {
  if (learned) return new Modelled(ctx, name, await prepareModelled(ctx, name), neutralColour());
  return new Sampler(ctx, await setOf(name), { ...(raw ? {} : { colour: { cents: 6 } }), sings: SINGING_SETS[name], tongue: TONGUED_SETS[name], ...(PLAYINGS[name] ? { playing: PLAYINGS[name] } : {}) });
}

async function render(name: ModelledName, learned: boolean, notes: Sung[], seconds = 5, velocity = 0.75, raw = false): Promise<Float32Array> {
  const off = new OfflineAudioContext(1, Math.round(seconds * FS), FS);
  const inst = await make(off, name, learned, raw);
  inst.output.connect(off.destination);
  for (const [at, pitch, length, sing] of notes) inst.play({ time: 0.1 + at, pitch, velocity, duration: length, ...(sing ? { sing } : {}) });
  return (await off.startRendering()).getChannelData(0);
}

// ---- Measures -----------------------------------------------------------------------------------------------------

/** The first `count` harmonics' levels (dB, against the strongest) of a steady stretch at a known pitch. */
function harmonics(x: Float32Array, from: number, f0: number, count = 10): number[] {
  // 4096 samples (85 ms), as the learning tool measures: a longer window smears a wide vibrato's upper harmonics.
  const n = 4096;
  const a = Math.round(from * FS);
  const out: number[] = [];
  for (let k = 1; k <= count; k++) {
    let best = 0;
    for (let c = -30; c <= 30; c += 5) {
      const f = k * f0 * 2 ** (c / 1200);
      let re = 0;
      let im = 0;
      const w = (2 * Math.PI * f) / FS;
      for (let i = 0; i < n; i++) {
        const v = (x[a + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
        re += v * Math.cos(w * i);
        im -= v * Math.sin(w * i);
      }
      best = Math.max(best, Math.hypot(re, im));
    }
    out.push(best);
  }
  const top = Math.max(...out);
  return out.map((v) => 20 * Math.log10(Math.max(1e-9, v / top)));
}

function rms(x: Float32Array, from: number, seconds: number): number {
  let s = 0;
  const a = Math.round(from * FS);
  const n = Math.round(seconds * FS);
  for (let i = a; i < a + n; i++) s += (x[i] ?? 0) ** 2;
  return Math.sqrt(s / n);
}

/** The pitch, by autocorrelation, of a stretch (Hz). */
function pitchAt(x: Float32Array, from: number, lo = 60, hi = 2000): number {
  const n = 4096;
  const a = Math.round(from * FS);
  let best = 0;
  let bestLag = 0;
  const vals: number[] = [];
  for (let lag = Math.floor(FS / hi); lag <= Math.floor(FS / lo); lag++) {
    let s = 0;
    for (let i = 0; i < n; i++) s += (x[a + i] ?? 0) * (x[a + i + lag] ?? 0);
    vals[lag] = s;
    best = Math.max(best, s);
  }
  for (let lag = Math.floor(FS / hi) + 1; lag < Math.floor(FS / lo); lag++) {
    const v = vals[lag]!;
    if (v > vals[lag - 1]! && v >= vals[lag + 1]! && v > 0.85 * best) {
      bestLag = lag;
      const l = vals[lag - 1]!;
      const r = vals[lag + 1]!;
      return FS / (lag + (l - r) / (2 * (l - 2 * v + r) || 1));
    }
  }
  return bestLag ? FS / bestLag : 0;
}

// ---- The page -----------------------------------------------------------------------------------------------------

let audio: AudioContext | null = null;

async function play(name: ModelledName, learned: boolean, phrase: string): Promise<void> {
  audio ??= new AudioContext();
  await audio.resume();
  const inst = await make(audio, name, learned);
  inst.output.connect(audio.destination);
  const t0 = audio.currentTime + 0.15;
  for (const [at, pitch, length, sing] of PHRASES[phrase]!.notes(MIDDLE[name])) inst.play({ time: t0 + at, pitch, velocity: 0.75, duration: length, ...(sing ? { sing } : {}) });
}

function main(): void {
  for (const name of MODELLED) {
    const row = document.createElement('section');
    row.className = 'inst';
    const h = document.createElement('h2');
    h.textContent = name[0]!.toUpperCase() + name.slice(1);
    row.append(h);
    for (const [key, p] of Object.entries(PHRASES)) {
      const line = document.createElement('p');
      line.textContent = `${p.title}: `;
      for (const learned of [false, true]) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = learned ? '▶ Learned' : '▶ Recorded';
        b.addEventListener('click', () => void play(name, learned, key));
        line.append(b);
      }
      row.append(line);
    }
    $('#rows').append(row);
  }
}

async function check(port: string): Promise<void> {
  const results: { name: string; ok: boolean; detail: string }[] = [];
  const add = (name: string, ok: boolean, detail: string) => results.push({ name, ok, detail });
  const save = (file: string, x: Float32Array) => fetch(`http://127.0.0.1:${port}/file/${file}.wav`, { method: 'POST', body: encodeWav([x, x], FS, 24) as BlobPart, mode: 'no-cors' });
  try {
    for (const name of MODELLED) {
      const mid = MIDDLE[name];
      const f0 = 440 * 2 ** ((mid - 69) / 12);
      // At a recorded pitch near the middle and the set's loudest recorded layer, so both draw on the same recording
      // (between recordings the learned voice blends its neighbours, as the sampler doesn't: the violin's 72 is dark
      // and its loud 76 bright, a different string).
      const recorded = (await setOf(name)).samples;
      const at = recorded.map((x) => x.pitch).reduce((a, b) => (Math.abs(b - mid) < Math.abs(a - mid) ? b : a));
      const held: Sung[] = [[0, at, 1.6]];
      const top = Math.max(...recorded.map((x) => x.velocity));
      const [rec, lrn] = [await render(name, false, held, 2.2, top, true), await render(name, true, held, 2.2, top)];
      const fAt = 440 * 2 ** ((at - 69) / 12);
      const p = pitchAt(lrn, 0.6);
      const cents = 1200 * Math.log2(p / fAt);
      add(`${name}: learned, in tune`, Math.abs(cents) < 12, `${cents.toFixed(1)} cents`);
      const [hr, hl] = [harmonics(rec, 0.5, fAt), harmonics(lrn, 0.5, fAt)];
      // Over the harmonics that matter (within 30 dB of the strongest in the recording).
      const pairs = hr.map((v, k) => [v, hl[k]!] as const).filter(([v]) => v > -30);
      const diff = pairs.reduce((s, [a, b]) => s + Math.abs(a - b), 0) / pairs.length;
      add(`${name}: learned timbre close to the recording's`, diff < 6, `first ten harmonics within ${diff.toFixed(1)} dB on average (recorded ${hr.map((v) => v.toFixed(0)).join(' ')}; learned ${hl.map((v) => v.toFixed(0)).join(' ')})`);
      const line = PHRASES.line!.notes(mid);
      const [lr, ll] = [await render(name, false, line), await render(name, true, line)];
      const lu = loudness([ll], FS).integrated - loudness([lr], FS).integrated;
      add(`${name}: learned about as loud as recorded`, Math.abs(lu) < 3, `${lu >= 0 ? '+' : ''}${lu.toFixed(1)} LU`);
      await save(`learned-${name}-line`, ll);
      await save(`recorded-${name}-line`, lr);
      // A slur stays joined: between the first two notes of the legato run, the level never dips far.
      const leg = await render(name, true, PHRASES.legato!.notes(mid), 3);
      let dip = Infinity;
      for (let t = 0.1 + 0.12; t < 0.1 + 0.24; t += 0.005) dip = Math.min(dip, rms(leg, t, 0.01));
      const body = rms(leg, 0.1 + 0.05, 0.1);
      add(`${name}: a slur stays joined`, dip > 0.5 * body, `lowest level across the join ×${(dip / body).toFixed(2)} of the note's`);
      await save(`learned-${name}-legato`, leg);
      // A fresh note has an onset of its own: its first 40 ms differ in brightness from its middle.
      const [on, mid0] = [harmonics(lrn, 0.1, fAt, 6), harmonics(lrn, 0.8, fAt, 6)];
      const moved = on.reduce((s, v, k) => s + Math.abs(v - mid0[k]!), 0) / 6;
      add(`${name}: a fresh note has its learned onset`, moved > 1, `first harmonics move ${moved.toFixed(1)} dB from the onset to the middle`);
    }
  } catch (e) {
    add('learned instruments check completed', false, String(e));
  }
  await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
}

const params = new URLSearchParams(location.search);
const port = params.get('report');
if (params.get('auto') === '1' && port) void check(port);
else main();
