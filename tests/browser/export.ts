// Export (step 15): the stems add up to the mix, the loudness is met, bar 1 is the first bar, a saved piece exports its
// saved notes. The files are posted too, for tools/check-export.py to read with other programs. Run: npm run check:export.
import { exportPiece, TARGETS } from '../../src/export/export.ts';
import { renderPiece } from '../../src/export/render.ts';

import { writeOut, type Steering } from '../../src/engine/live.ts';
import { compose } from '../../src/compose/compose.ts';
import { FAMILIES } from '../../src/families/index.ts';
import { loudness, truePeak } from '../../src/sound/master/loudness.ts';

export {};
const params = new URLSearchParams(location.search);
const port = params.get('report');
const results: { name: string; ok: boolean; detail: string }[] = [];
const check = (name: string, ok: unknown, detail: unknown = '') => results.push({ name, ok: !!ok, detail: String(detail) });
const db = (x: number) => 20 * Math.log10(Math.max(1e-9, x));
const rms = (x: Float32Array[]) => Math.sqrt(x.reduce((s, c) => s + c.reduce((t, v) => t + v * v, 0), 0) / (2 * x[0]!.length));

/** Stored files out of an archive, read by its central directory. */
function unzip(data: Uint8Array): Map<string, Uint8Array> {
  const v = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let end = data.length - 22;
  while (v.getUint32(end, true) !== 0x06054b50) end--;
  const n = v.getUint16(end + 10, true);
  let p = v.getUint32(end + 16, true);
  const out = new Map<string, Uint8Array>();
  for (let i = 0; i < n; i++) {
    const size = v.getUint32(p + 20, true);
    const len = v.getUint16(p + 28, true);
    const at = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(data.subarray(p + 46, p + 46 + len));
    const start = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true);
    out.set(name, data.subarray(start, start + size));
    p += 46 + len + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return out;
}
function wav(d: Uint8Array): Float32Array[] {
  const v = new DataView(d.buffer, d.byteOffset, d.byteLength);
  const n = v.getUint32(40, true) / 6;
  const out = [new Float32Array(n), new Float32Array(n)];
  for (let i = 0; i < n; i++)
    for (let c = 0; c < 2; c++) {
      const o = 44 + (i * 2 + c) * 3;
      out[c]![i] = (v.getUint8(o) | (v.getUint8(o + 1) << 8) | (v.getInt8(o + 2) << 16)) / (2 ** 23 - 1);
    }
  return out;
}
const steering = (id: string, more: Partial<Steering> = {}): Steering => ({ energy: null, mood: FAMILIES[id]!.intent.mood ?? 0.5, variation: 0.7, evolve: 0.5, richness: 0.5, element: 0.5, words: false, ...more });
const post = (name: string, body: Blob) => (port ? fetch(`http://127.0.0.1:${port}/file/${name}`, { method: 'POST', body, mode: 'no-cors' }) : null);

async function one(id: string, more: Partial<Steering> = {}): Promise<void> {
  const family = FAMILIES[id]!;
  const t0 = performance.now();
  const r = await exportPiece({ piece: { family, seed: 3 }, steering: steering(id, more), trims: {}, tempoScale: 1, name: `Test ${id}`, mix: true, stems: true, midi: true, target: TARGETS.streaming!.target, seconds: 30 });
  const secs = (performance.now() - t0) / 1000;
  await post(`${id}.zip`, r.file);
  const files = unzip(new Uint8Array(await r.file.arrayBuffer()));
  const mix = wav(files.get(`Test ${id}.wav`)!);
  const stems = new Map([...files].filter(([k]) => k.includes(' stems/')).map(([k, d]) => [k.split('/')[1]!.replace('.wav', ''), wav(d)]));
  let worst = 0;
  for (let c = 0; c < 2; c++)
    for (let i = 0; i < mix[c]!.length; i++) {
      let s = 0;
      for (const x of stems.values()) s += x[c]![i]!;
      worst = Math.max(worst, Math.abs(s - mix[c]![i]!));
    }
  const levels = [...stems].map(([k, x]) => `${k} ${db(rms(x) / rms(mix)).toFixed(1)}`).join(', ');
  const peaks = Math.max(...[...stems.values()].flatMap((x) => x.map((c) => c.reduce((m, v) => Math.max(m, Math.abs(v)), 0))));
  // (Five files of 24 bits, each rounded: a few steps.)
  check(`${id}: the stems add up to the mix`, stems.size === 5 && worst < 8 / 2 ** 23, `largest difference ${(worst * 2 ** 23).toFixed(1)} steps of 24 bits; against the mix, dB: ${levels}; highest stem peak ${peaks.toFixed(2)}; ${r.seconds.toFixed(0)} s in ${secs.toFixed(0)} s`);
  const glue = db(rms(stems.get('Glue')!) / rms(mix));
  // (The gritty styles' one fuzz on everything is no group's own: it is in the glue.)
  const gritty = FAMILIES[id]!.intent.grit ?? 0;
  check(`${id}: little is left for the glue`, glue < (gritty > 0.15 ? -11 : -18), `${glue.toFixed(1)} dB (grit ${gritty})`);
  const l = loudness(mix, 48000).integrated;
  check(`${id}: −14 LUFS, under −1 dBTP`, Math.abs(l + 14) < 0.3 && truePeak(mix) <= -1, `${l.toFixed(2)} LUFS, ${truePeak(mix).toFixed(2)} dBTP`);
  check(`${id}: every group sounds`, [...stems].every(([, x]) => rms(x) > 1e-4) , levels);
}

