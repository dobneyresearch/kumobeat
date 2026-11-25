// A photo to a style (step 34): a picture's light, colour and texture read into the colour space, and the styles nearest
// to where it lands, with why. Colour only, as planned first: it knows a glow from a gloom, not a sunset from a fire. The
// picture never leaves the page.

import { FAMILIES } from '../families/index.ts';
import type { Family } from '../families/types.ts';

export interface Swatch {
  rgb: [number, number, number];
  /** Its share of the picture, 0–1. */
  share: number;
}
/** Each 0–1. */
export interface Reading {
  light: number;
  contrast: number;
  colour: number;
  /** Cold (blue) to warm (red, orange, yellow); 0.5 with no colour either way. */
  warm: number;
  /** How many different hues. */
  variety: number;
  /** How much changes from one spot to the next. */
  busy: number;
  /** A wide smooth expanse (a sky, a sea, snow, a wall of mist). */
  open: number;
  palette: Swatch[];
}

export const SPOT = ['mood', 'energy', 'warmth', 'space', 'grit', 'richness'] as const;
export type Spot = Record<(typeof SPOT)[number], number>;

const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
/** Straight from `a` (0) to `b` (1). */
const ramp = (v: number, a: number, b: number) => clamp((v - a) / (b - a));

/** OKLab, from 8-bit sRGB: equal steps look about equal. */
export function oklab(r: number, g: number, b: number): [number, number, number] {
  const f = (c: number) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
  const [x, y, z] = [f(r), f(g), f(b)];
  const l = Math.cbrt(0.4122214708 * x + 0.5363325363 * y + 0.0514459929 * z);
  const m = Math.cbrt(0.2119034982 * x + 0.6806995451 * y + 0.1073969566 * z);
  const s = Math.cbrt(0.0883024619 * x + 0.2817188376 * y + 0.6299787005 * z);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

/** Read a picture's pixels (RGBA, a small one: about 96 across is plenty). */
export function readPhoto(data: Uint8ClampedArray, width: number, height: number): Reading {
  const n = width * height;
  const lab = Array.from({ length: n }, (_, i) => oklab(data[4 * i]!, data[4 * i + 1]!, data[4 * i + 2]!));
  const mean = (f: (i: number) => number) => {
    let s = 0;
    for (let i = 0; i < n; i++) s += f(i);
    return s / n;
  };
  const light = mean((i) => lab[i]![0]);
  const contrast = Math.sqrt(mean((i) => (lab[i]![0] - light) ** 2));
  const chroma = lab.map(([, a, b]) => Math.hypot(a, b));
  const colour = mean((i) => chroma[i]!);
  // Warm is towards orange (a bit of red, mostly yellow against blue), each spot by how coloured it is.
  const warm = mean((i) => 0.45 * lab[i]![1] + 0.9 * lab[i]![2]);
  // Hues: how spread round the wheel (1 − the length of their mean), where there is colour to speak of.
  let [cx, cy, cw] = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    if (chroma[i]! < 0.03) continue;
    cx += lab[i]![1];
    cy += lab[i]![2];
    cw += chroma[i]!;
  }
  const variety = cw > 0.005 * n ? 1 - Math.hypot(cx, cy) / cw : 0;
  // Change from spot to spot, and how much of the picture has hardly any.
  let [busy, still, pairs] = [0, 0, 0];
  for (let y = 0; y + 1 < height; y++) {
    for (let x = 0; x + 1 < width; x++) {
      const i = y * width + x;
      const d = Math.hypot(lab[i]![0] - lab[i + 1]![0], lab[i]![1] - lab[i + 1]![1], lab[i]![2] - lab[i + 1]![2]) + Math.hypot(lab[i]![0] - lab[i + width]![0], lab[i]![1] - lab[i + width]![1], lab[i]![2] - lab[i + width]![2]);
      busy += d;
      pairs++;
      if (d < 0.02) still++;
    }
  }
  return {
    light,
    contrast: ramp(contrast, 0.02, 0.3),
    colour: ramp(colour, 0.005, 0.16),
    warm: clamp(0.5 + 5 * warm),
    variety: clamp(variety * 1.3),
    busy: ramp(busy / Math.max(1, pairs), 0.005, 0.2),
    open: still / Math.max(1, pairs),
    palette: paletteOf(lab, data),
  };
}

/** The main colours: five, found by k-means from spots spread through the picture's lights (the same every time). */
function paletteOf(lab: [number, number, number][], data: Uint8ClampedArray, k = 5): Swatch[] {
  const order = lab.map((_, i) => i).sort((a, b) => lab[a]![0] - lab[b]![0]);
  let centres = Array.from({ length: k }, (_, j) => lab[order[Math.floor(((j + 0.5) / k) * order.length)]!]!);
  const owner = new Uint8Array(lab.length);
  for (let round = 0; round < 12; round++) {
    const sums = centres.map(() => [0, 0, 0, 0]);
    lab.forEach((p, i) => {
      let best = 0;
      let least = Infinity;
      centres.forEach((c, j) => {
        const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2;
        if (d < least) [best, least] = [j, d];
      });
      owner[i] = best;
      const s = sums[best]!;
      s[0]! += p[0];
      s[1]! += p[1];
      s[2]! += p[2];
      s[3]!++;
    });
    centres = centres.map((c, j) => (sums[j]![3] ? [sums[j]![0]! / sums[j]![3]!, sums[j]![1]! / sums[j]![3]!, sums[j]![2]! / sums[j]![3]!] : c) as [number, number, number]);
  }
  const out = centres.map(() => ({ rgb: [0, 0, 0] as [number, number, number], count: 0 }));
  owner.forEach((j, i) => {
    const o = out[j]!;
    for (let c = 0; c < 3; c++) o.rgb[c]! += data[4 * i + c]!;
    o.count++;
  });
  return out
    .filter((o) => o.count)
    .map((o) => ({ rgb: o.rgb.map((v) => Math.round(v / o.count)) as [number, number, number], share: o.count / lab.length }))
    .sort((a, b) => b.share - a.share);
}

