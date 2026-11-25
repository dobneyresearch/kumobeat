// Offline mastering: bring a mix to a loudness target with a true-peak ceiling. The real-time chain shapes the
// sound (glue compression, saturation); this pass only sets the final level and catches peaks, so exports always
// meet their targets.

import { loudness, truePeak, truePeakEnvelope, type Channels } from './loudness.ts';

export interface MasterTarget {
  /** Integrated loudness target, LUFS. */
  lufs: number;
  /** True-peak ceiling, dBTP. */
  ceiling: number;
}

export const STREAMING: MasterTarget = { lufs: -14, ceiling: -1 };
export const CLUB: MasterTarget = { lufs: -9, ceiling: -1 };

export interface MasterReport {
  inputLufs: number;
  outputLufs: number;
  outputTruePeak: number;
  gainDb: number;
  /** Largest gain reduction by the limiter, dB (positive). */
  maxReductionDb: number;
}

export interface LimiterOptions {
  /** Ceiling as a linear amplitude. */
  ceiling: number;
  lookaheadSeconds?: number;
  releaseSeconds?: number;
}

/**
 * A lookahead brick-wall limiter, linked across channels. The gain curve is a sliding minimum of the required
 * gain, released slowly, then averaged over the lookahead, which guarantees every peak is caught without
 * distorting it with an instant gain change.
 */
export function limit(channels: Channels, fs: number, opts: LimiterOptions): { output: Float32Array[]; gain: Float64Array; maxReductionDb: number } {
  const n = channels[0]?.length ?? 0;
  const L = Math.max(1, Math.round((opts.lookaheadSeconds ?? 0.0015) * fs));
  const release = Math.exp(-1 / ((opts.releaseSeconds ?? 0.08) * fs));

  // Required gain per sample from the true-peak envelope of the loudest channel.
  const required = new Float64Array(n).fill(1);
  for (const c of channels) {
    const env = truePeakEnvelope(c);
    for (let i = 0; i < n; i++) {
      const g = env[i]! > opts.ceiling ? opts.ceiling / env[i]! : 1;
      if (g < required[i]!) required[i] = g;
    }
  }

  // Sliding minimum over [i − L, i + L] with a monotonic deque.
  const windowMin = new Float64Array(n);
  const deque: number[] = [];
  let head = 0;
  for (let i = 0, j = 0; i < n; i++) {
    for (; j < n && j <= i + L; j++) {
      while (deque.length > head && required[deque[deque.length - 1]!]! >= required[j]!) deque.pop();
      deque.push(j);
    }
    while (deque[head]! < i - L) head++;
    windowMin[i] = required[deque[head]!]!;
  }

  // Instant attack (already handled by the window), slow release.
  const released = new Float64Array(n);
  let g = 1;
  for (let i = 0; i < n; i++) {
    g = Math.min(windowMin[i]!, 1 - (1 - g) * release);
    released[i] = g;
  }

  // Average over [i − L, i + L]; every value in that window is ≤ the requirement at any peak within L.
  // Outside the signal the curve holds its edge value (not 1), so peaks near either end are still caught.
  // prefix[k] sums the padded curve before padded index k.
  const at = (k: number) => released[Math.min(n - 1, Math.max(0, k))]!;
  const prefix = new Float64Array(n + 2 * L + 1);
  for (let k = 0; k < n + 2 * L; k++) prefix[k + 1] = prefix[k]! + at(k - L);
  const width = 2 * L + 1;
  const gain = new Float64Array(n);
  for (let i = 0; i < n; i++) gain[i] = (prefix[i + width]! - prefix[i]!) / width;

  let minGain = 1;
  const output = channels.map((c) => {
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      out[i] = c[i]! * gain[i]!;
      if (gain[i]! < minGain) minGain = gain[i]!;
    }
    return out;
  });
  return { output, gain, maxReductionDb: minGain < 1 ? -20 * Math.log10(minGain) : 0 };
}

/** Gain to the loudness target (`gain` is the whole of it, sample by sample, so the stems can take the same), then limit to the ceiling; repeat while limiting pulls loudness under target. */
export function master(channels: Channels, fs: number, target: MasterTarget = STREAMING): { output: Float32Array[]; gain: Float64Array; report: MasterReport } {
  const inputLufs = loudness(channels, fs).integrated;
  if (!Number.isFinite(inputLufs)) {
    return {
      output: channels.map((c) => new Float32Array(c)),
      gain: new Float64Array(channels[0]?.length ?? 0).fill(1),
      report: { inputLufs, outputLufs: inputLufs, outputTruePeak: -Infinity, gainDb: 0, maxReductionDb: 0 },
    };
  }
  // Aim slightly under the ceiling so interpolation between oversampled points can't creep over it.
  const ceiling = 10 ** ((target.ceiling - 0.1) / 20);
  let gainDb = target.lufs - inputLufs;
  let best = { output: [] as Float32Array[], gain: new Float64Array(0) as Float64Array, maxReductionDb: 0 };
  let outputLufs = -Infinity;
  for (let attempt = 0; attempt < 4; attempt++) {
    const g = 10 ** (gainDb / 20);
    const gained = channels.map((c) => c.map((v) => v * g));
    best = limit(gained, fs, { ceiling });
    best.gain = best.gain.map((v) => v * g);
    outputLufs = loudness(best.output, fs).integrated;
    const shortfall = target.lufs - outputLufs;
    if (Math.abs(shortfall) < 0.2) break;
    gainDb += shortfall;
  }
  return {
    output: best.output,
    gain: best.gain,
    report: {
      inputLufs,
      outputLufs,
      outputTruePeak: truePeak(best.output),
      gainDb,
      maxReductionDb: best.maxReductionDb,
    },
  };
}