void (async () => {
  try {
    for (const id of (params.get('styles') ?? 'euro-house').split(',')) if (FAMILIES[id]) await one(id);

    // (?only=styles: just the styles, a few at a time; each takes most of a minute.)
    if (params.get('only') === 'styles') return;
    // The same mix whether or not the stems are taken from it.
    const f = FAMILIES['euro-house']!;
    const opts = { piece: { family: f, seed: 3 }, steering: steering('euro-house'), trims: {}, tempoScale: 1, seconds: 20 };
    const a = await renderPiece({ ...opts, stems: false });
    const b = await renderPiece({ ...opts, stems: true });
    let d = 0;
    for (let i = 0; i < a.mix[0].length; i++) d = Math.max(d, Math.abs(a.mix[0][i]! - b.mix[0][i]!));
    check('the mix is the same with and without the stems', d < 1e-6 && a.mix[0].length === b.mix[0].length, d);
    // Bar 1, beat 1: the first kick on a style that starts with one.
    const firstHit = (x: Float32Array, from = 0) => { for (let i = from; i < x.length; i++) if (Math.abs(x[i]!) > 0.02) return i / 48000; return NaN; };
    const kick = a.bars.flatMap((z) => z.events).find((e) => e.role === 'drums' && e.voice === 'kick')!;
    const at = a.tempo.ticksToSeconds(kick.tick);
    const heard = firstHit(b.stems!.drums[0], Math.max(0, Math.round((at - 0.02) * 48000)));
    check('a kick is where its bar says, within 4 ms', Math.abs(heard - at) < 0.004, `${(1000 * (heard - at)).toFixed(1)} ms`);
    // The whole piece, outro and all; your mix and tempo taken.
    const w = writeOut(opts.piece, opts.steering, 20);
    check('written out to its end', w.bars.at(-1)!.pieceBar === w.bars.at(-1)!.composition.sketch.totalBars - 1, `${w.bars.length} bars`);
    const quiet = await renderPiece({ ...opts, stems: true, trims: { drums: -100 }, tempoScale: 1.1 });
    check('a paused group is left out, and the tempo is yours', rms(quiet.stems!.drums) < 1e-3 * rms(b.stems!.drums) && Math.abs(quiet.seconds / b.seconds - 1 / 1.1) < 0.06, `${db(rms(quiet.stems!.drums)).toFixed(0)} dB, ${b.seconds.toFixed(1)} → ${quiet.seconds.toFixed(1)} s`);
    // Loudness targets.
    for (const k of ['club', 'broadcast', 'none']) {
      const r = await exportPiece({ ...opts, name: k, mix: true, stems: false, midi: false, target: TARGETS[k]!.target });
      const x = wav(new Uint8Array(await r.file.arrayBuffer()));
      const l = loudness(x, 48000).integrated;
      check(`${TARGETS[k]!.name}`, r.ext === 'wav' && (!TARGETS[k]!.target || (Math.abs(l - TARGETS[k]!.target!.lufs) < 0.5 && truePeak(x) <= -1)), `${l.toFixed(1)} LUFS, ${truePeak(x).toFixed(1)} dBTP, limiter ${r.report.maxReductionDb.toFixed(1)} dB`);
    }
    // A track made from a picture (1 Dec): Bossa nova with Deep house taking the verses, each on its own instruments; the drums of
    // the verses are the guest's (Bossa nova's verses alone have a lighter kit), the chorus the host's.
    {
      const host = FAMILIES['bossa-nova']!;
      const st = { ...steering('bossa-nova'), guest: 'deep-house', tempoAt: 0.4 };
      const g = await renderPiece({ piece: { family: host, seed: 3 }, steering: st, trims: {}, tempoScale: 1, seconds: 20, stems: true });
      const solo = await renderPiece({ piece: { family: host, seed: 3 }, steering: { ...st, guest: undefined }, trims: {}, tempoScale: 1, seconds: 20, stems: true });
      // (The drums apart: how different they are, against how loud.)
      const [x, y] = [g.stems!.drums[0], solo.stems!.drums[0]];
      const n = Math.min(x.length, y.length);
      let [diff, size] = [0, 0];
      for (let i = 0; i < n; i++) (diff += (x[i]! - y[i]!) ** 2), (size += y[i]! ** 2);
      const apart = db(Math.sqrt(diff / Math.max(1e-12, size)));
      const ok = g.bars[0]!.composition.sketch.guest === 'deep-house' && rms(g.stems!.drums) > 0 && apart > -6;
      check('a picture’s track exports with its guest’s band', ok, `the drums differ by ${apart.toFixed(1)} dB against their level (${db(rms(g.stems!.drums)).toFixed(1)} dB with Deep house, ${db(rms(solo.stems!.drums)).toFixed(1)} without); ${g.bars[0]!.composition.sketch.bpm} bpm`);
    }
    // MIDI alone.
    const m = await exportPiece({ ...opts, name: 'm', mix: false, stems: false, midi: true, target: null });
    check('MIDI alone is a MIDI file', m.ext === 'mid' && (await m.file.slice(0, 4).text()) === 'MThd', `${m.file.size} bytes`);
    void compose;
  } catch (e) {
    check('completed', false, (e as Error)?.stack ?? e);
  } finally {
    if (port) await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
  }
})();
