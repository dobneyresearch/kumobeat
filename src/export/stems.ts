// Stems that add up to the mix (step 15). The mix's buses squeeze and saturate everything together, so groups rendered by
// themselves don't sum to it: each is rendered through a clean desk (Mixer's `clean`), then follows the mix's own gain,
// moment by moment (the drums and the music separately, as the two buses move separately), and what is left (the glue's
// and the tape's own colour) is a stem too. The sum is the mix, sample for sample.

export type Stereo = [Float32Array, Float32Array];

/** How often the gains are fitted, samples (about 21 ms at 48 kHz, each over two such windows). */
const HOP = 1024;
const MOST = 2;
const LEAST = 0.25;

/**
 * The gains, every HOP samples, that bring `drums` and `music` nearest to `mix` (least squares, over a window either
 * side), held near where they were where there is too little of one to tell.
 */
export function fitGains(mix: Stereo, drums: Stereo, music: Stereo): { drums: Float64Array; music: Float64Array } {
  const n = mix[0].length;
  const steps = Math.ceil(n / HOP) + 1;
  const out = { drums: new Float64Array(steps).fill(1), music: new Float64Array(steps).fill(1) };
  // Sums for each window of HOP, then taken two at a time (the window either side of a point).
  const sums = Array.from({ length: steps }, () => ({ dd: 0, mm: 0, dm: 0, dx: 0, mx: 0 }));
  for (let w = 0; w < steps; w++) {
    const s = sums[w]!;
    for (let c = 0; c < 2; c++) {
      const [x, d, m] = [mix[c]!, drums[c]!, music[c]!];
      for (let i = w * HOP; i < Math.min(n, (w + 1) * HOP); i++) {
        s.dd += d[i]! * d[i]!;
        s.mm += m[i]! * m[i]!;
        s.dm += d[i]! * m[i]!;
        s.dx += d[i]! * x[i]!;
        s.mx += m[i]! * x[i]!;
      }
    }
  }
  let [gd, gm] = [1, 1];
  const clamp = (g: number) => Math.max(LEAST, Math.min(MOST, g));
  for (let w = 0; w < steps; w++) {
    const [a, b] = [sums[w - 1], sums[w]!];
    const s = a ? { dd: a.dd + b.dd, mm: a.mm + b.mm, dm: a.dm + b.dm, dx: a.dx + b.dx, mx: a.mx + b.mx } : b;
    // (Pulled towards where they were, a tenth of the whole's weight and a floor below hearing.)
    const keep = 0.1 * (s.dd + s.mm) + 1e-5;
    const [dd, mm, dx, mx] = [s.dd + keep, s.mm + keep, s.dx + keep * gd, s.mx + keep * gm];
    const det = dd * mm - s.dm * s.dm;
    gd = clamp((dx * mm - mx * s.dm) / det);
    gm = clamp((mx * dd - dx * s.dm) / det);
    out.drums[w] = gd;
    out.music[w] = gm;
  }
  return out;
}

/** The gain at a sample: straight between the fitted points. */
const gainAt = (g: Float64Array, i: number): number => {
  const p = i / HOP;
  const k = Math.floor(p);
  const a = g[k]!;
  return a + ((g[k + 1] ?? a) - a) * (p - k);
};

/**
 * The groups brought to the mix, in place, and the glue: everything in the mix that isn't in them, so that
 * rhythm + bass + lead + drums + glue is the mix.
 */
export function matchStems(mix: Stereo, stems: Record<string, Stereo>, drums = 'drums'): { glue: Stereo } {
  const n = mix[0].length;
  const music: Stereo = [new Float32Array(n), new Float32Array(n)];
  const others = Object.keys(stems).filter((k) => k !== drums);
  for (const k of others) for (let c = 0; c < 2; c++) for (let i = 0; i < n; i++) music[c]![i]! += stems[k]![c]![i]!;
  const g = fitGains(mix, stems[drums]!, music);
  const glue: Stereo = [new Float32Array(n), new Float32Array(n)];
  for (let c = 0; c < 2; c++) {
    for (let i = 0; i < n; i++) {
      const [gd, gm] = [gainAt(g.drums, i), gainAt(g.music, i)];
      let rest = mix[c]![i]!;
      for (const k of Object.keys(stems)) {
        const x = stems[k]![c]!;
        x[i]! *= k === drums ? gd : gm;
        rest -= x[i]!;
      }
      glue[c]![i] = rest;
    }
  }
  return { glue };
}

/** Take the master's gain, sample by sample, in place. */
export function takeGain(x: Stereo, gain: Float64Array): void {
  for (const c of x) for (let i = 0; i < c.length; i++) c[i]! *= gain[i]!;
}
