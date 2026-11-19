// Sound library: audition every recorded sample set. Kits show a pad per voice; pitched sets play a chord, an
// arpeggio and a scale. Each kit has a short groove. ?auto=1 checks every voice renders (for the browser check).

import { loadSampleSet, Sampler, type SampleSet } from '../src/sound/instruments/sampler.ts';

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;

export const SETS = ['drumkit', 'percussion', 'piano', 'upright', 'vibes', 'kalimba', 'marimba', 'trumpet', 'trombone', 'flute', 'sax', 'clarinet', 'violin', 'harp', 'glock', 'harmonica', 'ocarina'] as const;
const TITLES: Record<(typeof SETS)[number], string> = {
  drumkit: 'Drum kit',
  percussion: 'Hand percussion',
  piano: 'Grand piano',
  upright: 'Upright piano',
  vibes: 'Vibraphone',
  kalimba: 'Kalimba',
  marimba: 'Marimba',
  trumpet: 'Trumpet',
  trombone: 'Tenor trombone',
  flute: 'Flute',
  sax: 'Tenor saxophone',
  clarinet: 'Clarinet',
  violin: 'Solo violin',
  harp: 'Concert harp',
  glock: 'Glockenspiel',
  harmonica: 'Harmonica',
  ocarina: 'Ocarina',
};

type Hit = [step: number, pitch: number, velocity: number];
/** Two-bar demo grooves, in 16ths. */
const GROOVES: Partial<Record<(typeof SETS)[number], { bpm: number; swing: number; hits: Hit[] }>> = {
  drumkit: {
    bpm: 90,
    swing: 0.12,
    hits: [
      [0, 36, 0.95], [7, 36, 0.6], [10, 36, 0.85], [16, 36, 0.95], [26, 36, 0.8], [27, 36, 0.5],
      [4, 38, 0.95], [12, 38, 0.95], [20, 38, 0.95], [28, 38, 0.95], [15, 38, 0.15], [23, 38, 0.15], [30, 38, 0.15],
      ...Array.from({ length: 16 }, (_, i): Hit => [i * 2, 42, i % 2 ? 0.45 : 0.8]),
      [30, 46, 0.6],
    ],
  },
  percussion: {
    bpm: 122,
    swing: 0.08,
    hits: [
      ...[0, 8, 16, 24].map((s): Hit => [s, 96, 0.8]),
      ...[3, 6, 11, 14, 19, 22, 27, 30].map((s, i): Hit => [s, i % 2 ? 63 : 64, 0.7]),
      ...[4, 12, 20, 28].map((s): Hit => [s, 62, 0.6]),
      ...Array.from({ length: 32 }, (_, i): Hit => [i, 70, i % 2 ? 0.4 : 0.8]),
      [0, 75, 0.8], [3, 75, 0.8], [6, 75, 0.8], [10, 75, 0.8], [12, 75, 0.8],
      [16, 75, 0.8], [19, 75, 0.8], [22, 75, 0.8], [26, 75, 0.8], [28, 75, 0.8],
    ],
  },
};

let ctx: AudioContext | null = null;
const loaded = new Map<string, SampleSet>();

async function audio(): Promise<AudioContext> {
  ctx ??= new AudioContext({ latencyHint: 'interactive' });
  if (ctx.state !== 'running') await ctx.resume();
  return ctx;
}

const velocity = () => Number($<HTMLInputElement>('#velocity').value);

function player(c: BaseAudioContext, set: SampleSet): Sampler {
  const s = new Sampler(c, set);
  s.output.connect(c.destination);
  return s;
}

function pitchedPhrases(): Record<string, [number, number, number][]> {
  // [seconds, pitch, length]
  return {
    'Chord (Am9)': [57, 60, 64, 67, 71].map((p) => [0, p, 2.5]),
    Arpeggio: [57, 60, 64, 67, 71, 72, 76, 79].map((p, i) => [i * 0.18, p, 0.6]),
    'Low to high': [33, 45, 57, 69, 81, 93].map((p, i) => [i * 0.5, p, 0.5]),
  };
}

async function playPhrase(set: SampleSet, notes: [number, number, number][]): Promise<void> {
  const c = await audio();
  const s = player(c, set);
  const t0 = c.currentTime + 0.05;
  for (const [at, pitch, len] of notes) s.play({ time: t0 + at, pitch, velocity: velocity(), duration: len });
}

