// Learned instruments (LEADS.md, section 4: "DDSP-lite"), against the recordings they were learned from: the same
// phrases on the recorded instrument (the sampler, as the app plays it) and on its harmonic-plus-noise model (one
// continuous voice from the learned timbre). To hear the difference, A/B: the slurs and bends are where the learned
// voice should win (a line, not a string of separate recordings); the timbre is where it must not lose.
//
// ?auto=1 renders each and checks: in tune; the steady timbre close to the recording's (the first ten harmonics);
// about as loud; a slur stays joined (no dip between the notes); a fresh note has an onset of its own.

import type { Inflection } from '../src/core/inflection.ts';
import { attacksLoaded, joinOf, MODELLED, Modelled, prepareModelled, type ModelledName } from '../src/sound/instruments/modelled.ts';
import { loadSampleSet, Sampler, type SampleSet } from '../src/sound/instruments/sampler.ts';
import { neutralColour, type Instrument } from '../src/sound/instruments/types.ts';
import { PLAYINGS } from '../src/sound/instruments/voice.ts';
import { loudness } from '../src/sound/master/loudness.ts';
import { HOOK_RANGE, SINGING_SETS, TONGUED_SETS, type SetName } from '../src/sound/session.ts';
import { encodeWav } from '../src/export/wav.ts';

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const FS = 48000;

