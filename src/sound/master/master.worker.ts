// Mastering off the page: loudness, limiting and true-peak checks take seconds on a long piece, which would freeze
// the screen if done on the page itself.

import { master, type MasterTarget } from './master.ts';

self.onmessage = (e: MessageEvent<{ channels: Float32Array[]; sampleRate: number; target: MasterTarget }>) => {
  const { channels, sampleRate, target } = e.data;
  const { output, report } = master(channels, sampleRate, target);
  self.postMessage({ output, report }, { transfer: output.map((c) => c.buffer as ArrayBuffer) });
};
