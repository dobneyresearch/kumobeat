import { describe, expect, it } from 'vitest';
import { FAMILIES } from '../../src/families/index.ts';
import { readPhoto, SPOT, spotOf, spotOfStyle, stylesFor } from '../../src/app/photo.ts';

const W = 96;
const H = 64;
type RGB = [number, number, number];
let seed = 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const picture = (f: (x: number, y: number) => RGB) => {
  seed = 1;
  const d = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) d.set([...f(x / W, y / H), 255], 4 * (y * W + x));
  return readPhoto(d, W, H);
};
const mix = (a: RGB, b: RGB, t: number): RGB => a.map((v, i) => v + (b[i]! - v) * t) as RGB;
const noise = (c: RGB, by: number): RGB => c.map((v) => v + (rnd() - 0.5) * by) as RGB;

const scenes = {
  snow: picture((_, y) => mix([215, 228, 240], [245, 248, 252], y)),
  sunset: picture((_, y) => (y < 0.65 ? mix([90, 60, 120], [255, 150, 60], y / 0.65) : [50, 30, 35])),
  forest: picture(() => noise([45, 80, 35], 70)),
  night: picture((x, y) => (rnd() < 0.06 ? [255, 190 * x + 60, 80] : noise([12, 14, 30], 8 + 4 * y))),
  carnival: picture((x, y) => ([[240, 40, 60], [250, 200, 30], [40, 180, 80], [40, 90, 230], [230, 60, 200]] as RGB[])[(Math.floor(x * 16) * 7 + Math.floor(y * 10) * 3) % 5]!),
  rust: picture(() => noise([70, 62, 58], 110)),
  sea: picture((_, y) => mix([150, 200, 240], [40, 110, 170], y)),
};
const at = Object.fromEntries(Object.entries(scenes).map(([k, r]) => [k, spotOf(r)])) as Record<keyof typeof scenes, ReturnType<typeof spotOf>>;

describe('a photo read into the colour space', () => {
  it('every reading and spot is 0 to 1, and the palette is the whole picture', () => {
    for (const [k, r] of Object.entries(scenes)) {
      for (const v of [r.light, r.contrast, r.colour, r.warm, r.variety, r.busy, r.open]) {
        expect(v, k).toBeGreaterThanOrEqual(0);
        expect(v, k).toBeLessThanOrEqual(1);
      }
      expect(r.palette.reduce((a, s) => a + s.share, 0)).toBeCloseTo(1, 6);
      for (const d of SPOT) expect(at[k as keyof typeof at][d]).toBeGreaterThanOrEqual(0);
    }
  });
  it('snow is brighter than a night; a carnival livelier than the sea; a sunset warmer than snow', () => {
    expect(at.snow.mood).toBeGreaterThan(at.night.mood + 0.3);
    expect(at.carnival.energy).toBeGreaterThan(at.sea.energy + 0.3);
    expect(at.sunset.warmth).toBeGreaterThan(at.snow.warmth + 0.2);
    expect(at.sea.warmth).toBeLessThan(0.4);
  });
  it('the sea and snow are open, a forest close; rust is rough, snow clean; a carnival has the most colours', () => {
    expect(Math.min(at.sea.space, at.snow.space)).toBeGreaterThan(at.forest.space + 0.3);
    expect(at.rust.grit).toBeGreaterThan(at.snow.grit + 0.15);
    expect(at.rust.grit).toBeGreaterThan(at.carnival.grit);
    for (const k of ['snow', 'sea', 'sunset', 'forest'] as const) expect(at.carnival.richness).toBeGreaterThan(at[k].richness);
  });
  it('a black, a white or a one-pixel picture makes no trouble', () => {
    for (const c of [0, 255]) {
      const r = readPhoto(new Uint8ClampedArray(4).fill(c), 1, 1);
      for (const d of SPOT) expect(Number.isFinite(spotOf(r)[d])).toBe(true);
      expect(stylesFor(spotOf(r))).toHaveLength(3);
    }
  });
  it('a style’s own spot finds that style', () => {
    let first = 0;
    for (const f of Object.values(FAMILIES)) {
      const m = stylesFor(spotOfStyle(f));
      if (m.some((x) => x.id === f.id)) first++;
      expect(m).toHaveLength(3);
      for (const x of m) expect(x.why.length).toBeGreaterThan(3);
    }
    // (Where two styles sit at one spot, the other may come first.)
    expect(first).toBeGreaterThan(0.85 * Object.keys(FAMILIES).length);
  });
  it('what it makes of the scenes', () => {
    for (const k of Object.keys(at) as (keyof typeof at)[]) console.log(k.padEnd(9), SPOT.map((d) => `${d} ${at[k][d].toFixed(2)}`).join('  '), '→', stylesFor(at[k]).map((m) => `${m.name} (${m.why})`).join('; '));
    const groups = (k: keyof typeof at) => stylesFor(at[k]).map((m) => FAMILIES[m.id]!.group);
    expect(groups('snow').some((g) => g === 'Classical' || g === 'Mellow')).toBe(true);
    expect(groups('sea').some((g) => g === 'Classical' || g === 'Mellow')).toBe(true);
    expect(stylesFor(at.rust).some((m) => ['metal', 'grunge'].includes(m.id))).toBe(true);
    expect(groups('carnival').some((g) => ['Dance', 'Pop & global', 'Soul & funk'].includes(g))).toBe(true);
  });
});
