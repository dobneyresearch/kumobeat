// Air and earth lab: four bars of a small band through the mixer at a place between air (space) and earth (grit).
// ?auto=1 checks that more space gives a longer tail and a wider image, less space a drier, narrower one; that grit
// adds harmonics; and that none of it moves the loudness by more than 2 LU.

import { Clap, HiHat, Kick } from '../src/sound/instruments/drums.ts';
import { Bass, Pad, Pluck } from '../src/sound/instruments/synths.ts';
import type { Instrument } from '../src/sound/instruments/types.ts';
import { loudness } from '../src/sound/master/loudness.ts';
import { Mixer } from '../src/sound/mix/mixer.ts';
import { mixSettings, resolveSound, type Part } from '../src/sound/session.ts';
import { encodeWav } from '../src/export/wav.ts';

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const FS = 48000;
const BEAT = 0.5;
const MUSIC = 16 * BEAT;

function band(ctx: BaseAudioContext, space: number, grit: number, parts: Part[] = ['kick', 'clap', 'hat', 'bass', 'pad', 'hook']): void {
  const mixer = new Mixer(ctx, { bpm: 120, realtime: false, master: -8 });
  mixer.output.connect(ctx.destination);
  mixer.setElements(space, grit, 0);
  const settings = mixSettings(resolveSound('house'), 'house');
  const make: Partial<Record<Part, Instrument>> = { kick: new Kick(ctx, 55), clap: new Clap(ctx), hat: new HiHat(ctx), bass: new Bass(ctx), pad: new Pad(ctx), hook: new Pluck(ctx) };
  for (const p of parts) make[p]!.output.connect(mixer.channel(p, settings[p]).input);
  const play = (p: Part, time: number, pitch: number, duration: number, velocity = 0.8) => parts.includes(p) && make[p]!.play({ time: 0.1 + time, pitch, velocity, duration });
  const roots = [45, 41, 36, 43];
  for (let bar = 0; bar < 4; bar++) {
    const t = bar * 4 * BEAT;
    for (let b = 0; b < 4; b++) play('kick', t + b * BEAT, 36, 0.2, 0.95);
    for (const b of [1, 3]) play('clap', t + b * BEAT, 39, 0.1);
    for (let e = 0; e < 8; e++) if (e % 2) play('hat', t + e * BEAT / 2, 42, 0.05, 0.6);
    for (let e = 0; e < 8; e++) if (e % 2) play('bass', t + e * BEAT / 2, roots[bar]!, 0.2);
    for (const n of [0, 4, 7]) play('pad', t, roots[bar]! + 24 + n, 4 * BEAT - 0.05, 0.6);
    for (const [s, n] of [[0, 76], [1.5, 74], [2, 72], [3, 69]] as const) play('hook', t + s * BEAT, n, 0.3);
  }
}

async function render(space: number, grit: number, parts?: Part[]): Promise<Float32Array[]> {
  const off = new OfflineAudioContext(2, Math.round((MUSIC + 4) * FS), FS);
  band(off, space, grit, parts);
  const b = await off.startRendering();
  return [b.getChannelData(0), b.getChannelData(1)];
}

const energy = (ch: Float32Array[], from: number, to: number) => {
  let e = 0;
  for (const c of ch) for (let i = Math.round(from * FS); i < Math.round(to * FS); i++) e += c[i]! ** 2;
  return e;
};
const db = (x: number) => 10 * Math.log10(Math.max(1e-20, x));
/** Side over mid energy: how wide the image is. */
const width = (ch: Float32Array[]) => {
  let m = 0;
  let s = 0;
  for (let i = 0; i < Math.round(MUSIC * FS); i++) {
    const l = ch[0]![i]!;
    const r = ch[1]![i]!;
    m += ((l + r) / 2) ** 2;
    s += ((l - r) / 2) ** 2;
  }
  return s / m;
};
/** Energy above a frequency over the whole band, by a one-pole high-pass. */
const above = (x: Float32Array, hz: number) => {
  const a = 1 / (1 + (2 * Math.PI * hz) / FS);
  let y = 0;
  let p = 0;
  let e = 0;
  let all = 0;
  for (let i = 0; i < Math.round(MUSIC * FS); i++) {
    y = a * (y + x[i]! - p);
    p = x[i]!;
    e += y * y;
    all += x[i]! ** 2;
  }
  return e / all;
};

async function check(port: string): Promise<void> {
  const results: { name: string; ok: boolean; detail: string }[] = [];
  const add = (name: string, ok: boolean, detail: string) => results.push({ name, ok, detail });
  const save = (name: string, ch: Float32Array[]) =>
    fetch(`http://127.0.0.1:${port}/file/elements-${name}.wav`, { method: 'POST', body: encodeWav(ch, FS, 24) as BlobPart, mode: 'no-cors' });
  try {
    const neutral = await render(0.5, 0);
    const air = await render(1, 0);
    const close = await render(0, 0);
    const earth = await render(0.3, 1);
    for (const [n, ch] of [['neutral', neutral], ['air', air], ['close', close], ['earth', earth]] as const) await save(n, ch);
    const lu = (ch: Float32Array[]) => loudness(ch, FS).integrated;
    for (const [n, ch] of [['air (space 1)', air], ['close (space 0)', close], ['earth (grit 1)', earth]] as const) {
      const d = lu(ch) - lu(neutral);
      add(`${n}: about as loud as the neutral mix`, Math.abs(d) <= 2, `${d >= 0 ? '+' : ''}${d.toFixed(1)} LU`);
    }
    const tail = (ch: Float32Array[]) => db(energy(ch, 0.1 + MUSIC + 0.3, 0.1 + MUSIC + 3));
    add('Air: a longer tail', tail(air) > tail(neutral) + 4, `tail ${(tail(air) - tail(neutral)).toFixed(1)} dB above neutral`);
    add('Close: a drier tail', tail(close) < tail(neutral) - 4, `tail ${(tail(close) - tail(neutral)).toFixed(1)} dB below neutral`);
    const [wa, wn, wc] = [width(air), width(neutral), width(close)];
    add('Air: wider, close: narrower', wa > wn * 1.3 && wc < wn * 0.8, `side/mid ${wc.toFixed(3)} close, ${wn.toFixed(3)} neutral, ${wa.toFixed(3)} air`);
    // Grit drives the bass and pad into harmonics.
    const bassClean = await render(0.5, 0, ['bass', 'pad']);
    const bassGrit = await render(0.5, 1, ['bass', 'pad']);
    const [hc, hg] = [above(bassClean[0]!, 1500), above(bassGrit[0]!, 1500)];
    add('Earth: grit adds harmonics', hg > hc * 3, `energy above 1.5 kHz ×${(hg / hc).toFixed(1)}`);
  } catch (e) {
    add('elements check completed', false, String(e));
  }
  await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
}

async function play(): Promise<void> {
  const ctx = new AudioContext();
  band(ctx, Number($<HTMLInputElement>('#space').value), Number($<HTMLInputElement>('#grit').value));
}

const params = new URLSearchParams(location.search);
const port = params.get('report');
if (params.get('auto') === '1' && port) void check(port);
else $('#play').addEventListener('click', () => void play());
