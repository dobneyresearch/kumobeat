// Master in a worker and wait for the result. The input arrays are transferred, so don't use them afterwards.

import type { MasterReport, MasterTarget } from './master.ts';
import { STREAMING } from './master.ts';

export function masterInWorker(channels: Float32Array[], sampleRate: number, target: MasterTarget = STREAMING): Promise<{ output: Float32Array[]; report: MasterReport }> {
  const worker = new Worker(new URL('./master.worker.ts', import.meta.url), { type: 'module' });
  return new Promise((resolve, reject) => {
    worker.onmessage = (e: MessageEvent<{ output: Float32Array[]; report: MasterReport }>) => {
      worker.terminate();
      resolve(e.data);
    };
    worker.onerror = (e) => {
      worker.terminate();
      reject(new Error(e.message));
    };
    // Copy into fresh arrays: an offline render's channel data can't always be transferred.
    const copies = channels.map((c) => new Float32Array(c));
    worker.postMessage({ channels: copies, sampleRate, target }, copies.map((c) => c.buffer));
  });
}
