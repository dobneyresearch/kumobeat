// Seeded 2D gradient noise, ported from BackgroundGenerator. Output is roughly in [−1, 1].

import type { Rng } from './rng.ts';

const GRADS: number[] = [];
for (let i = 0; i < 16; i++) {
  const a = (i / 16) * Math.PI * 2;
  GRADS.push(Math.cos(a), Math.sin(a));
}

const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

export interface Noise {
  noise2(x: number, y: number): number;
  fbm(x: number, y: number, octaves?: number, lacunarity?: number, gain?: number): number;
}

export function makeNoise(rng: Rng): Noise {
  const perm = new Uint8Array(512);
  const base = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [base[i], base[j]] = [base[j]!, base[i]!];
  }
  for (let i = 0; i < 512; i++) perm[i] = base[i & 255]!;

  const dot = (ix: number, iy: number, x: number, y: number) => {
    const g = perm[(perm[ix & 255]! + iy) & 511]! & 15;
    return GRADS[g * 2]! * x + GRADS[g * 2 + 1]! * y;
  };

  const noise2 = (x: number, y: number) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const u = fade(fx);
    const v = fade(fy);
    const a = dot(ix, iy, fx, fy);
    const b = dot(ix + 1, iy, fx - 1, fy);
    const c = dot(ix, iy + 1, fx, fy - 1);
    const d = dot(ix + 1, iy + 1, fx - 1, fy - 1);
    return (a + u * (b - a) + v * (c - a + u * (a - b - c + d))) * 1.5;
  };

  const fbm = (x: number, y: number, octaves = 3, lacunarity = 2, gain = 0.5) => {
    let sum = 0;
    let amp = 1;
    let norm = 0;
    let fx = x;
    let fy = y;
    for (let i = 0; i < octaves; i++) {
      sum += amp * noise2(fx, fy);
      norm += amp;
      amp *= gain;
      fx = fx * lacunarity + 17.3;
      fy = fy * lacunarity + 9.1;
    }
    return sum / norm;
  };

  return { noise2, fbm };
}
