import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { fitGains, matchStems, takeGain, type Stereo } from '../../src/export/stems.ts';
import { crc32, zip } from '../../src/export/zip.ts';
import { keySignature } from '../../src/export/piece-midi.ts';
import { safeName } from '../../src/export/export.ts';
import { master } from '../../src/sound/master/master.ts';

const N = 48000 * 2;
const make = (f: (i: number, c: number) => number): Stereo => [0, 1].map((c) => Float32Array.from({ length: N }, (_, i) => f(i, c))) as Stereo;
const sine = (hz: number, a: number) => make((i, c) => a * Math.sin((2 * Math.PI * hz * i) / 48000 + c * 0.3));
const beat = make((i) => (i % 12000 < 3000 ? 0.5 * Math.exp(-(i % 12000) / 800) * Math.sin(i * 0.05) : 0));
const rms = (x: Stereo) => Math.sqrt(x.reduce((s, c) => s + c.reduce((t, v) => t + v * v, 0), 0) / (2 * N));
const sum = (xs: Stereo[]): Stereo => make((i, c) => xs.reduce((s, x) => s + x[c]![i]!, 0));

describe('stems', () => {
  it('add up to the mix, whatever the buses did', () => {
    const parts = { drums: beat, bass: sine(55, 0.3), rhythm: sine(330, 0.1), lead: sine(880, 0.15) };
    const raw = sum(Object.values(parts));
    // (A squeeze and a saturation, and a hiss.)
    const mix = make((i, c) => Math.tanh(1.2 * raw[c]![i]! * (0.8 + 0.2 * Math.cos(i / 5000))) + 1e-3 * Math.sin(i * i));
    const stems = Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, v.map((c) => c.slice()) as Stereo]));
    const { glue } = matchStems(mix, stems);
    const total = sum([...Object.values(stems), glue]);
    let worst = 0;
    for (let c = 0; c < 2; c++) for (let i = 0; i < N; i++) worst = Math.max(worst, Math.abs(total[c]![i]! - mix[c]![i]!));
    expect(worst).toBeLessThan(1e-6);
    expect(20 * Math.log10(rms(glue) / rms(mix))).toBeLessThan(-15);
  });
  it('follow the mix’s gains, the drums’ and the music’s apart', () => {
    const music = sine(220, 0.3);
    const mix = make((i, c) => 0.6 * beat[c]![i]! + 1.3 * music[c]![i]!);
    const g = fitGains(mix, beat, music);
    const mid = Array.from(g.music).slice(10, -10);
    expect(mid.every((v) => Math.abs(v - 1.3) < 0.1)).toBe(true);
    const { glue } = matchStems(mix, { drums: beat.map((c) => c.slice()) as Stereo, music: music.map((c) => c.slice()) as Stereo });
    expect(20 * Math.log10(rms(glue) / rms(mix))).toBeLessThan(-18);
  });
  it('silence stays silence, and a silent group makes no trouble', () => {
    const none = make(() => 0);
    const { glue } = matchStems(make(() => 0), { drums: none, music: make(() => 0) });
    expect(rms(glue)).toBe(0);
    const mix = sine(220, 0.2);
    const music = sine(220, 0.2);
    matchStems(mix, { drums: make(() => 0), music });
    expect(rms(music)).toBeCloseTo(rms(mix), 3);
  });
  it('take the master’s own gain, so they add up to the master too', () => {
    const a = make((i, c) => beat[c]![i]! * 1.5);
    const b = sine(220, 0.4);
    const m = master(sum([a, b]), 48000, { lufs: -9, ceiling: -1 });
    takeGain(a, m.gain);
    takeGain(b, m.gain);
    const total = sum([a, b]);
    let worst = 0;
    for (let i = 0; i < N; i++) worst = Math.max(worst, Math.abs(total[0][i]! - m.output[0]![i]!));
    expect(worst).toBeLessThan(1e-6);
    expect(m.report.maxReductionDb).toBeGreaterThan(0.1);
  });
});

describe('the archive', () => {
  it('has the standard checksum', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });
  it('is read by another program, names and all', () => {
    const dir = mkdtempSync(join(tmpdir(), 'kumozip-'));
    const path = join(dir, 'a.zip');
    const files = [
      { name: 'Café ♪.wav', data: Uint8Array.from({ length: 5000 }, (_, i) => i % 251) },
      { name: 'Café ♪ stems/Drums.wav', data: new Uint8Array(0) },
    ];
    writeFileSync(path, Buffer.concat(zip(files)));
    const out = execFileSync('python3', ['-I', '-c', 'import zipfile,sys,json\nz=zipfile.ZipFile(sys.argv[1])\nassert z.testzip() is None\nprint(json.dumps([[i.filename,i.file_size,sum(z.read(i))] for i in z.infolist()]))', path], { encoding: 'utf8' });
    expect(JSON.parse(out)).toEqual(files.map((f) => [f.name, f.data.length, f.data.reduce((a, b) => a + b, 0)]));
  });
});

it('key signatures', () => {
  expect(keySignature(0, 'ionian')).toEqual({ sharps: 0, minor: false });
  expect(keySignature(9, 'aeolian')).toEqual({ sharps: 0, minor: true });
  expect(keySignature(2, 'dorian')).toEqual({ sharps: 0, minor: true });
  expect(keySignature(7, 'mixolydian')).toEqual({ sharps: 0, minor: false });
  expect(keySignature(5, 'lydian')).toEqual({ sharps: 0, minor: false });
  expect(keySignature(5, 'aeolian')).toEqual({ sharps: -4, minor: true });
  expect(keySignature(4, 'harmonicMinor')).toEqual({ sharps: 1, minor: true });
});
it('file names', () => {
  expect(safeName('../..\\Café: "Night"/<bus>?')).toBe('Café Night bus');
  expect(safeName('   ')).toBe('Kumobeat');
});
