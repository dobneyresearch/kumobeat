// Export off the page: the stems matched to the mix, the master, the WAV files, the archive.

import { master, type MasterReport, type MasterTarget } from '../sound/master/master.ts';
import { loudness, truePeak } from '../sound/master/loudness.ts';
import { matchStems, takeGain, type Stereo } from './stems.ts';
import { encodeWav } from './wav.ts';
import { zip } from './zip.ts';

export interface ExportJob {
  rate: number;
  mix: Stereo;
  stems: Record<string, Stereo> | null;
  /** Null: as it is, untouched. */
  target: MasterTarget | null;
  /** Whether the mix itself is wanted. */
  wantMix: boolean;
  /** The files' first name; what else goes in. */
  name: string;
  extras: { name: string; data: Uint8Array }[];
}
export interface ExportDone {
  file: Blob;
  ext: 'wav' | 'zip' | 'mid' | 'kumobeat';
  report: MasterReport;
  /** Each stem's level, LUFS (−∞ when it's silent). */
  stemLufs: Record<string, number>;
}

self.onmessage = (e: MessageEvent<ExportJob>) => {
  const { rate, mix, stems, target, wantMix, name, extras } = e.data;
  const all: Record<string, Stereo> = stems ? { ...stems } : {};
  if (stems) all.glue = matchStems(mix, stems).glue;
  let report: MasterReport;
  let out: Float32Array[] = mix;
  if (target) {
    const m = master(mix, rate, target);
    for (const s of Object.values(all)) takeGain(s, m.gain);
    ({ report } = m);
    out = m.output;
  } else {
    const l = loudness(mix, rate).integrated;
    report = { inputLufs: l, outputLufs: l, outputTruePeak: truePeak(mix), gainDb: 0, maxReductionDb: 0 };
  }
  const files: { name: string; data: Uint8Array }[] = [];
  if (wantMix) files.push({ name: `${name}.wav`, data: encodeWav(out, rate, 24) });
  const stemLufs: Record<string, number> = {};
  for (const [k, s] of Object.entries(all)) {
    stemLufs[k] = loudness(s, rate).integrated;
    files.push({ name: `${name} stems/${k[0]!.toUpperCase()}${k.slice(1)}.wav`, data: encodeWav(s, rate, 24) });
  }
  files.push(...extras);
  const one = files.length === 1 ? files[0]! : null;
  const ext = one ? (one.name.split('.').pop() as ExportDone['ext']) : 'zip';
  const file = new Blob((one ? [one.data] : zip(files)) as BlobPart[], { type: one ? 'application/octet-stream' : 'application/zip' });
  self.postMessage({ file, ext, report, stemLufs } satisfies ExportDone);
};
