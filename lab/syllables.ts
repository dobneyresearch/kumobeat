// The syllable bench (22 Nov, the author: "I wonder if it needs to be compared to real syllable pronunciations…
// 'Papa', 'Tata', 'La-la', 'Baba', 'Mama', 'Dada', 'Gaga' all have very clear articulations and differences in sound
// and punch"). Each syllable three ways, to hear and to see side by side: ours (the wordless voice), a reference
// (the IPA chart's recordings from Wikimedia Commons, CC BY-SA 3.0, fetched into private/references/ and never
// shipped), and the author's own (recorded here, saved into private/voice/, never committed).
//
// The pictures are spectrograms: time across, 0–8 kHz up, louder darker. A "t" shows as a thin vertical line (the
// burst) and a haze (the breath) before the vowel's bands; an "s" as a dark block high up; a wah as bands sweeping.

import type { Consonant } from '../src/core/inflection.ts';
import { neutralColour } from '../src/sound/instruments/types.ts';
import { Voice } from '../src/sound/instruments/voice.ts';

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const FS = 48000;

/** Each syllable: its consonant and the IPA chart's recording of it. */
const SYLLABLES: [label: string, c: Consonant, reference: string | null][] = [
  ['pa', 'p', 'Voiceless_bilabial_plosive'],
  ['ba', 'b', 'Voiced_bilabial_plosive'],
  ['ta', 't', 'Voiceless_alveolar_plosive'],
  ['da', 'd', 'Voiced_alveolar_plosive'],
  ['ka', 'k', 'Voiceless_velar_plosive'],
  ['ga', 'g', 'Voiced_velar_plosive'],
  ['ma', 'm', 'Bilabial_nasal'],
  ['na', 'n', 'Alveolar_nasal'],
  ['la', 'l', 'Alveolar_lateral_approximant'],
  ['ra', 'r', 'Alveolar_tap'],
  ['sa', 's', 'Voiceless_alveolar_sibilant'],
  ['sha', 'sh', 'Voiceless_palato-alveolar_sibilant'],
  ['fa', 'f', 'Voiceless_labiodental_fricative'],
  ['va', 'v', 'Voiced_labiodental_fricative'],
  ['ha', 'h', 'Voiceless_glottal_fricative'],
  ['wa', 'w', 'Voiced_labio-velar_approximant'],
];

let audio: AudioContext | null = null;
const ctx = (): AudioContext => (audio ??= new AudioContext());

/** Ours: "Ca-Ca", as the voice sings it (two notes, falling a third). */
async function ours(c: Consonant): Promise<AudioBuffer> {
  const off = new OfflineAudioContext(1, Math.round(1.4 * FS), FS);
  const v = new Voice(off, neutralColour());
  v.output.connect(off.destination);
  v.play({ time: 0.15, pitch: 67, velocity: 0.8, duration: 0.35, sing: { vowel: 'ah', consonant: c } });
  v.play({ time: 0.65, pitch: 64, velocity: 0.8, duration: 0.5, sing: { vowel: 'ah', consonant: c } });
  return off.startRendering();
}

async function fetchAudio(url: string): Promise<AudioBuffer | null> {
  try {
    const r = await fetch(url, { cache: 'no-store' });
    if (!r.ok) return null;
    const bytes = await r.arrayBuffer();
    if (bytes.byteLength < 100) return null;
    return await ctx().decodeAudioData(bytes);
  } catch {
    return null;
  }
}

function play(b: AudioBuffer): void {
  const a = ctx();
  void a.resume();
  const src = a.createBufferSource();
  src.buffer = b;
  src.connect(a.destination);
  src.start();
}

// ---- Spectrogram ------------------------------------------------------------------------------------------------

function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j]!, re[i]!];
      [im[i], im[j]] = [im[j]!, im[i]!];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < len / 2; k++) {
        const wr = Math.cos(ang * k);
        const wi = Math.sin(ang * k);
        const a = i + k;
        const b = a + len / 2;
        const xr = re[b]! * wr - im[b]! * wi;
        const xi = re[b]! * wi + im[b]! * wr;
        re[b] = re[a]! - xr;
        im[b] = im[a]! - xi;
        re[a] = re[a]! + xr;
        im[a] = im[a]! + xi;
      }
    }
  }
}