async function playGroove(set: SampleSet, groove: { bpm: number; swing: number; hits: Hit[] }): Promise<void> {
  const c = await audio();
  const s = player(c, set);
  const sixteenth = 60 / groove.bpm / 4;
  const t0 = c.currentTime + 0.05;
  for (let rep = 0; rep < 2; rep++) {
    for (const [step, pitch, vel] of [...groove.hits].sort((a, b) => a[0] - b[0])) {
      const time = t0 + (rep * 32 + step + (step % 2 ? groove.swing : 0)) * sixteenth;
      s.play({ time, pitch, velocity: vel * velocity() / 0.8, duration: sixteenth });
    }
  }
}

function render(name: (typeof SETS)[number], set: SampleSet): void {
  const box = document.createElement('section');
  box.className = 'set';
  box.innerHTML = `<h2>${TITLES[name]}</h2><p class="credit">${set.credit} · ${set.samples.length} recordings</p>`;
  const pads = document.createElement('div');
  pads.className = 'pads';
  const button = (label: string, onClick: () => void, demo = false) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    if (demo) b.className = 'demo';
    b.addEventListener('click', onClick);
    pads.append(b);
  };
  const groove = GROOVES[name];
  if (groove) button(`▶ Groove at ${groove.bpm} BPM`, () => void playGroove(set, groove), true);
  if (set.kind === 'kit') {
    const voices = [...new Set(set.samples.map((s) => s.pitch))].sort((a, b) => a - b);
    for (const pitch of voices) button(set.names[pitch] ?? String(pitch), () => void playPhrase(set, [[0, pitch, 1]]));
  } else {
    for (const [label, notes] of Object.entries(pitchedPhrases())) button(label, () => void playPhrase(set, notes), label.startsWith('Chord'));
  }
  box.append(pads);
  $('#sets').append(box);
}

async function main(): Promise<void> {
  const t0 = performance.now();
  for (const name of SETS) {
    let set: SampleSet;
    try {
      set = await loadSampleSet(`/sounds/${name}`);
    } catch (e) {
      throw new Error(`${name}: ${String(e)}`);
    }
    loaded.set(name, set);
    render(name, set);
  }
  const total = [...loaded.values()].reduce((n, s) => n + s.samples.length, 0);
  $('#status').textContent = `${loaded.size} sets, ${total} recordings, loaded in ${((performance.now() - t0) / 1000).toFixed(1)} s. Click to listen.`;
}

// Browser check: every kit voice and every pitched set renders, starts on time and isn't silent.
async function check(port: string): Promise<void> {
  const results: { name: string; ok: boolean; detail: string }[] = [];
  try {
    await main();
    for (const [name, set] of loaded) {
      // Pitched sets: low, middle and high within what the instrument can play (a glockenspiel has no A2).
      const range = set.samples.map((x) => x.pitch);
      const [lo, hi] = [Math.min(...range), Math.max(...range)];
      const pitches = set.kind === 'kit' ? [...new Set(set.samples.map((s) => s.pitch))] : [Math.max(lo, 45), Math.round((lo + hi) / 2), Math.min(hi, 84)];
      const bad: string[] = [];
      for (const pitch of pitches) {
        const off = new OfflineAudioContext(2, 48000, 48000);
        const s = player(off, set);
        s.play({ time: 0.1, pitch, velocity: 0.8, duration: 0.5 });
        const buf = await off.startRendering();
        const data = buf.getChannelData(0);
        let peak = 0;
        let first = -1;
        for (let i = 0; i < data.length; i++) {
          const v = Math.abs(data[i]!);
          peak = Math.max(peak, v);
        }
        for (let i = 0; i < data.length; i++) {
          // The same threshold the trimming tool uses to find the attack.
          if (Math.abs(data[i]!) > peak * 0.02) {
            first = i;
            break;
          }
        }
        const lateMs = ((first / 48000) - 0.1) * 1000;
        if (peak < 0.01 || peak > 1.01 || lateMs < -0.5 || lateMs > 5) bad.push(`${set.names[pitch] ?? pitch}: peak ${peak.toFixed(3)}, onset ${lateMs.toFixed(1)} ms`);
      }
      results.push({ name: `${TITLES[name as (typeof SETS)[number]]}: every voice sounds, on time`, ok: bad.length === 0, detail: bad.length ? bad.join('; ') : `${pitches.length} voices` });
    }
  } catch (e) {
    results.push({ name: 'sound library check completed', ok: false, detail: String(e) });
  }
  await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
}

const params = new URLSearchParams(location.search);
const port = params.get('report');
if (params.get('auto') === '1' && port) void check(port);
else void main();