type Sung = [at: number, pitch: number, length: number, sing?: Inflection];
/** Each instrument's phrases, in its own range (semitones from its middle note). */
const PHRASES: Record<string, { title: string; notes: (mid: number) => Sung[] }> = {
  line: {
    title: 'A sung line (slides, a scoop, a held note that shakes, a fall)',
    notes: (m) => [
      // (With a chord tone below each, as the composer marks them: a harmonica plays some as double stops.)
      [0, m, 0.28, { consonant: 't', below: 4 }],
      [0.3, m + 2, 0.28, { slideFrom: -2, below: 3 }],
      [0.6, m + 5, 0.9, { scoop: 100, vibrato: 0.8, below: 4 }],
      [1.5, m + 4, 0.3, { consonant: 'd', below: 3 }],
      [1.8, m + 2, 0.3, { slideFrom: 2, below: 3 }],
      [2.1, m, 1.2, { vibrato: 1, swell: 0.5, below: 4 }],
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
  detached: {
    title: 'A line as the tunes play it: notes touching, no glide (slurred, tongued, bowed or breathed, by the player)',
    notes: (m) => [0, 2, 4, 2, 0, 4, 7, 4].map((d, i): Sung => [i * 0.2, m + d, 0.2]),
  },
  long: {
    title: 'Long notes, soft to loud',
    notes: (m) => [[0, m, 1.2, { swell: 0.6 }], [1.4, m + 7, 1.6, { vibrato: 0.8 }]],
  },
};
/** Each instrument's middle note for the phrases (where its tunes sit). */
const MIDDLE: Record<ModelledName, number> = { clarinet: 67, sax: 62, flute: 76, violin: 74, trumpet: 67, trombone: 53, harmonica: 72, cello: 62, oboe: 72, horn: 60 };

/**
 * The instruments with no recordings of their own, only a network (23 Nov): checked against a real player's note
 * (Iowa, in private/references) and levelled against a learned neighbour with recordings of its own.
 */
const LEARNED_ONLY = new Set<ModelledName>(['cello', 'oboe', 'horn']);
const PARTNER: Partial<Record<ModelledName, ModelledName>> = { cello: 'violin', oboe: 'clarinet', horn: 'trumpet' };

const sets = new Map<string, Promise<SampleSet>>();
const setOf = (name: ModelledName) => {
  if (!sets.has(name)) sets.set(name, loadSampleSet(`/sounds/${name}`));
  return sets.get(name)!;
};

/** The instrument: learned, or recorded as the app plays it (or `raw`: the recording itself, no darkening by touch). */
/** How it is played: recorded (the sampler), learned (the table model), or the learned network (`net`). */
type Way = boolean | 'net';

async function make(ctx: BaseAudioContext, name: ModelledName, learned: Way, raw = false): Promise<Instrument> {
  if (learned) return new Modelled(ctx, name, await prepareModelled(ctx, name, '/', learned === 'net'), neutralColour());
  return new Sampler(ctx, await setOf(name), { ...(raw ? {} : { colour: { cents: 6 } }), sings: SINGING_SETS[name as SetName], tongue: TONGUED_SETS[name as SetName], ...(PLAYINGS[name] ? { playing: PLAYINGS[name] } : {}), ...(raw ? {} : { join: joinOf(name), ...(name === 'harmonica' ? { harmonica: true } : {}) }) });
}

async function render(name: ModelledName, learned: Way, notes: Sung[], seconds = 5, velocity = 0.75, raw = false): Promise<Float32Array> {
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

async function play(name: ModelledName, learned: Way, phrase: string): Promise<void> {
  audio ??= new AudioContext();
  await audio.resume();
  const inst = await make(audio, name, learned);
  inst.output.connect(audio.destination);
  const t0 = audio.currentTime + 0.15;
  for (const [at, pitch, length, sing] of PHRASES[phrase]!.notes(MIDDLE[name])) inst.play({ time: t0 + at, pitch, velocity: 0.75, duration: length, ...(sing ? { sing } : {}) });
}

// ---- Real references ---------------------------------------------------------------------------------------------
// Real players' recordings to compare against, never shipped: the University of Iowa's anechoic notes (trumpet,
// trombone, alto sax, clarinet, flute, violin) and harmonica from Wikimedia Commons, fetched into the ignored
// private/references/instruments/<name>/ with an index.json listing them. Absent on a machine without them.

/** The real instrument's references (Iowa names its sax set "sax", our sample set too). */
async function realFiles(name: ModelledName): Promise<string[]> {
  try {
    const r = await fetch(`/private/references/instruments/${name}/index.json`);
    return r.ok ? ((await r.json()) as string[]) : [];
  } catch {
    return [];
  }
}

let realPlaying: AudioBufferSourceNode | null = null;

async function playReal(name: ModelledName, file: string): Promise<void> {
  audio ??= new AudioContext();
  await audio.resume();
  realPlaying?.stop();
  const buf = await audio.decodeAudioData(await (await fetch(`/private/references/instruments/${name}/${encodeURIComponent(file)}`)).arrayBuffer());
  const src = audio.createBufferSource();
  src.buffer = buf;
  src.connect(audio.destination);
  src.start();
  realPlaying = src;
}

/** A line of buttons: each real recording, named by its note and how it was played (vib, no vib, arco, pizz). */
async function realLine(name: ModelledName): Promise<HTMLElement | null> {
  const files = await realFiles(name);
  if (!files.length) return null;
  const line = document.createElement('p');
  line.textContent = 'Real (reference, a real player, not shipped): ';
  for (const f of files) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = `▶ ${f.replace(/\.(ogg|flac)$/, '').replace(/^(Trumpet|TenorTrombone|AltoSax|BbClar|Flute|Violin|Cello|Oboe|Horn)\./i, '').replace(/\.stereo$/, '').replace(/_/g, ' ')}`;
    b.addEventListener('click', () => void playReal(name, f));
    line.append(b);
  }
  return line;
}

/** The instruments with a learned network as well (tools/train-timbre-net.py, from Iowa's real players). */
const NETS = new Set<ModelledName>();

async function main(): Promise<void> {
  for (const name of MODELLED) {
    const r = await fetch(`/models/${name}-net.json`, { method: 'HEAD' }).catch(() => null);
    if (r?.ok && (r.headers.get('content-type') ?? '').includes('json')) NETS.add(name);
  }
  for (const name of MODELLED) {
    const row = document.createElement('section');
    row.className = 'inst';
    const h = document.createElement('h2');
    h.textContent = name[0]!.toUpperCase() + name.slice(1);
    row.append(h);
    for (const [key, p] of Object.entries(PHRASES)) {
      const line = document.createElement('p');
      line.textContent = `${p.title}: `;
      for (const learned of LEARNED_ONLY.has(name) ? (['net'] as const) : [false, true, ...(NETS.has(name) ? (['net'] as const) : [])]) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = learned === 'net' ? '▶ Learned (network)' : learned ? '▶ Learned (table)' : '▶ Recorded';
        b.addEventListener('click', () => void play(name, learned, key));
        line.append(b);
      }
      row.append(line);
    }
    void realLine(name).then((line) => line && row.append(line));
    $('#rows').append(row);
  }
}

const NOTE_NAMES: Record<string, number> = { C: 0, Db: 1, D: 2, Eb: 3, E: 4, F: 5, Gb: 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 };

/** A real player's notes, decoded, with their pitches from Iowa's names (from private/references; none when absent). */
async function realNotes(name: ModelledName): Promise<{ pitch: number; x: Float32Array }[]> {
  const out: { pitch: number; x: Float32Array }[] = [];
  for (const f of await realFiles(name)) {
    const m = /\.([A-G]b?)(\d)\./.exec(f);
    if (!m) continue;
    const off = new OfflineAudioContext(1, FS, FS);
    const buf = await off.decodeAudioData(await (await fetch(`/private/references/instruments/${name}/${encodeURIComponent(f)}`)).arrayBuffer());
    out.push({ pitch: 12 * (Number(m[2]) + 1) + NOTE_NAMES[m[1]!]!, x: buf.getChannelData(0) });
  }
  return out;
}

type Add = (name: string, ok: boolean, detail: string) => void;

/** The checks for an instrument with only its network (no recordings of its own to stand against). */
async function checkLearnedOnly(name: ModelledName, add: Add, save: (file: string, x: Float32Array) => Promise<unknown>): Promise<void> {
  const mid = MIDDLE[name];
  const f0 = 440 * 2 ** ((mid - 69) / 12);
  const held: Sung[] = [[0, mid, 1.6]];
  const nl = await render(name, 'net', held, 2.2, 1);
  const nc = 1200 * Math.log2(pitchAt(nl, 0.6) / f0);
  add(`${name} (network): in tune`, Math.abs(nc) < 12, `${nc.toFixed(1)} cents`);
  const reals = await realNotes(name);
  if (reals.length) {
    // Each real note where it has settled (half a second past where it first reaches a tenth of its peak), against
    // the network's at the same pitch, played loud as Iowa's are; averaged over the notes (one note is one string,
    // one breath: the network learns them all).
    const diffs: string[] = [];
    let total = 0;
    for (const { pitch, x: real } of reals) {
      const f = 440 * 2 ** ((pitch - 69) / 12);
      let peak = 0;
      for (const v of real) peak = Math.max(peak, Math.abs(v));
      const on = real.findIndex((v) => Math.abs(v) > 0.1 * peak) / FS;
      const ours = await render(name, 'net', [[0, pitch, 1.6]], 2.2, 1);
      const [hr, hl] = [harmonics(real, on + 0.5, f), harmonics(ours, 0.6, f)];
      const pairs = hr.map((v, k) => [v, hl[k]!] as const).filter(([v]) => v > -30);
      const diff = pairs.reduce((s, [a, b]) => s + Math.abs(a - b), 0) / pairs.length;
      total += diff;
      diffs.push(`${pitch}: ${diff.toFixed(1)}`);
    }
    const mean = total / reals.length;
    add(`${name} (network): timbre close to real players'`, mean < 6, `first ten harmonics within ${mean.toFixed(1)} dB on average over ${reals.length} real notes (${diffs.join(', ')})`);
  } else add(`${name} (network): a real reference to compare with`, false, 'none in private/references/instruments');
  // As loud as its neighbour, which is as loud as its own recordings (the same line, each in its own range).
  const partner = PARTNER[name]!;
  const nline = await render(name, 'net', PHRASES.line!.notes(mid));
  const pline = await render(partner, 'net', PHRASES.line!.notes(MIDDLE[partner]));
  const lu = loudness([nline], FS).integrated - loudness([pline], FS).integrated;
  add(`${name} (network): about as loud as the ${partner}`, Math.abs(lu) < 1.5, `${lu >= 0 ? '+' : ''}${lu.toFixed(1)} LU`);
  await save(`network-${name}-line`, nline);
  add(`${name} (network): starts its notes with real players' attacks`, attacksLoaded(name) > 8, `${attacksLoaded(name)} attacks loaded`);
  const joins = joinOf(name);
  const ndet = await render(name, 'net', PHRASES.detached!.notes(mid), 3);
  let ngap = Infinity;
  for (let t = 0.1 + 0.15; t < 0.1 + 0.21; t += 0.002) ngap = Math.min(ngap, rms(ndet, t, 0.005));
  const nbody = rms(ndet, 0.1 + 0.06, 0.1);
  add(`${name} (network): touching notes separate (${joins === 'bow' ? 'a bow change' : 'tongued'})`, ngap < 0.45 * nbody, `×${(ngap / nbody).toFixed(2)} of the note's`);
  await save(`network-${name}-detached`, ndet);
  const leg = await render(name, 'net', PHRASES.legato!.notes(mid), 3);
  let dip = Infinity;
  for (let t = 0.1 + 0.12; t < 0.1 + 0.24; t += 0.005) dip = Math.min(dip, rms(leg, t, 0.01));
  const body = rms(leg, 0.1 + 0.05, 0.1);
  add(`${name} (network): a slur stays joined`, dip > 0.5 * body, `×${(dip / body).toFixed(2)} of the note's`);
  // Across its range: in tune at the bottom and the top of where the session lets it play.
  const range = HOOK_RANGE[name as keyof typeof HOOK_RANGE]!;
  for (const p of [range[0] + 2, range[1] - 2]) {
    const x = await render(name, 'net', [[0, p, 1.2]], 1.8, 0.75);
    const c = 1200 * Math.log2(pitchAt(x, 0.6, 50, 3000) / (440 * 2 ** ((p - 69) / 12)));
    add(`${name} (network): in tune at ${p}`, Math.abs(c) < 15, `${c.toFixed(1)} cents`);
  }
}

async function check(port: string): Promise<void> {
  const results: { name: string; ok: boolean; detail: string }[] = [];
  const add = (name: string, ok: boolean, detail: string) => results.push({ name, ok, detail });
  const save = (file: string, x: Float32Array) => fetch(`http://127.0.0.1:${port}/file/${file}.wav`, { method: 'POST', body: encodeWav([x, x], FS, 24) as BlobPart, mode: 'no-cors' });
  try {
    for (const name of MODELLED) {
      if (LEARNED_ONLY.has(name)) {
        await checkLearnedOnly(name, add, save);
        continue;
      }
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
      // Touching notes with nothing gliding between them: a clarinet or a flute slurs them; a sax or brass tongues
      // each, a fiddle changes bow, a harmonica breathes, and the sound stops for an instant between them (22 Nov: the
      // violin "smooths together instead of separating"; the harmonica slurred "everything together").
      const det = await render(name, true, PHRASES.detached!.notes(mid), 3);
      let gap = Infinity;
      for (let t = 0.1 + 0.15; t < 0.1 + 0.21; t += 0.002) gap = Math.min(gap, rms(det, t, 0.005));
      const dbody = rms(det, 0.1 + 0.06, 0.1);
      const joins = joinOf(name);
      add(
        joins === 'slur' ? `${name}: touching notes slur (it is a slurring player)` : `${name}: touching notes separate (${joins === 'bow' ? 'a bow change' : joins === 'breath' ? 'a breath' : 'tongued'})`,
        joins === 'slur' ? gap > 0.5 * dbody : gap < 0.45 * dbody,
        `lowest level between the first two notes ×${(gap / dbody).toFixed(2)} of the note's`,
      );
      await save(`learned-${name}-detached`, det);
      // The recorded instrument joins its notes the same way (its own recorded attack is the pop).
      const rdet = await render(name, false, PHRASES.detached!.notes(mid), 3);
      let rgap = Infinity;
      for (let t = 0.1 + 0.15; t < 0.1 + 0.21; t += 0.002) rgap = Math.min(rgap, rms(rdet, t, 0.005));
      const rbody = rms(rdet, 0.1 + 0.06, 0.1);
      add(
        joins === 'slur' ? `${name}, recorded: touching notes slur` : `${name}, recorded: touching notes separate`,
        joins === 'slur' ? rgap > 0.5 * rbody : rgap < 0.45 * rbody,
        `lowest level between the first two notes ×${(rgap / rbody).toFixed(2)} of the note's`,
      );
      await save(`recorded-${name}-detached`, rdet);
      // A long note holds to its end as the recording does (22 Nov: the flute "loses a little on the end sustain on
      // the long notes"): the second long note's last third against its middle, learned against recorded.
      const longs = PHRASES.long!.notes(mid);
      const [rl, ln] = [await render(name, false, longs, 3.6), await render(name, true, longs, 3.6)];
      const fade = (x: Float32Array) => 20 * Math.log10(rms(x, 0.1 + 1.4 + 1.1, 0.4) / rms(x, 0.1 + 1.4 + 0.5, 0.4));
      const [fr, fl] = [fade(rl), fade(ln)];
      add(`${name}: a long note holds to its end as recorded`, fl > fr - 2, `last third against the middle: learned ${fl.toFixed(1)} dB, recorded ${fr.toFixed(1)} dB`);
      // And dies away as the recording does: 300 ms after the note's written end, against its last moments.
      const tail = (x: Float32Array) => 20 * Math.log10(rms(x, 0.1 + 3.0 + 0.3, 0.02) / rms(x, 0.1 + 2.8, 0.02));
      const [tr, tl] = [tail(rl), tail(ln)];
      add(`${name}: a long note dies away as recorded`, Math.abs(tl - tr) < 7, `300 ms after its end: learned ${tl.toFixed(0)} dB, recorded ${tr.toFixed(0)} dB`);
      await save(`learned-${name}-long`, ln);
      await save(`recorded-${name}-long`, rl);
      // The learned network (from Iowa's real players), where there is one: in tune, as loud, its joins as the table's.
      if ((await fetch(`/models/${name}-net.json`, { method: 'HEAD' })).headers.get('content-type')?.includes('json')) {
        const nl = await render(name, 'net', held, 2.2, top);
        const nc = 1200 * Math.log2(pitchAt(nl, 0.6) / fAt);
        add(`${name} (network): in tune`, Math.abs(nc) < 12, `${nc.toFixed(1)} cents`);
        const nline = await render(name, 'net', line);
        const nlu = loudness([nline], FS).integrated - loudness([lr], FS).integrated;
        add(`${name} (network): about as loud as recorded`, Math.abs(nlu) < 3, `${nlu >= 0 ? '+' : ''}${nlu.toFixed(1)} LU`);
        await save(`network-${name}-line`, nline);
        add(`${name} (network): starts its notes with real players' attacks`, attacksLoaded(name) > 8, `${attacksLoaded(name)} attacks loaded`);
        const ndet = await render(name, 'net', PHRASES.detached!.notes(mid), 3);
        let ngap = Infinity;
        for (let t = 0.1 + 0.15; t < 0.1 + 0.21; t += 0.002) ngap = Math.min(ngap, rms(ndet, t, 0.005));
        const nbody = rms(ndet, 0.1 + 0.06, 0.1);
        add(`${name} (network): touching notes ${joins === 'slur' ? 'slur' : 'separate'}`, joins === 'slur' ? ngap > 0.5 * nbody : ngap < 0.45 * nbody, `×${(ngap / nbody).toFixed(2)} of the note's`);
      }
      // The harmonica's cupped hands: a held note swells and fades ~5 times a second once it has sounded a moment.
      if (name === 'harmonica') {
        const blocks = Array.from({ length: 24 }, (_, i) => 20 * Math.log10(rms(rl, 0.1 + 1.4 + 0.5 + i * 0.025, 0.025) + 1e-9));
        const swing = Math.max(...blocks) - Math.min(...blocks);
        add('harmonica, recorded: hand tremolo on a held note', swing > 2 && swing < 12, `level swings ${swing.toFixed(1)} dB over 0.6 s`);
      }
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
else void main();
