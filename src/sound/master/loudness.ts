// Loudness to ITU-R BS.1770-4 / EBU R128: K-weighting, 400 ms blocks with 75% overlap, absolute gate at
// −70 LUFS and relative gate 10 LU below. True peak by 4× oversampling. Pure functions on sample arrays.

export type Channels = readonly Float32Array[];

interface Biquad {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
}

/** The two K-weighting stages for a sample rate (formulas as used by pyloudnorm). */
function kWeighting(fs: number): [Biquad, Biquad] {
  // Stage 1: high shelf modelling the head.
  const f0 = 1681.974450955533;
  const G = 3.999843853973347;
  const Q = 0.7071752369554196;
  let K = Math.tan((Math.PI * f0) / fs);
  const Vh = 10 ** (G / 20);
  const Vb = Vh ** 0.4996667741545416;
  let a0 = 1 + K / Q + K * K;
  const shelf: Biquad = {
    b0: (Vh + (Vb * K) / Q + K * K) / a0,
    b1: (2 * (K * K - Vh)) / a0,
    b2: (Vh - (Vb * K) / Q + K * K) / a0,
    a1: (2 * (K * K - 1)) / a0,
    a2: (1 - K / Q + K * K) / a0,
  };
  // Stage 2: high pass (RLB weighting).
  const f1 = 38.13547087602444;
  const Q1 = 0.5003270373238773;
  K = Math.tan((Math.PI * f1) / fs);
  a0 = 1 + K / Q1 + K * K;
  const highpass: Biquad = {
    b0: 1,
    b1: -2,
    b2: 1,
    a1: (2 * (K * K - 1)) / a0,
    a2: (1 - K / Q1 + K * K) / a0,
  };
  return [shelf, highpass];
}

function filter(x: ArrayLike<number>, f: Biquad): Float64Array {
  const y = new Float64Array(x.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const xi = x[i]!;
    const yi = f.b0 * xi + f.b1 * x1 + f.b2 * x2 - f.a1 * y1 - f.a2 * y2;
    x2 = x1;
    x1 = xi;
    y2 = y1;
    y1 = yi;
    y[i] = yi;
  }
  return y;
}

export interface Loudness {
  /** Integrated loudness, LUFS. −Infinity for silence. */
  integrated: number;
  /** Loudest 400 ms block (momentary maximum), LUFS. */
  momentaryMax: number;
  /** Loudness range (LRA), LU, from 3 s short-term blocks. */
  range: number;
}

/** Mean square of each 400 ms block (75% overlap), summed over channels, after K-weighting. */
function blockPowers(channels: Channels, fs: number, blockSeconds: number, stepSeconds: number): number[] {
  const [shelf, hp] = kWeighting(fs);
  const weighted = channels.map((c) => filter(filter(c, shelf), hp));
  const block = Math.round(blockSeconds * fs);
  const step = Math.round(stepSeconds * fs);
  const length = channels[0]?.length ?? 0;
  const powers: number[] = [];
  // Prefix sums of squares make each block O(1).
  const prefix = weighted.map((w) => {
    const p = new Float64Array(w.length + 1);
    for (let i = 0; i < w.length; i++) p[i + 1] = p[i]! + w[i]! * w[i]!;
    return p;
  });
  for (let start = 0; start + block <= length; start += step) {
    let z = 0;
    for (const p of prefix) z += (p[start + block]! - p[start]!) / block;
    powers.push(z);
  }
  return powers;
}

const toLufs = (power: number) => -0.691 + 10 * Math.log10(power);

function gatedMean(powers: number[], relativeGate: number): number {
  const absolute = powers.filter((z) => toLufs(z) > -70);
  if (absolute.length === 0) return 0;
  const mean = absolute.reduce((a, b) => a + b, 0) / absolute.length;
  const threshold = toLufs(mean) + relativeGate;
  const gated = absolute.filter((z) => toLufs(z) > threshold);
  return gated.reduce((a, b) => a + b, 0) / gated.length;
}

export function loudness(channels: Channels, fs: number): Loudness {
  const momentary = blockPowers(channels, fs, 0.4, 0.1);
  const integratedPower = gatedMean(momentary, -10);
  const momentaryMax = momentary.length ? toLufs(Math.max(...momentary)) : -Infinity;

  // Loudness range: short-term (3 s) blocks, gated at −70 and −20 LU, 10th to 95th percentile.
  const shortTerm = blockPowers(channels, fs, 3, 1).filter((z) => toLufs(z) > -70);
  let range = 0;
  if (shortTerm.length > 1) {
    const mean = shortTerm.reduce((a, b) => a + b, 0) / shortTerm.length;
    const values = shortTerm
      .filter((z) => toLufs(z) > toLufs(mean) - 20)
      .map(toLufs)
      .sort((a, b) => a - b);
    const pick = (q: number) => values[Math.min(values.length - 1, Math.round(q * (values.length - 1)))]!;
    range = pick(0.95) - pick(0.1);
  }
  return { integrated: integratedPower > 0 ? toLufs(integratedPower) : -Infinity, momentaryMax, range };
}

// 4× oversampling interpolator: a Kaiser-windowed sinc, 12 taps per phase.
const OVERSAMPLE = 4;
const TAPS = 12;
const PHASES: Float64Array[] = (() => {
  const beta = 8;
  const bessel = (x: number) => {
    let sum = 1;
    let term = 1;
    for (let k = 1; k < 30; k++) {
      term *= (x / (2 * k)) ** 2;
      sum += term;
    }
    return sum;
  };
  const half = TAPS / 2;
  const phases: Float64Array[] = [];
  for (let p = 0; p < OVERSAMPLE; p++) {
    const taps = new Float64Array(TAPS);
    const frac = p / OVERSAMPLE;
    for (let k = 0; k < TAPS; k++) {
      const t = k - half + 1 - frac;
      const sinc = t === 0 ? 1 : Math.sin(Math.PI * t) / (Math.PI * t);
      const w = Math.abs(t) >= half ? 0 : bessel(beta * Math.sqrt(1 - (t / half) ** 2)) / bessel(beta);
      taps[k] = sinc * w;
    }
    phases.push(taps);
  }
  return phases;
})();

/**
 * For each sample, the largest absolute value of the 4× oversampled signal in the interval that starts there.
 * Used by the true-peak meter and the limiter.
 */
export function truePeakEnvelope(x: Float32Array): Float32Array {
  const env = new Float32Array(x.length);
  const half = TAPS / 2;
  for (let n = 0; n < x.length; n++) {
    let peak = Math.abs(x[n]!);
    for (let p = 1; p < OVERSAMPLE; p++) {
      const taps = PHASES[p]!;
      let v = 0;
      for (let k = 0; k < TAPS; k++) {
        const i = n + k - half + 1;
        if (i >= 0 && i < x.length) v += x[i]! * taps[k]!;
      }
      peak = Math.max(peak, Math.abs(v));
    }
    env[n] = peak;
  }
  return env;
}

/** True peak in dBTP over all channels. */
export function truePeak(channels: Channels): number {
  let peak = 0;
  for (const c of channels) {
    const env = truePeakEnvelope(c);
    for (const v of env) if (v > peak) peak = v;
  }
  return peak > 0 ? 20 * Math.log10(peak) : -Infinity;
}

/** Sample peak in dBFS over all channels. */
export function samplePeak(channels: Channels): number {
  let peak = 0;
  for (const c of channels) for (const v of c) peak = Math.max(peak, Math.abs(v));
  return peak > 0 ? 20 * Math.log10(peak) : -Infinity;
}
