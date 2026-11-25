// Export a piece (step 15): its mix at a loudness, its stems (they add up to the mix), its MIDI, the piece itself.

import { PPQ } from '../core/time.ts';
import type { Piece, Steering } from '../engine/live.ts';
import type { Trims } from '../sound/session.ts';
import { CLUB, STREAMING, type MasterTarget } from '../sound/master/master.ts';
import type { ExportDone, ExportJob } from './export.worker.ts';
import { pieceMidi } from './piece-midi.ts';
import { RATE, renderPiece } from './render.ts';
import { writeOut, writtenTempo } from '../engine/live.ts';

/** The loudness targets, and what they are for. */
export const TARGETS: Record<string, { name: string; target: MasterTarget | null }> = {
  streaming: { name: 'Streaming: −14 LUFS', target: STREAMING },
  soft: { name: 'Podcasts and video: −16 LUFS', target: { lufs: -16, ceiling: -1 } },
  club: { name: 'Club: −9 LUFS', target: CLUB },
  broadcast: { name: 'Broadcast: −23 LUFS', target: { lufs: -23, ceiling: -1 } },
  none: { name: 'Unmastered, to mix further', target: null },
};

export interface ExportOptions {
  piece: Piece;
  steering: Steering;
  trims: Trims;
  tempoScale: number;
  name: string;
  mix: boolean;
  stems: boolean;
  midi: boolean;
  /** The piece as a file, if it is to go in. */
  saved?: { name: string; data: string };
  target: MasterTarget | null;
  sectionNames?: Record<string, string>;
  seconds?: number;
  progress?: (what: string, done: number) => void;
  breathe?: () => Promise<void>;
}

/** A name safe for a file, letters kept. */
export const safeName = (s: string): string => s.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').replace(/^[\s.]+|[\s.]+$/g, '').slice(0, 80) || 'Kumobeat';

export async function exportPiece(o: ExportOptions): Promise<ExportDone & { seconds: number; fileName: string }> {
  const name = safeName(o.name);
  const seconds = o.seconds ?? 120;
  const extras: ExportJob['extras'] = [];
  const audio = o.mix || o.stems;
  o.progress?.('Writing it out', 0);
  const rendered = audio ? await renderPiece({ ...o, seconds, progress: (p) => o.progress?.('Playing it', p) }) : null;
  const bars = rendered?.bars ?? writeOut(o.piece, o.steering, seconds).bars;
  const tempo = rendered?.tempo ?? writtenTempo(bars, o.tempoScale);
  if (o.midi) {
    // (The tempo wherever it moves: at the start, and each beat of a glide.)
    const points = Array.from({ length: bars.length * 4 }, (_, i) => ({ tick: i * PPQ, bpm: tempo.bpmAt(i * PPQ) })).filter((p, i, all) => !i || p.bpm !== all[i - 1]!.bpm);
    extras.push({ name: `${name}.mid`, data: pieceMidi(bars, points, o.sectionNames) });
  }
  if (o.saved) extras.push({ name: `${name}.kumobeat`, data: new TextEncoder().encode(o.saved.data) });
  if (!rendered) {
    const { zip } = await import('./zip.ts');
    const one = extras.length === 1 ? extras[0]! : null;
    const none = { inputLufs: 0, outputLufs: 0, outputTruePeak: 0, gainDb: 0, maxReductionDb: 0 };
    const ext = one ? (one.name.split('.').pop() as ExportDone['ext']) : 'zip';
    return { file: new Blob((one ? [one.data] : zip(extras)) as BlobPart[]), ext, report: none, stemLufs: {}, seconds: 0, fileName: `${name}.${ext}` };
  }
  o.progress?.('Mastering it', 1);
  const worker = new Worker(new URL('./export.worker.ts', import.meta.url), { type: 'module' });
  try {
    const done = await new Promise<ExportDone>((resolve, reject) => {
      worker.onmessage = (e: MessageEvent<ExportDone>) => resolve(e.data);
      worker.onerror = (e) => reject(new Error(e.message || 'the export stopped'));
      const job: ExportJob = { rate: RATE, mix: rendered.mix, stems: rendered.stems, target: o.target, wantMix: o.mix, name, extras };
      worker.postMessage(job, [...rendered.mix, ...Object.values(rendered.stems ?? {}).flat()].map((c) => c.buffer));
    });
    return { ...done, seconds: rendered.seconds, fileName: `${name}.${done.ext}` };
  } finally {
    worker.terminate();
  }
}
