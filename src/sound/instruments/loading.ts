// Fetching and decoding recordings without swamping the device (25 Nov: an old two-core laptop stalled for six seconds
// at a time, and Firefox on Android said "EncodingError"; a style had asked for up to 290 recordings to be decoded all at
// once, and kept 300 MB of them). A few at a time, tried again if one fails, and one that can't be had left out and
// counted (the performance meter shows it) rather than stopping the music.
// Thrift (Lite): fewer recordings of each note, cut to what is heard, and one channel.

export interface SampleFile {
  file: string;
  pitch: number;
  velocity: number;
  rr?: number;
}

/** Recordings that couldn't be decoded, newest last. */
export const trouble: string[] = [];

let thrift = false;
export function setThrift(on: boolean): void {
  thrift = on;
}
export const thrifty = (): boolean => thrift;

/** The longest a recording is kept in thrift, seconds (faded out at the end), by kind of set. */
export const THRIFT_SECONDS = { pitched: 5, kit: 3 } as const;
const FADE = 0.6;

/**
 * Which recordings thrift loads: of a pitched note, the two takes most notes are played at; of a drum, two takes of each
 * strength. Every pitch stays.
 */
export function thinned<T extends SampleFile>(files: T[], kind: 'pitched' | 'kit'): T[] {
  if (kind === 'kit') return files.filter((f) => (f.rr ?? 1) <= 2 || !files.some((o) => o.pitch === f.pitch && o.velocity === f.velocity && (o.rr ?? 1) <= 2));
  const keep = new Map<number, Set<number>>();
  for (const pitch of new Set(files.map((f) => f.pitch))) {
    const layers = [...new Set(files.filter((f) => f.pitch === pitch).map((f) => f.velocity))].sort((a, b) => a - b);
    // (Four layers, the piano's: the middle two, where nearly every note is played. Each was recorded at its own loudness,
    // so a note sent to a layer far from it comes out 3 dB or more wrong.)
    keep.set(pitch, new Set(layers.length <= 2 ? layers : layers.length === 3 ? layers.slice(1) : layers.slice(1, 3)));
  }
  return files.filter((f) => keep.get(f.pitch)!.has(f.velocity));
}

/**
 * The start of an Ogg Opus file: its pages until `seconds` are in (whole pages, so a little over). Decoding the rest of a
 * piano's ring that is then thrown away was most of the work. Anything that isn't an Ogg file comes back as it was.
 */
export function oggStart(data: ArrayBuffer, seconds: number): ArrayBuffer {
  const v = new DataView(data);
  let at = 0;
  while (at + 27 <= data.byteLength) {
    if (v.getUint32(at) !== 0x4f676753) return data;
    const segments = v.getUint8(at + 26);
    if (at + 27 + segments > data.byteLength) return data;
    let size = 27 + segments;
    for (let i = 0; i < segments; i++) size += v.getUint8(at + 27 + i);
    const samples = v.getUint32(at + 6, true) + v.getInt32(at + 10, true) * 2 ** 32;
    at += size;
    if (samples >= seconds * 48000) return at < data.byteLength ? data.slice(0, at) : data;
  }
  return data;
}

/** One channel, no longer than `seconds` (faded at the cut), as loud as the two together were. */
function trimmed(buffer: AudioBuffer, seconds: number): AudioBuffer {
  const n = Math.min(buffer.length, Math.round(seconds * buffer.sampleRate));
  if (buffer.numberOfChannels === 1 && n === buffer.length) return buffer;
  const out = new AudioBuffer({ length: n, numberOfChannels: 1, sampleRate: buffer.sampleRate });
  const x = out.getChannelData(0);
  let before = 0;
  let after = 0;
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c));
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (const c of channels) {
      s += c[i]!;
      before += (c[i]! * c[i]!) / channels.length;
    }
    x[i] = s / channels.length;
    after += x[i]! * x[i]!;
  }
  // (Two microphones partly cancel when added; a little of that is given back, never more than 3 dB.)
  // (And each strip's panner takes 3 dB from one channel that it doesn't take from two.)
  const gain = channels.length < 2 ? 1 : Math.SQRT2 * (after > 0 ? Math.min(Math.SQRT2, Math.sqrt(before / after)) : 1);
  const fade = n < buffer.length ? Math.min(n, Math.round(FADE * buffer.sampleRate)) : 0;
  for (let i = 0; i < n; i++) x[i]! *= gain * (i >= n - fade ? (n - i) / fade : 1);
  return out;
}

// ---- A few at a time ------------------------------------------------------------------------------------------------

let running = 0;
const waiting: (() => void)[] = [];
/** Run when there's a place: two at once in thrift, eight otherwise. */
export async function inTurn<T>(work: () => Promise<T>): Promise<T> {
  if (running >= (thrift ? 2 : 8)) await new Promise<void>((go) => waiting.push(go));
  else running++;
  try {
    return await work();
  } finally {
    // (A place is handed on, not given back and taken again.)
    const next = waiting.shift();
    if (next) next();
    else running--;
  }
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** What a file that wouldn't decode looked like, for the report. */
export function describeFile(url: string, data: ArrayBuffer | null, type: string | null, e: unknown): string {
  const head = data ? [...new Uint8Array(data, 0, Math.min(4, data.byteLength))].map((b) => (b >= 32 && b < 127 ? String.fromCharCode(b) : '.')).join('') : '';
  const why = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
  return `${url.split('/').slice(-2).join('/')}${data ? ` (${data.byteLength} bytes, "${head}", ${type ?? 'no type'})` : ''} ${why}`;
}

/**
 * A recording, fetched and decoded; null if it can't be after three tries (then it is in `trouble`). Each try is a
 * little further from what failed: fetched afresh, then decoded whole, at 48 kHz.
 */
export async function recording(url: string, rate: number, seconds: number): Promise<AudioBuffer | null> {
  const thrifted = thrift;
  return inTurn(async () => {
    let said = '';
    for (let attempt = 0; attempt < 3; attempt++) {
      // (A moment, for whatever was in the way to pass; not once it's plain that it won't.)
      if (attempt && trouble.length < 6) await pause(250 * attempt);
      let data: ArrayBuffer | null = null;
      let type: string | null = null;
      try {
        const r = await fetch(url, attempt ? { cache: 'reload' } : {});
        type = r.headers.get('content-type');
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        data = await r.arrayBuffer();
        // (Described from a copy: decoding takes the data away.)
        const whole = attempt === 2 || !thrifted;
        const start = whole ? data : oggStart(data, seconds);
        const buffer = await new OfflineAudioContext(2, 1, attempt === 2 ? 48000 : rate).decodeAudioData(start === data ? data.slice(0) : start);
        return thrifted ? trimmed(buffer, seconds) : buffer;
      } catch (e) {
        said = describeFile(url, data, type, e);
      }
    }
    trouble.push(said);
    console.warn(`Kumobeat: ${said}`);
    return null;
  });
}
