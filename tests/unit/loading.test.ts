import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { describeFile, inTurn, oggStart, setThrift, thinned, type SampleFile } from '../../src/sound/instruments/loading.ts';

const sets = readdirSync('public/sounds').filter((d) => existsSync(`public/sounds/${d}/manifest.json`));
const manifest = (d: string) => JSON.parse(readFileSync(`public/sounds/${d}/manifest.json`, 'utf8')) as { kind?: 'pitched' | 'kit'; samples: SampleFile[] };
const bytes = (path: string): ArrayBuffer => new Uint8Array(readFileSync(path)).buffer;
const lastGranule = (data: ArrayBuffer): number => {
  const v = new DataView(data);
  let at = 0;
  let g = 0;
  while (at + 27 <= data.byteLength) {
    expect(v.getUint32(at)).toBe(0x4f676753);
    const n = v.getUint8(at + 26);
    let size = 27 + n;
    for (let i = 0; i < n; i++) size += v.getUint8(at + 27 + i);
    g = v.getUint32(at + 6, true);
    at += size;
  }
  // (Whole pages.)
  expect(at).toBe(data.byteLength);
  return g;
};

describe('thrift: which recordings', () => {
  it.each(sets)('%s: every pitch is still there, and no more recordings than before', (d) => {
    const m = manifest(d);
    const kind = m.kind ?? 'pitched';
    const t = thinned(m.samples, kind);
    expect(new Set(t.map((x) => x.pitch))).toEqual(new Set(m.samples.map((x) => x.pitch)));
    if (kind === 'kit') expect(new Set(t.map((x) => `${x.pitch}/${x.velocity}`))).toEqual(new Set(m.samples.map((x) => `${x.pitch}/${x.velocity}`)));
    expect(t.length).toBeLessThanOrEqual(m.samples.length);
  });
  it('the piano keeps its middle two layers: half its recordings', () => {
    const t = thinned(manifest('piano').samples, 'pitched');
    expect(t).toHaveLength(50);
    expect([...new Set(t.map((x) => x.velocity))].sort()).toEqual([0.5, 0.75]);
  });
});

describe('thrift: the start of a recording', () => {
  it('a long one is cut after five seconds, at a whole page', () => {
    const long = manifest('piano').samples.map((s) => bytes(`public/sounds/piano/${s.file}`)).sort((a, b) => b.byteLength - a.byteLength)[0]!;
    const cut = oggStart(long, 5);
    expect(cut.byteLength).toBeLessThan(long.byteLength);
    const s = lastGranule(cut) / 48000;
    expect(s).toBeGreaterThanOrEqual(5);
    expect(s).toBeLessThan(6.1);
  });
  it('a short one is left whole, and so is what isn’t an Ogg file', () => {
    const short = bytes(`public/sounds/drumkit/${manifest('drumkit').samples[0]!.file}`);
    expect(oggStart(short, 60)).toBe(short);
    const page = new TextEncoder().encode('<!doctype html><title>Not found</title>').buffer as ArrayBuffer;
    expect(oggStart(page, 5)).toBe(page);
  });
});

describe('a few at a time', () => {
  it.each([
    [true, 2],
    [false, 8],
  ])('thrift %s: never more than %d at once, all done, and a failure gives its place back', async (thrift, most) => {
    setThrift(thrift);
    let now = 0;
    let peak = 0;
    let done = 0;
    const jobs = Array.from({ length: 40 }, (_, i) =>
      inTurn(async () => {
        peak = Math.max(peak, ++now);
        await new Promise((r) => setTimeout(r, 1 + (i % 3)));
        now--;
        done++;
        if (i % 7 === 0) throw new Error('no');
      }).catch(() => undefined),
    );
    await Promise.all(jobs);
    expect(peak).toBe(most);
    expect(done).toBe(40);
    await inTurn(async () => done++);
    expect(done).toBe(41);
    setThrift(false);
  });
});

it('a file that wouldn’t decode is described: its size, what it starts with, and why', () => {
  const d = new TextEncoder().encode('<!doctype').buffer as ArrayBuffer;
  expect(describeFile('/kumobeat/sounds/piano/33-v12.ogg', d, 'text/html', new Error('bad'))).toBe('piano/33-v12.ogg (9 bytes, "<!do", text/html) Error: bad');
});
