import { describe, expect, it } from 'vitest';
import { FAMILIES } from '../../src/families/index.ts';
import { LOOKS, nearness, readScene, stylesForScene, type Features, type Scene } from '../../src/app/scene.ts';

const W = 120;
const H = 80;
type RGB = [number, number, number];
let seed = 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const paint = (f: (x: number, y: number) => RGB) => {
  seed = 1;
  const d = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) d.set([...f(x / W, y / H).map((v) => Math.max(0, Math.min(255, v))), 255], 4 * (y * W + x));
  return readScene(d, W, H);
};
const mix = (a: RGB, b: RGB, t: number): RGB => a.map((v, i) => v + (b[i]! - v) * t) as RGB;
const noise = (c: RGB, by: number): RGB => c.map((v) => v + (rnd() - 0.5) * by) as RGB;
/** Blobs going every way: a wood, a field. */
const blobs = (cols: RGB[], by = 50) => {
  const centres = Array.from({ length: 40 }, () => [rnd(), rnd(), 0.03 + 0.08 * rnd(), Math.floor(rnd() * cols.length)] as const);
  return (x: number, y: number): RGB => {
    let c = cols[0]!;
    for (const [cx, cy, r, k] of centres) if ((x - cx) ** 2 + ((y - cy) * 0.67) ** 2 < r * r) c = cols[k]!;
    return noise(c, by);
  };
};

export const scenes = {
  golden: paint((x, y) => noise(y < 0.6 ? mix([250, 190, 110], [235, 120, 50], y / 0.6) : mix([150, 85, 40], [90, 50, 25], (y - 0.6) / 0.4), 14)),
  neon: paint((x, y) => (Math.floor(x * 14) % 3 === 0 && Math.floor(y * 9) % 2 === 0 ? (Math.floor(x * 14) % 2 ? [255, 40, 200] : [30, 230, 255]) : noise([18, 14, 30], 10))),
  wild: paint(blobs([[50, 95, 40], [90, 140, 50], [30, 60, 30], [120, 160, 70]], 40)),
  noir: paint((x, y) => (Math.sin(9 * x + 3 * y) > 0.3 || (y > 0.7 && x < 0.4) ? [235, 235, 235] : [15, 15, 15])),
  blockbuster: paint((x, y) => noise(x < 0.5 ? [20, 110, 130] : [240, 140, 50], 30)),
  scandi: paint((x, y) => (Math.abs(x - 0.33) < 0.006 || Math.abs(y - 0.7) < 0.008 ? [205, 200, 195] : noise([238, 236, 232], 4))),
  industrial: paint((x, y) => (Math.floor(x * 24) % 3 === 0 || Math.floor(y * 16) % 4 === 0 ? noise([60, 62, 64], 30) : noise([130, 130, 128], 40))),
  pastel: paint((x) => ([[250, 205, 215], [200, 235, 215], [215, 205, 245], [250, 235, 195]] as RGB[])[Math.floor(x * 4)]!),
  carnival: paint((x, y) => ([[240, 40, 60], [250, 200, 30], [40, 180, 80], [40, 90, 230], [230, 60, 200]] as RGB[])[(Math.floor(x * 16) * 7 + Math.floor(y * 10) * 3) % 5]!),
  candlelit: paint((x, y) => noise(mix([200, 110, 40], [25, 12, 6], Math.min(1, 2.2 * Math.hypot(x - 0.5, y - 0.55))), 10)),
  misty: paint((x, y) => noise(mix([200, 202, 205], [170, 174, 178], y), 3)),
  wide: paint((x, y) => noise(y < 0.62 ? mix([120, 170, 235], [190, 215, 240], y / 0.62) : [40, 100, 160], 8)),
  sandy: paint((x, y) => noise(y < 0.3 ? [140, 190, 235] : y < 0.45 ? [40, 120, 170] : [228, 205, 160], 14)),
  earthy: paint(blobs([[170, 90, 55], [200, 150, 80], [120, 75, 45], [185, 120, 70]], 35)),
};