/** Draw a spectrogram of the buffer's first 1.3 s of sound (from just before it starts), 0–8 kHz. */
function draw(canvas: HTMLCanvasElement, b: AudioBuffer | null): void {
  const g = canvas.getContext('2d')!;
  const { width: W, height: H } = canvas;
  const style = getComputedStyle(document.body);
  g.fillStyle = style.getPropertyValue('--surface') || '#fff';
  g.fillRect(0, 0, W, H);
  if (!b) {
    g.fillStyle = style.getPropertyValue('--muted') || '#888';
    g.font = '13px system-ui';
    g.fillText('none yet', 10, H / 2);
    return;
  }
  const x = b.getChannelData(0);
  const fs = b.sampleRate;
  // From 60 ms before the sound starts.
  let peak = 0;
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  let start = x.findIndex((v) => Math.abs(v) > peak * 0.03);
  start = Math.max(0, start - Math.round(0.06 * fs));
  const n = 512;
  const span = 1.3 * fs;
  const hop = Math.max(1, Math.floor(span / W));
  const top = Math.floor((8000 / fs) * n);
  const cols: Float64Array[] = [];
  let max = -Infinity;
  for (let c = 0; c < W; c++) {
    const re = new Float64Array(n);
    const im = new Float64Array(n);
    const a = start + c * hop;
    for (let i = 0; i < n; i++) re[i] = (x[a + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
    fft(re, im);
    const col = new Float64Array(top);
    for (let k = 0; k < top; k++) {
      col[k] = 10 * Math.log10(re[k]! ** 2 + im[k]! ** 2 + 1e-12);
      max = Math.max(max, col[k]!);
    }
    cols.push(col);
  }
  const img = g.createImageData(W, H);
  const dark = document.documentElement.matches('[data-theme="dark"]') || matchMedia('(prefers-color-scheme: dark)').matches;
  for (let c = 0; c < W; c++) {
    for (let y = 0; y < H; y++) {
      const k = Math.floor(((H - 1 - y) / H) * top);
      const level = Math.max(0, Math.min(1, (cols[c]![k]! - (max - 70)) / 70));
      const v = Math.round(255 * (dark ? level : 1 - level));
      const p = (y * W + c) * 4;
      img.data[p] = v;
      img.data[p + 1] = v;
      img.data[p + 2] = Math.min(255, v + (dark ? 20 : 10));
      img.data[p + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  g.fillStyle = style.getPropertyValue('--muted') || '#888';
  g.font = '11px system-ui';
  g.fillText('8 kHz', 4, 12);
  g.fillText('100 ms', Math.round((0.1 * fs) / hop) - 16, H - 4);
  g.fillRect(Math.round((0.1 * fs) / hop), H - 16, 1, 6);
}

// ---- Recording your own -------------------------------------------------------------------------------------------

async function record(label: string, seconds = 2.5): Promise<Blob> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  const type = MediaRecorder.isTypeSupported('audio/ogg;codecs=opus') ? 'audio/ogg;codecs=opus' : 'audio/webm;codecs=opus';
  const rec = new MediaRecorder(stream, { mimeType: type });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => chunks.push(e.data);
  const done = new Promise<void>((r) => (rec.onstop = () => r()));
  rec.start();
  setTimeout(() => rec.stop(), seconds * 1000);
  await done;
  for (const t of stream.getTracks()) t.stop();
  const blob = new Blob(chunks, { type });
  await fetch(`/__lab/voice/${label}.${type.includes('ogg') ? 'ogg' : 'webm'}`, { method: 'POST', body: blob });
  return blob;
}

async function mine(label: string): Promise<AudioBuffer | null> {
  return (await fetchAudio(`/private/voice/${label}.ogg`)) ?? (await fetchAudio(`/private/voice/${label}.webm`));
}

// ---- The page -----------------------------------------------------------------------------------------------------

function button(text: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = text;
  b.addEventListener('click', onClick);
  return b;
}

async function row(label: string, c: Consonant, reference: string | null): Promise<HTMLElement> {
  const el = document.createElement('section');
  el.className = 'syllable';
  const h = document.createElement('h2');
  h.textContent = `${label}-${label}`;
  el.append(h);
  const grid = document.createElement('div');
  grid.className = 'three';
  el.append(grid);
  const cell = (title: string) => {
    const box = document.createElement('div');
    const t = document.createElement('div');
    t.className = 'who';
    t.textContent = title;
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 130;
    const tools = document.createElement('div');
    tools.className = 'tools';
    box.append(t, canvas, tools);
    grid.append(box);
    return { canvas, tools };
  };
  const o = cell('Ours');
  const r = cell('Reference (IPA chart)');
  const m = cell('Yours');
  const ourBuf = await ours(c);
  draw(o.canvas, ourBuf);
  o.tools.append(button('▶ Play', () => play(ourBuf)));
  const refBuf = reference ? await fetchAudio(`/private/references/${reference}.ogg`) : null;
  draw(r.canvas, refBuf);
  if (refBuf) r.tools.append(button('▶ Play', () => play(refBuf)));
  let myBuf = await mine(label);
  draw(m.canvas, myBuf);
  const playMine = button('▶ Play', () => myBuf && play(myBuf));
  playMine.disabled = !myBuf;
  const rec = button(`● Record “${label}-${label}” (2.5 s)`, () => {
    rec.disabled = true;
    rec.textContent = '● Recording… say it now';
    void record(label)
      .then(async () => {
        myBuf = await mine(label);
        draw(m.canvas, myBuf);
        playMine.disabled = !myBuf;
      })
      .catch((e: unknown) => {
        $('#status').textContent = `Couldn't record: ${String(e)}`;
      })
      .finally(() => {
        rec.disabled = false;
        rec.textContent = `● Record again`;
      });
  });
  m.tools.append(rec, playMine);
  return el;
}

async function main(): Promise<void> {
  for (const [label, c, ref] of SYLLABLES) $('#rows').append(await row(label, c, ref));
  $('#status').textContent = '';
}

/** ?auto=1: the page builds every row, and the references there are decode (no microphone in a check). */
async function check(port: string): Promise<void> {
  const results: { name: string; ok: boolean; detail: string }[] = [];
  try {
    await main();
    const rows = document.querySelectorAll('.syllable').length;
    results.push({ name: 'Syllable bench: a row for every syllable', ok: rows === SYLLABLES.length, detail: `${rows} rows` });
    let decoded = 0;
    for (const [, , ref] of SYLLABLES) if (ref && (await fetchAudio(`/private/references/${ref}.ogg`))) decoded++;
    results.push({ name: 'Syllable bench: references decode (where fetched)', ok: true, detail: `${decoded} of ${SYLLABLES.length}` });
  } catch (e) {
    results.push({ name: 'Syllable bench built', ok: false, detail: String(e) });
  }
  await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
}

const params = new URLSearchParams(location.search);
const port = params.get('report');
if (params.get('auto') === '1' && port) void check(port);
else void main();