/** Where a picture lands in the colour space. */
export function spotOf(r: Reading): Spot {
  return {
    // Light, lifted by colour; a warm light brighter than a cold one.
    mood: clamp(ramp(r.light, 0.1, 0.95) * 0.75 + 0.15 * r.colour + 0.2 * (r.warm - 0.5) + 0.05),
    // Colour, contrast and commotion.
    energy: clamp(0.08 + 0.4 * r.colour + 0.3 * r.contrast + 0.4 * r.busy - 0.15 * r.open),
    warmth: r.warm,
    // Openness, more so in the light; a busy picture is close.
    space: clamp(0.2 + 0.6 * r.open + 0.15 * r.light - 0.35 * r.busy),
    // Roughness without colour, and the dark.
    grit: clamp(1.1 * r.busy * (1 - 0.7 * r.colour) * (1.2 - r.light) + 0.25 * ramp(0.35 - r.light, 0, 0.35) * r.contrast),
    richness: clamp(0.15 + 0.7 * r.variety * (0.4 + 0.6 * r.colour) + 0.1 * r.contrast),
  };
}

/** How lively each group is, where a style doesn't say. */
const GROUP_ENERGY: Record<Family['group'], number> = { Dance: 0.7, 'Hip-hop': 0.5, Mellow: 0.35, 'Pop & global': 0.62, 'Guitar bands': 0.72, 'Soul & funk': 0.58, Folk: 0.48, Classical: 0.2 };
const STYLE_ENERGY: Record<string, number> = { metal: 0.95, grunge: 0.8, 'liquid-dnb': 0.8, 'deep-house': 0.55, trap: 0.6, 'soul-ballad': 0.3, 'irish-jig': 0.75, ska: 0.72, reggae: 0.42, 'classic-chanson': 0.35, crescendo: 0.4, minimal: 0.35, nocturne: 0.12 };

/** Where a style sits in it. */
export function spotOfStyle(f: Family): Spot {
  return {
    mood: f.intent.mood ?? 0.5,
    energy: STYLE_ENERGY[f.id] ?? f.intent.energy ?? GROUP_ENERGY[f.group],
    warmth: f.intent.warmth ?? (f.palette.warm ? 0.65 : f.group === 'Dance' || f.group === 'Hip-hop' ? 0.35 : 0.5),
    space: f.intent.space ?? 0.5,
    grit: f.intent.grit ?? 0,
    richness: f.richness ?? 0.1,
  };
}

const WEIGHT: Spot = { mood: 1.2, energy: 1.3, warmth: 0.8, space: 0.8, grit: 1, richness: 0.4 };
const WORDS: Record<keyof Spot, [string, string, string]> = {
  mood: ['dark', 'half-lit', 'bright'],
  energy: ['calm', 'steady', 'lively'],
  warmth: ['cool', 'neutral', 'warm'],
  space: ['close', 'roomy', 'wide open'],
  grit: ['clean', 'a little rough', 'rough'],
  richness: ['plain', 'several-coloured', 'many-coloured'],
};
export const wordFor = (k: keyof Spot, v: number): string => WORDS[k][k === 'grit' ? (v < 0.12 ? 0 : v < 0.35 ? 1 : 2) : v < 0.38 ? 0 : v < 0.62 ? 1 : 2];

export interface Match {
  id: string;
  name: string;
  distance: number;
  why: string;
}

/** The nearest styles, no more than one of a group unless the group is the only one near, each with why. */
export function stylesFor(spot: Spot, many = 3): Match[] {
  const all = Object.values(FAMILIES)
    .map((f) => {
      const s = spotOfStyle(f);
      const off = SPOT.map((k) => ({ k, d: WEIGHT[k] * (spot[k] - s[k]) ** 2 }));
      return { f, s, off, distance: Math.sqrt(off.reduce((a, b) => a + b.d, 0)) };
    })
    .sort((a, b) => a.distance - b.distance);
  const picked: typeof all = [];
  for (const m of all) {
    if (picked.length === many) break;
    if (picked.some((p) => p.f.group === m.f.group) && picked.length < many && all.some((x) => !picked.includes(x) && x !== m && !picked.some((p) => p.f.group === x.f.group) && x.distance < m.distance + 0.15)) continue;
    picked.push(m);
  }
  return picked.map(({ f, s, off, distance }) => {
    // What they share: the dimensions where the picture says something and the style is there too.
    const shared = off
      .map(({ k, d }) => ({ k, d, says: Math.abs(spot[k] - (k === 'grit' ? 0 : k === 'richness' ? 0.1 : 0.5)) }))
      .filter(({ k }) => wordFor(k, spot[k]) === wordFor(k, s[k]) && !(k === 'grit' && spot.grit < 0.12) && !(k === 'richness' && spot.richness < 0.38))
      .sort((a, b) => b.says - b.d - (a.says - a.d))
      .slice(0, 3)
      .map(({ k }) => wordFor(k, spot[k]));
    return { id: f.id, name: f.name, distance, why: shared.length ? `${shared.length > 1 ? `${shared.slice(0, -1).join(', ')} and ${shared[shared.length - 1]}` : shared[0]}, as the picture is` : 'the nearest there is' };
  });
}