describe('scene matching (1 Dec)', () => {
  it('every reading is 0 to 1 and finite', () => {
    for (const [k, s] of Object.entries(scenes)) {
      for (const [f, v] of [...Object.entries(s.features), ...Object.entries(s.rhythms).filter(([n]) => n !== 'bands'), ['pace', s.pace], ['loose', s.loose], ...Object.entries(s.steer)] as [string, number][]) {
        expect(v, `${k} ${f}`).toBeGreaterThanOrEqual(0);
        expect(v, `${k} ${f}`).toBeLessThanOrEqual(1);
      }
      expect(s.cells).toHaveLength(9);
    }
  });

  it('each painted scene lands on its own look', () => {
    const wrong = Object.entries(scenes).filter(([k, s]) => s.looks[0]!.id !== (k === 'wild' ? 'wild' : k)).map(([k, s]) => `${k} → ${s.looks.map((l) => `${l.id} ${l.near.toFixed(2)}`).join(', ')}`);
    expect(wrong).toEqual([]);
  });

  it('a fence is steady, a wood loose; built lines are straight, a wood’s are not', () => {
    const fence = paint((x) => (Math.floor(x * 60) % 6 === 0 ? [70, 50, 30] : [190, 210, 230]));
    const posts = Array.from({ length: 10 }, () => rnd());
    const wood = paint((x) => (posts.some((p) => Math.abs(x - p) < 0.008) ? [60, 45, 30] : [120, 150, 80]));
    expect(fence.rhythms.steady).toBeGreaterThan(0.7);
    expect(fence.rhythms.uprights).toBeGreaterThan(0.5);
    expect(wood.rhythms.steady).toBeLessThan(fence.rhythms.steady - 0.3);
    expect(scenes.industrial.features.straight).toBeGreaterThan(0.7);
    expect(scenes.wild.features.straight).toBeLessThan(0.4);
    expect(fence.loose).toBeLessThan(wood.loose);
  });

  it('a beach’s horizon is low, and it is wide and airy; a candlelit room is earthier', () => {
    expect(scenes.wide.rhythms.horizon).toBeGreaterThan(0.55);
    expect(scenes.wide.rhythms.horizonStrength).toBeGreaterThan(0.5);
    expect(scenes.wide.steer.element).toBeGreaterThan(0.6);
    expect(scenes.industrial.steer.element).toBeLessThan(scenes.wide.steer.element - 0.25);
    expect(scenes.misty.pace).toBeLessThan(scenes.carnival.pace);
  });

  it('a picture of parts says so: the ninths disagree, the middle has its own', () => {
    const lamp = paint((x, y) => (Math.abs(x - 0.5) < 0.17 && Math.abs(y - 0.5) < 0.17 ? noise([30, 230, 255], 10) : noise([238, 236, 232], 4)));
    expect(scenes.misty.agree).toBe(1);
    expect(lamp.centre).not.toBeNull();
  });

  it('every look and every style can be reached, and none takes over', () => {
    seed = 7;
    const looks = new Map<string, number>();
    const styles = new Map<string, number>();
    const N = 3000;
    for (let i = 0; i < N; i++) {
      const f = Object.fromEntries(['light', 'contrast', 'colour', 'warm', 'variety', 'busy', 'open', 'grey', 'green', 'earth', 'pastel', 'sky', 'neon', 'tealOrange', 'straight', 'confetti', 'paleTop', 'sand', 'shadow', 'water', 'accent'].map((k) => [k, rnd() ** (['grey', 'green', 'earth', 'pastel', 'sky', 'neon', 'tealOrange', 'sand'].includes(k) ? 2.5 : 1)])) as unknown as Features;
      const ranked = LOOKS.map((l) => ({ id: l.id, name: l.name, says: l.says, near: nearness(f, l) })).sort((a, b) => b.near - a.near);
      looks.set(ranked[0]!.id, (looks.get(ranked[0]!.id) ?? 0) + 1);
      const s = { looks: ranked.slice(0, 2), pace: rnd(), loose: rnd(), chaos: rnd() } as Scene;
      for (const m of stylesForScene(s)) styles.set(m.id, (styles.get(m.id) ?? 0) + 1);
    }
    expect(LOOKS.filter((l) => !looks.get(l.id)).map((l) => l.id)).toEqual([]);
    expect(Object.keys(FAMILIES).filter((id) => !styles.get(id))).toEqual([]);
    const most = Math.max(...styles.values()) / (3 * N);
    if (most >= 0.08) console.log("MOST", [...styles].sort((a, b) => b[1] - a[1]).slice(0, 5), [...looks].sort((a, b) => b[1] - a[1]).slice(0, 6));
    expect(most).toBeLessThan(0.08);
  });
});
